import { useEffect, useState } from "react";
import type { Corner } from "./corner";
import { Current, Mode, PartTile, Tile, TimetableRow } from "./Home";
import { GearIcon, HomeIcon, TAB_ICONS, UsersIcon } from "./icons";
import { LABELS, type Part, type Tab } from "./sections";
import { Chevron } from "./ui";
import { useNow } from "./hooks";

/**
 * The "Přepínač" layout (App.tsx): no tab bar, two floating buttons at the bottom like iOS Calendar. On the right
 * the switcher names the open section and opens a menu of all of them, each with its glance; on the left a screen
 * may put one action of its own (the timetable: back to today).
 */

export function Switcher({ current, parts, corner, onSelect }: {
  /** the open section; "overview" is the home overview */
  current: Tab | "overview";
  parts: Part[];
  corner: Corner | null;
  onSelect: (t: Tab | "overview") => void;
}) {
  const [open, setOpen] = useState(false);
  const now = useNow();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open]);
  const pick = (t: Tab | "overview") => {
    setOpen(false);
    onSelect(t);
  };
  const label = current === "overview" ? "Přehled" : LABELS[current];
  const icon = current === "overview" ? <HomeIcon /> : TAB_ICONS[current];

  return (
    <>
      {open && <div className="switch-scrim" onClick={() => setOpen(false)} />}
      {open && (
        <nav className="switch-menu" aria-label="Sekce">
          <button className={`switch-row ${current === "overview" ? "on" : ""}`} onClick={() => pick("overview")}>
            <HomeIcon />
            <span className="switch-label">Přehled</span>
          </button>
          <div className="switch-sep" />
          <Mode.Provider value="menu">
            <Current.Provider value={current}>
              {parts.map((p) =>
                p === "timetable" ? (
                  <TimetableRow key={p} now={now} onOpen={pick} />
                ) : p === "friends" ? (
                  <Tile key={p} id="friends" label={LABELS.friends} icon={<UsersIcon />} onOpen={pick} />
                ) : (
                  <PartTile key={p} part={p} now={now} onOpen={pick} />
                ),
              )}
              <div className="switch-sep" />
              <Tile id="settings" label="Nastavení" icon={<GearIcon />} onOpen={pick} />
            </Current.Provider>
          </Mode.Provider>
        </nav>
      )}
      {corner && !open && (
        <button className="float-pill float-corner" onClick={corner.run}>
          {corner.label}
        </button>
      )}
      <button className={`float-pill float-switch ${open ? "open" : ""}`} aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((o) => !o)}>
        <span className="float-switch-icon">{icon}</span>
        {label}
        <Chevron dir={open ? "down" : "up"} />
      </button>
    </>
  );
}
