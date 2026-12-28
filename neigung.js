// Spürt, wie das Gerät liegt und ob jemand dagegenstößt. Reines Beiwerk: Ohne Sensor oder Erlaubnis passiert nichts.
// iOS fragt einmal je App-Start, und nur nach einem Fingertipp. Deshalb hängt die Frage an Knöpfen, die ohnehin jemand
// antippt: auf dem iPad am Start der Partie und am Schalter im Menü, auf dem Handy an „Mitspielen“.

import { lesen, schreiben } from "./hilfen.js";

const G = 9.81, TAKT_MS = 50, RUHE_MS = 260;
const sensor = window.DeviceMotionEvent;
const fragtNach = typeof sensor?.requestPermission === "function";
const erdung = { x: 0, y: 0, z: G };  // geglättet, in Achsen des Geräts
let empfaenger = null, vorzeichen = 1, gemeldet = 0, letzterStoss = 0, laeuft = false;

// Alle Richtungen gelten auf dem Bildschirm: x nach rechts, y nach unten, z in den Tisch hinein. 1 = Erdanziehung.
// ziehen({ x, y, z }): was gerade an den Steinen zieht, ungeglättet, also samt jedem Ruck. Kommt bis zu 60-mal je Sekunde.
// kippen({ x, y }): nur die ruhige Lage, seltener. Beides ist freiwillig.
// stoss(staerke, richtung): staerke 0 bis 1. ab: Beschleunigung in m/s², unter der noch nichts passiert.
export function lauschen({ ziehen, kippen, stoss, ab }) {
  empfaenger = { ziehen, kippen, stoss, ab };
  window.addEventListener("devicemotion", messen);
}

// iOS und Android zählen die Achsen mit umgekehrtem Vorzeichen. Der Bildschirm zeigt im Zweifel nach oben.
function aufDemSchirm(a) {
  const winkel = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180, s = Math.sin(winkel), c = Math.cos(winkel);
  return { x: -vorzeichen * (a.x * c - a.y * s) / G, y: vorzeichen * (a.x * s + a.y * c) / G, z: vorzeichen * a.z / G };
}

function messen({ accelerationIncludingGravity: a }) {
  if (!a || a.x === null || document.hidden) return;
  if (!laeuft) { laeuft = true; Object.assign(erdung, { x: a.x, y: a.y, z: a.z }); }
  const ruck = { x: a.x - erdung.x, y: a.y - erdung.y, z: a.z - erdung.z }, wucht = Math.hypot(ruck.x, ruck.y, ruck.z), jetzt = Date.now();
  for (const achse of ["x", "y", "z"]) erdung[achse] += (a[achse] - erdung[achse]) * 0.14;
  if (Math.abs(erdung.z) > 4) vorzeichen = Math.sign(erdung.z);

  empfaenger.ziehen?.(aufDemSchirm(a));
  if (wucht > empfaenger.ab && jetzt - letzterStoss > RUHE_MS) {
    letzterStoss = jetzt;
    empfaenger.stoss(Math.min(1, (wucht - empfaenger.ab) / 8 + 0.15), aufDemSchirm(ruck));
  }
  if (!empfaenger.kippen || jetzt - gemeldet < TAKT_MS) return;
  gemeldet = jetzt;
  const { x, y } = aufDemSchirm(erdung), grenze = n => Math.max(-1, Math.min(1, n));
  empfaenger.kippen({ x: grenze(x), y: grenze(y) });
}

// ---------- Erlaubnis ----------

export const erlaubnisFehlt = () => fragtNach && !laeuft;

// Muss direkt aus einem Fingertipp heraus aufgerufen werden.
export async function erlauben() {
  if (!erlaubnisFehlt()) return true;
  // Ein Fehler heißt nur, dass gerade kein Fingertipp dahinterstand. Das ist kein Nein.
  const antwort = await sensor.requestPermission().catch(() => null), ja = antwort === "granted";
  if (antwort) schreiben("bewegung", ja);
  if (ja && empfaenger) {
    window.removeEventListener("devicemotion", messen);
    window.addEventListener("devicemotion", messen);
  }
  return ja;
}

// Ohne ausdrücklichen Wunsch wird höchstens gefragt, wer noch nie abgelehnt hat.
export const vonAlleinFragen = () => { if (lesen("bewegung") !== false) erlauben(); };

// Für ein Handy, das sich von allein wieder verbindet und nie an „Mitspielen“ vorbeikommt.
export const wiederErlauben = () => { if (lesen("bewegung") === true) erlauben(); };
