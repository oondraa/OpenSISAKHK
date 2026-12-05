// Kámoši notifications, run by .github/workflows/watch.yml right after scripts/watch.ts. Students who switched on the
// bell for another school's class get a push when that class's timetable changes (a lesson drops, moves or is added),
// with when the class now ends.
//
// Cheap on purpose: OpenŠtudent's timetables only change when its own pipeline runs (a few times a day), and its
// /api/public/versions says per school when that happened. So every run fetches just that one small file, and a
// class's timetable only when its school's hash moved. The hash is whole-school, so the diff below filters out
// changes to other classes.
//
// Env: API_URL, INGEST_TOKEN, VAPID_PUBLIC_KEY, VAPID_PRIVATE_JWK, OPENSTUDENT_URL (optional)
import { compareTimetable, friendMessage, type Seen } from "../src/shared/watch";
import { parseTimetable, type FriendDay } from "../src/worker/friends";
import type { Day } from "../src/worker/parse";
import { addDays, mondayOf, todayPrague } from "../src/web/time";
import { getInternal, postInternal, sendPush, type PushTarget } from "./action";

const BASE = (process.env.OPENSTUDENT_URL || "https://openstudent.opensisakhk.workers.dev").replace(/\/$/, "");
const UA = "OpenSISAKHK/1.x (+github.com/oondraa/OpenSISAKHK)";
const today = todayPrague();
const monday = mondayOf(today);

interface FollowedClass {
  school: string;
  cls: string;
  groups: string;
  seen: Seen["t"] | null;
  targets: (PushTarget & { label: string })[];
}

async function json(path: string): Promise<unknown> {
  const res = await fetch(BASE + path, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok && res.status !== 404) throw new Error(`${path.split("?")[0].split("/").slice(0, 4).join("/")}: ${res.status}`);
  return res.json();
}

/** This and next week of one class. Throws when OpenŠtudent doesn't answer, so the old memory stays. */
async function twoWeeks(c: FollowedClass): Promise<Day[]> {
  const days: FriendDay[] = [];
  for (const week of [monday, addDays(monday, 7)]) {
    const qs = new URLSearchParams({ week });
    if (c.groups) qs.set("groups", c.groups);
    const raw = await json(`/api/public/timetable/${encodeURIComponent(c.school)}/${encodeURIComponent(c.cls)}?${qs}`);
    const tt = parseTimetable(raw, { week, school: c.school, cls: c.cls });
    // A week that isn't published yet answers with the nearest one: keep only the days of the week asked for.
    days.push(...tt.days.filter((d) => d.date >= week && d.date < addDays(week, 7)));
  }
  return days as Day[];
}

const { classes, versions } = await getInternal<{ classes: FollowedClass[]; versions: Record<string, string> }>("/friends");
if (!classes.length) {
  console.log("0 followed classes");
  process.exit(0);
}

const current = ((await json("/api/public/versions")) as { schools?: Record<string, { hash?: string }> }).schools ?? {};
const seen: { school: string; cls: string; groups: string; seen: Seen["t"] }[] = [];
const doneVersions: Record<string, string> = {};
const failedSchools = new Set<string>();
const gone: string[] = [];
let fetched = 0;
let sent = 0;

for (const c of classes) {
  const hash = current[c.school]?.hash;
  // Unchanged school and already seen: nothing to do. A new week coming into view is picked up on the next change.
  if (c.seen && hash && versions[c.school] === hash) continue;
  try {
    const days = await twoWeeks(c);
    fetched++;
    const t = await compareTimetable(c.seen ?? undefined, days, today);
    seen.push({ school: c.school, cls: c.cls, groups: c.groups, seen: t.next });
    if (!t.changes.length) continue;
    for (const target of c.targets) {
      const r = await sendPush(target, friendMessage(target.label, t.changes, days, today));
      if (r === "sent") sent++;
      if (r === "gone") gone.push(target.endpoint);
    }
  } catch (e) {
    failedSchools.add(c.school);
    console.warn(`class check failed: ${(e as Error).message}`);
  }
}

// A school's hash is remembered only when all its classes went through, so a failed one is tried again next run.
for (const [school, v] of Object.entries(current)) if (v.hash && !failedSchools.has(school) && classes.some((c) => c.school === school)) doneVersions[school] = v.hash;

console.log(`${classes.length} followed classes: ${fetched} fetched, ${failedSchools.size} schools failed, ${sent} notifications, ${new Set(gone).size} gone subscriptions`);
await postInternal("/friends", { seen, versions: doneVersions, gone: [...new Set(gone)] });
