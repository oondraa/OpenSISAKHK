// Promo page behaviour (kept out of the HTML: the site CSP allows no inline scripts here).
// The Pages build replaces %API_URL% with the Worker origin (GitHub secret API_URL). If it's still the
// placeholder (e.g. opened straight from disk), fall back to same-origin so nothing throws.
var API = "%API_URL%";
if (!API || API.indexOf("%") !== -1) API = location.origin;
API = API.replace(/\/$/, "");
document.querySelectorAll(".app-link").forEach(function (a) { a.href = API + "/"; });
var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

function plural(n, one, few, many) { return n === 1 ? one : n >= 2 && n <= 4 ? few : many; }

function count(el, to) {
  if (reduce || !to) { el.textContent = to; return; }
  var t0 = performance.now();
  (function step(t) {
    var k = Math.min(1, (t - t0) / 900);
    el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(step);
  })(t0);
}

// Install steps: iPhone or Android, guessed from the device, switchable.
function pickOs(os) {
  document.querySelectorAll(".os button").forEach(function (b) { b.setAttribute("aria-selected", String(b.dataset.os === os)); });
  document.querySelectorAll(".steps").forEach(function (s) { s.hidden = s.dataset.os !== os; });
}
pickOs(/android/i.test(navigator.userAgent) ? "android" : "ios");
document.querySelector(".os").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) pickOs(b.dataset.os); });

fetch(API + "/api/stats", { headers: { accept: "application/json" } })
  .then(function (r) {
    if (!r.ok) throw new Error("http " + r.status);
    return r.json();
  })
  .then(function (data) {
    var s = data.users || 0;
    var p = data.parents || 0;
    count(document.getElementById("n-students"), s);
    count(document.getElementById("n-parents"), p);
    document.getElementById("l-students").textContent = plural(s, "student", "studenti", "studentů") + " ji používá";
    document.getElementById("l-parents").textContent = plural(p, "rodič", "rodiče", "rodičů") + " ji používá";
    if (s) document.getElementById("kicker-count").textContent = "Používá ji " + s + " " + plural(s, "student", "studenti", "studentů") + (p ? " a " + p + " " + plural(p, "rodič", "rodiče", "rodičů") : "");
  })
  .catch(function () {});
