// Wie die Steine auf dem Brett liegen: nie ganz gerade. Setzt einer auf, rühren sich die Nachbarn, ein Stoß gegen den Tisch
// verrückt alle ein wenig, und wer das iPad kippt, bringt sie irgendwann ins Rutschen. Gerechnet wird in physik.js.
// Reine Anzeige: Jeder Stein bleibt auf seinem Feld. Der Spielstand weiß von all dem nichts.

import { feldName, feldPos } from "./regeln.js";
import { $, ruhig, schief } from "./hilfen.js";
import { aufsBrett as gedreht } from "./versetzen.js";
import { steinwelt, neuerStein, antrieb } from "./physik.js";
import * as ton from "./ton.js";

const STEIN = 0.95;       // Kantenlänge in Feldern, wie in stil.css
const WEIT = 0.065;       // so weit rutscht ein Stein höchstens, in Feldern
const lagen = new Map();  // Feld → Stein aus physik.js, dazu { stein: Element, steht: was dort schon eingestellt ist }
let locker = true;

const zufall = weit => (Math.random() * 2 - 1) * weit;
const ort = feld => (feldPos(feld).x - 7) / 7; // links oder rechts auf dem Brett, für den Ton
// Das Brett dreht sich in Vierteln zur Person am Zug, siehe brett.js. Wohin zeigt eine Richtung vom Bildschirm auf dem Brett?
export const viertel = () => Number($("#brett-rahmen").dataset.viertel ?? 0);
const aufsBrett = richtung => gedreht(richtung, viertel());
const steinAuf = feld => $(`[data-feld="${feld}"] .stein`);

const welt = steinwelt({
  steine: lagen, weit: WEIT, kante: STEIN,
  nachbarn(feld) {
    const { x, y } = feldPos(feld);
    return [[feldName(x + 1, y), "x"], [feldName(x, y + 1), "y"]];
  }
});
const loslegen = antrieb(welt, (_, ruht) => {
  $("#brett").classList.toggle("gleitet", !ruht); // sonst zieht der weiche Übergang von stil.css jeden Ruck in die Länge
  for (const feld of lagen.keys()) anlegen(feld);
});

function anlegen(feld) {
  const l = lagen.get(feld);
  if (!l) return;
  if (!l.stein?.isConnected) { l.stein = steinAuf(feld); l.steht = ""; }
  const verschoben = `${(l.x / STEIN * 100).toFixed(1)}% ${(l.y / STEIN * 100).toFixed(1)}%`, gedreht = `${l.grad.toFixed(2)}deg`;
  if (!l.stein || l.steht === verschoben + gedreht) return;
  l.steht = verschoben + gedreht;
  l.stein.style.translate = verschoben;
  l.stein.style.rotate = gedreht;
}

// Holz auf glatter Pappe hält ungefähr bis 18 bis 28 Grad Neigung, jeder Stein etwas anders.
const fastGerade = nr => neuerStein(0.39 + schief(nr, 0.08, 4), { x: schief(nr, 0.01, 1), y: schief(nr, 0.01, 2), grad: schief(nr, 0.7, 3) });

// Nach jedem Zeichnen: Wer neu ist, bekommt eine Lage, wer weg ist, verliert sie. belegt: Feld → Steinnummer
export function abgleichen(belegt, einLocker) {
  locker = einLocker && !ruhig();
  for (const feld of lagen.keys()) if (!belegt.has(feld)) lagen.delete(feld);
  for (const [feld, nr] of belegt) {
    if (!lagen.has(feld) || !locker) lagen.set(feld, locker ? fastGerade(nr) : neuerStein(1));
    anlegen(feld);
  }
}

// Von Hand hingelegt: mal so, mal so. Die Nachbarn merken es, sobald der Stein aufsetzt, die weiter weg kaum noch.
export function hinlegen(feld, setztAufNach) {
  if (!locker || !lagen.has(feld)) return;
  Object.assign(lagen.get(feld), { x: zufall(0.04), y: zufall(0.04), grad: zufall(3.4) });
  anlegen(feld);
  setTimeout(() => {
    if (!locker || !lagen.has(feld)) return;
    const { x, y } = feldPos(feld);
    for (const anderer of lagen.keys()) {
      const p = feldPos(anderer), dx = p.x - x, dy = p.y - y, weg = Math.hypot(dx, dy);
      if (!weg || weg > 3) continue;
      const v = (0.5 + Math.random() * 0.5) / weg ** 1.5;
      welt.schubsen(anderer, dx / weg * v + zufall(0.2) / weg, dy / weg * v + zufall(0.2) / weg, zufall(45) / weg);
    }
    loslegen();
  }, setztAufNach);
}

// Rückt Steine gerade. Liefert true, wenn es etwas zu rücken gab.
export function geraderuecken(felder, { still = false } = {}) {
  if (!locker) return false;
  const krumm = felder.filter(f => lagen.has(f) && Math.abs(lagen.get(f).grad) + 60 * Math.hypot(lagen.get(f).x, lagen.get(f).y) > 0.9);
  for (const feld of krumm) Object.assign(lagen.get(feld), { x: zufall(0.005), y: zufall(0.005), grad: zufall(0.25) });
  if (!krumm.length) return false;
  welt.entzerren();
  for (const feld of lagen.keys()) anlegen(feld);
  if (!still) ton.tupfen(0.7, { ort: ort(krumm[0]) });
  return true;
}

// Jemand stößt gegen den Tisch oder haut vor Freude darauf. staerke: 0 bis 1, richtung: wohin es die Steine zieht
export function stossen(staerke, richtung = { x: zufall(1), y: zufall(1) }) {
  if (!locker || !lagen.size) return;
  const { x, y } = aufsBrett(richtung), lang = Math.max(0.3, Math.hypot(x, y)), v = 0.3 + 1.1 * staerke;
  for (const feld of lagen.keys()) {
    const mit = v * Math.random(); // manche liegen gerade satt auf und rühren sich kaum
    welt.schubsen(feld, x / lang * mit + zufall(0.35) * v, y / lang * mit + zufall(0.35) * v, zufall(55) * v);
  }
  loslegen();
}

// Was gerade an den Steinen zieht: die Neigung des iPads und jeder Ruck. Solange alles haftet, passiert nichts.
export function ziehen({ x, y, z }) {
  if (locker && lagen.size && welt.ziehen({ ...aufsBrett({ x, y }), z })) loslegen();
}

// ---------- Mit dem Finger ----------

// Über Steine streichen rückt sie gerade. gestrichen() sagt, ob der Klick danach noch dazugehört.
let strich = null, strichEnde = 0;
export const gestrichen = () => Date.now() - strichEnde < 80;

// ausser(feld): Dieser Stein wird gezogen statt gestrichen, siehe versetzen.js.
export function streichenAnschliessen(brett, ausser) {
  const feldUnter = e => document.elementFromPoint(e.clientX, e.clientY)?.closest?.("[data-feld]")?.dataset.feld;
  brett.addEventListener("pointerdown", e => {
    const feld = feldUnter(e);
    if (e.button === 0 && lagen.has(feld) && !ausser(feld)) strich = { zeiger: e.pointerId, x: e.clientX, y: e.clientY, felder: new Set([feld]), laeuft: false };
  });
  brett.addEventListener("pointermove", e => {
    if (e.pointerId !== strich?.zeiger) return;
    if (!strich.laeuft) {
      if (Math.hypot(e.clientX - strich.x, e.clientY - strich.y) < 16) return;
      strich.laeuft = true;
      geraderuecken([...strich.felder], { still: true });
    }
    const feld = feldUnter(e);
    if (!feld || strich.felder.has(feld)) return;
    strich.felder.add(feld);
    geraderuecken([feld], { still: true });
  });
  for (const art of ["pointerup", "pointercancel"]) brett.addEventListener(art, e => {
    if (e.pointerId !== strich?.zeiger) return;
    if (strich.laeuft) strichEnde = Date.now();
    strich = null;
  });
}
