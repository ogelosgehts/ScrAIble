// Welche Partien auf diesem Handy liegen. Jeder Weg hat seinen eigenen Platz im Speicher, so stören sie sich nicht.

import { lesen, schreiben, GERAET, aufzaehlen } from "./hilfen.js";
import { aktuell } from "./post.js";
import { aufzuheben, endstandVon, partieLesen as zuegeLesen } from "./verlauf.js";

const PLATZ = { reihum: "hand.reihum", netz: "hand.netz", code: "hand.code", offline: "offline" };

export const partieLesen = weg => lesen(PLATZ[weg]);
export const partieSichern = (weg, wert) => schreiben(PLATZ[weg], wert);
export const zuletztMerken = weg => schreiben("zuletzt", weg);

// War dieses Gerät zuletzt das Brett? Ältere Fassungen haben sich das nicht gemerkt, dort verrät es die Partie.
// Eine leere Lobby zählt nicht: Die bekam früher jeder zu sehen, der die Seite am Computer nur einmal geöffnet hat.
export function warBrett() {
  const zuletzt = lesen("zuletzt"), partie = lesen("partie");
  return zuletzt ? zuletzt === "brett" : Boolean(partie && (partie.phase !== "lobby" || partie.spieler?.length || lesen("letztePartie")));
}

// Die letzte beendete Partie, zum Nachlesen: { namen, verlauf, abrechnung, punkte }. Sie überlebt die Revanche, die nächste beendete ersetzt sie.
export const letztePartie = () => mitPunkten(lesen("letztePartie"));
export function mitPunkten(partie) {
  const zuege = zuegeLesen(partie);
  return zuege && { ...partie, punkte: endstandVon(zuege, partie.abrechnung) };
}
export const partieMerken = partie => { if (zuegeLesen(partie)) schreiben("letztePartie", partie); };
// Liefert die Partie, wenn mit dieser Änderung eine fertig wurde, sonst null.
export function aufheben(vorher, jetzt) {
  const partie = jetzt ? aufzuheben(vorher, jetzt) : null;
  if (partie) partieMerken(partie);
  return partie;
}

// Alle, die noch mitspielen, ohne die Person an diesem Gerät. ich: null, wenn ihr es euch teilt
const gegen = (stand, ich = null) => aufzaehlen(stand.spieler.filter((p, i) => i !== ich && !p.raus).map(p => p.name));

// Liefert { weg, text, ziel } für jede Partie, die noch läuft, die zuletzt gespielte zuerst.
export function laufende() {
  const liste = [], dazu = (weg, text, mehr = {}) => liste.push({ weg, text, ...mehr });
  try {
    const offline = partieLesen("offline"), reihum = partieLesen("reihum"), netz = partieLesen("netz"), code = partieLesen("code");
    const brett = lesen("partie");
    if (brett?.spieler?.length >= 2 && !["lobby", "ende"].includes(brett.phase)) dazu("brett", `Mit diesem ${GERAET} als Brett: ${gegen(brett)}`);
    if (offline) dazu("offline", `Neben dem iPad, ohne Internet: ${offline.namen.join(" und ")}`);
    if (reihum && reihum.stand.phase !== "ende") dazu("reihum", `An einem ${GERAET}: ${gegen(reihum.stand)}`);
    if (code && code.stand.phase !== "ende") dazu("code", `Mit Codes gegen ${gegen(code.stand, code.ich)}`);
    if (netz && !netz.weg) {
      const stand = aktuell(netz.fach), leute = stand?.spieler ?? [], raus = netz.name && leute.length && !leute.some(p => p.name === netz.name && !p.raus);
      if (!raus) dazu("netz", stand && stand.phase !== "lobby" ? `Übers Internet gegen ${gegen(stand, netz.ich)}` : "Übers Internet: Es fehlt noch jemand");
    }
  } catch { /* Ein beschädigter Eintrag soll die Startseite nicht verhindern. */ }
  const raum = lesen("raum");
  if (raum) dazu("raum", "Letzte Partie mit dem iPad", { ziel: raum });
  const zuletzt = lesen("zuletzt") ?? "raum";
  return liste.sort((a, b) => (b.weg === zuletzt) - (a.weg === zuletzt));
}

// Was sich beim Öffnen der App von allein fortsetzt
export const zuletztGespielt = () => { const zuletzt = lesen("zuletzt") ?? "raum"; return laufende().find(o => o.weg === zuletzt) ?? null; };
