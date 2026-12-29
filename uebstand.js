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
export const teilText = (nr, tag, punkte) =>
  `Rätsel ${nr}${tag ? ` vom ${tag.toLocaleDateString("de-DE", { day: "numeric", month: "long" })}` : ""}: ${punkte.length > 1 ? `erst ${punkte[0]}, dann ` : ""}${punkteText(punkte.at(-1))}`;

// ---------- Stand als Text ----------

// "QW1." und dahinter je ein Bit: Zug gelöst (76), Zweier zuletzt falsch (78), verpackt als Base64 für Adressen.
// Kommen Züge oder Zweier dazu, braucht es eine neue Kennung. Alte Texte müssen lesbar bleiben.
const KENNUNG = "QW1.", ZUEGE = 76, ZWEIER = 78, BYTES = Math.ceil((ZUEGE + ZWEIER) / 8);

// geloest: Set der Zugnummern ab 1. falsch: Set der Zweier. liste: alle Zweier in fester Reihenfolge.
export function standText({ geloest, falsch }, liste) {
  const bytes = new Uint8Array(BYTES), setzen = i => { bytes[i >> 3] |= 1 << (i & 7); };
  for (const nr of geloest) if (nr >= 1 && nr <= ZUEGE) setzen(nr - 1);
  liste.slice(0, ZWEIER).forEach((w, i) => { if (falsch.has(w)) setzen(ZUEGE + i); });
  return KENNUNG + btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// Liefert null, wenn der Text kein Stand ist.
export function standLesen(text, liste) {
  const t = String(text ?? "").trim();
  if (!t.startsWith(KENNUNG) || !/^[\w-]+$/.test(t.slice(KENNUNG.length))) return null;
  let bytes;
  try { bytes = Uint8Array.from(atob(t.slice(KENNUNG.length).replace(/-/g, "+").replace(/_/g, "/")), z => z.charCodeAt(0)); }
  catch { return null; }
  const an = i => Boolean(bytes[i >> 3] >> (i & 7) & 1);
  if (bytes.length !== BYTES) return null;
  for (let i = ZUEGE + ZWEIER; i < BYTES * 8; i++) if (an(i)) return null; // überzählige Bits sind immer leer
  return {
    geloest: new Set(Array.from({ length: ZUEGE }, (_, i) => i + 1).filter(nr => an(nr - 1))),
    falsch: new Set(liste.slice(0, ZWEIER).filter((_, i) => an(ZUEGE + i)))
  };
}
