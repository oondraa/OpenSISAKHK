import { describe, expect, it } from "vitest";
import { gradeIso, recentGrades } from "../src/web/Grades";

const g = (date: string) => ({ date, value: "1", numeric: 1, type: "p", typeName: "", weight: 1, name: date, comment: "" });

describe("recent grades", () => {
  it("dates a grade in the school year", () => {
    expect(gradeIso("9.9.", "2026-12-20")).toBe("2026-09-09");
    expect(gradeIso("15.1.", "2027-02-01")).toBe("2027-01-15");
    expect(gradeIso("20.12.", "2027-02-01")).toBe("2026-12-20");
  });
  it("puts the newest first over all subjects", () => {
    const r = recentGrades([{ name: "A", average: 1, grades: [g("1.10."), g("18.12.")] }, { name: "B", average: 1, grades: [g("17.12.")] }], "2026-12-20");
    expect(r.map((x) => x.iso)).toEqual(["2026-12-18", "2026-12-17", "2026-10-01"]);
  });
});
