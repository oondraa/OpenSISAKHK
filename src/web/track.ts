import { VERSION } from "./version";

/**
 * Usage for the admin panel (worker/admin.ts): one "open" per app start and a count per screen visited, sent in
 * small batches to /api/ping (on start, every two minutes, and when the app goes to the background). Only for a
 * signed-in student; nothing from SIS. Said in Nastavení → Soukromí.
 */

const screens: Record<string, number> = {};
let opened = false;
let timer: number | undefined;

function platform() {
  const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) return standalone ? "ios-pwa" : "web";
  if (/Android/.test(ua)) return standalone ? "android-pwa" : "web";
  return matchMedia("(pointer: fine)").matches ? "desktop" : "web";
}

function flush() {
  if (!opened && !Object.keys(screens).length) return;
  if (import.meta.env.DEV && localStorage.getItem("osis:devMock")) return;
  const body = JSON.stringify({ open: opened, screens: { ...screens }, version: VERSION, platform: platform() });
  opened = false;
  for (const k of Object.keys(screens)) delete screens[k];
  fetch("/api/ping", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true, credentials: "same-origin" }).catch(() => {});
}

/** Call once the student is signed in. */
export function trackStart() {
  if (timer !== undefined) return;
  opened = true;
  flush();
  timer = window.setInterval(flush, 120_000);
  addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
    else opened = true; // back from the background counts as opening the app again
  });
}

export function trackScreen(name: string) {
  screens[name] = (screens[name] ?? 0) + 1;
}
