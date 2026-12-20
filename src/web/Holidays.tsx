import { useState } from "react";
import { DAYS_OFF, EVENTS, ONLINE, PROJECT_DAYS, SOURCE, dayOff, daysBetween, freeStretch, weekdays, type DayOff } from "../shared/schoolYear";
import { DayOffCard, MONTHS, Scene, dm, dny, longDay, useMyProject } from "./SchoolCalendar";
import { Chevron, LargeHeader, Section } from "./ui";
import { WEEKDAYS, todayPrague, weekdayIndex } from "./time";

/** A card that opens or closes on a tap: a div, since a button can't hold its headings and lists. */
const press = (go: () => void) => ({
  role: "button",
  tabIndex: 0,
  onClick: go,
  onKeyDown: (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      go();
    }
  },
});

/** "za 3 dny", "teď", "zítra", or nothing once it's over. */
function countdown(today: string, from: string, to: string) {
  if (to < today) return null;
  if (from <= today) return { big: "teď", small: "" };
  const n = daysBetween(today, from);
  if (n === 1) return { big: "zítra", small: "" };
  return { big: String(n), small: dny(n) };
}

/**
 * Prázdniny: the school year's days off as tickets in their own colours (tap one and it opens into the full card),
 * then project days, the online weeks and the dates that matter, all from the school's calendar page.
 */
export function Holidays() {
  const today = todayPrague();
  const [open, setOpen] = useState<string | null>(null);
  const [past, setPast] = useState(false);
  const mine = useMyProject();
  // Days off in one stretch (Easter: the holiday, Good Friday, Easter Monday) are one ticket, led by the holiday.
  const stretches = Object.values(
    DAYS_OFF.reduce<Record<string, DayOff[]>>((acc, o) => ((acc[freeStretch(o).from] ??= []).push(o), acc), {}),
  ).map((g) => ({ lead: g.find((o) => o.kind !== "svatek") ?? g[0], rest: g, to: g[g.length - 1].to }));
  const upcoming = stretches.filter((g) => g.to >= today);
  const over = stretches.filter((g) => g.to < today);
  const hero = dayOff(today) ?? upcoming[0]?.lead;
  const onlineDays = ONLINE.flatMap((r) => weekdays(r.from, r.to)).filter((d) => !dayOff(d));
  const onlineLeft = onlineDays.filter((d) => d >= today).length;
  const events = EVENTS.filter((e) => e.to >= today || past);

  const ticket = ({ lead: o, rest }: { lead: DayOff; rest: DayOff[] }) => {
    const key = o.from;
    const also = rest.filter((r) => r !== o).map((r) => r.name);
    if (open === key)
      return (
        <div key={key} className="hol-open" {...press(() => setOpen(null))} aria-expanded="true">
          <DayOffCard off={o} date={today} />
        </div>
      );
    const st = freeStretch(o);
    const c = countdown(today, rest[0].from, rest[rest.length - 1].to);
    const kind = o.kind === "svatek" ? (st.days >= 3 ? "Prodloužený víkend" : "Státní svátek") : "Prázdniny";
    return (
      <div key={key} className={`hol-ticket off-${o.kind} ${o.to < today ? "past" : ""}`} {...press(() => setOpen(key))} aria-expanded="false">
        <Scene kind={o.kind} />
        <span className="hol-main">
          <span className="hol-kind">{kind}</span>
          <span className="hol-name">{o.name}</span>
          {also.length > 0 && <span className="hol-also">+ {also.join(", ")}</span>}
          <span className="hol-dates">
            {st.from === st.to ? longDay(st.from) : `${dm(st.from)} – ${dm(st.to)}`} · {st.days} {dny(st.days)} volna
          </span>
        </span>
        {c && (
          <span className="hol-count">
            <b>{c.big}</b>
            {c.small && <small>{c.small}</small>}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="screen">
      <LargeHeader title="Prázdniny" subtitle="Školní rok 2026/27" />
      <div className="scroll hol">
        {hero && (
          <div className="hol-hero stagger">
            <DayOffCard off={hero} date={today} />
          </div>
        )}

        <section className="list-section">
          <h2 className="list-title">Volno</h2>
          <div className="hol-list">{upcoming.filter((g) => !g.rest.includes(hero!)).map(ticket)}</div>
          {over.length > 0 && (
            <button className="hol-more" onClick={() => setPast(!past)} aria-expanded={past}>
              {past ? "Skrýt proběhlé" : `Proběhlé (${over.length})`}
              <Chevron dir={past ? "up" : "down"} />
            </button>
          )}
          {past && <div className="hol-list">{over.map(ticket)}</div>}
        </section>

        <Section title="Projektové dny" footer={mine ? `Tvůj projekt: ${mine.choice.number} · ${mine.choice.name}. V ten den rozvrh neplatí.` : "V ten den rozvrh neplatí, celý den je projekt."}>
          {PROJECT_DAYS.map((p, i) => {
            const c = countdown(today, p.date, p.date);
            return (
              <div key={p.date} className={`row hol-row ${p.date < today ? "past" : ""}`}>
                <span className="hol-date project">
                  <b>{Number(p.date.slice(8))}</b>
                  <small>{MONTHS[Number(p.date.slice(5, 7)) - 1].slice(0, 3)}</small>
                </span>
                <span className="row-main">
                  <span className="row-title">
                    {i + 1}. projektový den · {WEEKDAYS[weekdayIndex(p.date)].toLowerCase()}
                  </span>
                  {p.note && <span className="hol-note">{p.note}</span>}
                </span>
                {c && <span className="hol-in">{c.small ? `za ${c.big} ${c.small}` : c.big}</span>}
              </div>
            );
          })}
        </Section>

        <Section title="Online výuka" footer={`${onlineDays.length} dní za rok, ${onlineLeft} ještě zbývá. Škola píše, že se data můžou během roku změnit.`}>
          {ONLINE.map((r) => {
            const n = weekdays(r.from, r.to).filter((d) => !dayOff(d)).length;
            const c = countdown(today, r.from, r.to);
            return (
              <div key={r.from} className={`row hol-row ${r.to < today ? "past" : ""}`}>
                <span className="hol-date online">
                  <b>{Number(r.from.slice(8))}</b>
                  <small>{MONTHS[Number(r.from.slice(5, 7)) - 1].slice(0, 3)}</small>
                </span>
                <span className="row-main">
                  <span className="row-title">{r.from === r.to ? longDay(r.from) : `${dm(r.from)} – ${dm(r.to)}`}</span>
                  <span className="row-sub">
                    {n} {dny(n)} z domu
                  </span>
                </span>
                {c && <span className="hol-in">{c.small ? `za ${c.big} ${c.small}` : c.big}</span>}
              </div>
            );
          })}
        </Section>

        <Section title="Termíny">
          {events.map((e, i) => (
            <div key={i} className={`row hol-row ${e.to < today ? "past" : ""}`}>
              <span className="hol-date">
                <b>{Number(e.from.slice(8))}</b>
                <small>{MONTHS[Number(e.from.slice(5, 7)) - 1].slice(0, 3)}</small>
              </span>
              <span className="row-main">
                <span className="row-title">{e.name}</span>
                <span className="row-sub">
                  {e.from === e.to ? longDay(e.from) : `${dm(e.from)} – ${dm(e.to)}`}
                  {e.who && ` · jen ${e.who}`}
                </span>
              </span>
            </div>
          ))}
        </Section>

        <p className="list-footer hol-source">
          Podle stránky školy{" "}
          <a href={SOURCE} target="_blank" rel="noreferrer">
            Organizace školního roku
          </a>
          . Duben až červen škola doplní v lednu.
        </p>
      </div>
    </div>
  );
}
