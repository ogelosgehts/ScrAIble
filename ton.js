// Was man an einem echten Tisch hört: Holz auf dem Brett, Steine im Stoffbeutel, Bleistift auf Papier.
// Es sind echte Aufnahmen, klein geschnitten in klaenge/. Abschaltbar im Menü auf dem iPad.
//
// Sparsam: Es klingt nur, was eine Hand gerade tut, und jedes Ereignis genau einmal. Stumm bleibt, was von allein
// geschieht (Steine zählen, umdrehen, verrutschen), was abhebt und was nur ausgewählt wird. Kommen viele Steine zugleich,
// steht ein einziges Rasseln für alle. Was auf einem Gerät ankommt, klingt dort und nicht noch einmal auf dem anderen.
// "ambient": folgt dem Stummschalter und unterbricht keine Musik, die nebenbei läuft.

import { LISTE, MARKE } from "./klaenge/liste.js";

let klang = null, an = true, aufnahme = null, versatz = 0;
let faul = false; // dem Ausgang ist nicht mehr zu trauen, der nächste Fingertipp macht einen neuen auf
let gefragt = 0, takt = null; // seit wann er wieder anlaufen soll, und wie weit seine Uhr beim letzten Tipp war

// Aus und wieder an im Menü ist der Griff, zu dem man greift, wenn es still geblieben ist. Er soll dann auch helfen.
export const toeneSchalten = wert => { if (wert && !an) faul = true; an = wert; };

// Ton gibt es erst nach dem ersten Fingertipp, vorher sperrt ihn der Browser.
function bereit() {
  if (!an) return null;
  try {
    if (!klang) {
      const sitzung = navigator.audioSession;
      if (sitzung) { sitzung.type = "auto"; sitzung.type = "ambient"; }
      klang = new (window.AudioContext || window.webkitAudioContext)();
      // Anruf, Siri, Wecker: Danach gilt er auf dem iPhone oft wieder als an und bleibt trotzdem still.
      klang.onstatechange = e => { if (e.target === klang && klang.state === "interrupted") faul = true; };
      faul = false; gefragt = 0; takt = null;
    }
    if (klang.state === "running") { gefragt = 0; return klang; }
    gefragt ||= performance.now();
    klang.resume().catch(() => {});
    return null;
  } catch { return null; }
}

// Nur beim Loslassen: Erst das gilt auf dem iPhone als Fingertipp, der einen neuen Ausgang anstellen darf.
// Neu muss er, wenn er sich nicht wecken lässt oder wenn er angeblich läuft und seine Uhr steht.
function nachsehen() {
  if (an && klang) {
    const jetzt = performance.now(), laeuft = klang.state === "running";
    const steht = laeuft && takt && jetzt - takt.um > 400 && klang.currentTime === takt.uhr;
    if (faul || steht || !laeuft && gefragt && jetzt - gefragt > 700) {
      const alt = klang;
      klang = null;
      try { alt.close().catch(() => {}); } catch { /* war schon zu */ }
    } else takt = laeuft ? { um: jetzt, uhr: klang.currentTime } : null;
  }
  bereit();
}
document.addEventListener("pointerdown", bereit);
document.addEventListener("pointerup", nachsehen, true); // vor allem anderen, damit der Stein, der gerade landet, schon klingt
// Die Kamera stellt das iPhone auf Aufnehmen um, und so bleibt es manchmal, siehe scanner.js.
document.addEventListener("kamera-aus", () => { faul = true; });
document.addEventListener("visibilitychange", () => { if (document.hidden) faul = true; });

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
function spielen(art, laut, mehr = {}) {
  if (!aufnahme || document.hidden || laut < 0.004) return;
  const k = bereit();
  if (k) return abspielen(k, art, laut, mehr);
  // Er läuft gerade erst an. Einen Augenblick später klingt es noch richtig, danach nicht mehr.
  const neu = klang, um = performance.now();
  if (an) neu?.resume().then(() => { if (an && neu === klang && performance.now() - um < 250) abspielen(neu, art, laut, mehr); }).catch(() => {});
}

function abspielen(k, art, laut, { wann = 0, ort = 0, tempo = zufall(0.94, 1.07), dauer = null }) {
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

// Ein Stein setzt auf
export const klack = (laut = 1, mehr) => spielen("klack", 0.5 * laut, mehr);
// Ein Finger rückt einen Stein gerade
export const tupfen = (laut = 1, mehr) => spielen("tupf", 0.24 * laut, mehr);
// Das Zeichen, dass etwas Besonderes ist: Du bist dran, alle sieben gelegt, gelöst, zu Ende
export const klopfen = (laut = 1, mehr) => spielen("klopf", 0.4 * laut, mehr);
// Der leere Beutel
export const rascheln = (laut = 1, mehr) => spielen("rascheln", 0.07 * laut, mehr);
// Viele Steine auf einmal, im Beutel oder beim Mischen
export const rasseln = (laut = 1, mehr) => spielen("rasseln", 0.32 * laut, mehr);
// Das volle Blatt wird abgerissen
export const blatt = (laut = 1, mehr) => spielen("blatt", 0.05 * laut, mehr);
// Ein Strich mit dem Bleistift, so lang, wie er gezogen wird.
export const kratzen = (dauer, laut = 1, mehr) => spielen("graphit", 0.06 * laut, { dauer, tempo: zufall(0.85, 1.1), ...mehr });
