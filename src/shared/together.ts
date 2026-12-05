// "Kdy máme všichni volno": your own day next to the followed classes' days (Kámoši), and when everyone is out at
// once. Pure, so it's shared by the Rozvrh screen (a line under the day) and Kámoši (the week overview).

export interface Person {
  /** "Ty", "GJKT · 1.A" */
  label: string;
  /** The day's lessons; cancelled ones are ignored. Empty = no school that day. */
  lessons: { start: string; end: string; cancelled?: boolean }[];
}

export interface Together {
  /** Minute of the day from which everyone has finished school (null when nobody has school that day). */
  after: number | null;
  /** When each person's school ends that day, latest last (null end = no school). */
  ends: { label: string; end: number | null }[];
  /** Windows during the school day (before `after`) when everyone is free at once, at least `minGap` long. */
  gaps: { start: number; end: number }[];
}

const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

/** A common window shorter than this isn't worth meeting up for (a break between lessons). */
export const MIN_GAP = 30;

export function together(people: Person[], minGap = MIN_GAP): Together {
  const busy = people.map((p) =>
    p.lessons
      .filter((l) => !l.cancelled)
      .map((l) => ({ start: toMin(l.start), end: toMin(l.end) }))
      .sort((a, b) => a.start - b.start),
  );
  const ends = people
    .map((p, i) => ({ label: p.label, end: busy[i].length ? Math.max(...busy[i].map((b) => b.end)) : null }))
    .sort((a, b) => (a.end ?? -1) - (b.end ?? -1));
  const all = busy.flat().sort((a, b) => a.start - b.start);
  if (!all.length) return { after: null, ends, gaps: [] };
  // Merge everyone's lessons into the times when at least one of them is in class; the holes are the common gaps.
  const merged: { start: number; end: number }[] = [];
  for (const b of all) {
    const last = merged[merged.length - 1];
    if (last && b.start <= last.end) last.end = Math.max(last.end, b.end);
    else merged.push({ ...b });
  }
  const gaps = merged
    .slice(1)
    .map((m, i) => ({ start: merged[i].end, end: m.start }))
    .filter((g) => g.end - g.start >= minGap);
  return { after: merged[merged.length - 1].end, ends, gaps };
}

export const hhmm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
