// Was zum Brett fliegt: Reaktionen auf ein Wort von allen und Zurufe vom Zuschauen. Reine Funktionen, getestet in tests.js. Die Oberfläche steht in zurufe.js.
//
// eintrag: { name, partie, reaktion, rufe, gewinn }, einer je Gerät im Nebenraum „zurufe“
//   partie:   welche Partie es ist, siehe partieVon() in tipps.js. Nach der Revanche gilt er nicht mehr
//   reaktion: [Kennung des Worts, Emoji] oder null, siehe wortKennung() in partie.js. Jede Person hat eine je Wort
//   spielt:   true, wenn die Person mitspielt. Ihre Reaktion regnet über den ganzen Bildschirm. Fehlt beim Zuschauen
//   rufe:     [[Nummer, Text]], nur die letzten. Die Nummer steigt immer, daran ist ein neuer zu erkennen
//   gewinn:   [Nummer, Muscheln, 1 wenn groß, sonst 0] vom letzten richtigen Tipp oder null. Er kommt erst nach dem Zug. Offene Tipps bleiben auf der Tribüne

import { saubererName } from "./partie.js";

// Zu jedem Wort kommt aus jeder Reihe eins. Die Längen sind Primzahlen: So kommt jedes dran, egal wie viele mitspielen.
export const REAKTIONEN = {
  begeistert: ["👏", "🔥", "🤩", "💪", "🏆", "🙌", "👑", "💯", "🚀", "✨", "🥇"],
  verliebt: ["😍", "🥰", "🤗", "💖", "😘", "😻", "🌹"],
  lustig: ["😂", "🤣", "😜", "🤪", "🙃", "😹", "🤡", "🥳", "🤭", "😎", "🦦"],
  staunend: ["😮", "🤯", "😱", "😳", "🙀", "👀", "🧐"],
  genervt: ["😑", "🙄", "😒", "😐", "🤨", "🥱", "😴"],
  sauer: ["🤬", "😡", "😤", "👿", "😭", "💀", "👎"]
};
// Auch ein Emoji, das erst eine neuere Fassung kennt, darf herein. Text nicht.
const EIN_EMOJI = /^\p{Extended_Pictographic}\uFE0F?$/u;
export const RUF_BIS = 60;       // Zeichen
const RUFE_MERKEN = 3;           // Der Nebenraum schreibt nur alle paar Sekunden. So geht keiner verloren
const GEWINN_BIS = 999;
export const PAUSE_MS = 2500;    // so lange Luft holen zwischen zwei Zurufen
export const REAKTION_MS = 20000; // so lange kann man beim Spielen auf ein Wort reagieren
const FRISTEN_MERKEN = 4;        // Geht ein Wort zurück, liegt wieder das davor da. Danach wird nicht noch einmal gefragt

// Ohne Steuerzeichen und unsichtbare Richtungswechsel, sonst ließe sich die Zeile verdrehen
export const saubererRuf = roh => [...String(roh ?? "").normalize("NFC").replace(/[\p{Cc}\u061C\u200E\u200F\u2028-\u202E\u2066-\u2069]/gu, " ").replace(/\s+/g, " ").trim()].slice(0, RUF_BIS).join("").trim();

const gueltiger = (eintrag, name, partie) => eintrag?.partie === partie ? { ...eintrag, name } : { name, partie, reaktion: null, rufe: [], gewinn: null };

// Immer dieselben Zahlen zu demselben Text, damit die Auswahl beim Neuzeichnen und Neuladen so bleibt
function wuerfel(text) {
  let h = 2166136261;
  for (const z of text) h = Math.imul(h ^ z.codePointAt(0), 16777619);
  return n => { h = Math.imul(h ^ h >>> 15, 2246822519) + 1831565813 | 0; return ((h ^ h >>> 13) >>> 0) % n; };
}
function gemischt(liste, text) {
  const l = [...liste], w = wuerfel(text);
  for (let i = l.length - 1; i > 0; i--) { const j = w(i + 1); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}
// Aus jeder Reihe eins, in bunter Reihenfolge. salz: je Gerät anders. Von Zug zu Zug geht jede Reihe eins weiter, so wiederholt sich lange nichts.
export const mischung = (salz, zugNr) => gemischt(Object.entries(REAKTIONEN).map(([art, reihe]) => gemischt(reihe, `${salz} ${art}`)[zugNr % reihe.length]), `${salz} ${zugNr}`);

// Dasselbe Emoji noch einmal nimmt es zurück.
export function reagieren(eintrag, { name, partie, wort, emoji, spielt = false }) {
  const { spielt: _, ...e } = gueltiger(eintrag, name, partie), schon = e.reaktion?.[0] === wort && e.reaktion[1] === emoji;
  return { ...e, reaktion: schon ? null : [wort, emoji], ...spielt ? { spielt: true } : {} };
}

// Wer mitspielt, hat je Wort einmal Zeit, ab dem Moment, in dem es auf diesem Gerät zu sehen war. frist: { worte, bis } oder null
// wort: eindeutig auch über die Revanche hinaus
export const fristAb = (frist, wort, jetzt = Date.now()) => frist?.worte.includes(wort) ? frist : { worte: [...frist?.worte ?? [], wort].slice(-FRISTEN_MERKEN), bis: jetzt + REAKTION_MS };
export const fristRest = (frist, wort, jetzt = Date.now()) => frist?.worte.at(-1) === wort ? Math.min(REAKTION_MS, Math.max(0, frist.bis - jetzt)) : 0;
// Liefert null, wenn nichts dasteht oder die Person noch Luft holen muss.
export function rufen(eintrag, { name, partie, text, jetzt = Date.now() }) {
  const e = gueltiger(eintrag, name, partie), sauber = saubererRuf(text), letzte = eintrag?.rufe?.at(-1)?.[0] ?? 0;
  if (!sauber || jetzt >= letzte && jetzt - letzte < PAUSE_MS) return null;
  return { ...e, rufe: [...e.rufe, [Math.max(jetzt, letzte + 1), sauber]].slice(-RUFE_MERKEN) };
}

export function gewonnen(eintrag, { name, partie, plus, gross, jetzt = Date.now() }) {
  const e = gueltiger(eintrag, name, partie);
  return { ...e, gewinn: [Math.max(jetzt, (eintrag?.gewinn?.[0] ?? 0) + 1), Math.min(plus, GEWINN_BIS), Number(gross)] };
}

// Stumm bis nach dem eigenen Zug: Sobald diese Person nach dem Stummschalten gezogen hat, geht es weiter. Nimmt sie das Wort zurück, ist wieder Ruhe.
export const stummBis = stand => ({ partie: stand.auslosung?.join("-") ?? "", ab: stand.zugNr });
export const nochStumm = (stumm, stand, ich) => Boolean(stumm) && stand.phase !== "ende" && stumm.partie === (stand.auslosung?.join("-") ?? "")
  && !stand.verlauf.some(z => z.wer === ich && z.zugNr >= stumm.ab && ["gelegt", "getauscht", "gepasst"].includes(z.art));

const nurDiese = (alle, partie) => Object.entries(alle).filter(([, e]) => e.partie === partie);

// Woran sich erkennen lässt, was hier schon zu sehen war
export const kennungen = alle => new Set(Object.entries(alle).flatMap(([id, e]) => [...e.rufe.map(([nr]) => `${id} ${nr}`), ...e.reaktion ? [`${id} ${e.reaktion.join(" ")}`] : [], ...e.gewinn ? [`${id} gewinn ${e.gewinn[0]}`] : []]));

// Was seit `gesehen` dazukam: { reaktionen: [{ id, name, emoji, spielt }], rufe: [{ id, name, text }], gewinne: [{ id, name, plus, gross }] }, der älteste zuerst
export function neues(alle, gesehen, partie, wort) {
  const da = nurDiese(alle, partie);
  return {
    reaktionen: da.flatMap(([id, e]) => e.reaktion && e.reaktion[0] === wort && !gesehen.has(`${id} ${e.reaktion.join(" ")}`) ? [{ id, name: e.name, emoji: e.reaktion[1], spielt: e.spielt === true }] : []),
    rufe: da.flatMap(([id, e]) => e.rufe.filter(([nr]) => !gesehen.has(`${id} ${nr}`)).map(([nr, text]) => ({ id, nr, name: e.name, text }))).sort((a, b) => a.nr - b.nr).map(({ id, name, text }) => ({ id, name, text })),
    gewinne: da.flatMap(([id, e]) => e.gewinn && !gesehen.has(`${id} gewinn ${e.gewinn[0]}`) ? [{ id, name: e.name, plus: e.gewinn[1], gross: e.gewinn[2] === 1 }] : []).sort((a, b) => b.plus - a.plus)
  };
}

// Wer den Link hat, kann alles schicken.
export const eintragPasst = e => typeof e.name === "string" && e.name.length > 0 && e.name === saubererName(e.name) && typeof e.partie === "string" && e.partie.length <= 40
  && (e.reaktion === null || Array.isArray(e.reaktion) && e.reaktion.length === 2 && typeof e.reaktion[0] === "string" && e.reaktion[0].length <= 60 && typeof e.reaktion[1] === "string" && EIN_EMOJI.test(e.reaktion[1]))
  && [undefined, true].includes(e.spielt)
  && (e.gewinn === null || Array.isArray(e.gewinn) && e.gewinn.length === 3 && e.gewinn.every(Number.isSafeInteger) && e.gewinn[1] > 0 && e.gewinn[1] <= GEWINN_BIS && [0, 1].includes(e.gewinn[2]))
  && Array.isArray(e.rufe) && e.rufe.length <= RUFE_MERKEN && e.rufe.every(r => Array.isArray(r) && r.length === 2 && Number.isSafeInteger(r[0]) && typeof r[1] === "string" && r[1].length > 0 && r[1] === saubererRuf(r[1]));
