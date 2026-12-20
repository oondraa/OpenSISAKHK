// Run by .github/workflows/watch.yml every 10 minutes during the day and whenever the school timetable
// changes: for each student who switched it on, compares grades, absences and their own timetable (this and
// next week) with the last check and pushes what's new. It reuses the SIS session of the last check and logs in
// only when SIS has expired it. Runs here, not in the Worker: the free Worker has 10 ms CPU and 50 subrequests.
//
// Env: API_URL, INGEST_TOKEN, VAPID_PUBLIC_KEY, VAPID_PRIVATE_JWK
import { absenceMessage, compare, compareTimetable, gradesMessage, timetableMessage, type Seen } from "../src/shared/watch";
import { parseAbsence, parseGrades, parseTimetable } from "../src/worker/parse";
import { BadCredentials, SessionExpired, childrenOf, get, login, studentAbsencePath, studentMarkPath, timetablePath, type Jar } from "../src/worker/sis";
import type { Absence, Child } from "../src/worker/parse";
import { subjectName } from "../src/shared/subjects";
import { addDays, mondayOf, todayPrague } from "../src/web/time";
import { getInternal, postInternal, sendPush, type PushTarget } from "./action";

const today = todayPrague();
const monday = mondayOf(today);

interface Watcher {
  /** The SIS user id (the app's users are keyed by it), or "p:" + login for a parent's account. */
  userId: string;
  cred: { u: string; p: string };
  /** SIS cookies of the last check, null before the first one. */
  jar: Jar | null;
  /** A parent's account remembers each child apart: { kids: { [SIS id]: Seen } }. */
  seen: Seen | ParentSeen | null;
  subscriptions: PushTarget[];
}
interface ParentSeen {
  kids: Record<string, Seen>;
}

const isParent = (w: Watcher) => w.userId.startsWith("p:");
/** A parent's absence page that doesn't open: grades and the timetable are still checked. */
const NO_ABSENCE: Absence = { subjects: [], total: null, missed: [] };

const { watchers } = await getInternal<{ watchers: Watcher[] }>("/watchers");
const seen: Record<string, Seen | ParentSeen> = {};
const jars: Record<string, Jar> = {};
let logins = 0;
const drop: string[] = [];
const gone: string[] = [];
let checked = 0;
let failed = 0;
let sent = 0;

async function notify(w: Watcher, payload: Parameters<typeof sendPush>[1]) {
  for (const sub of w.subscriptions) {
    const r = await sendPush(sub, payload);
    if (r === "sent") sent++;
    if (r === "gone") gone.push(sub.endpoint);
  }
}

/** Grades, absences and two weeks of timetable. `get` keeps the jar's cookies up to date as SIS renews them. */
async function loadStudent(jar: Jar, userId: string, parent: boolean) {
  const grades = parseGrades((await get(jar, parent ? studentMarkPath(userId) : "/Classification/Student")).html);
  const absence = parent
    ? await get(jar, studentAbsencePath(userId)).then((p) => parseAbsence(p.html)).catch((e) => {
        if (e instanceof SessionExpired) throw e;
        return NO_ABSENCE;
      })
    : parseAbsence((await get(jar, "/Absent/My")).html);
  const days = [];
  for (const week of [monday, addDays(monday, 7)]) days.push(...parseTimetable((await get(jar, timetablePath(userId, week))).html, week));
  return { grades, absence, days };
}

type Data = Awaited<ReturnType<typeof loadStudent>>;

/** Every student the account sees: the student themself, or each of a parent's children. */
async function load(jar: Jar, w: Watcher): Promise<{ kid: Child | null; data: Data }[]> {
  if (!isParent(w)) return [{ kid: null, data: await loadStudent(jar, w.userId, false) }];
  const kids = await childrenOf(jar);
  if (!kids) throw new SessionExpired(); // SIS sent the expired session to the login page
  const out = [];
  for (const kid of kids) out.push({ kid, data: await loadStudent(jar, kid.id, true) });
  return out;
}

/** With the last check's session while SIS still takes it, else after a fresh login. */
async function loadWithSession(w: Watcher) {
  if (w.jar) {
    try {
      return { jar: w.jar, all: await load(w.jar, w) };
    } catch (e) {
      if (!(e instanceof SessionExpired)) throw e;
    }
  }
  const { jar } = await login(w.cred.u, w.cred.p);
  logins++;
  return { jar, all: await load(jar, w) };
}

/** A parent with more children learns whose news it is, and the tap opens that child. */
function forKid<T extends { title: string; url: string }>(msg: T, kid: Child | null, many: boolean): T {
  if (!kid) return msg;
  return { ...msg, title: many ? `${kid.name.split(" ")[0]}: ${msg.title}` : msg.title, url: `${msg.url}&child=${kid.id}` };
}

async function check(w: Watcher) {
  try {
    const { jar, all } = await loadWithSession(w);
    jars[w.userId] = jar;
    const before = w.seen && "kids" in w.seen ? w.seen.kids : null;
    const kids: Record<string, Seen> = {};
    for (const { kid, data: { grades, absence, days } } of all) {
      const last = kid ? (before?.[kid.id] ?? null) : (w.seen as Seen | null);
      const r = await compare(last, grades, absence);
      const t = await compareTimetable(last?.t, days, today);
      const many = all.length > 1;
      // Parents don't know the codes: "MAT" is "Matematika" in what they're sent.
      const changes = kid ? t.changes.map((c) => (c.lesson ? { ...c, lesson: { ...c.lesson, subject: subjectName(c.lesson.subject) } } : c)) : t.changes;
      if (changes.length) await notify(w, forKid(timetableMessage(changes, today), kid, many));
      if (r.grades.length) await notify(w, forKid(gradesMessage(r.grades), kid, many));
      if (r.missed.length) await notify(w, forKid(absenceMessage(r.missed), kid, many));
      const next = { ...r.next, t: t.next };
      if (kid) kids[kid.id] = next;
      else seen[w.userId] = next;
    }
    if (isParent(w)) seen[w.userId] = { kids };
    checked++;
  } catch (e) {
    if (e instanceof BadCredentials) {
      // Password changed in SIS: stop checking until the student logs in to the app again.
      drop.push(w.userId);
      await notify(w, {
        title: "Kontrola známek je vypnutá",
        body: "Heslo do SIS se změnilo. Přihlas se do aplikace znovu a zapni ji v Nastavení.",
        tag: "watch",
        url: "/?tab=settings",
      });
    } else {
      failed++;
      console.warn(`check failed: ${(e as Error).message}`);
    }
  }
}

// A few at a time, to be gentle with SIS.
const queue = [...watchers];
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let w = queue.shift(); w; w = queue.shift()) await check(w);
}));

console.log(`${watchers.length} watchers: ${checked} checked (${logins} logins), ${failed} failed, ${drop.length} dropped, ${sent} notifications`);
await postInternal("/watchers", { seen, jars, drop, gone });
