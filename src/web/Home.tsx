import { MoveCard } from "./Move";
import { createContext, memo, useContext, useState, type ReactNode, type Ref } from "react";
import { api, cache, type CanteenResponse, type GradesResponse, type ProjectsResponse, type TimetableResponse, type UpcomingTests } from "./api";
import { TEST_KINDS } from "../shared/tests";
import { forMe, groupsOf, permanentKey } from "./Tests";
import type { Absence, Day } from "../worker/parse";
import { PERIODS, type Cell } from "../shared/schoolOcr";
import { held, isOnline, roomLabel, startDay } from "./Timetable";
import { DAYS_OFF, dayOff, daysBetween } from "../shared/schoolYear";
import { autoPeriod, roomsKey } from "./Rooms";
import { allRooms, freeRooms } from "./freeRooms";
import type { SchoolWeeks } from "./school";
import { tone } from "./Grades";
import { LIMIT } from "./absencePlan";
import { WEEKDAYS, addDays, inMinutes, minutes, mondayOf, nowMinutesPrague, todayPrague, weekdayIndex } from "./time";
import { useCachedFetch } from "./useFetch";
import { useNow } from "./hooks";
import { AbsenceIcon, CalendarIcon, DoorIcon, DumbbellIcon, GearIcon, TeacherIcon, TestIcon, GradesIcon, ProjectIcon, RouteIcon, PalmIcon, UtensilsIcon, WalletIcon } from "./icons";
import { Chevron } from "./ui";

import { homeOrder, type Part, type Tab } from "./sections";
import { shownSubject } from "./subjectNames";
import { currentChild, parentOf, switchChild } from "./parent";
import { useUi } from "./theme";

const SOON = 3 * 60; // the home card names the next lesson only within 3 hours of it; before that it shows the day
const plural = (n: number, one: string, few: string, many: string) => (n === 1 ? one : n > 1 && n < 5 ? few : many);

/**
 * The launcher: every part of the app is a tile on one full-screen grid, and each tile already answers the
 * question it stands for (what's on now, is the weight room free, the average, the absence), from the last
 * loaded data. Only the timetable is refreshed here; the rest refresh when opened.
 *
 * Memoized: rendering reads every cached glance from localStorage (the free rooms from the whole school week),
 * which on the frame a screen starts growing out of its tile is a dropped frame. It renders again when `refresh`
 * changes (a screen closed, the order changed); App sets `inert` on it directly.
 */
export const Home = memo(function Home({ onOpen, onError, homeRef, compact }: {
  onOpen: (tab: Tab) => void;
  onError: (e: unknown) => boolean;
  homeRef: Ref<HTMLDivElement>;
  refresh: number;
  /** The switcher layout's Přehled: no logo and no list (every section is in the switcher), the day as a time line
   * and only the glances that have something to show, as small charts. */
  compact?: boolean;
}) {
  const now = useNow();
  const today = todayPrague();
  const day = startDay(cache.get<TimetableResponse>(`timetable:${mondayOf(today)}`)?.days);
  const week = useCachedFetch<TimetableResponse>(`timetable:${mondayOf(day)}`, () => api.timetable(mondayOf(day)), onError);
  // Also the class's tests: a quick database read, and the one tile that tells about other people's news.
  useCachedFetch<UpcomingTests>("tests:upcoming", api.upcomingTests, () => true);
  const me = cache.get<{ name: string | null }>("me");
  const ui = useUi();
  const order = homeOrder();

  if (compact)
    return (
      <div className="home home-compact" ref={homeRef}>
        <nav className="overview" aria-label="Přehled">
          <header className="brand-bar">
            <span className="brand-date">{new Date().toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Prague" })}</span>
            <ChildChip />
          </header>
          <MoveCard />
          <TimetableTile day={day} days={week.data?.week === mondayOf(day) ? week.data.days : undefined} now={now} loading={week.loading} onOpen={onOpen} timeline />
          <div className="widgets">
            <GradesGlance onOpen={onOpen} />
            <AbsenceGlance onOpen={onOpen} />
            <LunchGlance onOpen={onOpen} />
            <TestsGlance onOpen={onOpen} />
            <HolidaysGlance onOpen={onOpen} />
          </div>
        </nav>
      </div>
    );

  if (ui === "new")
    // The new look: the timetable card, the first four parts as widgets, the rest (and Settings) as one list.
    return (
      <div className="home" ref={homeRef}>
        <nav className="overview" aria-label="Aplikace">
          <header className="brand-bar">
            <span className="brand-mark" aria-label="openKYBERNA">
              open<b>KYBERNA</b>
            </span>
            <ChildChip />
            <span className="brand-date">{new Date().toLocaleDateString("cs-CZ", { weekday: "short", day: "numeric", month: "numeric", timeZone: "Europe/Prague" })}</span>
          </header>
          <MoveCard />
          <TimetableTile day={day} days={week.data?.week === mondayOf(day) ? week.data.days : undefined} now={now} loading={week.loading} onOpen={onOpen} />
          <div className="widgets">
            {order.slice(0, 4).map((part) => (
              <Mode.Provider key={part} value="widget">
                <PartTile part={part} now={now} onOpen={onOpen} />
              </Mode.Provider>
            ))}
          </div>
          <div className="list home-list">
            {order.slice(4).map((part) => (
              <Mode.Provider key={part} value="row">
                <PartTile part={part} now={now} onOpen={onOpen} />
              </Mode.Provider>
            ))}
            <Mode.Provider value="row">
              <Tile id="settings" label="Nastavení" icon={<GearIcon />} sub={me?.name ?? "Notifikace, Strava, vzhled"} onOpen={onOpen} />
            </Mode.Provider>
          </div>
        </nav>
      </div>
    );

  return (
    <div className="home" ref={homeRef}>
      <nav className="tiles" aria-label="Aplikace">
        <TimetableTile day={day} days={week.data?.week === mondayOf(day) ? week.data.days : undefined} now={now} loading={week.loading} onOpen={onOpen} />
        {order.map((part, i, all) => (
          <Mode.Provider key={part} value={all.length % 2 === 1 && i === all.length - 1 ? "slim" : "tile"}>
            <PartTile part={part} now={now} onOpen={onOpen} />
          </Mode.Provider>
        ))}
        <button className="tile glass tile-settings tile-slim" data-tile="settings" onClick={() => onOpen("settings")}>
          <span className="tile-icon">
            <GearIcon />
          </span>
          <span className="tile-body">
            <span className="tile-label">Nastavení</span>
            <span className="tile-sub">{me?.name ?? "Notifikace, Strava, vzhled"}</span>
          </span>
          <Chevron />
        </button>
      </nav>
    </div>
  );
});

/** How a part shows on the home screen. Original look: tiles in pairs, an odd last one a slim full-width bar like
 * Settings. New look: a widget (big value) or a row of the list under them. "menu": a row of the section switcher
 * (Switcher.tsx), the same glance as its value. */
export const Mode = createContext<"tile" | "slim" | "widget" | "row" | "menu">("tile");
/** The switcher's open section, marked in its menu. */
export const Current = createContext<string | null>(null);

export function Tile({ id, label, icon, value, valueClass, sub, onOpen }: {
  id: Tab;
  label: string;
  icon: ReactNode;
  value?: string;
  valueClass?: string;
  sub?: string;
  onOpen: (tab: Tab) => void;
}) {
  const mode = useContext(Mode);
  const current = useContext(Current);
  if (mode === "menu")
    return (
      <button className={`switch-row ${current === id ? "on" : ""}`} aria-current={current === id ? "page" : undefined} onClick={() => onOpen(id)}>
        {icon}
        <span className="switch-label">{label}</span>
        {value && <span className={`switch-value ${valueClass ?? ""}`}>{value}</span>}
      </button>
    );
  if (mode === "widget")
    return (
      <button className={`tile glass tile-widget tile-${id}`} data-tile={id} onClick={() => onOpen(id)}>
        <span className="widget-head">
          {icon}
          {label}
        </span>
        <span className="tile-body">
          {value && <span className={`tile-value ${valueClass ?? ""}`}>{value}</span>}
          {sub && <span className="tile-sub">{sub}</span>}
        </span>
      </button>
    );
  if (mode === "row")
    return (
      <button className={`row more-row home-row tint-${id}`} data-tile={id} onClick={() => onOpen(id)}>
        <span className="more-icon">{icon}</span>
        <span className="row-main">
          <span className="row-title">{label}</span>
          <span className="row-sub">{[value, sub].filter(Boolean).join(" · ")}</span>
        </span>
        <Chevron />
      </button>
    );
  if (mode === "slim")
    return (
      <button className={`tile glass tile-${id} tile-slim`} data-tile={id} onClick={() => onOpen(id)}>
        <span className="tile-icon">{icon}</span>
        <span className="tile-body">
          <span className="tile-label">{label}</span>
          <span className="tile-sub">{[value, sub].filter(Boolean).join(" · ")}</span>
        </span>
        <Chevron />
      </button>
    );
  return (
    <button className={`tile glass tile-${id}`} data-tile={id} onClick={() => onOpen(id)}>
      <span className="tile-icon">{icon}</span>
      <span className="tile-body">
        {value && <span className={`tile-value ${valueClass ?? ""}`}>{value}</span>}
        <span className="tile-label">{label}</span>
        {sub && <span className="tile-sub">{sub}</span>}
      </span>
    </button>
  );
}

/** The switcher's timetable row: the lesson on now (or next today), from the last loaded week. */
export function TimetableRow({ now, onOpen }: { now: number; onOpen: (tab: Tab) => void }) {
  const today = todayPrague();
  const days = cache.get<TimetableResponse>(`timetable:${mondayOf(today)}`)?.days;
  const lessons = dayOff(today) ? [] : held(days?.find((d) => d.date === today)?.lessons ?? []);
  const l = lessons.find((x) => minutes(x.start) <= now && now < minutes(x.end)) ?? lessons.find((x) => minutes(x.start) > now);
  return <Tile id="timetable" label="Rozvrh" icon={<CalendarIcon />} value={l ? `${shownSubject(l.subject)} · ${roomLabel(l)}` : undefined} onOpen={onOpen} />;
}

/** The tiles under the timetable, in the order picked in Settings. */
export function PartTile({ part, now, onOpen }: { part: Part; now: number; onOpen: (tab: Tab) => void }) {
  if (part === "gym") return <GymTile now={now} onOpen={onOpen} />;
  if (part === "rooms") return <RoomsTile now={now} onOpen={onOpen} />;
  if (part === "teachers") return <Tile id="teachers" label="Učitelé" icon={<TeacherIcon />} sub="Kdo kde učí" onOpen={onOpen} />;
  if (part === "trips") return <Tile id="trips" label="SideQuesty" icon={<RouteIcon />} sub="Stihneš to?" onOpen={onOpen} />;
  if (part === "grades") return <GradesTile onOpen={onOpen} />;
  if (part === "tests") return <TestsTile onOpen={onOpen} />;
  if (part === "absence") return <AbsenceTile onOpen={onOpen} />;
  if (part === "projects") return <ProjectsTile onOpen={onOpen} />;
  if (part === "holidays") return <HolidaysTile onOpen={onOpen} />;
  if (part === "lunch") return <LunchTile onOpen={onOpen} />;
  // No amounts on the home screen: whoever glances at the phone doesn't see what's owed.
  if (part === "finance") return <Tile id="finance" label="Finance" icon={<WalletIcon />} sub="Školné a fond" onOpen={onOpen} />;
  return null;
}

/** The next meal ordered in Strava: today's until lunch is over, then the next day's. */
function LunchTile({ onOpen }: { onOpen: (tab: Tab) => void }) {
  const data = cache.get<CanteenResponse>("canteen");
  const today = todayPrague();
  const late = nowMinutesPrague() >= 14 * 60;
  const day = data?.days.find((d) => (d.date > today || (d.date === today && !late)) && !d.closed);
  const meal = day?.meals.find((m) => m.ordered);
  const when = !day ? "" : day.date === today ? "Dnes" : day.date === addDays(today, 1) ? "Zítra" : WEEKDAYS[weekdayIndex(day.date)];
  return (
    <Tile
      id="lunch"
      label="Obědy"
      icon={<UtensilsIcon />}
      value={meal?.number ? String(meal.number) : day && !meal ? "Nic" : undefined}
      sub={!data?.connected ? "Objednávky ze Stravy" : meal ? `${when} · ${meal.name}` : day ? `${when} nemáš objednáno` : "Jídelníček"}
      onOpen={onOpen}
    />
  );
}

function TimetableTile({ day, days, now, loading, onOpen, timeline }: {
  day: string;
  days?: TimetableResponse["days"];
  now: number;
  loading: boolean;
  onOpen: (tab: Tab) => void;
  /** the day as a time line under the lesson (Přehled of the switcher layout) */
  timeline?: boolean;
}) {
  const today = todayPrague();
  const ui = useUi();
  // A day off by the school's calendar has no lessons, whatever SIS still lists for it.
  const off = dayOff(day);
  const lessons = off ? [] : held(days?.find((d) => d.date === day)?.lessons ?? []);
  const live = day === today;
  const current = live ? lessons.find((l) => minutes(l.start) <= now && now < minutes(l.end)) : undefined;
  const next = lessons.find((l) => !live || minutes(l.start) > now);
  const dayName = day === addDays(today, 1) ? "Zítra" : WEEKDAYS[weekdayIndex(day)];

  let eyebrow = "";
  let title = "Rozvrh";
  let room = "";
  let meta = loading ? "Načítám…" : "Otevři rozvrh";
  let progress: number | null = null;
  // Another day, or more than 3 hours before the next lesson: the day's timetable, not one lesson.
  const overview = lessons.length > 0 && !current && (!live || !next || minutes(next.start) - now > SOON);
  if ((days || off) && !lessons.length) {
    eyebrow = live ? "Dnes" : dayName;
    title = off ? off.name : "Volno";
    meta = off ? (off.kind === "svatek" ? "Státní svátek" : "Prázdniny") : "Žádná hodina";
  } else if (overview) {
    eyebrow = live ? "Dnes" : dayName;
    const start = lessons.reduce((a, l) => (minutes(l.start) < minutes(a.start) ? l : a)).start;
    const end = lessons.reduce((a, l) => (minutes(l.end) > minutes(a.end) ? l : a)).end;
    title = `${start}–${end}`;
    meta = `${lessons.length} ${plural(lessons.length, "hodina", "hodiny", "hodin")}`;
  } else if (current) {
    eyebrow = `Teď · končí ${inMinutes(minutes(current.end) - now)}`;
    title = shownSubject(current.subject);
    room = roomLabel(current);
    meta = next ? `Pak ${shownSubject(next.subject)} · ${roomLabel(next)}` : "Poslední hodina";
    progress = (now - minutes(current.start)) / (minutes(current.end) - minutes(current.start));
  } else if (next && live) {
    eyebrow = `Další · ${inMinutes(minutes(next.start) - now)}`;
    title = shownSubject(next.subject);
    room = roomLabel(next);
    meta = `${next.start}–${next.end} · ${next.teacher}`;
  }

  if (timeline && lessons.length > 0 && (overview || !live))
    // Switcher Přehled, a day still ahead: its first lesson big, the whole day as a time line under it.
    return (
      <button className="tile glass tile-timetable" data-tile="timetable" onClick={() => onOpen("timetable")}>
        <span className="tile-top">
          <span className="tile-eyebrow">{eyebrow}</span>
        </span>
        <span className="tile-body">
          <span className="hero-main">
            <span className="hero-subject hero-span">{title}</span>
          </span>
          <span className="tile-sub">{meta} · začíná {shownSubject(lessons[0].subject)} v {roomLabel(lessons[0])}</span>
          <DayLine lessons={lessons} now={now} live={live} />
        </span>
      </button>
    );

  if (ui === "new" && overview)
    // New look: the whole day as a short timetable, with no lesson singled out yet.
    return (
      <button className="tile glass tile-timetable tile-day" data-tile="timetable" onClick={() => onOpen("timetable")}>
        <span className="day-head">
          <span className="dh-name">{eyebrow}</span>
          <span className="day-span">
            {title} · {meta}
          </span>
        </span>
        <span className="day-list">
          {lessons.map((l) => (
            <span key={l.start} className="day-row">
              <span className="day-time">{l.start}</span>
              <span className="day-subject">{shownSubject(l.subject)}</span>
              <span className={`day-room ${isOnline(l) ? "online" : ""}`}>{roomLabel(l)}</span>
            </span>
          ))}
        </span>
      </button>
    );

  return (
    <button className="tile glass tile-timetable" data-tile="timetable" onClick={() => onOpen("timetable")}>
      <span className="tile-top">
        <span className="tile-icon">
          <CalendarIcon />
        </span>
        <span className="tile-label">Rozvrh</span>
        {eyebrow && <span className="tile-eyebrow">{eyebrow}</span>}
      </span>
      <span className="tile-body">
        <span className="hero-main">
          <span className={`hero-subject ${overview ? "hero-span" : ""}`}>{title}</span>
          {room && <span className="hero-room">{room}</span>}
        </span>
        <span className="tile-sub">{meta}</span>
        {timeline && lessons.length > 0 ? (
          <DayLine lessons={lessons} now={now} live={live} />
        ) : ui === "new" && live && lessons.length > 0 ? (
          // New look: the whole day as one segment per lesson, filled as it passes.
          <span className="hero-segments" aria-hidden="true">
            {lessons.map((l) => (
              <span key={l.start} className={minutes(l.start) <= now && now < minutes(l.end) ? "now" : ""}>
                <span style={{ transform: `scaleX(${Math.min(1, Math.max(0, (now - minutes(l.start)) / (minutes(l.end) - minutes(l.start))))})` }} />
              </span>
            ))}
          </span>
        ) : (
          progress !== null && (
            <span className="hero-progress" aria-hidden="true">
              <span style={{ transform: `scaleX(${progress})` }} />
            </span>
          )
        )}
      </span>
    </button>
  );
}

/** Weight room right now, from the last OCR of today's school timetable (the Gym screen keeps it fresh). */
function GymTile({ now, onOpen }: { now: number; onOpen: (tab: Tab) => void }) {
  const today = todayPrague();
  const week = cache.get<{ weeks: { start: string; end: string; week: number }[] }>("school-weeks")?.weeks.find((w) => w.start <= today && today <= w.end);
  const wd = weekdayIndex(today);
  const cells = week && wd < 5 ? cache.get<Cell[]>(`gym:${["PO", "UT", "ST", "CT", "PA"][wd]}${week.week}:${today}`) : null;
  let value: string | undefined;
  let cls = "";
  let sub = "Kdy je volno";
  if (cells) {
    const p = PERIODS.findIndex(([s, e]) => minutes(s) <= now && now < minutes(e));
    const lastEnd = minutes(PERIODS[Math.max(8, ...cells.map((c) => c.period))][1]);
    const busy = p >= 0 ? cells.filter((c) => c.period === p) : [];
    if (now >= lastEnd) {
      value = "Volno";
      cls = "free";
      sub = "Do konce dne";
    } else if (busy.length) {
      value = "Obsazeno";
      cls = "busy";
      sub = `${busy.map((c) => c.cls).join(", ")} · do ${PERIODS[p][1]}`;
    } else {
      value = "Volno";
      cls = "free";
      sub = "Právě teď";
    }
  }
  return <Tile id="gym" label="Posilovna" icon={<DumbbellIcon />} value={value} valueClass={cls} sub={sub} onOpen={onOpen} />;
}

/** How many classrooms are free in the period on now (or next), from the last read of this week's school timetable. */
function RoomsTile({ now, onOpen }: { now: number; onOpen: (tab: Tab) => void }) {
  const today = todayPrague();
  const key = roomsKey(cache.get<SchoolWeeks>("school-weeks"), today);
  const week = key ? cache.get<Cell[][]>(key) : null;
  const day = week?.[weekdayIndex(today)];
  let value: string | undefined;
  let sub = "Kde je volno";
  if (week && day?.length) {
    const p = autoPeriod(day, true, now);
    const [start, end] = PERIODS[p];
    if (now < minutes(end)) {
      const n = freeRooms(allRooms(week), day, p).length;
      value = `${n} ${plural(n, "volná", "volné", "volných")}`;
      sub = minutes(start) <= now ? "Právě teď" : `Od ${start}`;
    }
  }
  return <Tile id="rooms" label="Volné učebny" icon={<DoorIcon />} value={value} valueClass="free" sub={sub} onOpen={onOpen} />;
}

/** The class's next test, and how many there are this coming week. */
function TestsTile({ onOpen }: { onOpen: (tab: Tab) => void }) {
  const today = todayPrague();
  const groups = groupsOf(cache.get<Day[][]>(permanentKey(mondayOf(today))));
  const tests = (cache.get<UpcomingTests>("tests:upcoming")?.tests ?? [])
    .filter((t) => !t.hidden && t.date >= today && forMe(t, groups))
    .sort((a, b) => a.date.localeCompare(b.date) || minutes(a.start) - minutes(b.start));
  const week = tests.filter((t) => t.date <= addDays(today, 6)).length;
  const next = tests[0];
  const when = next && (next.date === today ? "dnes" : next.date === addDays(today, 1) ? "zítra" : WEEKDAYS[weekdayIndex(next.date)].toLowerCase());
  return (
    <Tile
      id="tests"
      label="Testy"
      icon={<TestIcon />}
      value={week ? String(week) : undefined}
      sub={next ? `${TEST_KINDS[next.kind]} ${next.subject} ${when}` : "Co nás ve třídě čeká"}
      onOpen={onOpen}
    />
  );
}

function GradesTile({ onOpen }: { onOpen: (tab: Tab) => void }) {
  const subjects = cache.get<GradesResponse>("grades")?.subjects ?? [];
  const avgs = subjects.map((s) => s.average).filter((a): a is number => a !== null);
  const overall = avgs.length ? avgs.reduce((a, b) => a + b, 0) / avgs.length : null;
  const count = subjects.reduce((n, s) => n + s.grades.length, 0);
  return (
    <Tile
      id="grades"
      label="Známky"
      icon={<GradesIcon />}
      value={overall !== null ? overall.toFixed(2).replace(".", ",") : undefined}
      valueClass={tone(overall)}
      sub={overall !== null ? `Průměr · ${count} ${plural(count, "známka", "známky", "známek")}` : "Průměr a nové známky"}
      onOpen={onOpen}
    />
  );
}

function AbsenceTile({ onOpen }: { onOpen: (tab: Tab) => void }) {
  const data = cache.get<Absence>("absence");
  const over = (data?.subjects ?? []).filter((s) => s.percent >= LIMIT).map((s) => s.subject);
  const total = data?.total;
  const level = !total ? "" : over.length ? "high" : total.percent >= LIMIT - 10 ? "mid" : "low";
  return (
    <Tile
      id="absence"
      label="Absence"
      icon={<AbsenceIcon />}
      value={total ? `${total.percent.toLocaleString("cs-CZ")} %` : undefined}
      valueClass={`absence-${level}`}
      sub={over.length ? `Přes ${LIMIT} %: ${over.join(", ")}` : total ? `${total.missed} ${plural(total.missed, "hodina", "hodiny", "hodin")} celkem` : "Hranice 30 %"}
      onOpen={onOpen}
    />
  );
}

/** Days to the next holiday (or which one is on now), by the school's calendar. */
function HolidaysTile({ onOpen }: { onOpen: (tab: Tab) => void }) {
  const today = todayPrague();
  const now = dayOff(today);
  const next = DAYS_OFF.find((d) => d.from > today);
  const n = next ? daysBetween(today, next.from) : 0;
  return (
    <Tile
      id="holidays"
      label="Prázdniny"
      icon={<PalmIcon />}
      value={now ? undefined : next ? String(n) : undefined}
      sub={now ? `Teď: ${now.name}` : next ? `${n === 1 ? "den" : n < 5 ? "dny" : "dní"} do: ${next.name}` : "Školní rok"}
      onOpen={onOpen}
    />
  );
}

/** The approved project of the newest election (or the first choice while it waits), from the last load. */
function ProjectsTile({ onOpen }: { onOpen: (tab: Tab) => void }) {
  const data = cache.get<ProjectsResponse>("projects:latest");
  const mine = data?.mine.find((c) => c.approved) ?? data?.mine[0];
  return (
    <Tile
      id="projects"
      label="Projekty"
      icon={<ProjectIcon />}
      value={mine?.number}
      sub={mine?.name ?? "Projektové dny"}
      onOpen={onOpen}
    />
  );
}

/** A parent's account: whose timetable and grades these are, and (with more children) a switch to another. */
function ChildChip() {
  const p = parentOf();
  const kid = currentChild();
  const [busy, setBusy] = useState(false);
  if (!p || !kid) return null;
  const many = p.children.length > 1;
  return (
    <span className={`child-chip ${many ? "many" : ""} ${busy ? "busy" : ""}`}>
      <span className="child-dot" aria-hidden="true">{kid.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>
      <span className="child-name">{kid.first}</span>
      {many && (
        <>
          <Chevron dir="down" />
          <select
            aria-label="Vybrat dítě"
            value={kid.id}
            disabled={busy}
            onChange={(e) => {
              setBusy(true);
              switchChild(e.target.value).catch(() => setBusy(false));
            }}
          >
            {p.children.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        </>
      )}
    </span>
  );
}

/** The day as a time line: one block per lesson, a gap where there's a break, the passing lesson filling up. */
function DayLine({ lessons, now, live }: { lessons: { start: string; end: string; subject: string }[]; now: number; live: boolean }) {
  return (
    <span className="day-line-wrap" aria-hidden="true">
      <span className="day-line">
        {lessons.map((l, i) => {
          const s = minutes(l.start);
          const e = minutes(l.end);
          const state = !live ? "" : e <= now ? "past" : s <= now ? "now" : "";
          const gap = i > 0 && s - minutes(lessons[i - 1].end) > 15;
          return (
            <span key={l.start} className="dl-cell">
              {gap && <span className="dl-gap" />}
              <span className={`dl-block ${state}`}>
                {state === "now" && <span className="dl-fill" style={{ transform: `scaleX(${Math.min(1, (now - s) / (e - s))})` }} />}
                <span className="dl-name">{l.subject}</span>
              </span>
            </span>
          );
        })}
      </span>
      <span className="day-axis">
        <span>{lessons[0].start}</span>
        <span>{lessons[lessons.length - 1].end}</span>
      </span>
    </span>
  );
}

function Glance({ id, label, icon, children, onOpen }: { id: Tab; label: string; icon: ReactNode; children: ReactNode; onOpen: (tab: Tab) => void }) {
  return (
    <button className={`tile glass tile-widget glance tile-${id}`} data-tile={id} onClick={() => onOpen(id)}>
      <span className="widget-head">
        {icon}
        {label}
      </span>
      {children}
    </button>
  );
}

/** The average and one bar per subject (taller = better), each in its grade's colour. */
function GradesGlance({ onOpen }: { onOpen: (tab: Tab) => void }) {
  const subjects = (cache.get<GradesResponse>("grades")?.subjects ?? []).filter((s) => s.average !== null);
  if (!subjects.length) return null;
  const avgs = subjects.map((s) => s.average!);
  const overall = avgs.reduce((a, b) => a + b, 0) / avgs.length;
  return (
    <Glance id="grades" label="Známky" icon={<GradesIcon />} onOpen={onOpen}>
      <span className="glance-row">
        <span className={`tile-value ${tone(overall)}`}>{overall.toFixed(2).replace(".", ",")}</span>
        <span className="glance-bars">
          {subjects.slice(0, 8).map((s) => (
            <span key={s.name} className={tone(s.average)} style={{ height: `${Math.max(12, ((5 - s.average!) / 4) * 100)}%` }} />
          ))}
        </span>
      </span>
    </Glance>
  );
}

/** Absence as a ring filling towards the limit. */
function AbsenceGlance({ onOpen }: { onOpen: (tab: Tab) => void }) {
  const total = cache.get<Absence>("absence")?.total;
  if (!total) return null;
  const over = (cache.get<Absence>("absence")?.subjects ?? []).some((s) => s.percent >= LIMIT);
  const level = over ? "high" : total.percent >= LIMIT - 10 ? "mid" : "low";
  return (
    <Glance id="absence" label="Absence" icon={<AbsenceIcon />} onOpen={onOpen}>
      <span className="glance-row">
        <span className="tile-sub">z {LIMIT} %</span>
        <span className={`glance-ring absence-${level}`} style={{ ["--p" as string]: `${Math.min(100, (total.percent / LIMIT) * 100)}%` }}>
          <span>{Math.round(total.percent)} %</span>
        </span>
      </span>
    </Glance>
  );
}

/** Today's (or the next day's) ordered meal. */
function LunchGlance({ onOpen }: { onOpen: (tab: Tab) => void }) {
  const data = cache.get<CanteenResponse>("canteen");
  if (!data?.connected) return null;
  const today = todayPrague();
  const late = nowMinutesPrague() >= 14 * 60;
  const day = data.days.find((d) => (d.date > today || (d.date === today && !late)) && !d.closed);
  if (!day) return null;
  const meal = day.meals.find((m) => m.ordered);
  const when = day.date === today ? "dnes" : day.date === addDays(today, 1) ? "zítra" : WEEKDAYS[weekdayIndex(day.date)].toLowerCase();
  return (
    <Glance id="lunch" label={`Oběd ${when}`} icon={<UtensilsIcon />} onOpen={onOpen}>
      <span className="tile-body">
        <span className={`tile-value ${meal ? "" : "busy"}`}>{meal ? (meal.number ? `č. ${meal.number}` : "Máš") : "Nic"}</span>
        <span className="tile-sub">{meal ? meal.name : "Nemáš objednáno"}</span>
      </span>
    </Glance>
  );
}

/** Tests of the coming week, only when there are any. */
function TestsGlance({ onOpen }: { onOpen: (tab: Tab) => void }) {
  const today = todayPrague();
  const groups = groupsOf(cache.get<Day[][]>(permanentKey(mondayOf(today))));
  const tests = (cache.get<UpcomingTests>("tests:upcoming")?.tests ?? [])
    .filter((t) => !t.hidden && t.date >= today && t.date <= addDays(today, 6) && forMe(t, groups))
    .sort((a, b) => a.date.localeCompare(b.date) || minutes(a.start) - minutes(b.start));
  if (!tests.length) return null;
  const next = tests[0];
  const when = next.date === today ? "dnes" : next.date === addDays(today, 1) ? "zítra" : WEEKDAYS[weekdayIndex(next.date)].toLowerCase();
  return (
    <Glance id="tests" label="Testy" icon={<TestIcon />} onOpen={onOpen}>
      <span className="tile-body">
        <span className="tile-value">{tests.length}</span>
        <span className="tile-sub">{`${TEST_KINDS[next.kind]} ${next.subject} ${when}`}</span>
      </span>
    </Glance>
  );
}

/** Days to the next holiday, and a bar of how much of the stretch since the last one is behind. */
function HolidaysGlance({ onOpen }: { onOpen: (tab: Tab) => void }) {
  const today = todayPrague();
  const on = dayOff(today);
  const i = DAYS_OFF.findIndex((d) => d.from > today);
  const next = DAYS_OFF[i];
  if (!on && !next) return null;
  if (on)
    return (
      <Glance id="holidays" label="Prázdniny" icon={<PalmIcon />} onOpen={onOpen}>
        <span className="tile-body">
          <span className="tile-value glance-small">Teď volno</span>
          <span className="tile-sub">{on.name}</span>
        </span>
      </Glance>
    );
  const n = daysBetween(today, next.from);
  const since = i > 0 ? addDays(DAYS_OFF[i - 1].to, 1) : addDays(next.from, -60);
  const span = Math.max(1, daysBetween(since, next.from));
  return (
    <Glance id="holidays" label="Prázdniny" icon={<PalmIcon />} onOpen={onOpen}>
      <span className="tile-body">
        <span className="tile-value">{n} {n === 1 ? "den" : n < 5 ? "dny" : "dní"}</span>
        <span className="glance-track">
          <span style={{ transform: `scaleX(${Math.min(1, Math.max(0, 1 - n / span))})` }} />
        </span>
      </span>
    </Glance>
  );
}
