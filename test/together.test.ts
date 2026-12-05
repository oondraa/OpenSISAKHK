import { describe, expect, it } from "vitest";
import { together } from "../src/shared/together";

const l = (start: string, end: string, cancelled = false) => ({ start, end, cancelled });

describe("together", () => {
  it("finds when everyone is out and common gaps", () => {
    const r = together([
      { label: "Ty", lessons: [l("8:00", "8:45"), l("8:55", "9:40"), l("11:50", "12:35")] },
      { label: "GJKT · 1.A", lessons: [l("8:00", "8:45"), l("12:40", "13:25"), l("13:30", "14:15", true)] },
    ]);
    expect(r.after).toBe(13 * 60 + 25);
    expect(r.ends.map((e) => e.label)).toEqual(["Ty", "GJKT · 1.A"]);
    expect(r.gaps).toEqual([{ start: 9 * 60 + 40, end: 11 * 60 + 50 }]);
  });

  it("someone without school doesn't hold anyone up", () => {
    const r = together([{ label: "Ty", lessons: [l("8:00", "12:00")] }, { label: "ZŠ", lessons: [] }]);
    expect(r.after).toBe(12 * 60);
    expect(r.ends[0]).toEqual({ label: "ZŠ", end: null });
  });

  it("nobody has school", () => {
    expect(together([{ label: "Ty", lessons: [] }]).after).toBeNull();
  });
});
