import { useEffect, useState } from "react";
import { api, cache } from "./api";
import type { FriendDay, FriendTimetable } from "../worker/friends";

// The followed classes (Kámoši) as stored on this device, and their weeks: shared by the Kámoši screen and the
// "Všichni volno" line in Rozvrh.

/** One followed class, as stored on the device. */
export interface Watch {
  school: string;
  cls: string;
  /** School's short name and logo, kept so the list shows them without re-fetching /schools. */
  nick: string;
  logo: string | null;
  /** Empty/absent = whole class; otherwise only these groups. */
  groups?: string[];
}

export const WATCHED_KEY = "friends:watched";
export const loadWatched = (): Watch[] => cache.get<Watch[]>(WATCHED_KEY) ?? [];
export const watchLabel = (w: Watch) => `${w.nick} · ${w.cls}`;
export const groupsParam = (w: Watch) => (w.groups?.length ? w.groups.join(",") : undefined);
export const weekKey = (w: Watch, monday: string) => `friends-tt:${w.school}:${w.cls}:${groupsParam(w) ?? ""}:${monday}`;

export interface FriendWeek {
  watch: Watch;
  label: string;
  /** null until loaded (or when it failed and nothing is cached). */
  days: FriendDay[] | null;
}

/** Every followed class's week starting `monday`: the cached copy at once, then fresh ones. */
export function useFriendWeeks(monday: string): FriendWeek[] {
  const fromCache = () =>
    loadWatched().map((w) => {
      const tt = cache.get<FriendTimetable>(weekKey(w, monday));
      return { watch: w, label: watchLabel(w), days: tt && (!tt.week || tt.week === monday) ? tt.days : null };
    });
  const [weeks, setWeeks] = useState<FriendWeek[]>(fromCache);
  useEffect(() => {
    let stale = false;
    const watched = loadWatched();
    setWeeks(fromCache());
    if (!watched.length) return;
    Promise.allSettled(watched.map((w) => api.friendsTimetable(w.school, w.cls, monday, groupsParam(w)))).then((rs) => {
      if (stale) return;
      rs.forEach((r, i) => r.status === "fulfilled" && cache.set(weekKey(watched[i], monday), r.value));
      setWeeks(fromCache());
    });
    return () => {
      stale = true;
    };
  }, [monday]);
  return weeks;
}
