// Wie die Steine auf dem Brett liegen: nie ganz gerade. Ein neuer Stein schiebt seine Nachbarn ein wenig,
// ein Stoß gegen den Tisch lässt alle verrutschen, und wer das iPad kippt, bringt sie ins Gleiten.
// Reine Anzeige: Jeder Stein bleibt auf seinem Feld. Der Spielstand weiß von all dem nichts.

import { feldName, feldPos } from "./regeln.js";
import { $, ruhig, schief } from "./hilfen.js";
import * as ton from "./ton.js";

const STEIN = 0.95;       // Kantenlänge in Feldern, wie in stil.css
const WEIT = 0.065;       // so weit rutscht ein Stein höchstens, in Feldern
const SCHRAEG = 4;        // so schief liegt er höchstens, in Grad
const lagen = new Map();  // Feld → { x, y, grad, haftung, stein: Element, steht: was dort schon eingestellt ist }
let locker = true, geraeusch = 0, gleitet = null;

const begrenzt = (n, weit) => Math.max(-weit, Math.min(weit, n));
const zufall = weit => (Math.random() * 2 - 1) * weit;
const ort = feld => (feldPos(feld).x - 7) / 7; // links oder rechts auf dem Brett, für den Ton
const gedreht = () => $("#brett-rahmen").classList.contains("gedreht");
const steinAuf = feld => $(`[data-feld="${feld}"] .stein`);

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

// Steine können nicht ineinander liegen. Wo es eng wird, weichen beide aus, der gehaltene kaum.
function entzerren(gehalten = null) {
  const platz = l => STEIN / 2 * (1 + Math.abs(Math.sin(l.grad * Math.PI / 180)));
  for (let runde = 0; runde < 4; runde++) {
    for (const [feld, a] of lagen) {
      const { x, y } = feldPos(feld);
      for (const [dx, dy, achse] of [[1, 0, "x"], [0, 1, "y"]]) {
        const nachbar = feldName(x + dx, y + dy), b = lagen.get(nachbar);
        if (!b) continue;
        const enge = platz(a) + platz(b) - (1 + b[achse] - a[achse]);
        if (enge <= 0) continue;
        const anteil = feld === gehalten ? 0.1 : nachbar === gehalten ? 0.9 : 0.5;
        a[achse] = begrenzt(a[achse] - enge * anteil, WEIT);
        b[achse] = begrenzt(b[achse] + enge * (1 - anteil), WEIT);
        if (runde === 3) { a.grad *= 0.8; b.grad *= 0.8; }
      }
    }
  }
  for (const feld of lagen.keys()) anlegen(feld);
}

const fastGerade = nr => ({ x: schief(nr, 0.01, 1), y: schief(nr, 0.01, 2), grad: schief(nr, 0.7, 3), haftung: 0.27 + Math.abs(schief(nr, 0.2, 4)) });

// Nach jedem Zeichnen: Wer neu ist, bekommt eine Lage, wer weg ist, verliert sie. belegt: Feld → Steinnummer
export function abgleichen(belegt, einLocker) {
  locker = einLocker && !ruhig();
  for (const feld of lagen.keys()) if (!belegt.has(feld)) lagen.delete(feld);
  for (const [feld, nr] of belegt) {
    if (!lagen.has(feld) || !locker) lagen.set(feld, locker ? fastGerade(nr) : { x: 0, y: 0, grad: 0, haftung: 1 });
    anlegen(feld);
  }
}

// Von Hand hingelegt: mal so, mal so. Die Nachbarn merken es, sobald der Stein aufsetzt.
export function hinlegen(feld, setztAufNach) {
  if (!locker || !lagen.has(feld)) return;
  Object.assign(lagen.get(feld), { x: zufall(0.04), y: zufall(0.04), grad: zufall(3.4) });
  anlegen(feld);
  setTimeout(() => {
    if (!lagen.has(feld)) return;
    const { x, y } = feldPos(feld);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const l = lagen.get(feldName(x + dx, y + dy));
      if (!l) continue;
      l.x = begrenzt(l.x + dx * 0.014 + zufall(0.006), WEIT);
      l.y = begrenzt(l.y + dy * 0.014 + zufall(0.006), WEIT);
      l.grad = begrenzt(l.grad + zufall(0.9), SCHRAEG);
    }
    entzerren(feld);
  }, setztAufNach);
}

// Rückt Steine gerade. Liefert true, wenn es etwas zu rücken gab.
export function geraderuecken(felder, { still = false } = {}) {
  if (!locker) return false;
  const krumm = felder.filter(f => lagen.has(f) && Math.abs(lagen.get(f).grad) + 60 * Math.hypot(lagen.get(f).x, lagen.get(f).y) > 0.9);
  for (const feld of krumm) Object.assign(lagen.get(feld), { x: zufall(0.005), y: zufall(0.005), grad: zufall(0.25) });
  if (!krumm.length) return false;
  entzerren();
  if (!still) { ton.gleiten(0.7, { ort: ort(krumm[0]) }); ton.tupfen(0.45, { wann: 0.09, ort: ort(krumm[0]) }); }
  return true;
}

// Jemand stößt gegen den Tisch oder haut vor Freude darauf. staerke: 0 bis 1
export function stossen(staerke) {
  if (!locker || !lagen.size) return;
  for (const l of lagen.values()) {
    const wucht = staerke * (0.35 + Math.random());
    l.x = begrenzt(l.x + zufall(0.035) * wucht, WEIT);
    l.y = begrenzt(l.y + zufall(0.035) * wucht, WEIT);
    l.grad = begrenzt(l.grad + zufall(2.2) * wucht, SCHRAEG);
  }
  entzerren();
  ton.rasseln(0.16 + 0.35 * staerke);
}

// Erst haftet jeder Stein, ab einer gewissen Neigung gleitet er, der eine früher, der andere später.
export function kippen({ x, y }) {
  const neigung = Math.hypot(x, y);
  if (!locker || neigung < 0.27) return;
  const richtung = gedreht() ? -1 : 1;
  let gerutscht = 0;
  for (const l of lagen.values()) {
    const zug = Math.min(1, (neigung - l.haftung) / 0.3);
    if (zug <= 0) continue;
    const vorher = [l.x, l.y];
    l.x = begrenzt(l.x + richtung * x / neigung * zug * 0.014, WEIT);
    l.y = begrenzt(l.y + richtung * y / neigung * zug * 0.014, WEIT);
    const weg = Math.hypot(l.x - vorher[0], l.y - vorher[1]);
    if (weg > 0.002) l.grad = begrenzt(l.grad + zufall(0.5), SCHRAEG);
    gerutscht += weg;
  }
  if (gerutscht < 0.004) return;
  // Die Schritte sind winzig und kommen dicht hintereinander, ein Übergang dazwischen würde nur bremsen.
  $("#brett").classList.add("gleitet");
  clearTimeout(gleitet);
  gleitet = setTimeout(() => $("#brett").classList.remove("gleitet"), 200);
  entzerren();
  if (Date.now() - geraeusch < 200) return;
  geraeusch = Date.now();
  ton.gleiten(Math.min(1, 0.25 + gerutscht));
}

// ---------- Mit dem Finger ----------

// Über Steine streichen rückt sie gerade. gestrichen() sagt, ob der Klick danach noch dazugehört.
let strich = null, strichEnde = 0;
export const gestrichen = () => Date.now() - strichEnde < 80;

export function streichenAnschliessen(brett) {
  const feldUnter = e => document.elementFromPoint(e.clientX, e.clientY)?.closest?.("[data-feld]")?.dataset.feld;
  brett.addEventListener("pointerdown", e => {
    const feld = feldUnter(e);
    if (e.button === 0 && lagen.has(feld)) strich = { zeiger: e.pointerId, x: e.clientX, y: e.clientY, felder: new Set([feld]), laeuft: false };
  });
  brett.addEventListener("pointermove", e => {
    if (e.pointerId !== strich?.zeiger) return;
    if (!strich.laeuft) {
      if (Math.hypot(e.clientX - strich.x, e.clientY - strich.y) < 16) return;
      strich.laeuft = true;
      geraderuecken([...strich.felder]);
    }
    const feld = feldUnter(e);
    if (!feld || strich.felder.has(feld)) return;
    strich.felder.add(feld);
    geraderuecken([feld]);
  });
  for (const art of ["pointerup", "pointercancel"]) brett.addEventListener(art, e => {
    if (e.pointerId !== strich?.zeiger) return;
    if (strich.laeuft) strichEnde = Date.now();
    strich = null;
  });
}
