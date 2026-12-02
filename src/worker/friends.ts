import type { Day, Lesson } from "./parse";
import { upstream } from "./upstream";

// Rozvrhy kámošů: a read-only window on another Hradec school's class timetable, for friends and siblings. The data
// is OpenŠtudent's (a sibling project) public API; this module is only a cached proxy in front of it, with the same
// manners as menza.ts. OpenŠtudent sets `cache-control: public, max-age=600` on these, so the Worker keeps each
// answer that long: OpenŠtudent sees a handful of requests however many students open the screen. Logged-in students
// only (the route sits behind the auth guard), so it isn't an open proxy of someone else's API.
//
// The lesson/day shape is identical to our own SIS one (OpenŠtudent copied it on purpose), so the timetable renders
// with the same code. Never throws: a failure just leaves the screen empty, like a school that publishes nothing.

const TTL = 600;
const FAIL_TTL = 120;
const UA = "OpenSISAKHK/1.x (+github.com/oondraa/OpenSISAKHK)";

/** One school from OpenŠtudent's `/api/schools`, trimmed to what the picker and timetable need. */
export interface FriendSchool {
  id: string;
  /** Short name for the app ("ZŠ Sever"); falls back to the full name. */
  nick: string;
  name: string;
  /** "ZŠ" | "SŠ" (kept loose: it's only a label). */
  level: string;
  /** Logo URL on OpenŠtudent, or null (then the app shows initials). */
  logo: string | null;
  classes: string[];
}

/** Same as our SIS lesson, plus the full subject name OpenŠtudent publishes for some schools. */
export type FriendLesson = Lesson & { subjectName?: string };
export interface FriendDay extends Omit<Day, "lessons"> {
  lessons: FriendLesson[];
}

export interface FriendTimetable {
  week: string;
  school: string;
  class: string;
  days: FriendDay[];
  fetched?: string;
  /** Mondays (YYYY-MM-DD) for which data exists, sorted: for the week pager. */
  weeks: string[];
  /** "bad_school" | "bad_class" | "no_data" when OpenŠtudent couldn't answer. */
  error?: string;
}

const str = (v: unknown) => (typeof v === "string" ? v : "");
const strOrNull = (v: unknown) => (typeof v === "string" ? v : null);
const strArr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

const trimBase = (base: string) => base.replace(/\/+$/, "");

/** GETs JSON from OpenŠtudent through the edge cache. Returns null on any failure; a 404 body is kept (it's an answer). */
async function cachedJson(base: string, path: string): Promise<unknown> {
  const url = trimBase(base) + path;
  const cache = (caches as unknown as { default: Cache }).default;
  const key = `https://friends.opensisakhk.internal/${encodeURIComponent(url)}`;
  const hit = await cache.match(key);
  let body: string;
  if (hit) body = await hit.text();
  else {
    try {
      const res = await upstream(url, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(8000) });
      // 404 carries a real answer here (bad_school / bad_class), so keep its body too.
      body = res.ok || res.status === 404 ? await res.text() : "";
    } catch {
      body = "";
    }
    const ttl = body ? TTL : FAIL_TTL;
    await cache.put(key, new Response(body || "null", { headers: { "content-type": "application/json", "cache-control": `max-age=${ttl}` } }));
  }
  try {
    return JSON.parse(body || "null");
  } catch {
    return null;
  }
}

// The parsers below map OpenŠtudent's answers to our types. They're pure (no fetch) so they can be tested against a
// recorded shape, the way menza.ts is; the fetchers just run them on what the edge cache holds.

/** `/api/schools` → the schools whose class timetable can actually be shown. */
export function parseSchools(raw: unknown): FriendSchool[] {
  const list = raw && typeof raw === "object" ? (raw as { schools?: unknown }).schools : null;
  if (!Array.isArray(list)) return [];
  return list
    .filter((s): s is Record<string, unknown> => !!s && typeof s === "object")
    // `supported: false` means the school doesn't publish a timetable the app can read.
    .filter((s) => s.supported !== false)
    .map((s) => ({
      id: str(s.id),
      nick: str(s.nick) || str(s.name),
      name: str(s.name),
      level: str(s.level),
      logo: strOrNull(s.logo),
      classes: strArr(s.classes),
    }))
    .filter((s) => s.id && s.classes.length > 0);
}

/** `/api/schools/:id/groups` → the groups used in a class. */
export function parseGroups(raw: unknown): string[] {
  const groups = raw && typeof raw === "object" ? (raw as { groups?: unknown }).groups : null;
  return strArr(groups);
}

/** `/api/public/timetable/...` → one class's week. `fallback` fills week/school/class when the answer omits them. */
export function parseTimetable(raw: unknown, fallback: { week: string; school: string; cls: string }): FriendTimetable {
  const empty: FriendTimetable = { week: fallback.week, school: fallback.school, class: fallback.cls, days: [], weeks: [], error: "no_data" };
  if (!raw || typeof raw !== "object") return empty;
  const r = raw as Record<string, unknown>;
  return {
    week: str(r.week) || fallback.week,
    school: str(r.school) || fallback.school,
    class: str(r.class) || fallback.cls,
    days: Array.isArray(r.days) ? (r.days as FriendDay[]) : [],
    fetched: typeof r.fetched === "string" ? r.fetched : undefined,
    weeks: strArr(r.weeks),
    error: typeof r.error === "string" ? r.error : undefined,
  };
}

/** The schools whose class timetable can actually be shown. Empty when OpenŠtudent isn't configured or is down. */
export async function fetchFriendSchools(base: string | undefined): Promise<FriendSchool[]> {
  if (!base) return [];
  return parseSchools(await cachedJson(base, "/api/schools"));
}

/** The groups used in a class, for the optional "jen moje skupiny" filter. */
export async function fetchFriendGroups(base: string | undefined, school: string, cls: string): Promise<string[]> {
  if (!base || !school || !cls) return [];
  return parseGroups(await cachedJson(base, `/api/schools/${encodeURIComponent(school)}/groups?class=${encodeURIComponent(cls)}`));
}

/** One class's week. `error` is set (and `days` empty) when OpenŠtudent couldn't answer. */
export async function fetchFriendTimetable(
  base: string | undefined,
  school: string,
  cls: string,
  week?: string,
  groups?: string,
): Promise<FriendTimetable> {
  const fallback = { week: week ?? "", school, cls };
  if (!base) return { ...parseTimetable(null, fallback) };
  const qs = new URLSearchParams();
  if (week) qs.set("week", week);
  if (groups) qs.set("groups", groups);
  const q = qs.toString();
  const raw = await cachedJson(base, `/api/public/timetable/${encodeURIComponent(school)}/${encodeURIComponent(cls)}${q ? `?${q}` : ""}`);
  return parseTimetable(raw, fallback);
}
