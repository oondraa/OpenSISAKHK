import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { App } from "./App";
import { applyUi, savedUi } from "./theme";
import { initGlass } from "./glass";
import { lite } from "./spring";
import { onlineDay } from "../shared/schoolYear";
import "@fontsource-variable/archivo/standard.css";
import "@fontsource/archivo-black";
import "./styles.css";

if (lite()) document.documentElement.setAttribute("data-lite", "");
applyUi(savedUi());
initGlass();

// Dev only: a fake location for SideQuesty (useLocation.ts), remembered until ?poloha=off.
if (import.meta.env.DEV) {
  const p = new URLSearchParams(location.search).get("poloha");
  if (p === "off") localStorage.removeItem("osis:devPoloha");
  else if (p) localStorage.setItem("osis:devPoloha", p);
  // ?cas=9:45: the time of day the app pretends it is (time.ts), until ?cas=off.
  const cas = new URLSearchParams(location.search).get("cas");
  if (cas === "off") localStorage.removeItem("osis:devCas");
  else if (cas) localStorage.setItem("osis:devCas", cas);
  // ?mock: the app without SIS, for looking at screens (SideQuesty) in a browser that isn't logged in.
  const mock = new URLSearchParams(location.search).get("mock");
  if (mock === "off") localStorage.removeItem("osis:devMock");
  else if (mock !== null) localStorage.setItem("osis:devMock", "1");
  // ?mock=parent: signed in as a parent of two children (parent.ts), ?mock=student back.
  if (mock === "parent") localStorage.setItem("osis:devParent", localStorage.getItem("osis:devParent") ?? "12932");
  else if (mock !== null) localStorage.removeItem("osis:devParent");
  if (localStorage.getItem("osis:devMock")) {
    localStorage.setItem("osis:loggedIn", "true");
    const kid = localStorage.getItem("osis:devParent");
    const real = window.fetch.bind(window);
    // SIS marks a lesson moved online ("dom") as changed, usually without a Meet link.
    const lesson = (start: string, end: string, subject: string, room = "", meet: string | null = null) =>
      ({ id: null, subject, start, end, room, group: "", teacher: "", changed: room === "dom", cancelled: false, added: false, meet });
    window.fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (!url.includes("/api/")) return real(input, init);
      if (url.includes("/api/timetable")) {
        const week = new URL(url, location.href).searchParams.get("week") ?? new Date().toISOString().slice(0, 10);
        const monday = new Date(`${week}T12:00:00Z`);
        const days = [0, 1, 2, 3, 4].map((i) => {
          const d = new Date(monday.getTime() + i * 86_400_000).toISOString().slice(0, 10);
          return {
            date: d,
            label: "",
            lunch: { start: "11:30", end: "12:20" },
            // Online days by the school's plan are all "dom", as SIS shows them; on holidays SIS keeps the lessons.
            lessons: ((home) => kid === "13001" ? [
              lesson("08:00", "08:45", "DVK", home ? "dom" : "B05"),
              lesson("08:55", "09:40", "VYTz", home ? "dom" : "B06"),
              lesson("10:50", "11:35", "AGJ2", home ? "dom" : "214"),
              lesson("12:20", "13:05", "PISp", home ? "dom" : "B03"),
              lesson("13:10", "13:55", "TEV", home ? "dom" : "TV"),
            ] : [
              lesson("08:00", "08:45", "MAT", home ? "dom" : "A207"),
              lesson("08:55", "09:40", "CJL", home ? "dom" : "403", home ? "https://meet.google.com/abc-defg-hij" : null),
              lesson("10:50", "11:35", "ANJ", home ? "dom" : "214"),
              lesson("12:20", "13:05", "FYZ", home ? "dom" : "305"),
              lesson("13:10", "13:55", "PRG", home ? "dom" : "B104"),
            ])(!!onlineDay(d)),
          };
        });
        return new Response(JSON.stringify({ week, days }), { headers: { "content-type": "application/json" } });
      }
      const json = (v: unknown) => new Response(JSON.stringify(v), { headers: { "content-type": "application/json" } });
      const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(new Date());
      if (url.includes("/api/canteen/crowd")) {
        // OpenŠtudent's forecast for 2026-11-06, as the Worker sends it (5-minute points from 10:45).
        const wait = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.6, 1.3, 1.2, 0, 0, 0, 0, 0, 0, 0, 2.1, 6.2, 9.2, 7.9, 5.4, 2.9, 0.5, 0, 0, 0, 0, 0, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1];
        const day = { from: "10:45", open: ["11:15", "14:30"], wait, crowd: wait.map(() => 0), best: { from: "11:15", to: "11:30", wait: 0 }, peakWait: { time: "13:44", min: 9.8 } };
        return json({ available: true, date: today, today: day, typical: { 1: day, 2: day, 3: day, 4: day, 5: day } });
      }
      if (url.includes("/api/canteen")) {
        const meal = (n: number, name: string) => ({ veta: String(n), number: n, label: `Oběd ${n}`, name, price: 49, ordered: n === 1, editable: false, allergens: ["01", "07"] });
        const days = [0, 1, 2, 3, 4, 5, 6].map((i) => {
          const date = new Date(Date.parse(`${today}T12:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10);
          return { date, soup: "Polévka česneková", meals: [meal(1, "Kuřecí řízek, brambory"), meal(2, "Těstoviny s rajčaty")], closed: null, deadline: `${date}T12:00:00` };
        });
        return json({ connected: true, balance: 312, days });
      }
      // Kámoši: a couple of schools, and their real timetables from OpenŠtudent's public endpoint (it allows CORS).
      if (url.includes("/api/friends/schools"))
        return json({
          schools: [
            { id: "gjkt", nick: "GJKT", name: "Gymnázium J. K. Tyla", level: "SŠ", logo: null, classes: ["1.A", "1.B", "2.A"] },
            { id: "zs-sever", nick: "ZŠ Sever", name: "ZŠ Sever", level: "ZŠ", logo: null, classes: ["6.A", "7.A", "8.A", "9.A"] },
          ],
        });
      if (url.includes("/api/friends/groups")) return json({ groups: [] });
      if (url.includes("/api/friends/follows")) return json({ follows: [] });
      if (url.includes("/api/friends/timetable")) {
        const q = new URL(url, location.href).searchParams;
        const week = q.get("week") ?? "";
        return real(`https://openstudent.opensisakhk.workers.dev/api/public/timetable/${q.get("school")}/${encodeURIComponent(q.get("class") ?? "")}?week=${week}`);
      }
      if (url.includes("/api/grades")) {
        const g = (date: string, value: string, numeric: number, name: string, weight = 3) => ({ date, value, numeric, type: "p", typeName: "Písemné zkoušení", weight, name, comment: "" });
        return json({
          subjects: [
            { name: "Matematika", average: 2.1, grades: [g("12.10.", "2", 2, "Lineární rovnice"), g("3.12.", "1", 1, "Kvadratické rovnice", 5), g("18.12.", "3", 3, "Funkce")] },
            { name: "Programování", average: 1.3, grades: [g("8.10.", "1", 1, "Cykly"), g("17.12.", "1-", 1.5, "Rekurze", 5)] },
            { name: "Český jazyk", average: 2.5, grades: [g("1.11.", "2", 2, "Diktát"), g("16.12.", "3", 3, "Sloh", 4)] },
            { name: "Anglický jazyk", average: 1.8, grades: [g("20.11.", "2", 2, "Vocabulary"), g("18.12.", "1", 1, "Test unit 4")] },
            { name: "Elektrotechnika", average: 2.0, grades: [g("10.12.", "2", 2, "Ohmův zákon", 5)] },
          ],
        });
      }
      // The school timetable: the test fixtures (Monday of week 1 is the online day 21. 12.).
      if (url.includes("/api/school/weeks")) {
        const mon = new Date(Date.parse(`${today}T12:00:00Z`) - ((new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7) * 86_400_000);
        const iso = (n: number) => new Date(mon.getTime() + n * 86_400_000).toISOString().slice(0, 10);
        const first = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7 >= 5 ? 7 : 0;
        return json({ weeks: [{ start: iso(first), end: iso(first + 6), week: 1 }, { start: iso(first + 7), end: iso(first + 13), week: 2 }] });
      }
      if (url.includes("/api/school/")) {
        const file = url.match(/school\/(\w+)\.jpg/)?.[1] ?? "";
        const local: Record<string, string> = { PO1: "PO1-2026-12-21-online", UT1: "UT1-2026-10-13", ST1: "ST1-2026-10-14" };
        return real(`/test/fixtures/${local[file] ?? file}.jpg`);
      }
      if (url.includes("/api/projects")) {
        const name = "Chytrý skleník s ESP32";
        return json({
          elections: [{ id: "1", label: "5.10.2026-6.10.2026" }],
          election: { id: "1", label: "5.10.2026-6.10.2026" },
          mine: [{ order: 1, number: "12", name, role: "Vývojář", approved: true }],
          projects: [{ number: "12", name, leader: "LN", company: "Kyberna", goal: "Skleník, který si sám zalévá a větrá podle čidel a posílá data do aplikace.", comment: "", roles: [], total: "8/10" }],
          profile: { class: null, email: null, groups: [], blocks: [] },
        });
      }
      if (kid && url.includes("/api/me/child")) {
        localStorage.setItem("osis:devParent", JSON.parse(String(init?.body ?? "{}")).id);
        return json({ ok: true });
      }
      if (kid && url.endsWith("/api/me")) {
        const children = [{ id: "12932", name: "Ondřej Zajíček" }, { id: "13001", name: "Eliška Zajíčková" }];
        return json({ name: "Jana Zajíčková", hasPhoto: false, class: null, pushDevices: 0, watching: false, strava: false, parent: { child: kid, children } });
      }
      if (url.includes("/api/after-school")) {
        if (init?.method === "POST") return json({ ok: true });
        return json({ date: today, mine: null, counts: { futurum: 45, aupark: 12, domu: 30, sport: 4 } });
      }
      return new Response(JSON.stringify({ error: "mock" }), { status: 503, headers: { "content-type": "application/json" } });
    };
  }
}

// A new version was downloaded in the background: put the splash back up with "Aktualizace", then reload into it.
// The flag tells the next page load (index.html) to keep saying so while the new version starts.
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    try {
      sessionStorage.setItem("osis:updating", "1");
    } catch {
      /* private mode: the new splash just won't say it */
    }
    document.getElementById("splash")?.classList.replace("hide", "again");
    setTimeout(() => updateSW(true), 400);
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

/** Lets the splash intro (index.html) finish, then dissolves it into the app. */
function hideSplash() {
  const splash = document.getElementById("splash");
  if (!splash) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // "Open" finishes sliding in at ~1.25 s after navigation start; hold a beat so it reads.
  const introEnd = reduce ? 250 : 1500;
  // The splash already uses the app's theme (index.html), so the status bar colour stays as applyTheme set it.
  setTimeout(() => {
    splash.classList.remove("note");
    splash.classList.add("hide"); // stays in the DOM (hidden) so an update can show it again
  }, Math.max(0, introEnd - performance.now()));
}
hideSplash();
