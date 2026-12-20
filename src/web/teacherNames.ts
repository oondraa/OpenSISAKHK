// The school's staff list (kyberna.cz/kontakt/zamestnanci, its /js/zamestnanci-seznam.json), copied 2026-12-20.
// TeacherID there is the timetable code in lower case. The list has no phone numbers: only the school's own.

export type StaffGroup = "vedeni" | "sekretariat" | "ucitel" | "externi" | "domov";

export interface Staff {
  code: string;
  name: string;
  last: string;
  email: string;
  group: StaffGroup;
  /** kabinet, "DM" = domov mládeže */
  room: string;
  position?: string;
  subjects?: string;
}

export const GROUPS: { id: StaffGroup; label: string }[] = [
  { id: "vedeni", label: "Vedení školy" },
  { id: "sekretariat", label: "Sekretariát" },
  { id: "ucitel", label: "Učitelé" },
  { id: "externi", label: "Externí učitelé" },
  { id: "domov", label: "Domov mládeže" },
];

/** The school's switchboard: the staff list has no personal numbers. */
export const SCHOOL_PHONES = ["+420 495 518 777", "+420 491 114 324"];

// prettier-ignore
export const STAFF: Staff[] = [
  { code: "BA", name: "Tomáš Bažant", last: "Bažant", email: "bazant.tomas@kyberna.cz", group: "externi", room: "312", subjects: "Programování" },
  { code: "BE", name: "Bc. Libor Beneš", last: "Beneš", email: "benes.libor@kyberna.cz", group: "domov", room: "DM", position: "Vychovatel", subjects: "Tělesná výchova" },
  { code: "BO", name: "Mgr. Klára Borčická", last: "Borčická", email: "borcicka.klara@kyberna.cz", group: "ucitel", room: "405", subjects: "Český jazyk" },
  { code: "BS", name: "Mgr. Dagmar Bursová", last: "Bursová", email: "bursova.dagmar@kyberna.cz", group: "ucitel", room: "402", position: "Třídní učitelka T2", subjects: "Matematika" },
  { code: "DU", name: "Mgr. Michaela Ducháčková", last: "Ducháčková", email: "duchackova.michaela@kyberna.cz", group: "ucitel", room: "405", subjects: "Český jazyk, Občanská nauka" },
  { code: "FI", name: "Mgr. Bc. Bc. Nathaniel Filip, MBA. LLM.", last: "Filip", email: "filip.nathaniel@kyberna.cz", group: "externi", room: "207", subjects: "Občanská nauka, Základy přírodních věd" },
  { code: "HR", name: "Bc. Radka Hromádková Jandíková", last: "Hromádková Jandíková", email: "hromadkova.radka@kyberna.cz", group: "domov", room: "DM", position: "Vychovatelka" },
  { code: "HS", name: "Ing. Milan Hloušek", last: "Hloušek", email: "hlousek.milan@kyberna.cz", group: "ucitel", room: "312", position: "Třídní učitel T3", subjects: "Programování, Algoritmy, Výpočetní technika" },
  { code: "HU", name: "Ing. Jiří Hloušek", last: "Hloušek", email: "hlousek.jiri@kyberna.cz", group: "ucitel", room: "308", position: "Třídní učitel T1", subjects: "Základy elektrotechniky" },
  { code: "HY", name: "Jaroslav Hývl, DiS.", last: "Hývl", email: "hyvl.jaroslav@kyberna.cz", group: "ucitel", room: "318", position: "Třídní učitel G2", subjects: "Výpočetní technika, 3D modelování, Grafický design" },
  { code: "JU", name: "Miluše Jungová", last: "Jungová", email: "jungova.miluse@kyberna.cz", group: "sekretariat", room: "315", position: "Sekretářka" },
  { code: "KR", name: "Mgr. Zlata Karpíšková", last: "Karpíšková", email: "karpiskova.zlata@kyberna.cz", group: "ucitel", room: "308", subjects: "Matematika" },
  { code: "KT", name: "Mgr. Eva Kuntová", last: "Kuntová", email: "kuntova.eva@kyberna.cz", group: "ucitel", room: "203", subjects: "Anglický jazyk" },
  { code: "LA", name: "Ing. Jan Lang", last: "Lang", email: "lang.jan@kyberna.cz", group: "vedeni", room: "316", position: "Zástupce ředitele", subjects: "Fyzika" },
  { code: "LE", name: "Tomáš Lenc", last: "Lenc", email: "lenc.tomas@kyberna.cz", group: "externi", room: "312" },
  { code: "LG", name: "Martina Langová", last: "Langová", email: "langova.martina@kyberna.cz", group: "vedeni", room: "316", position: "Zástupkyně ředitele" },
  { code: "LN", name: "Ing. Matěj Lang", last: "Lang", email: "lang.matej@kyberna.cz", group: "vedeni", room: "316", position: "Ředitel školy", subjects: "Programování, Mikroprocesory" },
  { code: "LO", name: "Ing. Roman Loskot, PhD.", last: "Loskot", email: "loskot.roman@kyberna.cz", group: "ucitel", room: "308", subjects: "Základy elektrotechniky, Elektronická zařízení, Automatizační technika" },
  { code: "LV", name: "Ing. Kateřina Langová, DiS.", last: "Langová", email: "langova.katerina@kyberna.cz", group: "vedeni", room: "316", position: "Public relations" },
  { code: "MA", name: "Jaroslav Maťátko", last: "Maťátko", email: "matatko.jaroslav@kyberna.cz", group: "ucitel", room: "319", subjects: "Dílenská cvičení, Bezpečnost v elektrotechnice" },
  { code: "MC", name: "Bc. Martin Mercl, DiS.", last: "Mercl", email: "mercl.martin@kyberna.cz", group: "ucitel", room: "212", subjects: "Navrhování webových stránek, Digitální video" },
  { code: "MH", name: "Mgr. Štěpán Mach", last: "Mach", email: "mach.stepan@kyberna.cz", group: "ucitel", room: "402", position: "Třídní učitel T4", subjects: "Anglický jazyk, Tělesná výchová" },
  { code: "MJ", name: "PhDr. Josef Matějus, PhD.", last: "Matějus", email: "matejus.josef@kyberna.cz", group: "ucitel", room: "207", subjects: "Technické kreslení, Fyzika" },
  { code: "MR", name: "Mgr. Martin Markoš, PhD.", last: "Markoš", email: "markos.martin@kyberna.cz", group: "ucitel", room: "405", subjects: "Český jazyk" },
  { code: "MT", name: "Mgr. Petra Matějková", last: "Matějková", email: "matejkova.petra@kyberna.cz", group: "ucitel", room: "203", subjects: "Anglický jazyk" },
  { code: "MV", name: "Mgr. Ilona Mayerová", last: "Mayerová", email: "mayerova.ilona@kyberna.cz", group: "ucitel", room: "405", position: "Třídní učitelka G4", subjects: "Dějiny výtvarné kultury, Výtvarná příprava" },
  { code: "PE", name: "Ing. Jiří Petera", last: "Petera", email: "petera.jiri@kyberna.cz", group: "ucitel", room: "212", subjects: "Fotografie, Tiskové technologie, Písmo" },
  { code: "PN", name: "Miloslav Penc", last: "Penc", email: "penc.miloslav@kyberna.cz", group: "ucitel", room: "319", position: "Třídní učitel I4", subjects: "Počítačové sítě, Počítačové systémy" },
  { code: "PS", name: "Ing. Petra Silná", last: "Silná", email: "silna.petra@kyberna.cz", group: "sekretariat", room: "315", position: "Sekretářka" },
  { code: "PT", name: "Ondřej Petera", last: "Petera", email: "petera.ondrej@kyberna.cz", group: "externi", room: "312", subjects: "Programování webů, Algoritmy" },
  { code: "PZ", name: "Ing. David Podzimek, DiS.", last: "Podzimek", email: "podzimek.david@kyberna.cz", group: "ucitel", room: "312", position: "Třídní učitel I3", subjects: "Programování" },
  { code: "RA", name: "Mgr. Jana Radoňová", last: "Radoňová", email: "radonova.jana@kyberna.cz", group: "ucitel", room: "203", subjects: "Anglický jazyk" },
  { code: "RE", name: "Mgr. Richard Rejthar", last: "Rejthar", email: "rejthar.richard@kyberna.cz", group: "vedeni", room: "314", position: "Zástupce ředitele", subjects: "Český jazyk" },
  { code: "RO", name: "Mgr. Igor Ročín", last: "Ročín", email: "rocin.igor@kyberna.cz", group: "ucitel", room: "402", subjects: "Tělesná výchova, Občanská nauka" },
  { code: "SA", name: "Mgr. Pavel Švanda", last: "Švanda", email: "svanda.pavel@kyberna.cz", group: "ucitel", room: "203", subjects: "Anglický jazyk" },
  { code: "SO", name: "Mgr. Miloš Šolc", last: "Šolc", email: "solc.milos@kyberna.cz", group: "ucitel", room: "207", subjects: "Výtvarná příprava, Výpočetní technika" },
  { code: "TI", name: "Mgr. Miroslav Tichý", last: "Tichý", email: "tichy.miroslav@kyberna.cz", group: "ucitel", room: "314", subjects: "Matematika" },
  { code: "TK", name: "Mgr. Simona Trnková", last: "Trnková", email: "trnkova.simona@kyberna.cz", group: "ucitel", room: "318", position: "Třídní učitelka G3", subjects: "Dějiny výtvarné kultury" },
  { code: "TR", name: "Mgr. MgA. Pavel Trnka, PhD.", last: "Trnka", email: "trnka.pavel@kyberna.cz", group: "ucitel", room: "318", subjects: "Navrhování a realizace, 3D modelování, Výtvarná příprava, Písmo" },
  { code: "TZ", name: "Tomáš Záhořík", last: "Záhořík", email: "zahorik.tomas@kyberna.cz", group: "domov", room: "DM", position: "Výchovný poradce" },
  { code: "ZE", name: "Ing. Josef Zelba", last: "Zelba", email: "zelba.josef@kyberna.cz", group: "ucitel", room: "207", position: "Třídní učitel I2", subjects: "Výpočetní technika, Ekonomie" },
  { code: "ZM", name: "Ing. Šárka Žemličková", last: "Žemličková", email: "zemlickova.sarka@kyberna.cz", group: "ucitel", room: "203", position: "Třídní učitelka I1", subjects: "Ekonomie, Anglický jazyk" },
];

const BY_CODE = new Map(STAFF.map((s) => [s.code, s]));
export const staffOf = (code: string) => BY_CODE.get(code.toUpperCase());

/** Full name with titles for a timetable code, or undefined for someone not on the list. */
export const teacherName = (code: string): string | undefined => staffOf(code)?.name;

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase();

/** Search by the code or by any part of the name, accents optional ("hlou" finds Hloušek). */
export function teacherMatches(code: string, query: string): boolean {
  const q = fold(query.trim());
  return !q || code.toUpperCase().includes(q) || fold(teacherName(code) ?? "").includes(q);
}

/** Search the staff list: code, name, subjects, position ("G3" finds the class teacher) or office, accents optional. */
export function staffMatches(s: Staff, query: string): boolean {
  const q = fold(query.trim());
  return !q || [s.code, s.name, s.subjects ?? "", s.position ?? "", s.room].some((f) => fold(f).includes(q));
}
