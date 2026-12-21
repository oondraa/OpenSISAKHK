import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { seal, unseal } from "./session";

/**
 * Admin panel API (/api/admin/*, page in public/admin/). Who uses openKYBERNA: names, classes, activity.
 *
 * Sign-in is a password AND a TOTP code (authenticator app), both from Worker secrets:
 *   ADMIN_PASSWORD_HASH  pbkdf2$<iterations>$<salt b64>$<hash b64>  (scripts/admin-secret.ts makes it)
 *   ADMIN_TOTP_SECRET    base32
 * Without them the panel is off (404). Attempts are rate limited per IP and overall, and logged (admin_log).
 * The session is a sealed, HttpOnly, SameSite=Strict cookie on /api/admin only, 12 hours, bound to the password
 * hash: changing the password signs every admin session out.
 */

type RateLimit = { limit(o: { key: string }): Promise<{ success: boolean }> };
type Bindings = {
  DB: D1Database;
  SESSION_SECRET: string;
  ADMIN_PASSWORD_HASH?: string;
  ADMIN_TOTP_SECRET?: string;
  ADMIN_USER_IDS?: string;
  LOGIN_IP_LIMIT?: RateLimit;
  LOGIN_USER_LIMIT?: RateLimit;
};

const COOKIE = "okadm";
const HOURS = 12;
const enc = new TextEncoder();
const b64 = (s: string) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));

async function sha256(s: string) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)));
}
function equal(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

/** PBKDF2-SHA256 check against "pbkdf2$iter$salt$hash". */
export async function checkPassword(password: string, stored: string) {
  const [kind, iter, salt, hash] = stored.split("$");
  if (kind !== "pbkdf2" || !iter || !salt || !hash) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: b64(salt), iterations: Number(iter) }, key, 256);
  return equal(new Uint8Array(bits), b64(hash));
}

function base32(s: string) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of s.replace(/=+$/, "").toUpperCase()) {
    const v = A.indexOf(ch);
    if (v < 0) continue;
    bits += v.toString(2).padStart(5, "0");
  }
  const out = new Uint8Array(Math.floor(bits.length / 8));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  return out;
}

/** RFC 6238 code (SHA-1, 30 s, 6 digits) for time step `step`. */
export async function totp(secret: string, step: number) {
  const msg = new Uint8Array(8);
  new DataView(msg.buffer).setBigUint64(0, BigInt(step));
  const key = await crypto.subtle.importKey("raw", base32(secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const h = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
  const o = h[h.length - 1] & 15;
  const n = (((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1_000_000;
  return String(n).padStart(6, "0");
}

/** The code now, or one step either side (phone clocks drift). */
async function checkTotp(secret: string, code: string) {
  if (!/^\d{6}$/.test(code)) return false;
  const now = Math.floor(Date.now() / 30_000);
  for (const s of [now - 1, now, now + 1]) if (equal(enc.encode(await totp(secret, s)), enc.encode(code))) return true;
  return false;
}

type AdminToken = { exp: number; pw: string };

async function pwTag(env: Bindings) {
  return [...(await sha256(env.ADMIN_PASSWORD_HASH ?? ""))].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Whether this SIS user may open the admin panel with their app login alone. */
export function isAdminUser(env: Bindings, userId: string) {
  return (env.ADMIN_USER_IDS ?? "").split(",").map((s: string) => s.trim()).filter(Boolean).includes(userId);
}

export const admin = new Hono<{ Bindings: Bindings }>();

admin.use("*", async (c, next) => {
  if (!c.env.ADMIN_PASSWORD_HASH || !c.env.ADMIN_TOTP_SECRET) return c.json({ error: "not_found" }, 404);
  c.header("cache-control", "no-store");
  if (c.req.path.endsWith("/login")) return next();
  const token = getCookie(c, COOKIE);
  const t = token ? (await unseal<AdminToken>(token, c.env.SESSION_SECRET, "admin-session"))?.value : null;
  if (t && t.exp >= Date.now() && t.pw === (await pwTag(c.env))) return next();
  // Or the owner's own app login: the app's session cookie (path /api) comes along to /api/admin too.
  const app = getCookie(c, "osis");
  const s = app ? (await unseal<{ userId?: string; cred?: unknown }>(app, c.env.SESSION_SECRET, "session-cookie"))?.value : null;
  if (s?.cred && s.userId && isAdminUser(c.env, s.userId)) return next();
  return c.json({ error: "unauthenticated" }, 401);
});

admin.post("/login", async (c) => {
  const ip = c.req.header("cf-connecting-ip") ?? "local";
  const limited = async (l: RateLimit | undefined, key: string) => (l ? !(await l.limit({ key })).success : false);
  if ((await limited(c.env.LOGIN_IP_LIMIT, `admin:${ip}`)) || (await limited(c.env.LOGIN_USER_LIMIT, "admin")))
    return c.json({ error: "rate_limited" }, 429);
  const { password, code } = await c.req.json<{ password?: string; code?: string }>().catch(() => ({}) as { password?: string; code?: string });
  const ok =
    typeof password === "string" &&
    typeof code === "string" &&
    (await checkPassword(password, c.env.ADMIN_PASSWORD_HASH!)) &&
    (await checkTotp(c.env.ADMIN_TOTP_SECRET!, code.trim()));
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT INTO admin_log (at, ip, ok) VALUES (?, ?, ?)").bind(Date.now(), ip, ok ? 1 : 0),
    c.env.DB.prepare("DELETE FROM admin_log WHERE at < ?").bind(Date.now() - 90 * 86_400_000),
  ]);
  if (!ok) return c.json({ error: "bad_credentials" }, 401);
  const token: AdminToken = { exp: Date.now() + HOURS * 3_600_000, pw: await pwTag(c.env) };
  setCookie(c, COOKIE, await seal(token, c.env.SESSION_SECRET, "admin-session"), {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === "https:",
    sameSite: "Strict",
    path: "/api/admin",
    maxAge: HOURS * 3600,
  });
  return c.json({ ok: true });
});

admin.post("/logout", (c) => {
  deleteCookie(c, COOKIE, { path: "/api/admin" });
  return c.json({ ok: true });
});

const pragueDay = (t = Date.now()) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(new Date(t));
const daysAgo = (n: number) => pragueDay(Date.now() - n * 86_400_000);

/** Totals, active users, growth and what people use. */
admin.get("/overview", async (c) => {
  const db = c.env.DB;
  const [total, parents, parentsWeek, d1, d7, d30, byClass, byPlatform, byVersion, perDay, newPerWeek, screens, log] = await db.batch<Record<string, unknown>>([
    db.prepare("SELECT COUNT(*) AS n FROM users"),
    db.prepare("SELECT COUNT(*) AS n FROM users WHERE id LIKE 'p:%'"),
    db.prepare("SELECT COUNT(DISTINCT user_id) AS n FROM activity_days WHERE day >= ? AND user_id LIKE 'p:%'").bind(daysAgo(6)),
    db.prepare("SELECT COUNT(DISTINCT user_id) AS n FROM activity_days WHERE day >= ?").bind(daysAgo(0)),
    db.prepare("SELECT COUNT(DISTINCT user_id) AS n FROM activity_days WHERE day >= ?").bind(daysAgo(6)),
    db.prepare("SELECT COUNT(DISTINCT user_id) AS n FROM activity_days WHERE day >= ?").bind(daysAgo(29)),
    db.prepare("SELECT CASE WHEN id LIKE 'p:%' THEN 'Rodiče' ELSE COALESCE(class, '?') END AS k, COUNT(*) AS n FROM users GROUP BY k ORDER BY n DESC"),
    db.prepare("SELECT COALESCE(platform, '?') AS k, COUNT(*) AS n FROM users GROUP BY k ORDER BY n DESC"),
    db.prepare("SELECT COALESCE(app_version, '?') AS k, COUNT(*) AS n FROM users WHERE last_seen > ? GROUP BY k ORDER BY n DESC").bind(Date.now() - 30 * 86_400_000),
    db.prepare("SELECT day AS k, COUNT(*) AS n, SUM(opens) AS opens FROM activity_days WHERE day >= ? GROUP BY day ORDER BY day").bind(daysAgo(29)),
    db.prepare("SELECT strftime('%Y-%W', first_seen / 1000, 'unixepoch') AS k, COUNT(*) AS n FROM users WHERE first_seen > ? GROUP BY k ORDER BY k").bind(Date.now() - 84 * 86_400_000),
    db.prepare("SELECT screens FROM activity_days WHERE day >= ?").bind(daysAgo(29)),
    db.prepare("SELECT at, ip, ok FROM admin_log ORDER BY at DESC LIMIT 10"),
  ]);
  const screenTotals: Record<string, number> = {};
  for (const r of screens.results) for (const [k, v] of Object.entries(JSON.parse(String(r.screens)) as Record<string, number>)) screenTotals[k] = (screenTotals[k] ?? 0) + v;
  const n = (r: D1Result<Record<string, unknown>>) => Number(r.results[0]?.n ?? 0);
  return c.json({
    users: n(total),
    parents: n(parents),
    parentsWeek: n(parentsWeek),
    active: { day: n(d1), week: n(d7), month: n(d30) },
    byClass: byClass.results,
    byPlatform: byPlatform.results,
    byVersion: byVersion.results,
    perDay: perDay.results,
    newPerWeek: newPerWeek.results,
    screens: Object.entries(screenTotals).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ k, n })),
    adminLog: log.results,
  });
});

/** Everyone who ever signed in, most recently active first. */
admin.get("/users", async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT u.id, u.name, u.class, u.email, u.id LIKE 'p:%' AS parent, u.first_seen, u.last_seen, u.logins, u.last_login, u.app_version, u.platform, u.country,
            (SELECT COUNT(*) FROM activity_days a WHERE a.user_id = u.id) AS days,
            (SELECT COALESCE(SUM(opens), 0) FROM activity_days a WHERE a.user_id = u.id) AS opens,
            (SELECT COUNT(*) FROM push_subscriptions p WHERE p.user_id = u.id) AS push,
            EXISTS (SELECT 1 FROM watchers w WHERE w.user_id = u.id) AS watching
     FROM users u ORDER BY u.last_seen DESC`,
  ).all();
  return c.json({ users: rows.results });
});

/** One student: profile and the last 60 days of activity. */
admin.get("/users/:id", async (c) => {
  const id = c.req.param("id");
  const db = c.env.DB;
  const [user, days] = await db.batch<Record<string, unknown>>([
    db.prepare("SELECT id, name, class, email, groups, blocks, projects, first_seen, last_seen, logins, last_login, app_version, platform, country FROM users WHERE id = ?").bind(id),
    db.prepare("SELECT day, opens, screens FROM activity_days WHERE user_id = ? AND day >= ? ORDER BY day DESC").bind(id, daysAgo(59)),
  ]);
  if (!user.results[0]) return c.json({ error: "not_found" }, 404);
  return c.json({ user: user.results[0], days: days.results.map((d) => ({ ...d, screens: JSON.parse(String(d.screens)) })) });
});

const PLATFORMS = ["ios-pwa", "android-pwa", "android-app", "desktop", "web"];
const SCREEN = /^[a-z][a-z-]{0,23}$/;

/**
 * App-side usage report (src/web/track.ts), for a signed-in student: an app open and/or screen visits since the last
 * report. Merged into today's row; the profile gets the version, platform and country.
 */
export async function recordPing(db: D1Database, userId: string, body: unknown, country: string | null) {
  const b = (body ?? {}) as { open?: unknown; screens?: unknown; version?: unknown; platform?: unknown };
  const screens: Record<string, number> = {};
  if (b.screens && typeof b.screens === "object")
    for (const [k, v] of Object.entries(b.screens as Record<string, unknown>))
      if (SCREEN.test(k) && typeof v === "number" && v > 0) screens[k] = Math.min(Math.floor(v), 200);
  const day = pragueDay();
  const row = await db.prepare("SELECT screens FROM activity_days WHERE user_id = ? AND day = ?").bind(userId, day).first<{ screens: string }>();
  const merged: Record<string, number> = row ? JSON.parse(row.screens) : {};
  for (const [k, v] of Object.entries(screens)) merged[k] = (merged[k] ?? 0) + v;
  const version = typeof b.version === "string" && /^[\w.+-]{1,24}$/.test(b.version) ? b.version : null;
  const platform = typeof b.platform === "string" && PLATFORMS.includes(b.platform) ? b.platform : null;
  await db.batch([
    db
      .prepare(
        `INSERT INTO activity_days (user_id, day, opens, screens) VALUES (?, ?, ?, ?)
         ON CONFLICT (user_id, day) DO UPDATE SET opens = opens + excluded.opens, screens = excluded.screens`,
      )
      .bind(userId, day, b.open ? 1 : 0, JSON.stringify(merged)),
    db
      .prepare("UPDATE users SET last_seen = ?, app_version = COALESCE(?, app_version), platform = COALESCE(?, platform), country = COALESCE(?, country) WHERE id = ?")
      .bind(Date.now(), version, platform, country && /^[A-Z]{2}$/.test(country) ? country : null, userId),
  ]);
}
