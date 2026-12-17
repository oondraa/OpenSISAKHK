import logo from "../../public/icon.svg?raw";
import { cache } from "./api";

/**
 * The openKYBERNA app icon in its few colourways, built from the letter paths of public/icon.svg (scripts/brand.ts),
 * so "open KYBERNA" is drawn the same everywhere. The old Open SIS and Liquid Glass icons went with the rebrand.
 */
export type IconId = "kyb-dark" | "kyb-ember" | "kyb-mono";
export type IconChoice = IconId | "auto";

interface Look {
  label: string;
  /** background: one colour, or a top-left → bottom-right gradient */
  bg: string | [string, string];
  open: string;
  sis: string;
  /** hairline round the edge, so a light icon doesn't melt into a light page */
  ring?: string;
}

export const ICONS: Record<IconId, Look> = {
  "kyb-dark": { label: "Výchozí", bg: "#0E0E10", open: "#F6F3EE", sis: "#FF5A1F" },
  "kyb-ember": { label: "Oranžová", bg: "#FF5A1F", open: "#0E0E10", sis: "#0E0E10" },
  "kyb-mono": { label: "Černobílá", bg: "#000000", open: "rgba(246,243,238,0.6)", sis: "#F6F3EE" },
};

export const ICON_GROUPS: { title: string; ids: IconId[] }[] = [{ title: "openKYBERNA", ids: ["kyb-dark", "kyb-ember", "kyb-mono"] }];

const [OPEN_PATH, SIS_PATH] = [...logo.matchAll(/<path fill="[^"]+" d="([^"]+)"/g)].map((m) => m[1]);

export const savedIcon = (): IconChoice => cache.get<IconChoice>("icon") ?? "auto";

/** "auto" and any icon id from before the rebrand mean the default dark icon. */
export function resolveIcon(choice: IconChoice = savedIcon()): IconId {
  return choice !== "auto" && choice in ICONS ? choice : "kyb-dark";
}

export function iconSvg(id: IconId) {
  const l = ICONS[id];
  const fill = typeof l.bg === "string" ? l.bg : "url(#bg)";
  const grad = typeof l.bg === "string" ? "" : `<defs><linearGradient id="bg" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="${l.bg[0]}"/><stop offset="1" stop-color="${l.bg[1]}"/></linearGradient></defs>`;
  const ring = l.ring ? `<rect x="2" y="2" width="508" height="508" rx="118" fill="none" stroke="${l.ring}" stroke-width="4"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${grad}<rect width="512" height="512" rx="120" fill="${fill}"/>${ring}<path fill="${l.open}" d="${OPEN_PATH}"/><path fill="${l.sis}" d="${SIS_PATH}"/></svg>`;
}

export const iconUrl = (id: IconId) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(iconSvg(id))}`;

/** iOS reads the touch icon when the app is added to the home screen and wants a PNG. */
function pngUrl(id: IconId, size: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = size;
      c.getContext("2d")!.drawImage(img, 0, 0, size, size);
      resolve(c.toDataURL("image/png"));
    };
    img.onerror = reject;
    img.src = iconUrl(id);
  });
}

let shown: IconId | null = null;

/** Tab icon and the icon a new home-screen shortcut gets. An already installed app keeps the icon it was added with. */
export function applyIcon() {
  const id = resolveIcon();
  if (id === shown) return;
  shown = id;
  for (const el of document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]')) el.remove();
  const link = document.createElement("link");
  link.rel = "icon";
  link.type = "image/svg+xml";
  link.href = iconUrl(id);
  document.head.appendChild(link);
  pngUrl(id, 180)
    .then((url) => {
      if (shown === id) document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]')?.setAttribute("href", url);
    })
    .catch(() => {});
}

export function setIcon(choice: IconChoice) {
  cache.set("icon", choice);
  applyIcon();
}
