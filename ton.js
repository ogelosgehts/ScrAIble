// Was man an einem echten Tisch hört: Holz auf dem Brett, Steine im Stoffbeutel, Bleistift auf Papier.
// Es sind echte Aufnahmen, klein geschnitten in klaenge/. Abschaltbar im Menü auf dem iPad.
// "ambient": folgt dem Stummschalter und unterbricht keine Musik, die nebenbei läuft.

import { LISTE, MARKE } from "./klaenge/liste.js";

let klang = null, an = true, aufnahme = null, versatz = 0;

export const toeneSchalten = wert => { an = wert; };

// Ton gibt es erst nach dem ersten Fingertipp, vorher sperrt ihn der Browser.
function bereit() {
  if (!an) return null;
  try {
    if (!klang) {
      if (navigator.audioSession) navigator.audioSession.type = "ambient";
      klang = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (klang.state !== "running") klang.resume().catch(() => {});
    return klang.state === "running" ? klang : null;
  } catch { return null; }
}
for (const e of ["pointerdown", "pointerup"]) document.addEventListener(e, bereit);

// Vorab laden und entpacken, damit der erste Stein schon klingt. Klappt es nicht, bleibt es eben still.
(async () => {
  const antwort = await fetch(new URL("klaenge/klaenge.mp3", import.meta.url));
  if (!antwort.ok) return;
  const b = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await antwort.arrayBuffer());
  // Manche Browser lassen beim Entpacken etwas Stille am Anfang stehen. Der Knacks verrät, wie viel.
  const knacks = b.getChannelData(0).findIndex(w => Math.abs(w) > 0.4);
  versatz = knacks / b.sampleRate - MARKE;
  aufnahme = b;
})().catch(() => {});

// ---------- Abspielen ----------

const zufall = (von, bis) => von + Math.random() * (bis - von);
const zuletzt = {};

// Nie zweimal hintereinander dieselbe Aufnahme, das fiele sofort auf.
function aussuchen(art) {
  const liste = LISTE[art];
  let i = Math.floor(Math.random() * liste.length);
  if (i === zuletzt[art]) i = (i + 1) % liste.length;
  zuletzt[art] = i;
  return liste[i];
}

// wann: Sekunden ab jetzt. ort: -1 links bis 1 rechts auf dem Brett. dauer: nur ein zufälliger Ausschnitt dieser Länge.
function spielen(art, laut, { wann = 0, ort = 0, tempo = zufall(0.94, 1.07), dauer = null } = {}) {
  const k = bereit();
  if (!k || !aufnahme || document.hidden || laut < 0.004) return;
  const [anfang, laenge] = aussuchen(art);
  const quelle = k.createBufferSource(), staerke = k.createGain(), t = k.currentTime + wann;
  quelle.buffer = aufnahme;
  quelle.playbackRate.value = tempo;
  staerke.gain.value = laut;
  let ab = 0, strecke = laenge;
  if (dauer !== null) { // weich an- und absetzen, sonst knackt der Schnitt
    strecke = Math.min(laenge, dauer * tempo);
    dauer = strecke / tempo;
    ab = zufall(0, laenge - strecke);
    staerke.gain.setValueAtTime(0, t);
    staerke.gain.linearRampToValueAtTime(laut, t + Math.min(0.012, dauer / 3));
    staerke.gain.setValueAtTime(laut, t + dauer * 0.7);
    staerke.gain.linearRampToValueAtTime(0, t + dauer);
  }
  let ende = quelle.connect(staerke);
  if (ort && k.createStereoPanner) {
    const seite = k.createStereoPanner();
    seite.pan.value = Math.max(-1, Math.min(1, ort)) * 0.55;
    ende = ende.connect(seite);
  }
  ende.connect(k.destination);
  quelle.start(t, versatz + anfang + ab, strecke);
}

export const klack = (laut = 1, mehr) => spielen("klack", 0.5 * laut, mehr);
export const klicken = (laut = 1, mehr) => spielen("klick", 0.22 * laut, mehr);
export const tupfen = (laut = 1, mehr) => spielen("tupf", 0.24 * laut, mehr);
export const klopfen = (laut = 1, mehr) => spielen("klopf", 0.4 * laut, mehr);
export const gleiten = (laut = 1, mehr) => spielen("gleiten", 0.06 * laut, mehr);
export const rascheln = (laut = 1, mehr) => spielen("rascheln", 0.07 * laut, mehr);
export const rasseln = (laut = 1, mehr) => spielen("rasseln", 0.32 * laut, mehr);
export const blatt = (laut = 1, mehr) => spielen("blatt", 0.05 * laut, mehr);
// Ein Strich mit dem Bleistift, so lang, wie er gezogen wird.
export const kratzen = (dauer, laut = 1, mehr) => spielen("graphit", 0.06 * laut, { dauer, tempo: zufall(0.85, 1.1), ...mehr });

// Steine stoßen aneinander, siehe physik.js. Je Stoß genau ein Klick, so laut wie der Aufprall.
// Stoßen viele zugleich, hört man nur die zwei kräftigsten, und je länger es klappert, desto leiser und dünner wird es.
const VORRAT = 8, NACHSCHUB_MS = 170;
let vorrat = VORRAT, gefuellt = 0;
export function anstossen(stoesse, laut = 1) {
  const jetzt = performance.now();
  vorrat = Math.min(VORRAT, vorrat + (jetzt - gefuellt) / NACHSCHUB_MS);
  gefuellt = jetzt;
  for (const { wucht, ort, wann = 0 } of stoesse.sort((a, b) => b.wucht - a.wucht).slice(0, 2)) {
    if (vorrat < 1) return;
    klicken(laut * Math.min(1, wucht / 1.6) ** 1.3 * (0.4 + 0.6 * vorrat / VORRAT), { ort, wann: wann + Math.random() * 0.016 });
    vorrat--;
  }
}
