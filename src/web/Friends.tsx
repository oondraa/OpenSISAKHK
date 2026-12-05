import { useMemo, useState } from "react";
import { api, cache } from "./api";
import type { FriendLesson, FriendSchool, FriendTimetable } from "../worker/friends";
import type { Lesson } from "../worker/parse";
import { dayItems, held } from "./Timetable";
import { Chevron, DayPager, DayStrip, Empty, LargeHeader, Section, SkeletonList, Switch } from "./ui";
import { pushSupported, subscribeDevice } from "./pushState";
import { WATCHED_KEY, loadWatched, useFriendWeeks, type Watch } from "./friendsData";
import { hhmm as clock, together } from "../shared/together";
import type { TimetableResponse } from "./api";
import { AFTER_SCHOOL_PLACES, AFTER_SCHOOL_MIN } from "../shared/afterSchool";
import { useCachedFetch } from "./useFetch";
import { useBack } from "./layer";
import { useNow } from "./hooks";
import { WEEKDAYS, addDays, defaultSchoolDay, longDate, minutes, mondayOf, todayPrague, weekdayIndex } from "./time";
import { CalendarOffIcon, SearchIcon, UsersIcon } from "./icons";

// Rozvrhy kámošů: follow another Hradec school's class — a friend's or a sibling's — read-only. The data comes from
// OpenŠtudent through /api/friends/* (a cached proxy, see worker/friends.ts). The followed classes live only on this
// device (localStorage), like the home/tab order. Only a class whose bell is switched on is sent to the server
// (/api/friends/follow), so scripts/friends-watch.ts can push when its timetable changes.

const sameWatch = (a: Watch, b: Pick<Watch, "school" | "cls">) => a.school === b.school && a.cls === b.cls;

/** School logo on a white tile (logos are drawn for white), or the school's initials when it has none. */
function SchoolLogo({ nick, logo, size = 32 }: { nick: string; logo: string | null; size?: number }) {
  if (logo)
    return (
      <span className="friend-logo" style={{ width: size, height: size }}>
        <img src={logo} alt="" loading="lazy" />
      </span>
    );
  const initials = nick.replace(/[^\p{L}\p{N} ]/gu, "").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <span className="friend-logo text" style={{ width: size, height: size }} aria-hidden="true">
      {initials || "?"}
    </span>
  );
}

export function Friends({ onError }: { onError: (e: unknown) => boolean }) {
  const [watched, setWatched] = useState<Watch[]>(loadWatched);
  // null = the list; "add" = the picker; otherwise the followed class we're looking at.
  const [view, setView] = useState<Watch | "add" | null>(null);
  const schools = useCachedFetch<{ schools: FriendSchool[] }>("friends-schools", api.friendsSchools, onError);
  const follows = useCachedFetch<{ follows: { school: string; cls: string }[] }>("friends-follows", api.friendsFollows, () => true);
  const [followOverride, setFollowOverride] = useState<Record<string, boolean>>({});
  const fkey = (w: Pick<Watch, "school" | "cls">) => `${w.school}:${w.cls}`;
  const following = (w: Watch) => followOverride[fkey(w)] ?? (follows.data?.follows ?? []).some((f) => sameWatch(w, f));
  const setFollowing = async (w: Watch, on: boolean) => {
    setFollowOverride((o) => ({ ...o, [fkey(w)]: on }));
    try {
      await api.friendsFollow({ school: w.school, cls: w.cls, groups: (w.groups ?? []).join(","), label: `${w.nick} · ${w.cls}`, on });
      cache.set("friends-follows", null);
    } catch (e) {
      setFollowOverride((o) => ({ ...o, [fkey(w)]: !on }));
      throw e;
    }
  };

  const save = (next: Watch[]) => {
    setWatched(next);
    cache.set(WATCHED_KEY, next);
  };
  const add = (w: Watch) => {
    save(watched.some((x) => sameWatch(x, w)) ? watched : [...watched, w]);
    setView(null);
  };
  const remove = (w: Watch) => {
    if (following(w)) setFollowing(w, false).catch(onError);
    save(watched.filter((x) => !sameWatch(x, w)));
    setView(null);
  };

  const list = schools.data?.schools ?? [];
  // The proxy returns nothing when OpenŠtudent isn't configured or is down: then there's nothing to follow.
  const unavailable = !schools.loading && list.length === 0 && watched.length === 0;

  if (view === "add") return <AddFlow schools={list} loading={schools.loading} existing={watched} onAdd={add} onClose={() => setView(null)} />;
  if (view)
    return (
      <ClassWeek
        watch={view}
        onError={onError}
        following={following(view)}
        onFollow={(on) => setFollowing(view, on)}
        onRemove={() => remove(view)}
        onBack={() => setView(null)}
      />
    );

  return (
    <div className="screen">
      <LargeHeader title="Kámoši" subtitle="Rozvrhy jiných tříd" loading={schools.loading && !unavailable} />
      <div className="scroll">
        {unavailable ? (
          <Empty icon={<UsersIcon size={40} />} title="Zatím nedostupné" text="Rozvrhy kámošů se načítají z OpenŠtudentu. Až bude spuštěný, objeví se tu." />
        ) : watched.length === 0 ? (
          <Empty icon={<UsersIcon size={40} />} title="Žádná sledovaná třída" text="Přidej si třídu kámoše nebo sourozence z jiné hradecké školy a uvidíš její rozvrh." />
        ) : (
          <>
            <div className="list">
              {watched.map((w) => (
                <WatchRow key={`${w.school}:${w.cls}`} watch={w} onOpen={() => setView(w)} onError={onError} />
              ))}
            </div>
            <TogetherWeek key={watched.length} />
          </>
        )}
        {!unavailable && <AfterSchool onError={onError} />}
      </div>
      {!unavailable && (
        <div className="screen-actions">
          <button className="primary" onClick={() => setView("add")}>
            Přidat třídu
          </button>
        </div>
      )}
    </div>
  );
}

/** One row in the followed list: logo, "ZŠ Sever · 9.C", and a one-line "what's up today". */
function WatchRow({ watch, onOpen, onError }: { watch: Watch; onOpen: () => void; onError: (e: unknown) => boolean }) {
  const now = useNow();
  const monday = mondayOf(todayPrague());
  const groups = watch.groups?.length ? watch.groups.join(",") : undefined;
  const key = `friends-tt:${watch.school}:${watch.cls}:${groups ?? ""}:${monday}`;
  const { data } = useCachedFetch<FriendTimetable>(key, () => api.friendsTimetable(watch.school, watch.cls, monday, groups), () => true);
  const line = useMemo(() => (data ? todaySummary(data, now) : "…"), [data, now]);
  return (
    <button className="pick-row" onClick={onOpen}>
      <SchoolLogo nick={watch.nick} logo={watch.logo} />
      <span className="row-main">
        <span className="row-title">
          {watch.nick} · {watch.cls}
        </span>
        <span className="friend-sub">{line}</span>
      </span>
      <Chevron />
    </button>
  );
}

/** "Kdy máme všichni volno": for each day of this school week, from when you and every followed class are out. */
function TogetherWeek() {
  const today = todayPrague();
  const monday = mondayOf(defaultSchoolDay());
  const own = useCachedFetch<TimetableResponse>(`timetable:${monday}`, () => api.timetable(monday), () => true);
  const friends = useFriendWeeks(monday).filter((f) => f.days);
  const ownDays = own.data?.week === monday ? own.data.days : null;
  if (!ownDays || !friends.length) return null;
  const rows = [0, 1, 2, 3, 4]
    .map((i) => addDays(monday, i))
    .filter((date) => date >= today)
    .map((date) => {
      const t = together([
        { label: "Ty", lessons: ownDays.find((d) => d.date === date)?.lessons ?? [] },
        ...friends.map((f) => ({ label: f.label, lessons: f.days!.find((d) => d.date === date)?.lessons ?? [] })),
      ]);
      return { date, t };
    });
  if (!rows.length) return null;
  return (
    <Section title="Kdy máme všichni volno" footer="Spočítané z tvého rozvrhu a rozvrhů sledovaných tříd.">
      {rows.map(({ date, t }) => (
        <div key={date} className="row">
          <span className="row-main">
            <span className="row-title">
              {date === today ? "Dnes" : `${WEEKDAYS[weekdayIndex(date)]} ${Number(date.slice(8))}. ${Number(date.slice(5, 7))}.`}
            </span>
            {t.gaps.length > 0 && <span className="friend-sub">Spolu i {t.gaps.map((g) => `${clock(g.start)}–${clock(g.end)}`).join(", ")}</span>}
          </span>
          <span className="row-value">{t.after === null ? "celý den" : `od ${clock(t.after)}`}</span>
        </div>
      ))}
    </Section>
  );
}

/** "Kam po škole": pick where you're heading today (optional, today only) and see how many others go where. */
function AfterSchool({ onError }: { onError: (e: unknown) => boolean }) {
  const { data } = useCachedFetch("after-school", api.afterSchool, () => true);
  const [mine, setMine] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const fresh = data?.date === todayPrague() ? data : null;
  const picked = mine !== undefined ? mine : (fresh?.mine ?? null);
  const counts = { ...(fresh?.counts ?? {}) };
  // Your own pick counts at once, even before the server's (rounded, thresholded) numbers catch up.
  const max = Math.max(AFTER_SCHOOL_MIN, ...Object.values(counts));
  const pick = async (id: string) => {
    const next = picked === id ? null : id;
    setBusy(true);
    setMine(next);
    try {
      await api.setAfterSchool(next);
    } catch (e) {
      setMine(picked);
      onError(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Section
      title="Kam po škole"
      footer={`Dobrovolné a jen na dnešek. Ostatní vidí jen počty, a to až od ${AFTER_SCHOOL_MIN} lidí. Kdo kam jde, se nikde neukazuje.`}
    >
      {AFTER_SCHOOL_PLACES.map((p) => {
        const n = counts[p.id] ?? 0;
        const on = picked === p.id;
        return (
          <button key={p.id} className={`row after-row ${on ? "on" : ""}`} disabled={busy} aria-pressed={on} onClick={() => pick(p.id)}>
            <span className="row-main">
              <span className="row-title">{p.label}</span>
              <span className="after-bar" aria-hidden="true">
                <span style={{ width: `${(n / max) * 100}%` }} />
              </span>
            </span>
            <span className="row-value">{n ? `${n >= 20 ? "~" : ""}${n} ${n < 5 ? "lidi" : "lidí"}` : on ? "ty" : ""}</span>
          </button>
        );
      })}
    </Section>
  );
}

/** What that class is doing today, for the list row. */
function todaySummary(tt: FriendTimetable, now: number): string {
  const today = todayPrague();
  const day = tt.days.find((d) => d.date === today);
  const lessons = held(day?.lessons ?? []).sort((a, b) => minutes(a.start) - minutes(b.start));
  if (!lessons.length) return "Dnes volno";
  const lastEnd = Math.max(...lessons.map((l) => minutes(l.end)));
  if (now >= lastEnd) return "Dnes už mají po škole";
  const current = lessons.find((l) => minutes(l.start) <= now && now < minutes(l.end));
  if (current) return `Teď ${current.subject} · končí ${endText(lessons, now)}`;
  const first = lessons[0];
  if (now < minutes(first.start)) return `Začínají ${first.start} · končí ${hhmm(lastEnd)}`;
  return `Končí ${hhmm(lastEnd)}`;
}

const hhmm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
const endText = (lessons: Lesson[], now: number) => hhmm(Math.max(...lessons.filter((l) => minutes(l.end) > now).map((l) => minutes(l.end))));

/** Add a class: pick a school, then its class, then (optional) which groups. */
function AddFlow({ schools, loading, existing, onAdd, onClose }: {
  schools: FriendSchool[];
  loading: boolean;
  existing: Watch[];
  onAdd: (w: Watch) => void;
  onClose: () => void;
}) {
  const [school, setSchool] = useState<FriendSchool | null>(null);
  const [cls, setCls] = useState<string | null>(null);
  const [q, setQ] = useState("");

  // Step 3: groups of the chosen class (optional filter). Only loaded once a class is picked.
  const groups = useCachedFetch<{ groups: string[] }>(
    school && cls ? `friends-groups:${school.id}:${cls}` : null,
    () => api.friendsGroups(school!.id, cls!),
    () => true,
  );
  const [picked, setPicked] = useState<string[]>([]);

  const back = () => {
    if (cls) {
      setCls(null);
      setPicked([]);
    } else if (school) setSchool(null);
    else onClose();
  };

  if (!school) {
    const q2 = q.trim().toLowerCase();
    const shown = q2 ? schools.filter((s) => `${s.nick} ${s.name}`.toLowerCase().includes(q2)) : schools;
    return (
      <div className="screen">
        <SubHeader title="Vyber školu" onBack={back} />
        <div className="search-field">
          <SearchIcon size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Hledat školu" aria-label="Hledat školu" autoFocus />
        </div>
        <div className="scroll">
          {loading && !schools.length ? (
            <SkeletonList count={6} side />
          ) : shown.length === 0 ? (
            <Empty icon={<SearchIcon size={40} />} title="Nic nenalezeno" />
          ) : (
            <div className="list">
              {shown.map((s) => (
                <button key={s.id} className="pick-row" onClick={() => setSchool(s)}>
                  <SchoolLogo nick={s.nick} logo={s.logo} />
                  <span className="row-main">
                    <span className="row-title">{s.nick}</span>
                    {s.level && <span className="friend-sub">{s.level}</span>}
                  </span>
                  <Chevron />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!cls) {
    return (
      <div className="screen">
        <SubHeader title={school.nick} subtitle="Vyber třídu" onBack={back} />
        <div className="scroll">
          <div className="class-grid wide" role="radiogroup" aria-label="Třída">
            {school.classes.map((c) => {
              const taken = existing.some((w) => w.school === school.id && w.cls === c);
              return (
                <button key={c} role="radio" aria-checked={false} disabled={taken} className={taken ? "taken" : ""} onClick={() => setCls(c)} title={taken ? "Už sleduješ" : undefined}>
                  {c}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  const list = groups.data?.groups ?? [];
  const toggle = (g: string) => setPicked((p) => (p.includes(g) ? p.filter((x) => x !== g) : [...p, g]));
  return (
    <div className="screen">
      <SubHeader title={`${school.nick} · ${cls}`} subtitle="Skupiny (nepovinné)" onBack={back} />
      <div className="scroll">
        {list.length > 0 ? (
          <>
            <p className="list-footer">Vyber své skupiny, ať rozvrh sedí. Bez výběru se zobrazí celá třída.</p>
            <div className="chips big-chips">
              {list.map((g) => (
                <button key={g} className={`chip big ${picked.includes(g) ? "on" : ""}`} aria-pressed={picked.includes(g)} onClick={() => toggle(g)}>
                  {g}
                </button>
              ))}
            </div>
          </>
        ) : (
          <p className="list-footer">Tahle třída nemá dělené skupiny — uvidíš celý rozvrh.</p>
        )}
      </div>
      <div className="screen-actions">
        <button className="primary" onClick={() => onAdd({ school: school.id, cls, nick: school.nick, logo: school.logo, groups: picked })}>
          Sledovat {school.nick} {cls}
        </button>
      </div>
    </div>
  );
}

/** The followed class's week, swipeable by day, with a remove button. */
function ClassWeek({ watch, onError, following, onFollow, onRemove, onBack }: {
  watch: Watch;
  onError: (e: unknown) => boolean;
  following: boolean;
  onFollow: (on: boolean) => Promise<void>;
  onRemove: () => void;
  onBack: () => void;
}) {
  const [selected, setSelected] = useState(() => todayPrague());
  const monday = mondayOf(selected);
  const today = todayPrague();
  const now = useNow();
  const groups = watch.groups?.length ? watch.groups.join(",") : undefined;
  const key = `friends-tt:${watch.school}:${watch.cls}:${groups ?? ""}:${monday}`;
  const { data, loading, error } = useCachedFetch<FriendTimetable>(key, () => api.friendsTimetable(watch.school, watch.cls, monday, groups), onError);
  const days = data && (!data.week || data.week === monday) ? data.days : [];

  return (
    <div className="screen">
      <SubHeader title={`${watch.nick} · ${watch.cls}`} subtitle={longDate(selected)} onBack={onBack}>
        <DayStrip monday={monday} selected={selected} onSelect={setSelected} />
      </SubHeader>
      {error && <p className="banner">Rozvrh se nepodařilo načíst.</p>}
      {data?.error === "no_data" && !days.length && <p className="banner">Tahle škola zatím nezveřejňuje rozvrh.</p>}
      <DayPager index={weekdayIndex(selected)} onIndex={(i) => setSelected(addDays(monday, i))}>
        {[0, 1, 2, 3, 4].map((i) => {
          const day = days.find((d) => d.date === addDays(monday, i));
          if (day) return <FriendDay key={day.date} lessons={day.lessons} live={day.date === today} now={now} />;
          return loading ? <SkeletonList key={i} count={6} side /> : <Empty key={i} icon={<CalendarOffIcon size={40} />} title="Žádná data" />;
        })}
      </DayPager>
      <div className="screen-actions">
        <FollowBell following={following} onFollow={onFollow} onError={onError} />
        <button className="row row-button destructive" onClick={onRemove}>
          Přestat sledovat
        </button>
      </div>
    </div>
  );
}

/** "Upozornit na změny": a push when this class's timetable changes (scripts/friends-watch.ts). Subscribes the
 * device for push if it isn't yet, without storing the SIS login (that's only for the own grades/absence checks). */
function FollowBell({ following, onFollow, onError }: { following: boolean; onFollow: (on: boolean) => Promise<void>; onError: (e: unknown) => boolean }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const supported = pushSupported();
  const toggle = async (on: boolean) => {
    setBusy(true);
    setMsg(null);
    try {
      if (on && (await subscribeDevice()) === "denied") return setMsg("Notifikace jsou v prohlížeči zakázané. Povol je v nastavení prohlížeče.");
      await onFollow(on);
    } catch (e) {
      onError(e);
      setMsg((e as Error)?.message === "too_many" ? "Upozornění můžeš mít nejvýš u 10 tříd." : "Nepodařilo se to změnit.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Section
      footer={
        !supported
          ? "Tenhle prohlížeč push notifikace nepodporuje."
          : (msg ?? "Přijde ti zpráva, když jim odpadne nebo přibude hodina, i s tím, kdy teď končí. Kvůli tomu se tahle třída uloží na server.")
      }
    >
      <div className="row">
        <span className="row-title">Upozornit na změny</span>
        <Switch label="Upozornit na změny rozvrhu téhle třídy" checked={following} disabled={busy || !supported} onChange={toggle} />
      </div>
    </Section>
  );
}

/** A single day's lessons for a followed class: times, subject, room, and change/cancel tags. No period numbers
 * (other schools ring at other times) and none of the own-school extras (tests, canteen queue). */
function FriendDay({ lessons, live, now }: { lessons: FriendLesson[]; live: boolean; now: number }) {
  if (!lessons.length) return <Empty icon={<CalendarOffIcon size={40} />} title="Volno" text="Žádná hodina." />;
  const items = dayItems({ date: "", label: "", lessons, lunch: null });
  if (!items.length) return <Empty icon={<CalendarOffIcon size={40} />} title="Volno" text="Žádná hodina." />;
  const state = (end: string) => (!live ? "future" : now >= minutes(end) ? "past" : "now");
  return (
    <ol className="tt stagger">
      {items.map((it) => {
        if (it.kind === "free")
          return (
            <li key={`free-${it.start}`} className={`tt-free ${state(it.end)}`}>
              Volno
              <small>
                {it.start}–{it.end}
              </small>
            </li>
          );
        if (it.kind === "lunch")
          return (
            <li key={`lunch-${it.start}`} className={`tt-free ${state(it.end)}`}>
              Oběd
              <small>
                {it.start}–{it.end}
              </small>
            </li>
          );
        const l = it.lesson as FriendLesson;
        const s = !live ? "future" : now >= minutes(l.end) ? "past" : now >= minutes(l.start) ? "now" : "future";
        const tag = l.cancelled ? "odpadá" : l.added ? "přidaná" : l.changed ? "změna" : "";
        return (
          <li key={`${l.start}-${l.subject}-${l.group}`}>
            <div className={`tt-row ${s} ${l.cancelled ? "cancelled" : l.changed || l.added ? "changed" : ""}`}>
              <span className="tt-main">
                <span className="tt-subject">
                  <span className="tt-name">{l.subjectName || l.subject}</span>
                  {tag && <span className={`tag ${l.cancelled ? "" : "tag-accent"}`}>{tag}</span>}
                </span>
                <span className="tt-meta">
                  {l.start}–{l.end}
                  {l.teacher && ` · ${l.teacher}`}
                  {l.group && ` · sk. ${l.group}`}
                </span>
              </span>
              <span className="tt-room">{l.room}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Header for the sub-screens (add, class week): a back button that stays inside Kámoši, plus the screen's own. */
function SubHeader({ title, subtitle, onBack, children }: { title: string; subtitle?: string; onBack: () => void; children?: React.ReactNode }) {
  const screenBack = useBack();
  return (
    <header className="large-header">
      <button className="back glass" onClick={onBack}>
        <Chevron dir="left" />
        {screenBack ? "Zpět" : "Kámoši"}
      </button>
      <div className="large-header-row">
        <div>
          {subtitle && <p className="eyebrow">{subtitle}</p>}
          <h1 className="large-title">{title}</h1>
        </div>
      </div>
      {children}
    </header>
  );
}
