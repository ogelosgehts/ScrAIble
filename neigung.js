// Spürt, wie das Gerät liegt und ob jemand dagegenstößt. Reines Beiwerk: Ohne Sensor oder Erlaubnis passiert nichts.
// iOS fragt einmal je App-Start, und nur nach einem Fingertipp. Deshalb gibt es dafür einen eigenen Knopf.

import { lesen, schreiben } from "./hilfen.js";

const G = 9.81, TAKT_MS = 50, RUHE_MS = 260;
const sensor = window.DeviceMotionEvent;
const fragtNach = typeof sensor?.requestPermission === "function";
const knoepfe = [];  // bitten um die Erlaubnis, bis der Sensor etwas meldet
const erdung = { x: 0, y: 0, z: G };  // geglättet, in Achsen des Geräts
let empfaenger = null, vorzeichen = 1, gemeldet = { x: 9, y: 9, zeit: 0 }, letzterStoss = 0, laeuft = false;

// kippen({ x, y }): Anteil der Schwerkraft nach rechts und nach unten auf dem Bildschirm, je -1 bis 1.
// stoss(staerke): 0 bis 1. ab: Beschleunigung in m/s², unter der noch nichts passiert.
export function lauschen({ kippen, stoss, ab }) {
  empfaenger = { kippen, stoss, ab };
  window.addEventListener("devicemotion", messen);
}

function messen({ accelerationIncludingGravity: a }) {
  if (!a || a.x === null || document.hidden) return;
  if (!laeuft) { laeuft = true; Object.assign(erdung, { x: a.x, y: a.y, z: a.z }); knoepfe.forEach(k => { k.hidden = true; }); }
  const ruck = Math.hypot(a.x - erdung.x, a.y - erdung.y, a.z - erdung.z), jetzt = Date.now();
  for (const achse of ["x", "y", "z"]) erdung[achse] += (a[achse] - erdung[achse]) * 0.14;
  // iOS und Android zählen die Achsen mit umgekehrtem Vorzeichen. Der Bildschirm zeigt im Zweifel nach oben.
  if (Math.abs(erdung.z) > 4) vorzeichen = Math.sign(erdung.z);

  if (ruck > empfaenger.ab && jetzt - letzterStoss > RUHE_MS) {
    letzterStoss = jetzt;
    empfaenger.stoss(Math.min(1, (ruck - empfaenger.ab) / 8 + 0.15));
  }
  if (jetzt - gemeldet.zeit < TAKT_MS) return;
  const winkel = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180, s = Math.sin(winkel), c = Math.cos(winkel);
  const x = -vorzeichen * (erdung.x * c - erdung.y * s) / G, y = vorzeichen * (erdung.x * s + erdung.y * c) / G;
  const grenze = n => Math.max(-1, Math.min(1, n));
  gemeldet.zeit = jetzt;
  empfaenger.kippen({ x: grenze(x), y: grenze(y) });
}

// ---------- Erlaubnis ----------

export const erlaubnisFehlt = () => fragtNach && !laeuft;

// Muss direkt aus einem Fingertipp heraus aufgerufen werden.
export async function erlauben() {
  if (!erlaubnisFehlt()) return true;
  const ja = await sensor.requestPermission().then(antwort => antwort === "granted", () => false);
  schreiben("bewegung", ja);
  if (ja && empfaenger) {
    window.removeEventListener("devicemotion", messen);
    window.addEventListener("devicemotion", messen);
  }
  return ja;
}

// Wer es schon einmal erlaubt hat, wird beim nächsten Partiestart ohne Umweg wieder gefragt.
export const wiederErlauben = () => { if (lesen("bewegung") === true) erlauben(); };

// Der Knopf ist nur da, solange die Erlaubnis fehlt.
export function erlaubnisKnopf(knopf) {
  knoepfe.push(knopf);
  knopf.onclick = async () => { await erlauben(); knopf.hidden = true; };
  knopf.hidden = !erlaubnisFehlt();
}
