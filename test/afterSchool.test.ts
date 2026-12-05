import { describe, expect, it } from "vitest";
import { publicCounts } from "../src/shared/afterSchool";

describe("publicCounts", () => {
  it("hides small groups and rounds big ones", () => {
    expect(publicCounts([{ place: "futurum", n: 47 }, { place: "aupark", n: 2 }, { place: "park", n: 7 }, { place: "x", n: 99 }])).toEqual({ futurum: 45, park: 7 });
  });
});
