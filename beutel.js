// Der Beutel aus Leinen: prall am Anfang, schlaff am Ende. Man kann ihn anfassen und schütteln, dann rasselt er,
// je voller, desto mehr. Die Steine gehen im selben Takt heraus, in dem sie auf dem Handy ankommen.
// Reine Anzeige, wie viele wirklich drin sind, weiß der Spielstand.

import { ANZAHL_STEINE } from "./regeln.js";
import { $, el, otterBild, ruhig, steineText } from "./hilfen.js";
import * as ton from "./ton.js";

const VOLL = ANZAHL_STEINE, TAKT = 75; // TAKT wie beim Ausschütten in baenkchen.js
const SVG = "http://www.w3.org/2000/svg";
let drin = null, ziel = null, lauf = 0, gehalten = false, teile = null;

const pause = ms => new Promise(ja => setTimeout(ja, ms));

function teil(art, eigenschaften, ...kinder) {
  const t = document.createElementNS(SVG, art);
  for (const [name, wert] of Object.entries(eigenschaften)) t.setAttribute(name, wert);
  t.append(...kinder);
  return t;
}

// Gewebe und Licht, für beide Beutel gleich. fein: Größe des Gewebes in Einheiten der Zeichnung
const stoff = (id, fein, hoehe) => teil("defs", {},
  teil("pattern", { id: `${id}-gewebe`, width: fein, height: fein, patternUnits: "userSpaceOnUse", patternTransform: "rotate(4)" },
    teil("image", { href: "bilder/leinen.webp", width: fein, height: fein })),
  teil("radialGradient", { id: `${id}-licht`, gradientUnits: "userSpaceOnUse", cx: hoehe * 0.42, cy: hoehe * 0.55, r: hoehe * 0.72 },
    teil("stop", { offset: 0, "stop-color": "#fff3d6", "stop-opacity": 0.3 }),
    teil("stop", { offset: 0.5, "stop-color": "#fff3d6", "stop-opacity": 0 }),
    teil("stop", { offset: 1, "stop-color": "#1d1003", "stop-opacity": 0.5 })));

// Ein Säckchen auf dem Boden bei y = 60. Wird es leerer, schrumpft der Bauch, oben bleibt mehr loser Stoff übrig,
// und zum Schluss fällt der zur Seite.
function form(n) {
  const f = Math.min(1, n / VOLL), z = x => x.toFixed(1);
  const hoehe = 7 + 36 * f ** 0.62, breite = 13 + 15 * f ** 0.6, oben = 60 - hoehe, schlaff = (1 - f) ** 2.4, hals = 36 + schlaff * 7;
  const li = 36 - breite, re = 36 + breite;
  return {
    sack: `M${z(hals - 6)} ${z(oben)}C${z(hals - 13)} ${z(oben + 3)} ${z(li)} ${z(60 - hoehe * .72)} ${z(li)} ${z(60 - hoehe * .34)}`
      + `C${z(li)} ${z(60 - hoehe * .06)} ${z(li + 5)} 60 ${z(li + 11)} 60H${z(re - 11)}C${z(re - 5)} 60 ${z(re)} ${z(60 - hoehe * .06)} ${z(re)} ${z(60 - hoehe * .34)}`
      + `C${z(re)} ${z(60 - hoehe * .72)} ${z(hals + 13)} ${z(oben + 3)} ${z(hals + 6)} ${z(oben)}Z`,
    falten: [-0.8, -0.35, 0.1, 0.5, 0.85].map((s, i) => `M${z(hals + s * 6)} ${z(oben + 2)}Q${z(hals + s * 14)} ${z(oben + hoehe * .22)} ${z(36 + s * breite * .9)} ${z(oben + hoehe * (.36 + .13 * ((i * 2) % 3)))}`).join(""),
    kragen: `translate(${z(hals)} ${z(oben)}) rotate(${z(schlaff * 78)}) scale(1 ${(1.05 + (1 - f) * 0.75).toFixed(2)})`,
    hals: { x: hals / 72, y: (oben - 4) / 64 }
  };
}

function bauen() {
  const sack = [0, 1, 2].map(i => teil("path", { class: ["sack", "gewebe", "licht"][i] })), falten = teil("path", { class: "falten" });
  const KRAGEN = "M-6 1C-7 -3 -11 -6 -10 -9C-7 -8 -6 -11 -3 -10C-1 -9 1 -11 4 -10C6 -9 8 -10 10 -8C10 -5 7 -3 6 1Z";
  const kragen = teil("g", {}, teil("path", { class: "sack", d: KRAGEN }), teil("path", { class: "gewebe", d: KRAGEN }),
    teil("path", { class: "falten", d: "M-4 0Q-5 -5 -7 -8M0 0Q0 -5 -1 -9M4 0Q4 -4 6 -8" }),
    teil("path", { class: "schnur", d: "M-7 0.5Q0 3 7 0.5M5 1.5Q10 3 9 8M5 1.5Q7 5 5 9" }));
  const schatten = teil("ellipse", { class: "bodenschatten", cx: 38, cy: 60, rx: 30, ry: 4.5 });
  const koerper = teil("g", { class: "koerper" }, ...sack, falten, kragen);
  const svg = teil("svg", { viewBox: "0 0 72 64", "aria-hidden": "true" }, stoff("sack", 34, 64), schatten, koerper);
  const bild = el("span", { klasse: "sackbild" }), zahl = el("b", {});
  // Ist der letzte Stein gezogen, schaut ein Otter heraus. Bis sein Bild da ist, bleibt der leere Beutel zu sehen.
  const otter = otterBild("beutel");
  otter.onload = () => $("#beutel").classList.toggle("bewohnt", drin === 0);
  bild.append(svg, el("span", { klasse: "bewohner" }, otter));
  $("#beutel").replaceChildren(bild, zahl);
  anfassen($("#beutel"));
  return { svg, sack, falten, kragen, schatten, koerper, bild, zahl, otter };
}

function zeigen(n) {
  teile ??= bauen();
  drin = n;
  const f = form(n);
  for (const s of teile.sack) s.setAttribute("d", f.sack);
  teile.falten.setAttribute("d", f.falten);
  teile.kragen.setAttribute("transform", f.kragen);
  teile.schatten.setAttribute("rx", 15 + 17 * Math.min(1, n / VOLL) ** 0.6);
  teile.zahl.textContent = n || "leer";
  $("#beutel").classList.toggle("bewohnt", n === 0 && teile.otter.naturalWidth > 0);
  $("#beutel").setAttribute("aria-label", n ? `${steineText(n)} im Beutel` : "Beutel leer");
  return f;
}

// ---------- Stoff in Bewegung ----------

// Der Beutel steht auf dem Tisch, oben schwingt er wie an einer weichen Feder.
// x: Neigung nach rechts, y: gestreckt oder gestaucht. grund: wohin ihn das gekippte iPad zieht.
const feder = { x: 0, y: 0, vx: 0, vy: 0 }, zug = { x: 0, y: 0 }, grund = { x: 0 };
let bildLauf = 0, zuletzt = 0, griff = null, gerasselt = 0;

const fuellung = () => Math.min(1, (drin ?? 0) / 30);

function schwingen(jetzt) {
  const dt = Math.min(0.032, (jetzt - zuletzt) / 1000 || 0.016);
  zuletzt = jetzt;
  for (const [achse, ruhe] of [["x", zug.x + grund.x], ["y", zug.y]]) {
    const v = `v${achse}`;
    feder[v] += ((ruhe - feder[achse]) * 190 - feder[v] * 8.5) * dt;
    feder[achse] += feder[v] * dt;
  }
  const { x, y } = feder;
  teile.koerper.style.transform = teile.otter.style.transform = `translateX(${(x * 3).toFixed(2)}px) skewX(${(-x * 19).toFixed(2)}deg) scale(${(1 - y * 0.14).toFixed(3)}, ${(1 + y * 0.2).toFixed(3)})`;
  teile.zahl.style.rotate = `${(5 + x * 13 + feder.vx * 0.9).toFixed(1)}deg`;
  const ruht = !griff && Math.abs(feder.vx) + Math.abs(feder.vy) < 0.02 && Math.abs(zug.x + grund.x - x) + Math.abs(zug.y - y) < 0.004;
  bildLauf = ruht ? 0 : requestAnimationFrame(schwingen);
}
function wecken() {
  if (bildLauf || ruhig() || !teile) return;
  zuletzt = performance.now();
  bildLauf = requestAnimationFrame(schwingen);
}

function rasseln(staerke) {
  if (Date.now() - gerasselt < 260) return;
  gerasselt = Date.now();
  if (drin) ton.rasseln(staerke * (0.25 + 0.75 * fuellung()), { ort: 0.7 });
  else ton.rascheln(staerke * 0.7, { ort: 0.7 }); // leer hört man nur noch den Stoff
}

export function anstossen(x, y = 0, laut = 0) {
  feder.vx += x;
  feder.vy += y;
  wecken();
  if (laut) rasseln(laut);
}
export function kippen({ x }) {
  if (Math.abs(x * 0.9 - grund.x) < 0.03) return;
  grund.x = x * 0.9;
  wecken();
}

// Antippen lässt ihn wackeln, festhalten und bewegen schüttelt ihn. Am Spiel ändert das nichts.
function anfassen(beutel) {
  beutel.addEventListener("pointerdown", e => {
    if (griff) return;
    griff = { zeiger: e.pointerId, x: e.clientX, y: e.clientY, letztes: e.clientX + e.clientY, weg: 0, bewegt: false };
    try { beutel.setPointerCapture(e.pointerId); } catch { /* Finger schon wieder weg */ }
    zug.y = -0.25;
    wecken();
  });
  beutel.addEventListener("pointermove", e => {
    if (e.pointerId !== griff?.zeiger) return;
    const dx = (e.clientX - griff.x) / 55, dy = (griff.y - e.clientY) / 90, jetzt = e.clientX + e.clientY;
    zug.x = Math.max(-1.2, Math.min(1.2, dx));
    zug.y = Math.max(-0.7, Math.min(0.8, dy));
    griff.weg += Math.abs(jetzt - griff.letztes);
    griff.letztes = jetzt;
    if (griff.weg > 34) { griff.weg = 0; griff.bewegt = true; rasseln(Math.min(1, 0.35 + Math.abs(feder.vx) * 0.05)); }
    wecken();
  });
  for (const art of ["pointerup", "pointercancel"]) beutel.addEventListener(art, e => {
    if (e.pointerId !== griff?.zeiger) return;
    if (!griff.bewegt) anstossen(Math.random() < 0.5 ? -7 : 7, 3, 0.6);
    griff = null;
    zug.x = zug.y = 0;
    wecken();
  });
}

// ---------- Füllen und leeren ----------

// Ein Stein hebt aus der Öffnung ab oder fällt hinein, der Beutel gibt kurz nach.
function ruck(hinein) {
  const { hals } = form(drin), { bild } = teile;
  const stein = el("span", { klasse: "stein rueckseite", style: `left:${hals.x * 100}%;top:${hals.y * 100}%;--m:${drin}` });
  bild.append(stein);
  const unten = { transform: "translate(-50%, 0) scale(.6) rotate(20deg)", opacity: 1 }, weg = { transform: "translate(-50%, -34px) scale(1.4) rotate(-8deg)", opacity: 0 };
  stein.animate(hinein ? [weg, unten] : [unten, weg], { duration: 260, easing: hinein ? "ease-in" : "ease-out", fill: "both" })
    .finished.then(() => stein.remove(), () => stein.remove());
  anstossen((Math.random() - 0.5) * 2.4, hinein ? -2.2 : 1.8);
}

async function rieseln(n, takt = TAKT) {
  ziel = n;
  const meiner = ++lauf, weit = Math.abs(n - (drin ?? n));
  if (weit === 0 || weit > 20 || ruhig() || document.hidden) return zeigen(n);
  const hinein = n > drin, schritt = weit > 7 ? 2 : 1; // zu Beginn ziehen beide gleichzeitig
  while (drin !== n) {
    zeigen(hinein ? Math.min(n, drin + schritt) : Math.max(n, drin - schritt));
    ruck(hinein);
    await pause(takt);
    if (meiner !== lauf) return;
  }
}

// Bringt den gezeigten Beutel auf den aktuellen Stand, außer er wartet gerade auf seinen Einsatz.
export function abgleichen(n) { if (!gehalten && n !== ziel) rieseln(n); }

// Hält den Beutel an, bis die Steine wirklich gezogen werden. sofort: Füllung, die er bis dahin zeigt.
export function halten(sofort) {
  gehalten = true;
  if (sofort !== undefined) { ziel = sofort; lauf++; zeigen(sofort); }
}
// Ein Stein vom Brett ist angekommen.
export function aufnehmen() {
  if (gehalten) zeigen((drin ?? 0) + 1);
  anstossen((Math.random() - 0.5) * 3, -2);
}
export function loslassen(n) { gehalten = false; abgleichen(n); }

// Beim Tauschen gehen erst die alten Steine hinein, dann wird geschüttelt, dann kommen die neuen heraus.
export async function tauschen(n, anzahl) {
  halten();
  await rieseln(n + anzahl, 45);
  for (const x of [9, -11, 9]) { anstossen(x); await pause(140); }
  loslassen(n);
}

// Wohin Steine fallen, die vom Brett in den Beutel wandern, in Bildschirmkoordinaten.
export function oeffnung() {
  teile ??= bauen();
  const r = teile.bild.getBoundingClientRect(), { hals } = form(drin ?? 0);
  return { x: r.left + r.width * hals.x, y: r.top + r.height * hals.y };
}

// In Partien ohne iPad steht er neben dem Bänkchen. Zum Ziehen nimmt ihn jemand hoch und dreht ihn um, siehe baenkchen.js.
// Liefert, wo er stand, oder null, wenn hier keiner zu sehen ist.
export function hochnehmen() {
  const r = teile?.bild.getBoundingClientRect();
  if (!r?.width) return null;
  $("#beutel").classList.add("hochgenommen");
  return r;
}
export function abstellen() {
  if (!$("#beutel").classList.contains("hochgenommen")) return;
  $("#beutel").classList.remove("hochgenommen");
  anstossen(2, -4);
}

// ---------- Umgedreht über dem Handy ----------

// Jemand hält den Beutel über das Bänkchen und schüttet Steine heraus. Bewegt wird er in baenkchen.js.
export function schuettbeutel() {
  const BAUCH = "M16 11Q30 2 58 5Q88 1 103 10Q113 13 112 27C118 58 104 82 80 99Q76 104 80 110L87 121Q60 130 34 121L41 110Q45 104 40 99C15 83 3 58 8 28Q6 14 16 11Z";
  const svg = teil("svg", { viewBox: "0 0 120 130" }, stoff("schuett", 62, 118),
    teil("path", { class: "sack", d: BAUCH }), teil("path", { class: "gewebe", d: BAUCH }),
    teil("path", { fill: "url(#schuett-licht)", d: BAUCH }),
    teil("path", { class: "falten", d: "M16 12Q24 20 27 34M103 11Q94 20 92 32M44 99Q34 88 26 68M52 101Q48 82 50 62M61 102Q64 86 61 70M69 101Q76 84 77 60M76 99Q90 86 97 66M46 112L42 122M55 113L53 124M66 113L68 124M75 112L79 122" }),
    teil("path", { class: "oeffnung", d: "M34 121Q60 111 87 121Q60 130 34 121Z" }),
    teil("path", { class: "schnur", d: "M40 103Q60 111 80 103M79 103Q90 101 95 112M79 104Q88 107 86 119" }));
  return el("div", { klasse: "schuettbeutel", "aria-hidden": "true" }, svg);
}
