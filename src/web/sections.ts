import { cache } from "./api";
import { isParent } from "./parent";

/** Every part of the app. "more" is the tab bar's overflow list, "settings" has no place in the custom orders. */
export type Tab = "timetable" | "lunch" | "gym" | "rooms" | "teachers" | "tests" | "grades" | "absence" | "projects" | "finance" | "trips" | "friends" | "holidays" | "settings" | "more";
export type Part = Exclude<Tab, "settings" | "more">;

export const LABELS: Record<Tab, string> = {
  timetable: "Rozvrh",
  lunch: "Obědy",
  gym: "Posilovna",
  rooms: "Volné učebny",
  teachers: "Učitelé",
  tests: "Testy",
  grades: "Známky",
  absence: "Absence",
  projects: "Projekty",
  finance: "Finance",
  trips: "SideQuesty",
  friends: "Kámoši",
  holidays: "Prázdniny",
  settings: "Nastavení",
  more: "Více",
};

/** Screens a notification may open directly (/?tab=grades). Not Finance: nothing links straight to the money. */
export const LINKABLE: Tab[] = ["timetable", "lunch", "gym", "rooms", "teachers", "tests", "grades", "absence", "projects", "trips", "friends", "holidays", "settings"];

/** Home: the timetable is always the big tile on top, these follow in pairs (an odd last one as a slim bar). */
export const HOME_DEFAULT: Part[] = ["grades", "tests", "absence", "lunch", "rooms", "gym", "trips", "friends", "holidays", "projects", "teachers", "finance"];
/** Tab bar: the first TAB_SLOTS are in the bar, the rest under "Více" (with Settings). */
export const TABS_DEFAULT: Part[] = ["timetable", "lunch", "grades", "tests", "absence", "gym", "rooms", "teachers", "trips", "friends", "holidays", "projects", "finance"];
export const TAB_SLOTS = 4;

/**
 * What a parent sees: the child's timetable, grades and lunches, and the school's own pages. Not the students'
 * things (tests the class shares, friends, trips, the gym, free rooms, project choices). Absence and money come
 * from the pages SIS keeps per student (/Absent/Student/{id}, /Finance/Info/{id}).
 */
export const PARENT_PARTS: Part[] = ["timetable", "grades", "absence", "lunch", "finance", "teachers", "holidays"];

/** A saved order, repaired: unknown ids dropped, parts added in a later version appended. */
function load(key: string, all: Part[]): Part[] {
  const allowed = isParent() ? all.filter((p) => PARENT_PARTS.includes(p)) : all;
  const saved = (cache.get<string[]>(key) ?? []).filter((s): s is Part => allowed.includes(s as Part));
  return [...new Set([...saved, ...allowed])];
}

export const homeOrder = () => load("homeOrder", HOME_DEFAULT);
export const tabOrder = () => load("tabOrder", TABS_DEFAULT);
export const saveHomeOrder = (order: Part[]) => cache.set("homeOrder", order);
export const saveTabOrder = (order: Part[]) => cache.set("tabOrder", order);
