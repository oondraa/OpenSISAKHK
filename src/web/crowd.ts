import { STEP, type Crowd, type CrowdDay } from "../worker/menza";
import { minutes, weekdayIndex } from "./time";

/** The forecast for a date: that day's own, or a usual one for its weekday. */
export function crowdFor(crowd: Crowd | null | undefined, date: string): CrowdDay | null {
  if (!crowd?.available) return null;
  return (crowd.date === date ? crowd.today : null) ?? crowd.typical[weekdayIndex(date) + 1] ?? null;
}

/** Expected queue wait (minutes) when arriving at `t` ("HH:MM"), or null outside the forecast. */
export function waitAt(f: CrowdDay, t: string): number | null {
  const i = Math.floor((minutes(t) - minutes(f.from)) / STEP);
  return i >= 0 && i < f.wait.length ? f.wait[i] : null;
}

export type Verdict = { ok: boolean; text: string };

/** One short word on the queue: what the timetable's lunch row says. */
export function verdict(wait: number | null): Verdict | null {
  if (wait === null) return null;
  if (wait < 2) return { ok: true, text: "bez fronty" };
  return { ok: false, text: `fronta ~${Math.round(wait)} min` };
}
