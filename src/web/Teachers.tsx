import { useState } from "react";
import { PERIODS, type Cell } from "../shared/schoolOcr";
import { PeriodStrip, autoPeriod, lastPeriodOf, schoolStartDay, useSchoolWeek } from "./Rooms";
import { teachersAt } from "./whoTeaches";
import { GROUPS, SCHOOL_PHONES, STAFF, staffMatches, teacherMatches, teacherName, type Staff } from "./teacherNames";
import { Chevron, Empty, LargeHeader, Section, SkeletonList, DayStrip, Segmented } from "./ui";
import { WEEKDAYS, addDays, longDate, minutes, mondayOf, todayPrague, weekdayIndex } from "./time";
import { useNow } from "./hooks";
import { AlertIcon, CalendarOffIcon, SearchIcon, TeacherIcon } from "./icons";

type View = "contacts" | "where";
const VIEWS: { value: View; label: string }[] = [
  { value: "contacts", label: "Kontakty" },
  { value: "where", label: "Kdo kde učí" },
];

/**
 * Učitelé: first the staff list with e-mails and offices (what one looks a teacher up for), and for each one the
 * week they teach, read off the school timetable. Who teaches where in a given period is the second view.
 */
export function Teachers({ onError }: { onError: (e: unknown) => boolean }) {
  const [view, setView] = useState<View>("contacts");
  const toggle = <Segmented label="Zobrazení" value={view} options={VIEWS} onChange={setView} />;
  return view === "contacts" ? <Contacts toggle={toggle} onError={onError} /> : <WhoWhere toggle={toggle} onError={onError} />;
}

function SearchBox({ query, onQuery, placeholder }: { query: string; onQuery: (q: string) => void; placeholder: string }) {
  return (
    <label className="search">
      <SearchIcon size={18} />
      <input
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        placeholder={placeholder}
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        aria-label="Hledat učitele"
      />
    </label>
  );
}

function Contacts({ toggle, onError }: { toggle: React.ReactNode; onError: (e: unknown) => boolean }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const today = todayPrague();
  const now = useNow();
  // Today's school timetable, for "učí teď" next to a name. The list works without it.
  const { week } = useSchoolWeek(schoolStartDay(), () => true);
  const live = weekdayIndex(today) < 5 ? (week.data?.[weekdayIndex(today)] ?? []) : [];
  const period = PERIODS.findIndex(([s, e]) => minutes(s) <= now && now < minutes(e));
  const nowAt = (code: string) => (period < 0 ? undefined : live.find((c) => c.teacher === code && c.period === period));
  const found = STAFF.filter((s) => staffMatches(s, query));

  return (
    <div className="screen">
      <LargeHeader title="Učitelé" subtitle={`${STAFF.length} lidí · e-maily a kabinety`}>
        {toggle}
      </LargeHeader>
      <div className="scroll">
        <SearchBox query={query} onQuery={setQuery} placeholder="Jméno, zkratka, předmět nebo třída" />
        {!found.length ? (
          <Empty icon={<TeacherIcon size={40} />} title="Nikdo takový" text={`Nikdo ze školy neodpovídá „${query.trim()}“.`} />
        ) : (
          GROUPS.map((g) => {
            const people = found.filter((s) => s.group === g.id).sort((a, b) => a.last.localeCompare(b.last, "cs"));
            if (!people.length) return null;
            return (
              <Section key={g.id} title={g.label}>
                {people.map((s) => (
                  <Person key={s.code} s={s} open={open === s.code} onToggle={() => setOpen(open === s.code ? null : s.code)} now={nowAt(s.code)} onError={onError} />
                ))}
              </Section>
            );
          })
        )}
        <p className="list-footer">
          Podle seznamu zaměstnanců na kyberna.cz. Osobní čísla škola nezveřejňuje, sekretariát:{" "}
          {SCHOOL_PHONES.map((p, i) => (
            <span key={p}>
              {i > 0 && ", "}
              <a href={`tel:${p.replace(/ /g, "")}`}>{p}</a>
            </span>
          ))}
          .
        </p>
      </div>
    </div>
  );
}

function Person({ s, open, onToggle, now, onError }: { s: Staff; open: boolean; onToggle: () => void; now?: Cell; onError: (e: unknown) => boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard?.writeText(s.email).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className={`subject staff ${open ? "open" : ""}`}>
      <button className="row subject-head staff-head" onClick={onToggle} aria-expanded={open}>
        <span className="staff-code">{s.code}</span>
        <span className="row-main">
          <span className="row-title">{s.name}</span>
          <span className="row-sub">{s.position ?? s.subjects ?? (s.room === "DM" ? "Domov mládeže" : "")}</span>
        </span>
        {now ? (
          <span className="pill-status done staff-now" title={`${now.subject} · ${now.cls}`}>
            učí · {now.room === "dom" ? "online" : now.room || now.cls}
          </span>
        ) : (
          s.room && s.room !== "DM" && <span className="staff-room">{s.room}</span>
        )}
        <Chevron dir={open ? "down" : "right"} />
      </button>
      <div className="collapse" data-open={open} inert={!open}>
        <div className="collapse-inner">
          {open && (
            <div className="staff-detail">
              <div className="staff-actions">
                <a className="staff-mail" href={`mailto:${s.email}`}>
                  Napsat e-mail
                </a>
                <button className="staff-copy" onClick={copy}>
                  {copied ? "Zkopírováno ✓" : s.email}
                </button>
              </div>
              <dl className="staff-facts">
                {s.room && (
                  <div>
                    <dt>Kabinet</dt>
                    <dd>{s.room === "DM" ? "Domov mládeže" : s.room}</dd>
                  </div>
                )}
                {s.position && (
                  <div>
                    <dt>Funkce</dt>
                    <dd>{s.position}</dd>
                  </div>
                )}
                {s.subjects && (
                  <div>
                    <dt>Učí</dt>
                    <dd>{s.subjects}</dd>
                  </div>
                )}
              </dl>
              <TeacherWeek code={s.code} onError={onError} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * When one teacher teaches this week (or the next): a day × period grid from the school timetable. Tap a lesson to
 * see the subject, class and room; an empty slot says they don't teach then.
 */
function TeacherWeek({ code, onError }: { code: string; onError: (e: unknown) => boolean }) {
  // "This week" is the school week shown first: on a weekend that's the coming one.
  const first = mondayOf(schoolStartDay());
  const [monday, setMonday] = useState(first);
  const { weeks, key, week } = useSchoolWeek(monday, onError);
  const [pick, setPick] = useState<{ d: number; p: number } | null>(null);
  const today = todayPrague();
  const next = addDays(monday, 7);
  const hasNext = !!weeks.data?.weeks.some((w) => w.start <= next && next <= w.end);
  const hasPrev = monday > first;

  if (weeks.data && !key) return <p className="staff-note">Škola zveřejňuje rozvrh jen na tento a příští týden.</p>;
  if (!week.data) return week.error ? <p className="staff-note">Rozvrh školy se nepodařilo načíst.</p> : <SkeletonList count={1} lines={2} />;

  const days = week.data.map((day) => day.filter((c) => c.teacher === code));
  const last = Math.max(6, ...days.flat().map((c) => c.period));
  const periods = Array.from({ length: last + 1 }, (_, p) => p);
  const count = days.flat().length;
  const sel = pick ? days[pick.d].filter((c) => c.period === pick.p) : [];

  return (
    <div className="tw">
      <div className="tw-head">
        <button className="tw-arrow" disabled={!hasPrev} onClick={() => (setMonday(addDays(monday, -7)), setPick(null))} aria-label="Tento týden">
          <Chevron dir="left" />
        </button>
        <span>
          {Number(monday.slice(8))}.–{Number(addDays(monday, 4).slice(8))}. {Number(addDays(monday, 4).slice(5, 7))}. · {count ? `${count} ${count === 1 ? "hodina" : count < 5 ? "hodiny" : "hodin"}` : "neučí"}
        </span>
        <button className="tw-arrow" disabled={!hasNext} onClick={() => (setMonday(next), setPick(null))} aria-label="Příští týden">
          <Chevron dir="right" />
        </button>
      </div>
      <div className="tw-grid" style={{ "--cols": periods.length } as React.CSSProperties}>
        <span />
        {periods.map((p) => (
          <span key={p} className="tw-p">
            {p}
          </span>
        ))}
        {days.map((cells, d) => {
          const iso = addDays(monday, d);
          return [
            <span key={`d${d}`} className={`tw-d ${iso === today ? "today" : ""}`}>
              {WEEKDAYS[d].slice(0, 2)}
            </span>,
            ...periods.map((p) => {
              const here = cells.filter((c) => c.period === p);
              const on = pick?.d === d && pick.p === p;
              return (
                <button
                  key={`${d}-${p}`}
                  className={`tw-cell ${here.length ? "busy" : ""} ${here.some((c) => c.room === "dom") ? "online" : ""} ${on ? "on" : ""}`}
                  onClick={() => setPick(on ? null : { d, p })}
                  aria-label={`${WEEKDAYS[d]} ${p}. hodina: ${here.length ? here.map((c) => `${c.subject} ${c.cls}`).join(", ") : "neučí"}`}
                />
              );
            }),
          ];
        })}
      </div>
      {pick && (
        <p className="tw-pick">
          <b>
            {WEEKDAYS[pick.d]} {pick.p}. hodina
          </b>{" "}
          <span>
            {PERIODS[pick.p][0]}–{PERIODS[pick.p][1]}
          </span>
          {sel.length
            ? sel.map((c, i) => (
                <span key={i} className="tw-lesson">
                  {c.subject} · {c.cls} · {c.room === "dom" ? "online" : c.room || "blok"}
                </span>
              ))
            : <span className="tw-lesson free">Neučí</span>}
        </p>
      )}
    </div>
  );
}

/** Where each teacher is in the chosen period, read off the school timetable like the free rooms. */
function WhoWhere({ toggle, onError }: { toggle: React.ReactNode; onError: (e: unknown) => boolean }) {
  const [selected, setSelected] = useState(schoolStartDay);
  const [picked, setPicked] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const { weeks, key, week } = useSchoolWeek(selected, onError);
  const now = useNow();

  const live = selected === todayPrague();
  const day = week.data?.[weekdayIndex(selected)] ?? [];
  const last = lastPeriodOf(day);
  const period = Math.min(picked ?? autoPeriod(day, live, now), last);
  const [start, end] = PERIODS[period];
  const isNow = live && minutes(start) <= now && now < minutes(end);
  const q = query.trim();
  const match = (t: { teacher: string }) => teacherMatches(t.teacher, q);
  const all = teachersAt(day, period);
  const teaching = all.teaching.filter(match);
  const free = all.free.filter(match);

  const pick = (iso: string) => {
    setSelected(iso);
    setPicked(null);
  };

  return (
    <div className="screen">
      <LargeHeader title="Učitelé" subtitle={longDate(selected)} loading={weeks.loading || week.loading}>
        {toggle}
        <DayStrip monday={mondayOf(selected)} selected={selected} onSelect={pick} />
        {key && week.data && <PeriodStrip last={last} period={period} live={live} now={now} onPick={setPicked} />}
      </LargeHeader>
      <div className="scroll">
        {weeks.data && !key ? (
          <Empty icon={<CalendarOffIcon size={40} />} title="Mimo rozsah" text="Škola zveřejňuje rozvrh jen na tento a příští týden." />
        ) : week.error ? (
          <Empty icon={<AlertIcon size={40} />} title="Rozvrh školy se nepodařilo načíst" />
        ) : !week.data ? (
          <SkeletonList count={8} lines={1} />
        ) : !day.length ? (
          <Empty icon={<CalendarOffIcon size={40} />} title="Tento den se neučí" text="Rozvrh školy nemá žádnou hodinu." />
        ) : (
          <>
            <SearchBox query={query} onQuery={setQuery} placeholder="Zkratka nebo jméno, třeba HU" />
            {!teaching.length && !free.length ? (
              <Empty icon={<TeacherIcon size={40} />} title="Nikdo takový" text={`Tento den neučí nikdo, kdo odpovídá „${q}“.`} />
            ) : (
              <>
                {teaching.length > 0 && (
                  <Section title={`${isNow ? "Teď učí" : "Učí"} · ${start}–${end}`}>
                    {teaching.map((t) => (
                      <div key={t.teacher} className="row teacher-row">
                        <span className="room-name">{t.teacher}</span>
                        <span className="teacher-what">
                          {teacherName(t.teacher) && <small className="teacher-name">{teacherName(t.teacher)}</small>}
                          {t.subject}
                          <small>{t.classes.join(", ")}</small>
                        </span>
                        <span className={`pill-status done ${t.changed ? "changed" : ""}`}>
                          {t.rooms.length === 1 && t.rooms[0] === "dom" ? "online" : t.rooms.join(", ") || "blok"}
                        </span>
                      </div>
                    ))}
                  </Section>
                )}
                {free.length > 0 && (
                  <Section
                    grid
                    title="Neučí"
                    footer="Podle veřejného rozvrhu školy: kdo v té hodině neučí, nemusí být ve škole. Suplování se tu objeví, až ho škola zanese do rozvrhu."
                  >
                    {free.map((t) => (
                      <div key={t.teacher} className="row room-row" title={teacherName(t.teacher)}>
                        <span className="teacher-free">
                          <span className="room-name">{t.teacher}</span>
                          {teacherName(t.teacher) && <small>{teacherName(t.teacher)}</small>}
                        </span>
                        <span className={`pill-status ${t.next === null ? "done past" : "free"}`}>
                          {t.next === null ? "dnes už neučí" : `učí od ${PERIODS[t.next][0]}`}
                        </span>
                      </div>
                    ))}
                  </Section>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
