// Zu zweit übers Internet: Jedes Handy rechnet selbst, der Briefkasten merkt sich nur den letzten Stand.
// Hier steht, was mit einem Brief passiert. Reine Funktionen, getestet in tests.js. Die Leitung steht in briefkasten.js.
//
// fach: { nr, stand, ids, offen }
//   nr, stand: der letzte Stand, den der Server angenommen hat
//   ids:       die letzten Aktionen, die darin stecken. So merkt ein Handy, ob sein Zug doch angekommen ist
//   offen:     eine eigene Aktion, die noch nicht bestätigt ist: { aktion, nr, stand, ids }

import { neuerStand, ausfuehren, saubererName, pruefeStand, anheben, PASSEN_BIS_ENDE } from "./partie.js";
import { steinInfo } from "./regeln.js";

export const FASSUNG = 1; // Aufbau der Briefe
const MERKEN = 12;

export const neuesFach = () => ({ nr: 0, stand: null, ids: [], offen: null });

// Was gerade gilt, die eigene unbestätigte Aktion eingerechnet
export const aktuell = fach => fach.offen?.stand ?? fach.stand;

const eroeffnen = ({ name, strafe }) => {
  const stand = neuerStand({ raum: "netz", vermittlerToken: "netz", einstellungen: { strafeAnzweifeln: strafe !== false } });
  stand.spieler = [{ token: "platz-0", name: saubererName(name) || "?", steine: [], punkte: 0 }];
  return { stand, ok: true, fehler: null };
};

// Legt fertige Steine auf einmal: Der Entwurf bleibt auf dem eigenen Handy, erst das Wort geht auf die Reise.
export function wortLegen(stand, wer, steine, zufall) {
  let e = ausfuehren({ ...stand, marke: null }, { typ: "zurueckholen", wer });
  for (const { stein, feld, buchstabe } of steine) {
    if (e.ok) e = ausfuehren(e.stand, { typ: "steinWaehlen", wer, stein, buchstabe });
    if (e.ok) e = ausfuehren(e.stand, { typ: "feldTippen", wer: "ipad", feld });
  }
  if (e.ok) e = ausfuehren(e.stand, { typ: "zugLegen", wer }, zufall);
  return e.ok ? e : { stand, ok: false, fehler: e.fehler };
}

// aktion: { id, typ, wer, zugNr, … }. Die Zugnummer sagt, worauf sich die Aktion bezog. Passt sie nicht mehr, ist sie hinfällig.
export function anwenden(stand, aktion, zufall) {
  const nein = { stand, ok: false, fehler: null };
  if (aktion.typ === "eroeffnen") return stand ? nein : eroeffnen(aktion);
  if (!stand || aktion.zugNr !== stand.zugNr) return nein;
  const { typ, wer } = aktion;
  if (typ === "beitreten") {
    const [erste] = stand.spieler;
    if (stand.phase !== "lobby") return { ...nein, fehler: "Hier spielen schon zwei" };
    return ausfuehren(stand, { typ: "zuZweitStarten", wer: "ipad", namen: [erste.name, aktion.name] }, zufall);
  }
  if (typ === "wort") return wortLegen(stand, wer, aktion.steine, zufall);
  // Wer das letzte Wort gelegt hat, wartet: Die andere Person soll es noch sehen und anzweifeln können.
  if (typ === "neuePartie") return stand.phase === "ende" && stand.offen?.wer !== wer ? ausfuehren(stand, { typ, wer: "ipad" }, zufall) : nein;
  // Nur wer es anzweifeln darf, kann das letzte Wort auch annehmen.
  if (typ === "annehmen") return stand.offen && stand.offen.wer !== wer ? ausfuehren(stand, { typ, wer: "ipad" }, zufall) : nein;
  if (typ === "beenden") return ausfuehren(stand, { typ, wer: "ipad" }, zufall);
  if (["tauschen", "passen", "anzweifeln", "zweifelZurueckziehen", "stimmen"].includes(typ)) return ausfuehren(stand, aktion, zufall);
  return nein;
}

const naechster = (fach, aktion, stand) => ({ aktion, nr: fach.nr + 1, stand, ids: [...fach.ids, aktion.id].slice(-MERKEN) });

// Eine eigene Aktion. Solange die vorige nicht bestätigt ist, geht keine neue.
export function einwerfen(fach, aktion, zufall) {
  if (fach.offen) return { fach, ok: false, fehler: "Dein letzter Zug ist noch unterwegs" };
  const e = anwenden(fach.stand, aktion, zufall);
  return e.ok ? { fach: { ...fach, offen: naechster(fach, aktion, e.stand) }, ok: true, fehler: null } : { fach, ok: false, fehler: e.fehler };
}

// Der Server hat den eigenen Brief angenommen.
export const bestaetigt = (fach, nr) => fach.offen?.nr === nr ? { nr, stand: fach.offen.stand, ids: fach.offen.ids, offen: null } : fach;

// Ein Brief vom anderen Handy, oder der eigene, dessen Bestätigung verloren ging.
// verworfen: Die eigene Aktion passt nicht mehr zum neuen Stand. Kein Zug geht dabei verloren, denn der andere war schneller.
export function zugestellt(fach, { nr, stand, ids }, zufall) {
  if (nr <= fach.nr) return { fach, verworfen: false };
  const neu = { nr, stand, ids, offen: null }, meine = fach.offen?.aktion;
  if (!meine || ids.includes(meine.id)) return { fach: neu, verworfen: false };
  const e = anwenden(stand, meine, zufall);
  return e.ok ? { fach: { ...neu, offen: naechster(neu, meine, e.stand) }, verworfen: false } : { fach: neu, verworfen: true };
}

// ---------- Briefe von außen ----------

const istWort = w => typeof w?.wort === "string" && w.wort.length <= 15 && Number.isInteger(w.punkte)
  && Array.isArray(w.steine) && w.steine.every(s => typeof s?.[0] === "string" && s[0].length <= 2 && Number.isInteger(s[1]));

function zugPasst(z) {
  if (z === null) return true;
  if (z?.wer !== 0 && z?.wer !== 1 || !Number.isInteger(z.punkte)) return false;
  if (z.art === "gelegt") return Array.isArray(z.woerter) && z.woerter.length > 0 && z.woerter.every(istWort) && Array.isArray(z.felder) && z.felder.every(f => typeof f === "string");
  if (z.art === "abgelehnt") return Array.isArray(z.woerter) && z.woerter.length > 0 && z.woerter.every(istWort);
  return z.art === "gepasst" || (z.art === "getauscht" && Number.isInteger(z.anzahl));
}

export const briefSchreiben = ({ stand, ids }) => ({ v: FASSUNG, ids, stand });

// Liefert { stand, ids } oder { fehler: "neuer" | "kaputt" }. Wer den Link hat, kann alles schicken, deshalb wird alles geprüft.
export function briefLesen(brief) {
  if (!Number.isInteger(brief?.v)) return { fehler: "kaputt" };
  if (brief.v > FASSUNG) return { fehler: "neuer" };
  const stand = anheben(brief.stand), ids = brief.ids;
  if (!Array.isArray(ids) || ids.length > MERKEN || !ids.every(i => typeof i === "string")) return { fehler: "kaputt" };
  if (pruefeStand(stand) || !zugPasst(stand.letzterZug) || stand.entwurf.length || stand.offline) return { fehler: "kaputt" };
  if (stand.offen && !(stand.letzterZug?.art === "gelegt" && stand.offen.woerter.every(istWort))) return { fehler: "kaputt" };
  if (!(stand.auslosung === null || (Array.isArray(stand.auslosung) && stand.auslosung.length === 2 && stand.auslosung.every(steinInfo)))) return { fehler: "kaputt" };
  if (!(stand.abrechnung === null || (Array.isArray(stand.abrechnung) && stand.abrechnung.length === 2 && stand.abrechnung.every(Number.isInteger)))) return { fehler: "kaputt" };
  if (!Number.isInteger(stand.passenInFolge) || stand.passenInFolge < 0 || stand.passenInFolge > PASSEN_BIS_ENDE) return { fehler: "kaputt" };
  if (stand.phase !== "lobby" && stand.spieler[0].token === stand.spieler[1].token) return { fehler: "kaputt" };
  if (!stand.spieler.length || stand.spieler.some(p => p.name !== saubererName(p.name))) return { fehler: "kaputt" };
  return { stand: { ...stand, marke: null, inHand: null, inHandBuchstabe: null }, ids };
}
