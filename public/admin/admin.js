// openKYBERNA admin panel. Data from /api/admin/* (src/worker/admin.ts); every value goes into the page as text.
"use strict";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") n.className = v;
    else if (k === "style") n.setAttribute("style", v);
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k != null) n.append(k instanceof Node ? k : String(k));
  return n;
};

async function api(path, body) {
  const res = await fetch(`/api/admin/${path}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "content-type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
    credentials: "same-origin",
  });
  if (res.status === 401) throw Object.assign(new Error("unauthenticated"), { status: 401 });
  if (!res.ok) throw Object.assign(new Error((await res.json().catch(() => ({}))).error || res.statusText), { status: res.status });
  return res.status === 204 ? null : res.json();
}

const PLATFORM = { "ios-pwa": "iPhone (plocha)", "android-pwa": "Android (plocha)", "android-app": "Android appka", desktop: "Počítač", web: "Prohlížeč", "?": "neznámé" };
const SCREEN = {
  timetable: "Rozvrh", grades: "Známky", absence: "Absence", lunch: "Obědy", rooms: "Volné učebny", gym: "Posilovna", tests: "Testy",
  trips: "SideQuesty", friends: "Kámoši", projects: "Projekty", teachers: "Učitelé", finance: "Finance", settings: "Nastavení", more: "Více",
};
const fmtDate = (t) => (t ? new Date(t).toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric", year: "2-digit" }) : "–");
function ago(t) {
  if (!t) return "–";
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 2) return "teď";
  if (m < 60) return `před ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `před ${h} h`;
  const d = Math.round(h / 24);
  return d < 30 ? `před ${d} d` : fmtDate(t);
}
const freshness = (t) => (Date.now() - t < 15 * 60000 ? "live" : Date.now() - t < 7 * 86400000 ? "recent" : "");

function showLogin(msg = "") {
  $("app").hidden = true;
  $("logout").hidden = true;
  $("login").hidden = false;
  $("login-error").textContent = msg;
  $("pw").focus();
}

$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector("button");
  btn.disabled = true;
  try {
    await api("login", { password: $("pw").value, code: $("code").value });
    $("pw").value = $("code").value = "";
    await load();
  } catch (err) {
    $("login-error").textContent =
      err.status === 429 ? "Moc pokusů. Zkus to za minutu." : err.status === 404 ? "Správa není zapnutá (chybí secrets na serveru)." : "Špatné heslo nebo kód.";
  } finally {
    btn.disabled = false;
  }
});

$("logout").addEventListener("click", async () => {
  await api("logout", {}).catch(() => {});
  showLogin();
});

function bars(target, rows, { label, todayKey } = {}) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  target.replaceChildren(
    ...rows.map((r) =>
      el("div", { class: `bar ${todayKey && r.k === todayKey ? "today" : ""}`, title: `${r.k}: ${r.n}` },
        el("i", { style: `height:${Math.max(2, (r.n / max) * 100)}%` }),
        el("em", {}, label ? label(r.k) : r.k),
      ),
    ),
  );
}

function hbars(target, rows, name = (k) => k) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  target.replaceChildren(
    ...(rows.length ? rows : [{ k: "–", n: 0 }]).map((r) =>
      el("li", {}, el("span", {}, name(r.k)), el("span", { class: "track" }, el("i", { style: `width:${(r.n / max) * 100}%` })), el("b", {}, r.n)),
    ),
  );
}

let users = [];
let sort = { key: "last_seen", dir: -1 };

function renderUsers() {
  const q = $("search").value.trim().toLowerCase();
  const list = users
    .filter((u) => !q || [u.name, u.parent ? "rodič" : u.class, u.email, u.app_version, PLATFORM[u.platform ?? "?"]].some((v) => v && String(v).toLowerCase().includes(q)))
    .sort((a, b) => {
      const x = a[sort.key] ?? "", y = b[sort.key] ?? "";
      return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "cs")) * sort.dir;
    });
  $("user-count").textContent = q ? `${list.length} z ${users.length}` : `${users.length}`;
  document.querySelectorAll("th[data-sort]").forEach((th) => th.classList.toggle("sorted", th.dataset.sort === sort.key));
  $("users").replaceChildren(
    ...list.map((u) =>
      el("tr", { onclick: () => openUser(u.id) },
        el("td", {}, el("span", { class: `dot ${freshness(u.last_seen)}` }), el("span", { class: "name" }, u.name), u.email ? el("span", { class: "mail" }, u.email) : null, el("span", { class: "meta-m" }, [PLATFORM[u.platform ?? "?"] ?? u.platform, u.app_version, u.opens ? `${u.opens}× otevřeno` : null].filter(Boolean).join(" · "))),
        el("td", {}, u.parent ? "rodič" : (u.class ?? "–")),
        el("td", {}, ago(u.last_seen)),
        el("td", { class: "num" }, u.days),
        el("td", { class: "num" }, u.opens),
        el("td", { class: "num" }, u.logins),
        el("td", {}, PLATFORM[u.platform ?? "?"] ?? u.platform),
        el("td", {}, u.app_version ?? "–"),
        el("td", { class: "num" }, u.push ? `${u.push}${u.watching ? " ✓" : ""}` : "–"),
        el("td", {}, fmtDate(u.first_seen)),
      ),
    ),
  );
}

document.querySelectorAll("th[data-sort]").forEach((th) =>
  th.addEventListener("click", () => {
    sort = { key: th.dataset.sort, dir: sort.key === th.dataset.sort ? -sort.dir : th.dataset.sort === "name" || th.dataset.sort === "class" ? 1 : -1 };
    renderUsers();
  }),
);
$("search").addEventListener("input", renderUsers);

async function openUser(id) {
  const { user: u, days } = await api(`users/${encodeURIComponent(id)}`);
  const byDay = new Map(days.map((d) => [d.day, d]));
  const cells = [];
  for (let i = 59; i >= 0; i--) {
    const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(new Date(Date.now() - i * 86400000));
    const d = byDay.get(day);
    const n = d ? d.opens + Object.values(d.screens).reduce((a, b) => a + b, 0) : 0;
    cells.push(el("i", { class: n === 0 ? "" : n < 4 ? "l1" : n < 12 ? "l2" : "l3", title: `${day}: ${d ? `${d.opens}× otevřeno` : "nic"}` }));
  }
  const screens = {};
  for (const d of days) for (const [k, v] of Object.entries(d.screens)) screens[k] = (screens[k] ?? 0) + v;
  const list = el("ul", { class: "hbars" });
  hbars(list, Object.entries(screens).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ k, n })), (k) => SCREEN[k] ?? k);
  const fact = (label, value) => el("div", {}, el("span", {}, label), el("b", {}, value ?? "–"));
  $("detail-body").replaceChildren(
    el("div", { class: "detail" },
      el("h3", {}, u.name),
      el("p", { class: "meta" }, [u.class, u.email].filter(Boolean).join(" · ") || "bez třídy"),
      el("div", { class: "facts" },
        fact("Poprvé", fmtDate(u.first_seen)), fact("Naposledy", ago(u.last_seen)), fact("Přihlášení", `${u.logins}× · ${ago(u.last_login)}`),
        fact("Zařízení", PLATFORM[u.platform ?? "?"]), fact("Verze", u.app_version), fact("Země", u.country),
        fact("Skupiny", u.groups ? JSON.parse(u.groups).join(", ") : null), fact("SIS id", u.id),
      ),
      el("h2", {}, "Aktivita · 60 dní"),
      el("div", { class: "heat" }, cells),
      el("h2", {}, "Obrazovky · 60 dní"),
      list,
    ),
  );
  $("detail").showModal();
}

async function load() {
  try {
    const [o, u] = await Promise.all([api("overview"), api("users")]);
    $("login").hidden = true;
    $("app").hidden = false;
    $("logout").hidden = false;
    const kpi = (label, value, note, hot) => el("div", { class: `kpi ${hot ? "hot" : ""}` }, el("span", {}, label), el("strong", {}, value), note ? el("small", {}, note) : null);
    const pct = (n) => (o.users ? `${Math.round((n / o.users) * 100)} % všech` : "");
    $("kpis").replaceChildren(
      kpi("Uživatelé celkem", o.users, `${o.users - o.parents} studentů · ${o.newPerWeek.at(-1)?.n ?? 0} nových tento týden`),
      kpi("Rodiče", o.parents, `${o.parentsWeek} aktivních za 7 dní`),
      kpi("Dnes aktivní", o.active.day, pct(o.active.day), true),
      kpi("Za 7 dní", o.active.week, pct(o.active.week)),
      kpi("Za 30 dní", o.active.month, pct(o.active.month)),
    );
    const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(new Date());
    const days = [];
    for (let i = 29; i >= 0; i--) {
      const k = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(new Date(Date.now() - i * 86400000));
      days.push({ k, n: o.perDay.find((d) => d.k === k)?.n ?? 0 });
    }
    bars($("chart-days"), days, { label: (k) => (k.endsWith("-01") || k === today || k.slice(8) % 5 === 0 ? `${Number(k.slice(8))}.` : ""), todayKey: today });
    bars($("chart-new"), o.newPerWeek, { label: (k) => `t${Number(k.slice(5))}` });
    hbars($("classes"), o.byClass);
    hbars($("screens"), o.screens.slice(0, 10), (k) => SCREEN[k] ?? k);
    hbars($("platforms"), o.byPlatform, (k) => PLATFORM[k] ?? k);
    hbars($("versions"), o.byVersion.slice(0, 6));
    $("admin-log").replaceChildren(
      ...o.adminLog.map((l) => el("li", { class: l.ok ? "" : "bad" }, `${new Date(l.at).toLocaleString("cs-CZ")} · ${l.ip ?? "?"} · ${l.ok ? "přihlášeno" : "neúspěch"}`)),
    );
    users = u.users;
    renderUsers();
  } catch (err) {
    if (err.status === 401) showLogin();
    else if (err.status === 404) showLogin("Správa není zapnutá (chybí secrets na serveru).");
    else showLogin("Server neodpovídá.");
  }
}

load();
setInterval(() => !$("app").hidden && !$("detail").open && load(), 60000);
