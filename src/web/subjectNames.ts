import { cache } from "./api";
import { isParent } from "./parent";
import { subjectName } from "../shared/subjects";

/** Full subject names in the timetable instead of the codes ("Matematika", not "MAT"). Parents get them by default. */
export const fullNames = () => cache.get<boolean>("fullNames") ?? isParent();
export const setFullNames = (on: boolean) => cache.set("fullNames", on);

/** The subject as the timetable shows it: the code, or its full name when that's switched on. */
export const shownSubject = (code: string) => (fullNames() ? subjectName(code) : code);
