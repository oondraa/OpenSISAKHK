// Promo page behaviour (kept out of the HTML: the site CSP allows no inline scripts here).
// The Pages build replaces %API_URL% with the Worker origin (GitHub secret API_URL). If it's still the
// placeholder (e.g. opened straight from disk), fall back to same-origin so nothing throws.
var API = "%API_URL%";
if (!API || API.indexOf("%") !== -1) API = location.origin;
API = API.replace(/\/$/, "");
document.querySelectorAll(".app-link").forEach(function (a) { a.href = API + "/"; });
var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Scroll reveals.
var io = new IntersectionObserver(function (es) {
  es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
}, { threshold: 0.15 });
document.querySelectorAll(".reveal").forEach(function (el) { io.observe(el); });

// Story: the step in the middle of the screen picks the phone's screen.
var shots = document.querySelectorAll("#story-screen img");
var steps = document.querySelectorAll(".step");
var so = new IntersectionObserver(function (es) {
  es.forEach(function (e) {
    if (!e.isIntersecting) return;
    var i = +e.target.dataset.i;
    steps.forEach(function (s) { s.classList.toggle("on", s === e.target); });
    shots.forEach(function (img, j) { img.classList.toggle("on", j === i); });
  });
}, { rootMargin: "-45% 0px -45% 0px" });
steps.forEach(function (s) { so.observe(s); });

// Notifications arriving over the hero phone, in turn (once each when motion is reduced).
var toasts = document.querySelectorAll(".toast");
(function cycle(i) {
  if (reduce && i >= toasts.length) return;
  var t = toasts[i % toasts.length];
  setTimeout(function () {
    t.classList.add("show");
    setTimeout(function () { t.classList.remove("show"); cycle(i + 1); }, 3400);
  }, i === 0 ? 1400 : 1000);
})(0);

function plural(n) {
  if (n === 1) return "student";
  if (n >= 2 && n <= 4) return "studenti";
  return "studentů";
}
function animateCount(el, to) {
  var dur = 1400, start = performance.now();
  if (reduce || to === 0) { el.textContent = to; return; }
  (function step(now) {
    var t = Math.min(1, (now - start) / dur);
    el.textContent = Math.round((1 - Math.pow(1 - t, 4)) * to);
    if (t < 1) requestAnimationFrame(step);
  })(start);
}
// Runs `fn` once `el` scrolls into view, so the count-up and the bars are actually seen.
function whenSeen(el, fn) {
  var o = new IntersectionObserver(function (es) {
    if (es[0].isIntersecting) { o.disconnect(); fn(); }
  }, { threshold: 0.3 });
  o.observe(el);
}

// Install steps: iPhone or Android, guessed from the device, switchable.
var install = document.querySelector(".install");
var osSwitch = document.querySelector(".os-switch");
function pickOs(os) {
  install.dataset.os = os;
  osSwitch.classList.toggle("android", os === "android");
  osSwitch.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-selected", String(b.dataset.os === os)); });
}
pickOs(/android/i.test(navigator.userAgent) ? "android" : "ios");
osSwitch.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) pickOs(b.dataset.os); });
whenSeen(install, function () { install.classList.add("seen"); });

fetch(API + "/api/stats", { headers: { accept: "application/json" } })
  .then(function (r) {
    if (!r.ok) throw new Error("http " + r.status);
    return r.json();
  })
  .then(function (data) {
    var count = data.users || 0;
    var el = document.getElementById("user-count");
    document.getElementById("user-label").textContent = plural(count);
    if (count) document.getElementById("kicker-count").textContent = "Už ji používá " + count + " " + plural(count) + ".";
    whenSeen(el, function () { el.classList.remove("loading"); animateCount(el, count); });

    var classes = data.classes || {};
    var entries = Object.keys(classes).map(function (k) { return [k, classes[k]]; });
    // Most students first, then by class name.
    entries.sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0], "cs"); });
    var max = entries.reduce(function (m, e) { return Math.max(m, e[1]); }, 0);
    var box = document.getElementById("classes");
    if (!entries.length) {
      document.getElementById("usage-msg").textContent = count > 0 ? "Studenti zatím nemají potvrzenou třídu." : "";
      return;
    }
    var rows = entries.map(function (e) {
      var row = document.createElement("div");
      row.className = "row";
      row.innerHTML = '<span class="cls"></span><div class="bar"><i></i></div><span class="cnt"></span>';
      row.querySelector(".cls").textContent = e[0];
      row.querySelector(".cnt").textContent = e[1];
      box.appendChild(row);
      return [row, e[1]];
    });
    whenSeen(box, function () {
      rows.forEach(function (r, i) {
        setTimeout(function () {
          r[0].classList.add("in");
          r[0].querySelector("i").style.width = (max ? (r[1] / max) * 100 : 0) + "%";
        }, i * 90);
      });
    });
  })
  .catch(function () {
    var el = document.getElementById("user-count");
    el.textContent = "–";
    el.classList.remove("loading");
    document.getElementById("usage-msg").textContent = "Čísla se teď nepodařilo načíst, zkus to prosím za chvíli.";
  });
