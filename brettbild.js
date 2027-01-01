// Kleine Bilder für die Auswahl: die Szenen „Wie spielt ihr?“.
// Reine Zierde, alles eigene Zeichnungen in den Farben vom Brett.

import { feldPos, bonusAuf, feldName } from "./regeln.js";

const SVG = "http://www.w3.org/2000/svg";
const s = (art, eigenschaften = {}, ...kinder) => {
  const e = document.createElementNS(SVG, art);
  for (const [name, wert] of Object.entries(eigenschaften)) e.setAttribute(name, wert);
  e.append(...kinder);
  return e;
};

const kaesten = (orte, groesse, luft) => orte.map(([x, y]) => `M${x * groesse + luft} ${y * groesse + luft}h${groesse - 2 * luft}v${groesse - 2 * luft}h${2 * luft - groesse}z`).join("");
const FARBEN = { d: "var(--b2b)", t: "var(--b3b)", D: "var(--b2w)", T: "var(--b3w)" };

// Das ganze Brett, so klein, dass Buchstaben nur stören würden. felder: Namen der belegten Felder
function brettTeile(felder, groesse = 10) {
  const bunt = { d: [], t: [], D: [], T: [] }, belegt = felder.map(f => { const { x, y } = feldPos(f); return [x, y]; });
  for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) { const art = bonusAuf(feldName(x, y)); if (art) bunt[art].push([x, y]); }
  return [s("rect", { width: 15 * groesse, height: 15 * groesse, fill: "var(--feld)" }),
    ...Object.entries(bunt).map(([art, orte]) => s("path", { d: kaesten(orte, groesse, 0.5), fill: FARBEN[art] })),
    s("path", { d: kaesten(belegt, groesse, 0), fill: "#8E7650" }), s("path", { d: kaesten(belegt, groesse, 0.9), fill: "#F6E7C4" })];
}

// ---------- Wie spielt ihr? ----------

const WORT = ["H8", "G8", "F8", "I8", "I7", "I9", "I10", "J10", "K10", "K9", "K11", "K12"];
const ZWEITES = ["H8", "H9", "H10", "H11", "G9", "F9", "I11", "J11", "K11", "K10"];

// Ein Tisch von oben oder ein paar Geräte von vorn, 200 mal 130 groß.
const szene = (...teile) => s("svg", { viewBox: "0 0 200 130", class: "szene", "aria-hidden": "true" }, ...teile);
const g = (wo, ...teile) => s("g", { transform: wo }, ...teile);
const geraet = (b, h, r, ...schirm) => [s("rect", { x: 0, y: 2.5, width: b, height: h, rx: r, fill: "rgb(30 18 6 / .3)" }), s("rect", { class: "gehaeuse", width: b, height: h, rx: r, fill: "#2B2320" }), ...schirm];
const steinchen = (x, y, n, m = 5) => s("path", { d: Array.from({ length: n }, (_, i) => `M${x + i * (m + 0.8)} ${y}h${m}v${m}h${-m}z`).join(""), fill: "#F6E7C4" });

// Handy hochkant, 32 mal 58. Der Bildschirm zeigt Bänkchen, kleines Brett oder QR-Code.
const handy = art => geraet(32, 58, 5, s("rect", { x: 2, y: 3, width: 28, height: 52, rx: 3, fill: art === "code" ? "#FFF9EA" : art === "bank" ? "var(--feld)" : "#40352A" }),
  ...art === "bank" ? [s("rect", { x: 3.5, y: 39, width: 25, height: 7.5, rx: 1.5, fill: "#6B4F33" }), steinchen(4.6, 40, 5, 4)]
    : art === "brett" ? [s("g", { transform: "translate(4.5 8) scale(.1533)" }, ...brettTeile(WORT)), s("rect", { x: 3.5, y: 41, width: 25, height: 7.5, rx: 1.5, fill: "#6B4F33" }), steinchen(4.6, 42, 5, 4)]
    : art === "code" ? [s("path", { d: "M7 17h7v7h-7zM18 17h7v7h-7zM7 28h7v7h-7zM17 27h3v3h-3zM22 30h3v3h-3zM18 33h3v3h-3zM22 25h3v2h-3z", fill: "#29251F" }), s("path", { d: "M9 19h3v3h-3zM20 19h3v3h-3zM9 30h3v3h-3z", fill: "#FFF9EA" })]
    : []);
const tablet = () => geraet(84, 64, 6, s("rect", { x: 3, y: 3, width: 78, height: 58, rx: 3.5, fill: "#40352A" }), s("g", { transform: "translate(5 5) scale(.36)" }, ...brettTeile(ZWEITES)),
  s("rect", { x: 62.5, y: 6, width: 16, height: 30, rx: 1, fill: "var(--papier)" }), s("path", { d: "M65 11h4M72 11h4M65 16h4M72 16h4M65 21h4M72 21h4M70.5 9v24", stroke: "#8b8577", "stroke-width": 1.2, fill: "none" }));
// Sanduhr, 36 mal 52. Oben liegt noch Sand, unten wächst der Haufen.
const sanduhr = () => [s("path", { d: "M5 5h26c0 11-9 15-9 21s9 10 9 21h-26c0-11 9-15 9-21s-9-10-9-21z", fill: "#FFF9EA" }), s("path", { d: "M9.5 13h17c-2 5-6.500 7-7.500 12h-2c-1-5-5.500-7-7.500-12zM8 47c1-7 6-8 9.500-12h1c3.500 4 8.500 5 9.500 12z", fill: "#D9A441" }),
  s("path", { d: "M18 24v14", stroke: "#D9A441", "stroke-width": 1.6 }), s("rect", { x: 1, y: 0, width: 34, height: 5.5, rx: 2, fill: "#6B4F33" }), s("rect", { x: 1, y: 46.5, width: 34, height: 5.5, rx: 2, fill: "#6B4F33" })];
const strich = (d, mehr = {}) => s("path", { d, fill: "none", stroke: "currentColor", "stroke-width": 3.4, "stroke-linecap": "round", "stroke-linejoin": "round", ...mehr });

export const SZENEN = {
  // Das iPad liegt in der Mitte, ringsum hält jede Person ihr Handy.
  brett: () => szene(g("translate(58 32)", ...tablet()), g("translate(10 36) rotate(-9 16 29)", ...handy("bank")), g("translate(158 36) rotate(9 16 29)", ...handy("bank"))),
  // Ein Handy geht im Kreis.
  reihum: () => szene(g("translate(76 24) scale(1.5)", ...handy("brett")), strich("M57 96C38 82 36 50 54 34M54 34l-13 2M54 34l1 13"), strich("M143 34c19 14 21 46 3 62M146 96l13-2M146 96l-1-13")),
  // Zwei Handys, weit auseinander.
  netz: () => szene(g("translate(16 56) rotate(-6 16 29)", ...handy("brett")), g("translate(152 56) rotate(6 16 29)", ...handy("brett")),
    strich("M42 44C66 12 134 12 158 44", { "stroke-dasharray": "0.1 9", "stroke-width": 4.4 }), strich("M158 44l-3-13M158 44l-13-2"), strich("M42 44l3-13M42 44l13-2")),
  // Viele Handys dicht beieinander, wie Leute auf einem Gruppenbild.
  viele: () => szene(...[[28, 18, -9], [64, 11, -3], [104, 11, 3], [140, 18, 9], [6, 60, -12], [45, 62, -5], [84, 64, 0], [123, 62, 5], [162, 60, 12]].map(([x, y, grad]) => g(`translate(${x} ${y}) rotate(${grad} 16 29)`, ...handy("brett")))),
  // Zwei Handys, eins zeigt dem anderen einen Code.
  code: () => szene(g("translate(34 30) scale(1.25)", ...handy("code")), g("translate(128 30) scale(1.25) rotate(4 16 29)", ...handy("brett")),
    strich("M84 58h30M84 58l8-7M84 58l8 7", {}), strich("M84 78h30M114 78l-8-7M114 78l-8 7")),
  // Alle legen auf dasselbe Brett, dazwischen läuft die Sanduhr.
  gleichzeitig: () => szene(g("translate(12 14) rotate(-8 16 29)", ...handy("brett")), g("translate(48 62) rotate(-4 16 29)", ...handy("brett")), g("translate(156 14) rotate(8 16 29)", ...handy("brett")), g("translate(120 62) rotate(4 16 29)", ...handy("brett")), g("translate(82 8)", ...sanduhr())),
  // Zwei Handys, ein Bänkchen, und das zweimal.
  teams: () => szene(...[10, 110].flatMap(x => [g(`translate(${x + 4} 14) rotate(-5 16 29)`, ...handy("brett")), g(`translate(${x + 44} 14) rotate(5 16 29)`, ...handy("brett")), g(`translate(${x + 4} 92)`, s("rect", { y: 2, width: 72, height: 19, rx: 4, fill: "rgb(30 18 6 / .3)" }), s("rect", { width: 72, height: 19, rx: 4, fill: "#6B4F33" }), steinchen(5.5, 4, 6, 9.4))]))
};

// Handy und iPad, und was dazwischen nicht klappt. wo: "handy", "mitte" oder "ipad"
export function ketteBild(wo) {
  const x = { handy: 38, mitte: 80.5, ipad: 144 }[wo], kreuz = [s("circle", { cx: x, cy: wo === "mitte" ? 62 : 40, r: 15, fill: "var(--b3w)" }), g(`translate(${x} ${wo === "mitte" ? 62 : 40})`, strich("M-5.5 -5.5L5.5 5.5M5.5 -5.5L-5.5 5.5", { stroke: "#fff" }))];
  return szene(g("translate(16 30) scale(1.15)", ...handy("bank")), strich("M60.5 62h40.5", { "stroke-dasharray": "0.1 9.9", "stroke-width": 5 }), g("translate(108 32)", ...tablet()), ...kreuz);
}
