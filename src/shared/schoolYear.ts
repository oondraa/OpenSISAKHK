/**
 * The school's own calendar for 2026/27, copied from https://kyberna.cz/organizace-skolniho-roku (2026-12-20).
 * SIS doesn't know it: it keeps a normal timetable on holidays (23. 12. had lessons) and gives no dates of the
 * online weeks. The page fills April–June "v průběhu ledna": update this then.
 */

/** What kind of day off: picks the card's look. */
export type OffKind = "svatek" | "podzim" | "vanoce" | "pololeti" | "jaro" | "velikonoce" | "leto";

export interface DayOff {
  kind: OffKind;
  name: string;
  from: string;
  to: string;
  /** one short line under the name */
  note?: string;
}

export interface SchoolEvent {
  from: string;
  to: string;
  name: string;
  /** who it's for, when not the whole school */
  who?: string;
}

export const YEAR = { start: "2026-09-01", firstHalfEnd: "2027-01-28", secondHalfStart: "2027-02-01", end: "2027-06-30" };

export const DAYS_OFF: DayOff[] = [
  { kind: "svatek", name: "Den české státnosti", from: "2026-09-28", to: "2026-09-28", note: "Svatý Václav" },
  { kind: "svatek", name: "Vznik Československa", from: "2026-10-28", to: "2026-10-28", note: "28. října 1918" },
  { kind: "podzim", name: "Podzimní prázdniny", from: "2026-10-29", to: "2026-10-30" },
  { kind: "svatek", name: "Den boje za svobodu a demokracii", from: "2026-11-17", to: "2026-11-17", note: "1939 · 1989" },
  { kind: "vanoce", name: "Vánoční prázdniny", from: "2026-12-23", to: "2027-01-03" },
  { kind: "pololeti", name: "Pololetní prázdniny", from: "2027-01-29", to: "2027-01-29", note: "Vysvědčení máš za sebou" },
  { kind: "jaro", name: "Jarní prázdniny", from: "2027-03-08", to: "2027-03-12" },
  { kind: "velikonoce", name: "Velikonoční prázdniny", from: "2027-03-25", to: "2027-03-25" },
  { kind: "svatek", name: "Velký pátek", from: "2027-03-26", to: "2027-03-26", note: "Státní svátek" },
  { kind: "svatek", name: "Velikonoční pondělí", from: "2027-03-29", to: "2027-03-29", note: "Státní svátek" },
  // Not a line on the page: its intro ends the year on Wednesday 30 June.
  { kind: "leto", name: "Letní prázdniny", from: "2027-07-01", to: "2027-08-31" },
];

/** The page's "Online výuka" list: 25 days in all ("se mohou v průběhu roku změnit"). */
export const ONLINE: { from: string; to: string }[] = [
  { from: "2026-09-29", to: "2026-10-02" },
  { from: "2026-10-26", to: "2026-10-27" },
  { from: "2026-11-16", to: "2026-11-16" },
  { from: "2026-11-18", to: "2026-11-20" },
  { from: "2026-12-21", to: "2026-12-22" },
  { from: "2027-03-22", to: "2027-03-24" },
  { from: "2027-04-12", to: "2027-04-16" },
  { from: "2027-05-03", to: "2027-05-07" },
];

const one = (date: string, name: string, who?: string): SchoolEvent => ({ from: date, to: date, name, who });

export const EVENTS: SchoolEvent[] = [
  one("2026-09-01", "Zahájení školního roku"),
  { from: "2026-09-01", to: "2026-09-02", name: "Maturita – didaktické testy", who: "maturanti" },
  one("2026-09-03", "Maturita – ústní část", "maturanti"),
  { from: "2026-09-09", to: "2026-09-13", name: "Jičín – Město pohádky" },
  { from: "2026-09-14", to: "2026-09-18", name: "Kurz kresby a malby v přírodě", who: "G1, G2" },
  one("2026-09-22", "Školení pedagogů"),
  one("2026-09-30", "Testování Cambridge"),
  one("2026-10-08", "MSV Brno", "I3, T3, I4, T4"),
  one("2026-10-09", "Den otevřených dveří"),
  { from: "2026-10-09", to: "2026-10-10", name: "Výstava – Jičín" },
  { from: "2026-10-16", to: "2026-10-17", name: "Výstava – Trutnov" },
  { from: "2026-10-16", to: "2026-10-17", name: "Výstava – Pardubice" },
  one("2026-10-20", "Výstava – Havlíčkův Brod"),
  one("2026-10-21", "Výstava – Chrudim"),
  { from: "2026-10-23", to: "2026-10-24", name: "Výstava – Rychnov nad Kněžnou" },
  one("2026-11-05", "Výstava – Žďár nad Sázavou"),
  { from: "2026-11-06", to: "2026-11-07", name: "Výstava – Náchod" },
  one("2026-11-13", "Výstava – Jihlava"),
  { from: "2026-11-13", to: "2026-11-14", name: "Výstava – Hradec Králové" },
  one("2026-11-14", "Den otevřených dveří"),
  one("2026-11-19", "Testování Cambridge"),
  one("2026-11-20", "Výstava – Pardubice"),
  one("2026-11-24", "Pedagogická rada – 1. čtvrtletí"),
  one("2026-11-27", "Schůzky s rodiči"),
  one("2026-12-01", "Přihlášky k maturitě", "maturanti"),
  one("2026-12-02", "Adventní exkurze"),
  one("2026-12-11", "Den otevřených dveří"),
  one("2026-12-22", "Konec zimního období", "VOŠ"),
  { from: "2027-01-02", to: "2027-01-31", name: "Zkouškové období", who: "VOŠ" },
  one("2027-01-04", "Zpátky po Vánocích"),
  one("2027-01-16", "Den otevřených dveří"),
  { from: "2027-01-20", to: "2027-01-22", name: "Zkoušky k doplnění klasifikace" },
  one("2027-01-22", "Odevzdání pololetních zpráv z projektů"),
  one("2027-01-25", "Zkoušky k doplnění klasifikace"),
  one("2027-01-26", "Pedagogická rada – 1. pololetí"),
  one("2027-01-28", "Vysvědčení – 1. pololetí"),
  one("2027-02-01", "Začátek 2. pololetí"),
  one("2027-02-01", "Začátek letního období", "VOŠ"),
  one("2027-02-12", "Den otevřených dveří"),
  one("2027-02-26", "Maturitní ples"),
  one("2027-06-30", "Vysvědčení – konec školního roku"),
  // "Projektové dny": the page lists only their dates.
  ...["2026-10-22", "2026-11-03", "2026-11-11", "2026-12-03", "2026-12-14", "2027-01-05"].map((d) => one(d, "Projektový den")),
  one("2027-01-25", "Projektový den – prezentace projektů"),
];

const within = (date: string, r: { from: string; to: string }) => date >= r.from && date <= r.to;

export const dayOff = (date: string) => DAYS_OFF.find((d) => within(date, d)) ?? null;

/** Online by the school's plan: which of the year's online days this is (1-based), and how many there are. */
export function onlineDay(date: string): { n: number; of: number } | null {
  const days = ONLINE.flatMap((r) => weekdays(r.from, r.to)).filter((d) => !dayOff(d));
  const i = days.indexOf(date);
  return i < 0 ? null : { n: i + 1, of: days.length };
}

export const eventsOn = (date: string) => EVENTS.filter((e) => within(date, e));

const add = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const weekday = (iso: string) => (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7; // Monday 0

/** Monday to Friday from `from` to `to`, both included. */
export function weekdays(from: string, to: string) {
  const out: string[] = [];
  for (let d = from; d <= to; d = add(d, 1)) if (weekday(d) < 5) out.push(d);
  return out;
}

/** The first weekday after `date` that isn't a day off: when school starts again. */
export function backToSchool(date: string) {
  let d = add(date, 1);
  while (weekday(d) >= 5 || dayOff(d)) d = add(d, 1);
  return d;
}

/** Whole days from `a` to `b`. */
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
