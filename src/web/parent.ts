import { api, cache, type Me } from "./api";

/**
 * Parent's view: the same app, signed in with a parent's SIS account. It shows one child at a time (picked in the
 * header and in Settings) and only the parts a parent needs; the rest is the students' own (friends, trips, tests…).
 */
export const parentOf = () => cache.get<Me>("me")?.parent ?? null;
export const isParent = () => !!parentOf();

/** The child shown now, with their first name for headings. */
export function currentChild() {
  const p = parentOf();
  if (!p) return null;
  const kid = p.children.find((k) => k.id === p.child) ?? p.children[0];
  return kid ? { ...kid, first: kid.name.split(" ")[0] } : null;
}

/** What one child's data is cached under: everything read from SIS for them. */
const CHILD_DATA = ["timetable:", "grades", "me"];

/** Shows another child: the server's session changes, this child's cached data goes, the app starts again. */
export async function switchChild(id: string) {
  await api.setChild(id);
  cache.drop(...CHILD_DATA);
  location.replace(location.pathname + location.search.replace(/([?&])child=\d+&?/, "$1").replace(/[?&]$/, ""));
}

/** A notification about another child (/?tab=grades&child=123) switches to them first. True while it does. */
export function followChildLink(): boolean {
  const id = new URLSearchParams(location.search).get("child");
  const p = parentOf();
  if (!id || !p || p.child === id || !p.children.some((k) => k.id === id)) return false;
  switchChild(id).catch(() => {});
  return true;
}
