// Was beim Üben vom Datum oder vom eigenen Stand abhängt. Reine Funktionen, getestet in tests.js.

import { punkteText } from "./regeln.js";

const tagNummer = datum => Math.round(Date.UTC(datum.getFullYear(), datum.getMonth(), datum.getDate()) / 864e5);

// Zug des Tages: Nur das Datum bestimmt die Nummer, so sehen zwei Handys am selben Tag denselben Zug.
// Kommen Züge dazu, hier eine Zeile anhängen, deren Tag in der Zukunft liegt. Bis dahin gilt auf allen Handys die alte Anzahl.
export const STAFFEL = [{ ab: "2026-01-01", anzahl: 76 }];

export function zugDesTages(datum, staffel = STAFFEL) {
  const tag = tagNummer(datum);
  const { anzahl } = staffel.findLast(s => Date.parse(s.ab) / 864e5 <= tag) ?? staffel[0];
  return tag % anzahl + 1;
}

// Über den Kalendertag statt über Stunden, damit die Zeitumstellung nichts verschiebt.
export function zugVorEinerWoche(datum, staffel = STAFFEL) {
  const damals = new Date(datum);
  damals.setDate(damals.getDate() - 7);
  return zugDesTages(damals, staffel);
}

// Verrät keine Wörter. tag: Datum, wenn es der Zug des Tages war, sonst null. punkte: erster und letzter Versuch, oder nur einer
// eigen: Der Zug zählt nur, weil jemand ein Wort selbst gelten ließ. Das steht ehrlich dabei.
export const teilText = (nr, tag, punkte, eigen = false) =>
  `Rätsel ${nr}${tag ? ` vom ${tag.toLocaleDateString("de-DE", { day: "numeric", month: "long" })}` : ""}: ${punkte.length > 1 ? `erst ${punkte[0]}, dann ` : ""}${punkteText(punkte.at(-1))}${eigen ? " mit einem eigenen Wort" : ""}`;

// Was auf dem Bild zum Teilen steht. Verrät ebenso wenig. zug: siehe bildTeilen()
export function bildText(m, tag, { punkte, art, gut, platz, versuch, tipps, eigen = false }) {
  const genau = art === "genau", datum = tag?.toLocaleDateString("de-DE", { day: "numeric", month: "long" });
  const kopf = genau ? versuch > 1 ? `Im ${versuch}. Anlauf!` : tipps ? "Gefunden!" : "Auf Anhieb!"
    : { besser: "Besser als die Lösung!", fast: "Fast perfekt!", gewinnt: "Gewonnen!", remis: "Unentschieden!", offen: "Ende offen!" }[art] ?? (m.th !== "endspiel" && platz <= 10 ? "Knapp daneben!" : "Da ging noch was!");
  const womit = tipps ? `mit ${tipps === 1 ? "einem Tipp" : `${tipps} Tipps`}` : gut ? "ohne Tipp" : null;
  const wie = genau ? `Der beste von ${m.zuege} Zügen` : m.th === "endspiel" ? "Endspiel" : `Platz ${platz} von ${m.zuege} Zügen`;
  return { oben: datum ? `Rätsel des Tages, ${datum}` : `Rätsel ${m.nr}`, kopf, zahl: String(punkte.at(-1)), einheit: punkte.at(-1) === 1 ? "Punkt" : "Punkte", satz: [wie, womit, eigen && "mit eigenem Wort"].filter(Boolean).join(", ") };
}

// ---------- Stand als Text ----------

// Die Kennung und dahinter je ein Bit: Zug gelöst (76), kurzes Wort zuletzt falsch, verpackt als Base64 für Adressen.
// Kommen Züge oder kurze Wörter dazu, braucht es eine neue Kennung. Alte Texte müssen lesbar bleiben.
const ZUEGE = 76, FASSUNGEN = { "QW1.": 78, "QW2.": 267 }; // Kennung → Zahl der kurzen Wörter: erst nur Zweier, dann auch teure Dreier
const KENNUNG = Object.keys(FASSUNGEN).at(-1), WOERTER = FASSUNGEN[KENNUNG];
const bytesFuer = woerter => Math.ceil((ZUEGE + woerter) / 8);

// geloest: Set der Zugnummern ab 1. falsch: Set der kurzen Wörter. liste: alle Zweier, dann alle Dreier, in fester Reihenfolge.
export function standText({ geloest, falsch }, liste) {
  const bytes = new Uint8Array(bytesFuer(WOERTER)), setzen = i => { bytes[i >> 3] |= 1 << (i & 7); };
  for (const nr of geloest) if (nr >= 1 && nr <= ZUEGE) setzen(nr - 1);
  liste.slice(0, WOERTER).forEach((w, i) => { if (falsch.has(w)) setzen(ZUEGE + i); });
  return KENNUNG + btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// Liefert null, wenn der Text kein Stand ist.
export function standLesen(text, liste) {
  const t = String(text ?? "").trim(), woerter = FASSUNGEN[t.slice(0, KENNUNG.length)];
  if (!woerter || !/^[\w-]+$/.test(t.slice(KENNUNG.length))) return null;
  let bytes;
  try { bytes = Uint8Array.from(atob(t.slice(KENNUNG.length).replace(/-/g, "+").replace(/_/g, "/")), z => z.charCodeAt(0)); }
  catch { return null; }
  const an = i => Boolean(bytes[i >> 3] >> (i & 7) & 1);
  if (bytes.length !== bytesFuer(woerter)) return null;
  for (let i = ZUEGE + woerter; i < bytes.length * 8; i++) if (an(i)) return null; // überzählige Bits sind immer leer
  return {
    geloest: new Set(Array.from({ length: ZUEGE }, (_, i) => i + 1).filter(nr => an(nr - 1))),
    falsch: new Set(liste.slice(0, woerter).filter((_, i) => an(ZUEGE + i)))
  };
}
