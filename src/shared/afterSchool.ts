// "Kam po škole": the places a student can say they're heading after school today (Kámoši). A fixed short list on
// purpose: free text would be a chat, and fine-grained places would tell who's where.

export const AFTER_SCHOOL_PLACES = [
  { id: "futurum", label: "Futurum" },
  { id: "aupark", label: "Aupark" },
  { id: "atrium", label: "Atrium" },
  { id: "centrum", label: "Centrum" },
  { id: "park", label: "Park / Jiráskovy sady" },
  { id: "sport", label: "Sport / trénink" },
  { id: "domu", label: "Domů" },
] as const;

export type AfterSchoolPlace = (typeof AFTER_SCHOOL_PLACES)[number]["id"];

export const isAfterSchoolPlace = (v: unknown): v is AfterSchoolPlace => AFTER_SCHOOL_PLACES.some((p) => p.id === v);

/** Fewer people than this at a place show as nothing: a count of one or two would point at someone. */
export const AFTER_SCHOOL_MIN = 3;

/** The counts others see: only places with enough people, larger ones rounded ("~45"). */
export function publicCounts(rows: { place: string; n: number }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) {
    if (!isAfterSchoolPlace(r.place) || r.n < AFTER_SCHOOL_MIN) continue;
    out[r.place] = r.n >= 20 ? Math.round(r.n / 5) * 5 : r.n;
  }
  return out;
}
