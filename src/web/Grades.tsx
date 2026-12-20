import { useMemo, useState } from "react";
import { api, type GradesResponse } from "./api";
import type { Grade, Subject } from "../worker/parse";
import { Chevron, Empty, LargeHeader, SkeletonList } from "./ui";
import { useCachedFetch } from "./useFetch";
import { BookIcon, GradesIcon, TargetIcon } from "./icons";
import { todayPrague, weekdayIndex } from "./time";
import { BackContext } from "./layer";
import { GradeGoals } from "./GradeGoals";

export function tone(n: number | null) {
  if (n === null) return "neutral";
  if (n < 1.75) return "great";
  if (n < 2.75) return "good";
  if (n < 3.75) return "meh";
  return "bad";
}

/**
 * SIS dates a grade "9.9." without the year: in a school year September–December come before January–August.
 * Returns the ISO date in the school year that `today` belongs to.
 */
export function gradeIso(date: string, today: string) {
  const [d, m] = date.split(".").map(Number);
  if (!d || !m) return "";
  const y = Number(today.slice(0, 4));
  const start = Number(today.slice(5, 7)) >= 8 ? y : y - 1; // the school year starts in September
  return `${m >= 8 ? start : start + 1}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

type Recent = { g: Grade; subject: string; iso: string };

/** The newest grades over all subjects: everything from the last two weeks, at least the last eight. */
export function recentGrades(subjects: Subject[], today: string): Recent[] {
  const all = subjects
    .flatMap((s) => s.grades.map((g, i) => ({ g, subject: s.name, iso: gradeIso(g.date, today), i })))
    .filter((r) => r.iso)
    .sort((a, b) => b.iso.localeCompare(a.iso) || b.i - a.i);
  const twoWeeks = new Date(Date.parse(`${today}T12:00:00Z`) - 14 * 86_400_000).toISOString().slice(0, 10);
  const fresh = all.filter((r) => r.iso >= twoWeeks);
  return (fresh.length >= 8 ? fresh : all.slice(0, 8)).map(({ g, subject, iso }) => ({ g, subject, iso }));
}

const dayLabel = (iso: string, today: string) => {
  const diff = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${iso}T12:00:00Z`)) / 86_400_000);
  if (diff === 0) return "Dnes";
  if (diff === 1) return "Včera";
  return `${["Pondělí", "Úterý", "Středa", "Čtvrtek", "Pátek", "Sobota", "Neděle"][weekdayIndex(iso)]} ${Number(iso.slice(8))}. ${Number(iso.slice(5, 7))}.`;
};

export function Grades({ onError }: { onError: (e: unknown) => boolean }) {
  const { data, loading, error } = useCachedFetch<GradesResponse>("grades", api.grades, onError);
  const [open, setOpen] = useState<string | null>(null);
  const subjects = data?.subjects ?? [];
  const averages = subjects.map((s) => s.average).filter((a): a is number => a !== null);
  const overall = averages.length ? averages.reduce((a, b) => a + b, 0) / averages.length : null;
  const gradeCount = subjects.reduce((n, s) => n + s.grades.length, 0);
  // Target grades open inside this screen, like the absence calculator.
  const [goals, setGoals] = useState(false);
  const goalsBack = useMemo(() => ({ go: () => setGoals(false), label: "Známky" }), []);
  // Every subject with all its grades: a screen of its own, the first one shows the newest grades.
  const [all, setAll] = useState(false);
  const allBack = useMemo(() => ({ go: () => setAll(false), label: "Známky" }), []);
  const today = todayPrague();
  const recent = recentGrades(subjects, today);
  const days = recent.reduce<{ iso: string; items: Recent[] }[]>((acc, r) => {
    const last = acc[acc.length - 1];
    if (last?.iso === r.iso) last.items.push(r);
    else acc.push({ iso: r.iso, items: [r] });
    return acc;
  }, []);

  if (goals)
    return (
      <BackContext.Provider value={goalsBack}>
        <div className="subscreen">
          <GradeGoals subjects={subjects} />
        </div>
      </BackContext.Provider>
    );

  if (all)
    return (
      <BackContext.Provider value={allBack}>
        <div className="subscreen">
          <div className="screen">
            <LargeHeader title="Všechny známky" subtitle={`${subjects.length} předmětů · ${gradeCount} známek`} loading={loading} />
            <div className="scroll">
              <div className="list grid">
                {subjects.map((s) => (
                  <div key={s.name}>
                    <SubjectRow s={s} open={open === s.name} onToggle={() => setOpen(open === s.name ? null : s.name)} />
                  </div>
                ))}
              </div>
              <p className="list-footer">Průměr počítá SIS a má jen informativní charakter.</p>
            </div>
          </div>
        </div>
      </BackContext.Provider>
    );

  return (
    <div className="screen">
      <LargeHeader title="Známky" subtitle="Toto pololetí" loading={loading} />
      <div className="scroll">
        {error && <p className="banner">Známky se nepodařilo obnovit. Zobrazuji poslední uložené.</p>}
        {overall !== null && (
          <div className="summary-card stagger">
            <div>
              <p className="eyebrow">Průměr ze všech předmětů</p>
              <p className={`summary-value ${tone(overall)}`}>{overall.toFixed(2)}</p>
            </div>
            <div className="summary-side">
              <span>{subjects.length} předmětů</span>
              <span>{gradeCount} známek</span>
            </div>
          </div>
        )}
        {subjects.length > 0 && (
          <div className="list calc-entry calc-entry-bottom">
            <button className="row more-row tint-grades" onClick={() => setAll(true)}>
              <span className="more-icon">
                <GradesIcon />
              </span>
              <span className="row-main">
                <span className="row-title">Všechny známky</span>
                <span className="row-sub">
                  {subjects.length} předmětů · {gradeCount} známek · průměry
                </span>
              </span>
              <Chevron />
            </button>
            <button className="row more-row tint-grades" onClick={() => setGoals(true)}>
              <span className="more-icon">
                <TargetIcon />
              </span>
              <span className="row-main">
                <span className="row-title">Cílové známky</span>
                <span className="row-sub">Co potřebuješ z dalších písemek</span>
              </span>
              <Chevron />
            </button>
          </div>
        )}
        {days.length > 0 && (
          <section className="list-section recent">
            <h2 className="list-title">Nedávné známky</h2>
            {days.map((d) => (
              <div key={d.iso} className="recent-day">
                <p className="recent-date">{dayLabel(d.iso, today)}</p>
                <div className="list">
                  {d.items.map((r, i) => (
                    <div key={i} className="row recent-row">
                      <span className={`chip big ${tone(r.g.numeric)}`}>{r.g.value}</span>
                      <span className="row-main">
                        <span className="row-title">{r.subject}</span>
                        <span className="row-sub">
                          {r.g.name || r.g.typeName || r.g.type}
                          {r.g.weight !== null && ` · váha ${r.g.weight}`}
                        </span>
                        {r.g.comment && <span className="row-sub">„{r.g.comment}“</span>}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </section>
        )}
        {subjects.length > 0 ? null : loading ? (
          <SkeletonList count={8} side />
        ) : (
          <Empty icon={<BookIcon size={40} />} title="Zatím žádné známky" />
        )}
        <p className="list-footer">Průměr počítá SIS a má jen informativní charakter.</p>
      </div>
    </div>
  );
}

function SubjectRow({ s, open, onToggle }: { s: Subject; open: boolean; onToggle: () => void }) {
  return (
    <div className={`subject ${open ? "open" : ""}`}>
      <button className="row subject-head" onClick={onToggle} aria-expanded={open}>
        <span className={`avg-badge ${tone(s.average)}`}>{s.average?.toFixed(2) ?? "–"}</span>
        <span className="row-main">
          <span className="row-title">{s.name}</span>
          <span className="chips">
            {s.grades.slice(-6).map((g, i) => (
              <span key={i} className={`chip ${tone(g.numeric)}`}>
                {g.value}
              </span>
            ))}
          </span>
        </span>
        <Chevron dir={open ? "down" : "right"} />
      </button>
      <div className="collapse" data-open={open} inert={!open}>
        <div className="collapse-inner">
          <ul className="grade-list">
            {[...s.grades].reverse().map((g, i) => (
              <li key={i} className="grade">
                <span className={`chip big ${tone(g.numeric)}`}>{g.value}</span>
                <div className="grade-main">
                  <div className="grade-name">{g.name || g.typeName}</div>
                  <div className="grade-meta">
                    {g.date} · {g.typeName || g.type}
                    {g.weight !== null && ` · váha ${g.weight}`}
                  </div>
                  {g.comment && <div className="grade-meta">„{g.comment}“</div>}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
