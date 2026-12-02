// Who is behind the timetable's initials: the school's staff list (kyberna.cz/kontakt/zamestnanci, its
// /js/zamestnanci-seznam.json), copied 2026-12-02. TeacherID there is the timetable code in lower case.
export const TEACHER_NAMES: Record<string, string> = {
  BA: "Tomáš Bažant",
  BE: "Bc. Libor Beneš",
  BO: "Mgr. Klára Borčická",
  BS: "Mgr. Dagmar Bursová",
  DU: "Mgr. Michaela Ducháčková",
  FI: "Mgr. Bc. Bc. Nathaniel Filip, MBA. LLM.",
  HR: "Bc. Radka Hromádková Jandíková",
  HS: "Ing. Milan Hloušek",
  HU: "Ing. Jiří Hloušek",
  HY: "Jaroslav Hývl, DiS.",
  JU: "Miluše Jungová",
  KR: "Mgr. Zlata Karpíšková",
  KT: "Mgr. Eva Kuntová",
  LA: "Ing. Jan Lang",
  LE: "Tomáš Lenc",
  LG: "Martina Langová",
  LN: "Ing. Matěj Lang",
  LO: "Ing. Roman Loskot, PhD.",
  LV: "Ing. Kateřina Langová, DiS.",
  MA: "Jaroslav Maťátko",
  MC: "Bc. Martin Mercl, DiS.",
  MH: "Mgr. Štěpán Mach",
  MJ: "PhDr. Josef Matějus, PhD.",
  MR: "Mgr. Martin Markoš, PhD.",
  MT: "Mgr. Petra Matějková",
  MV: "Mgr. Ilona Mayerová",
  PE: "Ing. Jiří Petera",
  PN: "Miloslav Penc",
  PS: "Ing. Petra Silná",
  PT: "Ondřej Petera",
  PZ: "Ing. David Podzimek, DiS.",
  RA: "Mgr. Jana Radoňová",
  RE: "Mgr. Richard Rejthar",
  RO: "Mgr. Igor Ročín",
  SA: "Mgr. Pavel Švanda",
  SO: "Mgr. Miloš Šolc",
  TI: "Mgr. Miroslav Tichý",
  TK: "Mgr. Simona Trnková",
  TR: "Mgr. MgA. Pavel Trnka, PhD.",
  TZ: "Tomáš Záhořík",
  ZE: "Ing. Josef Zelba",
  ZM: "Ing. Šárka Žemličková",
};

/** Full name with titles for a timetable code, or undefined for someone not on the list. */
export const teacherName = (code: string): string | undefined => TEACHER_NAMES[code.toUpperCase()];

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase();

/** Search by the code or by any part of the name, accents optional ("hlou" finds Hloušek). */
export function teacherMatches(code: string, query: string): boolean {
  const q = fold(query.trim());
  return !q || code.toUpperCase().includes(q) || fold(teacherName(code) ?? "").includes(q);
}
