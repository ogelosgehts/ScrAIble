// Welche Partien auf diesem Gerät liegen. Jeder Weg hat seinen eigenen Platz im Speicher, so stören sie sich nicht.

import { lesen, schreiben, fragen, aufzaehlen } from "./hilfen.js";
import { neuerStand } from "./partie.js";
import { aktuell } from "./post.js";
import { aufzuheben, endstandVon, partieLesen as zuegeLesen } from "./verlauf.js";

const PLATZ = { reihum: "hand.reihum", netz: "hand.netz", code: "hand.code", offline: "offline" };

export const partieLesen = weg => lesen(PLATZ[weg]);
export const partieSichern = (weg, wert) => schreiben(PLATZ[weg], wert);

// ---------- Wo es beim Öffnen weitergeht ----------

// Wer nur kurz im Duden war, landet wieder in der Partie. Wer die App später öffnet, sieht die Startseite.
const FRISCH_MS = 45 * 60000;
const RAUM_GILT_MS = 12 * 3600000; // so lange steht die Partie am iPad auf der Startseite. Das Handy erfährt nicht, wenn sie dort zu Ende geht.

export const zuletztMerken = weg => { schreiben("zuletzt", weg); schreiben("zuletztUm", Date.now()); };
// Auf der Startseite ist nichts mehr offen. Von hier geht es nur weiter, wenn jemand tippt.
export const nichtsOffen = () => schreiben("zuletztUm", 0);
// Beim Weglegen des Geräts: Ab jetzt zählt die Zeit.
export const zeitMerken = () => { if (lesen("zuletztUm")) schreiben("zuletztUm", Date.now()); };

const um = () => lesen("zuletztUm") ?? 0;
export const istFrisch = () => Date.now() - um() < FRISCH_MS;
// Die Adresse zeigt noch auf eine Partie, aber das ist lange her: Der Browser hat nur den alten Tab wieder geöffnet.
export const istVeraltet = () => um() > 0 && !istFrisch();
// Ist dieses Gerät gerade das Brett?
export const brettOffen = () => istFrisch() && lesen("zuletzt") === "brett";

// ---------- Die letzte beendete Partie ----------

// Zum Nachlesen: { namen, verlauf, abrechnung, punkte }. Sie überlebt die Revanche, die nächste beendete ersetzt sie.
export const letztePartie = () => mitPunkten(lesen("letztePartie"));
export function mitPunkten(partie) {
  const zuege = zuegeLesen(partie);
  return zuege && { ...partie, punkte: endstandVon(zuege, partie.abrechnung) };
}
export const partieMerken = partie => { if (zuegeLesen(partie)) schreiben("letztePartie", partie); };
export const partieVergessen = () => schreiben("letztePartie", null);
// Liefert die Partie, wenn mit dieser Änderung eine fertig wurde, sonst null.
export function aufheben(vorher, jetzt) {
  const partie = jetzt ? aufzuheben(vorher, jetzt) : null;
  if (partie) partieMerken(partie);
  return partie;
}

// ---------- Was noch läuft ----------

const spielt = stand => stand && !["lobby", "ende"].includes(stand.phase);

// ich: null, wenn ihr euch das Gerät teilt
function karte(weg, stand, ich = null) {
  const leute = stand.spieler.map((p, i) => ({ name: p.name, punkte: p.punkte, raus: Boolean(p.raus), dran: i === stand.amZug, ich: i === ich }));
  return { weg, leute, brett: stand.brett, text: ich !== null && stand.amZug === ich ? "Du bist dran" : `${leute[stand.amZug].name} ist dran` };
}

// Liefert { weg, text, leute, brett } für jede Partie, die noch läuft, die zuletzt gespielte zuerst.
// leute: [{ name, punkte, raus, dran, ich }], brett: Feld → { stein, buchstabe } oder null, wenn dieses Gerät es nicht kennt
export function laufende() {
  const liste = [], versuchen = tun => { try { const k = tun(); if (k) liste.push(k); } catch { /* Ein beschädigter Eintrag soll die Startseite nicht verhindern. */ } };
  versuchen(() => { const s = lesen("partie"); return spielt(s) && s.spieler.length >= 2 && karte("brett", s); });
  versuchen(() => { const p = partieLesen("reihum"); return p && spielt(p.stand) && karte("reihum", p.stand); });
  versuchen(() => { const p = partieLesen("code"); return p && spielt(p.stand) && karte("code", p.stand, p.ich); });
  versuchen(() => {
    const p = partieLesen("offline");
    return p && { weg: "offline", leute: p.namen.map((name, i) => ({ name, ich: i === p.ich })), brett: null, text: "Neben dem iPad, offline" };
  });
  versuchen(() => {
    const p = partieLesen("netz");
    if (!p || p.weg) return null;
    const stand = aktuell(p.fach), leute = stand?.spieler ?? [], ich = p.name ? leute.findIndex(l => l.name === p.name) : p.ich ?? -1;
    if (stand && stand.phase !== "lobby") {
      if (p.fach.offen) return { ...karte("netz", stand, ich < 0 ? null : ich), text: "Noch nicht gesendet" };
      return ich >= 0 && !leute[ich].raus && spielt(stand) ? karte("netz", stand, ich) : null;
    }
    return { weg: "netz", leute: leute.map((l, i) => ({ name: l.name, ich: i === ich })), brett: null, text: "Warten auf Mitspieler" };
  });
  versuchen(() => {
    const p = lesen("bankpartie"), alt = p && Date.now() - p.zeit;
    return p?.offen && lesen("raum") && (p.offen === "spiel" ? alt < RAUM_GILT_MS : alt < FRISCH_MS && istFrisch())
      && { weg: "raum", leute: (p.leute ?? []).map(l => ({ ...l, punkte: undefined })), brett: null, text: "Neben dem iPad" };
  });
  const zuletzt = lesen("zuletzt");
  return liste.sort((a, b) => (b.weg === zuletzt) - (a.weg === zuletzt));
}

// Was sich beim Öffnen der App von allein fortsetzt
export const zuletztGespielt = () => istFrisch() ? laufende().find(o => o.weg === lesen("zuletzt")) ?? null : null;

// ---------- Entfernen ----------

const mitWem = ({ leute }) => aufzaehlen(leute.filter(l => !l.ich && !l.raus).map(l => l.name));

// Fragt nach und nimmt die Partie von der Startseite. Liefert "weg", "aufgeben" (übers Internet: Die anderen sollen es erfahren) oder null.
export async function entfernenFragen(k) {
  const mit = mitWem(k), offen = k.weg === "netz" && k.brett && k.leute.some(l => l.ich);
  const wahl = await fragen(mit ? `Partie mit ${mit} entfernen?` : "Partie entfernen?", offen ? "" : k.weg === "raum" || k.weg === "offline" ? `Auf dem iPad bleibt sie. Mit dem Code von dort kommst du wieder hinein.` : "Der Spielstand geht verloren.", offen
    ? [["aufgeben", "Aufgeben", "haupt", `${mit} ${k.leute.filter(l => !l.raus).length > 2 ? "spielen weiter." : "gewinnt."}`], ["weg", "Nur hier entfernen", "", `${mit} ${k.leute.filter(l => !l.raus).length > 2 ? "warten" : "wartet"} dann vergeblich.`]]
    : [["weg", "Entfernen", "haupt"], ["nein", "Behalten"]]);
  if (wahl === "weg") entfernen(k.weg);
  return wahl === "weg" || wahl === "aufgeben" ? wahl : null;
}

export function entfernen(weg) {
  if (weg === "raum") return schreiben("bankpartie", null);
  if (weg !== "brett") return partieSichern(weg, null);
  // Die Handys finden das Brett über dieselbe Kennung wieder, und die Einstellungen bleiben.
  const { raum, vermittlerToken, einstellungen, offline } = lesen("partie");
  schreiben("partie", offline ? null : neuerStand({ raum, vermittlerToken, einstellungen }));
}

