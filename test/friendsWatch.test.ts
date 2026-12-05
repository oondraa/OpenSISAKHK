import { describe, expect, it } from "vitest";
import { compareTimetable, friendMessage } from "../src/shared/watch";
import type { Day, Lesson } from "../src/worker/parse";

const lesson = (start: string, end: string, subject: string, extra: Partial<Lesson> = {}) =>
  ({ start, end, subject, room: "12", teacher: "Nov", group: "", period: 0, changed: false, cancelled: false, added: false, ...extra }) as unknown as Lesson;
const day = (date: string, lessons: Lesson[]) => ({ date, label: "", lessons, lunch: null }) as unknown as Day;

describe("Kámoši notifications", () => {
  it("reports a dropped last lesson with the new end", async () => {
    const before = [day("2026-12-07", [lesson("8:00", "8:45", "M"), lesson("8:55", "9:40", "ČJ"), lesson("9:55", "10:40", "TV")])];
    const after = [day("2026-12-07", [lesson("8:00", "8:45", "M"), lesson("8:55", "9:40", "ČJ"), lesson("9:55", "10:40", "TV", { cancelled: true })])];
    const first = await compareTimetable(undefined, before, "2026-12-07");
    expect(first.changes).toEqual([]);
    const second = await compareTimetable(first.next, after, "2026-12-07");
    expect(second.changes).toHaveLength(1);
    const msg = friendMessage("ZŠ Sever · 9.C", second.changes, after, "2026-12-07");
    expect(msg).toMatchObject({ title: "ZŠ Sever · 9.C", url: "/?tab=friends" });
    expect(msg.body).toBe("Dnes: 9:55 odpadá → končí 9:40");
  });

  it("says volno when the whole day drops", async () => {
    const before = [day("2026-12-08", [lesson("8:00", "8:45", "M")])];
    const after = [day("2026-12-08", [])];
    const r = await compareTimetable((await compareTimetable(undefined, before, "2026-12-07")).next, after, "2026-12-07");
    expect(friendMessage("GBN · 2.A", r.changes, after, "2026-12-07").body).toBe("Út 8. 12.: 8:00 odpadá → volno");
  });
});
