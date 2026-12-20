import type { CSSProperties, ReactNode } from "react";
import { backToSchool, daysBetween, eventsOn, onlineDay, weekdays, type DayOff, type OffKind } from "../shared/schoolYear";
import { WEEKDAYS, todayPrague, weekdayIndex } from "./time";
import { MeetLogo } from "./icons";

const MONTHS = ["ledna", "února", "března", "dubna", "května", "června", "července", "srpna", "září", "října", "listopadu", "prosince"];
const dm = (iso: string) => `${Number(iso.slice(8))}. ${Number(iso.slice(5, 7))}.`;
const longDay = (iso: string) => `${WEEKDAYS[weekdayIndex(iso)].toLowerCase()} ${Number(iso.slice(8))}. ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
const dny = (n: number) => (n === 1 ? "den" : n >= 2 && n <= 4 ? "dny" : "dní");

const EYEBROW: Record<OffKind, string> = {
  svatek: "Státní svátek",
  podzim: "Podzim",
  vanoce: "Vánoce",
  pololeti: "Pololetí",
  jaro: "Jaro",
  velikonoce: "Velikonoce",
  leto: "Léto",
};

/** Same scatter on every render: particle i always lands in the same place. */
const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const LEAF = "M12 2C7 6 4 10 4 14a8 8 0 0 0 16 0c0-4-3-8-8-12Zm0 4v16";
const COUNT: Record<OffKind, number> = { svatek: 0, podzim: 14, vanoce: 34, pololeti: 30, jaro: 18, velikonoce: 7, leto: 0 };

/** The card's moving scene: snow, leaves, confetti, petals or eggs; the flag and the sun are drawn whole. */
function Scene({ kind }: { kind: OffKind }) {
  const bits: ReactNode[] = [];
  for (let i = 0; i < COUNT[kind]; i++) {
    const style = {
      "--x": `${rnd(i, 1) * 100}%`,
      "--d": `${-rnd(i, 2) * 12}s`,
      "--t": `${7 + rnd(i, 3) * 7}s`,
      "--s": 0.5 + rnd(i, 4) * 0.8,
      "--r": `${rnd(i, 5) * 360}deg`,
      "--k": Math.floor(rnd(i, 6) * 5),
    } as CSSProperties;
    bits.push(
      kind === "podzim" ? (
        <svg key={i} className="bit" style={style} viewBox="0 0 24 24">
          <path d={LEAF} />
        </svg>
      ) : (
        <span key={i} className="bit" style={style} />
      ),
    );
  }
  return (
    <div className="off-scene" aria-hidden="true">
      {kind === "svatek" && (
        <svg className="off-flag" viewBox="0 0 90 60">
          <path d="M0 0h90v30H0z" fill="#fff" />
          <path d="M0 30h90v30H0z" fill="#d7141a" />
          <path d="M0 0l45 30L0 60z" fill="#11457e" />
        </svg>
      )}
      {kind === "leto" && (
        <>
          <span className="off-sun" />
          <span className="off-wave" />
          <span className="off-wave two" />
        </>
      )}
      {bits}
    </div>
  );
}

/**
 * A holiday or a public holiday instead of the day's lessons: its own scene, how far into it you are and when school
 * starts again. `days`: the dates this card stands for (a merged run in the week view), for the dots.
 */
export function DayOffCard({ off, date, compact = false, children }: { off: DayOff; date: string; compact?: boolean; children?: ReactNode }) {
  const today = todayPrague();
  const back = backToSchool(off.to);
  const school = weekdays(off.from, off.to);
  const until = daysBetween(today, back);
  const starts = daysBetween(today, off.from);
  const online = onlineDay(back);
  return (
    <div className={`off-card off-${off.kind} ${compact ? "compact" : ""}`}>
      <Scene kind={off.kind} />
      <div className="off-body">
        <p className="off-eyebrow">{EYEBROW[off.kind]}</p>
        <h2 className="off-title">{off.name}</h2>
        {off.note && <p className="off-note">{off.note}</p>}
        <p className="off-range">{off.from === off.to ? longDay(off.from) : `${dm(off.from)} – ${dm(off.to)}`}</p>
        {school.length > 1 && school.length <= 12 && (
          <ol className="off-dots" aria-label={`${school.length} ${dny(school.length)} volna`}>
            {school.map((d) => (
              <li key={d} className={`${d < today ? "past" : ""} ${d === today ? "today" : ""} ${d === date ? "sel" : ""}`} title={longDay(d)}>
                {WEEKDAYS[weekdayIndex(d)].slice(0, 2)}
              </li>
            ))}
          </ol>
        )}
        {school.length > 12 && (
          <div className="off-bar" aria-hidden="true">
            <span style={{ width: `${Math.min(100, Math.max(0, (daysBetween(off.from, today) / (daysBetween(off.from, off.to) + 1)) * 100))}%` }} />
          </div>
        )}
        <p className="off-back">
          {starts > 0 ? (
            <>
              Začíná za <b>{starts} {dny(starts)}</b>
            </>
          ) : until > 0 ? (
            <>
              Do školy za <b>{until} {dny(until)}</b>
            </>
          ) : (
            <>Volno skončilo</>
          )}
          <span>
            {until > 0 ? `Zpátky ${longDay(back)}` : `Škola od ${longDay(back)}`}
            {online && " · online"}
          </span>
        </p>
      </div>
      {children}
    </div>
  );
}

/** "Online výuka · den 9 z 25": the school's plan says this day is taught from home. */
export function OnlineBanner({ date }: { date: string }) {
  const o = onlineDay(date);
  if (!o) return null;
  return (
    <a className="cal-online" href="https://meet.google.com/" target="_blank" rel="noreferrer">
      <MeetLogo />
      <span className="cal-online-title">
        Online<span className="long"> výuka</span>
      </span>
      <span className="cal-online-n">
        <span className="long">den </span>
        {o.n}
        <span className="long"> z </span>
        <span className="short">/</span>
        {o.of}
      </span>
    </a>
  );
}

/** What else is on that day by the school's calendar: project days, open days, exhibitions, exams. */
export function EventChips({ date }: { date: string }) {
  const evs = eventsOn(date);
  if (!evs.length) return null;
  return (
    <ul className="cal-events">
      {evs.map((e, i) => (
        <li key={i} className={/^Projektový den/.test(e.name) ? "project" : /maturit/i.test(e.name) ? "exam" : ""}>
          {e.name}
          {e.who && <small>{e.who}</small>}
        </li>
      ))}
    </ul>
  );
}

/** A dot under the day in the day strip: a day off, an online day, or something on. */
export function dayMark(iso: string, off: DayOff | null): string | undefined {
  if (off) return `mark-off mark-${off.kind}`;
  if (onlineDay(iso)) return "mark-online";
  if (eventsOn(iso).length) return "mark-event";
  return undefined;
}
