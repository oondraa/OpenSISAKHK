import { describe, expect, it } from "vitest";
import { parseGroups, parseSchools, parseTimetable } from "../src/worker/friends";

// Shapes recorded from OpenŠtudent's public API (src/worker/index.ts, src/shared/types.ts), trimmed.
const schoolsFile = {
  schools: [
    { id: "zs-sever", nick: "ZŠ Sever", name: "Základní škola Sever", level: "ZŠ", logo: "https://os/brands/sever.png", supported: true, classes: ["9.A", "9.C"] },
    { id: "gjkt", nick: "Gymnázium J. K. Tyla", name: "Gymnázium J. K. Tyla", level: "SŠ", logo: null, supported: true, classes: ["1.A"] },
    // Dropped: doesn't publish a timetable, and one with no classes to follow.
    { id: "nope", nick: "Bez rozvrhu", name: "x", level: "SŠ", logo: null, supported: false, classes: ["1.A"] },
    { id: "empty", nick: "Prázdná", name: "x", level: "ZŠ", logo: null, supported: true, classes: [] },
  ],
};

const ttFile = {
  week: "2026-11-30",
  school: "zs-sever",
  class: "9.C",
  fetched: "2026-11-30T06:00:00Z",
  weeks: ["2026-11-30", "2026-12-07"],
  days: [
    {
      date: "2026-11-30",
      label: "30. pondělí",
      lunch: { start: "11:40", end: "12:10" },
      lessons: [
        { id: null, subject: "ČJ", subjectName: "Český jazyk", start: "8:00", end: "8:45", room: "12", group: "", teacher: "NOV", changed: false, cancelled: false, added: false, meet: null },
        { id: null, subject: "M", subjectName: "Matematika", start: "8:55", end: "9:40", room: "12", group: "", teacher: "SVO", changed: false, cancelled: true, added: false, meet: null },
      ],
    },
  ],
};

describe("parseSchools", () => {
  it("keeps supported schools that have classes, with nick/logo/classes", () => {
    const list = parseSchools(schoolsFile);
    expect(list.map((s) => s.id)).toEqual(["zs-sever", "gjkt"]);
    expect(list[0]).toEqual({ id: "zs-sever", nick: "ZŠ Sever", name: "Základní škola Sever", level: "ZŠ", logo: "https://os/brands/sever.png", classes: ["9.A", "9.C"] });
    expect(list[1].logo).toBeNull();
  });

  it("is empty for junk or a missing list", () => {
    expect(parseSchools(null)).toEqual([]);
    expect(parseSchools({})).toEqual([]);
    expect(parseSchools({ schools: "x" })).toEqual([]);
  });
});

describe("parseGroups", () => {
  it("reads the string list", () => {
    expect(parseGroups({ groups: ["A", "B", "Nj"] })).toEqual(["A", "B", "Nj"]);
    expect(parseGroups({ groups: [] })).toEqual([]);
    expect(parseGroups(null)).toEqual([]);
    expect(parseGroups({ groups: [1, "A"] })).toEqual(["A"]);
  });
});

describe("parseTimetable", () => {
  const fallback = { week: "2026-11-30", school: "zs-sever", cls: "9.C" };

  it("maps the week, keeping the shared lesson shape (incl. cancelled)", () => {
    const tt = parseTimetable(ttFile, fallback);
    expect(tt.week).toBe("2026-11-30");
    expect(tt.weeks).toEqual(["2026-11-30", "2026-12-07"]);
    expect(tt.error).toBeUndefined();
    expect(tt.days).toHaveLength(1);
    expect(tt.days[0].lessons[1].cancelled).toBe(true);
    expect(tt.days[0].lessons[0].subjectName).toBe("Český jazyk");
  });

  it("passes OpenŠtudent's error states through with empty days", () => {
    expect(parseTimetable({ week: "2026-11-30", days: [], error: "bad_class" }, fallback).error).toBe("bad_class");
    const none = parseTimetable(null, fallback);
    expect(none.error).toBe("no_data");
    expect(none.days).toEqual([]);
    expect(none.school).toBe("zs-sever");
  });
});
