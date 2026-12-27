// Der Beutel auf dem iPad: prall am Anfang, schlaff am Ende. Die Steine gehen im selben Takt heraus,
// in dem sie auf dem Handy ankommen. Reine Anzeige, wie viele wirklich drin sind, weiß der Spielstand.

import { ANZAHL_STEINE } from "./regeln.js";
import { $, el, ruhig, steineText } from "./hilfen.js";

const VOLL = ANZAHL_STEINE, TAKT = 110; // TAKT wie beim Aufdecken in baenkchen.js
const SVG = "http://www.w3.org/2000/svg";
let drin = null, ziel = null, lauf = 0, gehalten = false, teile = null;

const pause = ms => new Promise(ja => setTimeout(ja, ms));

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
    falten: [-0.55, 0.05, 0.6].map(s => `M${z(hals + s * 7)} ${z(oben + 2)}Q${z(hals + s * 14)} ${z(oben + hoehe * .25)} ${z(36 + s * breite * .95)} ${z(oben + hoehe * (.5 + .1 * Math.abs(s)))}`).join(""),
    kragen: `translate(${z(hals)} ${z(oben)}) rotate(${z(schlaff * 78)}) scale(1 ${(1.05 + (1 - f) * 0.75).toFixed(2)})`,
    hals: { x: hals / 72, y: (oben - 4) / 64 }
  };
}

function bauen() {
  const teil = (art, eigenschaften) => {
    const t = document.createElementNS(SVG, art);
    for (const [name, wert] of Object.entries(eigenschaften)) t.setAttribute(name, wert);
    return t;
  };
  const svg = teil("svg", { viewBox: "0 0 72 64", "aria-hidden": "true" }), kragen = teil("g", {});
  const sack = teil("path", { class: "sack" }), falten = teil("path", { class: "falten" });
  kragen.append(teil("path", { class: "sack", d: "M-6 1C-7 -3 -11 -6 -10 -9C-7 -8 -6 -11 -3 -10C-1 -9 1 -11 4 -10C6 -9 8 -10 10 -8C10 -5 7 -3 6 1Z" }),
    teil("path", { class: "schnur", d: "M-7 0.5Q0 3 7 0.5M5 1.5Q10 3 9 8M5 1.5Q7 5 5 9" }));
  svg.append(sack, falten, kragen);
  const bild = el("span", { klasse: "sackbild" }), zahl = el("b", {});
  bild.append(svg);
  $("#beutel").replaceChildren(bild, zahl);
  return { svg, sack, falten, kragen, bild, zahl };
}

function zeigen(n) {
  teile ??= bauen();
  drin = n;
  const f = form(n);
  teile.sack.setAttribute("d", f.sack);
  teile.falten.setAttribute("d", f.falten);
  teile.kragen.setAttribute("transform", f.kragen);
  teile.zahl.textContent = n || "leer";
  $("#beutel").setAttribute("aria-label", n ? `${steineText(n)} im Beutel` : "Beutel leer");
  return f;
}

// Ein Stein hebt aus der Öffnung ab oder fällt hinein, der Beutel gibt kurz nach.
function ruck(hinein) {
  const { hals } = form(drin), { bild, svg } = teile;
  const stein = el("span", { klasse: "stein rueckseite", style: `left:${hals.x * 100}%;top:${hals.y * 100}%` });
  bild.append(stein);
  const unten = { transform: "translate(-50%, 0) scale(.6)", opacity: 1 }, weg = { transform: "translate(-50%, -22px) scale(1.5)", opacity: 0 };
  stein.animate(hinein ? [weg, unten] : [unten, weg], { duration: 260, easing: hinein ? "ease-in" : "ease-out", fill: "both" })
    .finished.then(() => stein.remove(), () => stein.remove());
  svg.animate([{ transform: "none" }, { transform: hinein ? "scale(1.04, .95)" : "scale(.97, 1.04)" }, { transform: "none" }], { duration: 200, easing: "ease-out" });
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
export function loslassen(n) { gehalten = false; abgleichen(n); }

// Beim Tauschen gehen erst die alten Steine hinein, dann die neuen heraus.
export async function tauschen(n, anzahl) {
  halten();
  await rieseln(n + anzahl, 45);
  loslassen(n);
}
