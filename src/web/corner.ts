import { createContext, useContext, useEffect, useRef } from "react";

/** The bottom-left action a screen offers, or none. */
export interface Corner {
  label: string;
  run: () => void;
}
export const CornerContext = createContext<((c: Corner | null) => void) | null>(null);

/** Shows `corner` in the bottom left while the screen is open (only in the switcher layout; elsewhere nothing). */
export function useCorner(corner: Corner | null) {
  const set = useContext(CornerContext);
  const latest = useRef(corner);
  latest.current = corner;
  const label = corner?.label;
  useEffect(() => {
    if (!set) return;
    set(label ? { label, run: () => latest.current?.run() } : null);
    return () => set(null);
  }, [set, label]);
}
