import { describe, expect, it } from "vitest";
import { backToSchool, dayOff, eventsOn, onlineDay } from "../src/shared/schoolYear";

describe("school calendar 2026/27", () => {
  it("has the page's 25 online days, holidays left out", () => {
    expect(onlineDay("2026-09-29")).toEqual({ n: 1, of: 25 });
    expect(onlineDay("2027-05-07")).toEqual({ n: 25, of: 25 });
    expect(onlineDay("2026-11-17")).toBeNull();
  });
  it("knows days off and when school starts again", () => {
    expect(dayOff("2026-12-23")?.kind).toBe("vanoce");
    expect(dayOff("2026-12-22")).toBeNull();
    expect(backToSchool("2027-01-03")).toBe("2027-01-04");
    // Easter: holiday Thursday, Good Friday, Easter Monday in a row.
    expect(backToSchool("2027-03-25")).toBe("2027-03-30");
    expect(backToSchool("2026-10-28")).toBe("2026-11-02");
  });
  it("lists the day's events", () => {
    expect(eventsOn("2027-01-25").map((e) => e.name)).toEqual(["Zkouškové období", "Zkoušky k doplnění klasifikace", "Projektový den – prezentace projektů"]);
  });
});
