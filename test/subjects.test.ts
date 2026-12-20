import { describe, expect, it } from "vitest";
import { subjectName } from "../src/shared/subjects";

describe("subject names", () => {
  it("translates codes with their group suffix", () => {
    expect(subjectName("MAT")).toBe("Matematika");
    expect(subjectName("PRGr")).toBe("Programování");
    expect(subjectName("AGJ2")).toBe("Anglický jazyk");
    expect(subjectName("3DMz")).toBe("3D modelování");
    expect(subjectName("Třh")).toBe("Třídnická hodina");
  });
  it("leaves unknown codes alone", () => {
    expect(subjectName("XYZ")).toBe("XYZ");
    expect(subjectName("B06")).toBe("B06");
  });
});

import { parseChildren, prettyLogin } from "../src/worker/parse";

describe("parent's children", () => {
  it("reads the links of Výběr studenta", () => {
    const html = `<h2>Výběr studenta</h2><table><tr><td><a href="/Classification/StudentMark/12932">zajicek.ondrej</a></td></tr>
      <tr><td><a href="/Classification/StudentMark/13001">Eliška Zajíčková</a></td></tr><tr><td><a href="/Classification/StudentMark/12932">again</a></td></tr></table>`;
    expect(parseChildren(html)).toEqual([
      { id: "12932", name: "Ondrej Zajicek" },
      { id: "13001", name: "Eliška Zajíčková" },
    ]);
  });
  it("finds none on a student's page", () => {
    expect(parseChildren("<h2>Klasifikace</h2>")).toEqual([]);
  });
  it("turns a login into a name", () => {
    expect(prettyLogin("novak.jan")).toBe("Jan Novak");
    expect(prettyLogin("Jan Novák")).toBe("Jan Novák");
  });
});
