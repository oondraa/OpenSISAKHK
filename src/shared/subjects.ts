/**
 * Full names of the timetable's subject codes. SIS has no list of them anywhere (the timetable, absence and the
 * subject election show only codes), so this is put together from every code in the school-wide timetable and the
 * subjects the teachers list on kyberna.cz/kontakt/zamestnanci (2026-12-20). Codes not here stay as they are.
 */
export const SUBJECTS: Record<string, string> = {
  "3DM": "3D modelování",
  AGJ: "Anglický jazyk",
  ANJ: "Anglický jazyk",
  ALG: "Algoritmy",
  AUT: "Automatizační technika",
  CJL: "Český jazyk a literatura",
  DIC: "Dílenská cvičení",
  DVK: "Dějiny výtvarné kultury",
  EBE: "Bezpečnost v elektrotechnice",
  EKO: "Ekonomie",
  FOT: "Fotografie",
  FYZ: "Fyzika",
  MAT: "Matematika",
  MPT: "Mikroprocesorová technika",
  NAR: "Navrhování a realizace",
  NWS: "Navrhování webových stránek",
  OBN: "Občanská nauka",
  PIS: "Písmo",
  PRG: "Programování",
  PSI: "Počítačové sítě",
  SPJ: "Španělský jazyk",
  TEK: "Technické kreslení",
  TEV: "Tělesná výchova",
  TTE: "Tiskové technologie",
  VYP: "Výtvarná příprava",
  VYT: "Výpočetní technika",
  ZEL: "Základy elektrotechniky",
  ZPV: "Základy přírodních věd",
  TRH: "Třídnická hodina",
};

/**
 * The full name for a timetable code: "PRGr" (group r), "AGJ2" (group 2), "ZELs" all find their subject; the group
 * letter or number is left off. Unknown codes come back unchanged.
 */
export function subjectName(code: string): string {
  const c = code.trim();
  const base = c.replace(/(?<=[A-Z]{2,})([a-z]|\d)$/u, "").toUpperCase().normalize("NFD").replace(/\p{M}/gu, "");
  return SUBJECTS[base] ?? SUBJECTS[c.toUpperCase()] ?? c;
}
