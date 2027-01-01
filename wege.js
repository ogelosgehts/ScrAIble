// Welche Partien auf diesem Gerät liegen. Jeder Weg hat seinen eigenen Platz im Speicher, so stören sie sich nicht.
// Übers Internet laufen beliebig viele nebeneinander, eine je Einladung.

import { lesen, schreiben, fragen, aufzaehlen } from "./hilfen.js";
import { neuerStand } from "./partie.js";
import { aktuell } from "./post.js";
import { istRunde } from "./runde.js";
import { istRundenpartie, rundenpartieAus, rundenLesen } from "./rundenlese.js";
import { aufzuheben, endstandVon, partieLesen as zuegeLesen } from "./verlauf.js";

const PLATZ = { reihum: "hand.reihum", code: "hand.code", offline: "offline" };

export const partieLesen = weg => lesen(PLATZ[weg]);
export const partieSichern = (weg, wert) => schreiben(PLATZ[weg], wert);

// ---------- Partien übers Internet ----------

// Jede: { raum, schluessel, ich, name, person, geraet, zuschauer, offen, leiht, tribuene, ruf, stumm, geschenk, nah, gefeiert, fach, offenUm, zeit }. In Teams ist name das Team und person, wer hier spielt.
// geraet: Kennung im Raum des Teams, siehe nebenraum.js. zuschauer: Hier schaut nur jemand zu, offen: Bei diesen Namen liegen die Steine offen,
// leiht: Mit den Steinen dieser Person rätselt man gerade mit, tribuene: { id, zettel }, die eigenen Tipps, siehe tipps.js.
// ruf: { id, eintrag }, die eigenen Zurufe, siehe rufe.js, stumm: bis wann hier keine zu sehen sind, geschenk: welche Überraschung vom Otter hier schon ankam,
// nah: zu welchem Wort der Hinweis schon kam, gefeiert: welche Überraschung hier schon gefeiert ist.
// offenUm: zuletzt hier geöffnet, zeit: zuletzt etwas passiert
const FERTIG_ZEIGEN_MS = 3 * 86400000;  // so lange steht eine beendete noch auf der Startseite, vielleicht kommt eine Revanche
const BEHALTEN_MS = 31 * 86400000;      // danach ist sie auch auf dem Server weg

export function netzPartien() {
  const alle = lesen("hand.netze"), liste = Array.isArray(alle) ? alle : [], alt = lesen("hand.netz"); // hand.netz: Früher gab es nur eine
  if (alt?.raum && alt.fach && !alt.weg && !liste.some(p => p.raum === alt.raum)) {
    liste.push({ offenUm: 1, zeit: Date.now(), ...alt });
    netzSchreiben(liste);
  }
  return liste.filter(p => p?.raum && p.fach).sort((a, b) => (b.offenUm ?? 0) - (a.offenUm ?? 0));
}
function netzSchreiben(liste) {
  const jetzt = Date.now(), ok = schreiben("hand.netze", liste.filter(p => aktuell(p.fach)?.phase !== "ende" || jetzt - (p.zeit ?? 0) < BEHALTEN_MS));
  if (ok && lesen("hand.netz")) schreiben("hand.netz", null);
  return ok;
}
export const netzLesen = raum => netzPartien().find(p => p.raum === raum) ?? null;
export const netzSichern = partie => netzSchreiben([...netzPartien().filter(p => p.raum !== partie.raum), partie]);
export const netzEntfernen = raum => netzSchreiben(netzPartien().filter(p => p.raum !== raum));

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
  if (istRundenpartie(partie)) { const gelesen = rundenLesen(partie); return gelesen && { ...partie, punkte: gelesen.punkte }; }
  const zuege = zuegeLesen(partie);
  return zuege && { ...partie, punkte: endstandVon(zuege, partie.abrechnung) };
}
export const partieMerken = partie => { if (istRundenpartie(partie) ? rundenLesen(partie) : zuegeLesen(partie)) schreiben("letztePartie", partie); };
export const partieVergessen = () => schreiben("letztePartie", null);
// Liefert die Partie, wenn mit dieser Änderung eine fertig wurde, sonst null.
// ich: der eigene Platz, nur für „Alle gleichzeitig“
export function aufheben(vorher, jetzt, ich = null) {
  const partie = !jetzt ? null : !istRunde(jetzt) ? aufzuheben(vorher, jetzt) : vorher?.zugNr === jetzt.zugNr && vorher.phase === "ende" ? null : rundenpartieAus(jetzt, ich);
  if (partie) partieMerken(partie);
  return partie;
}

// ---------- Was noch läuft ----------

const spielt = stand => stand && !["lobby", "ende"].includes(stand.phase);

// ich: null, wenn ihr euch das Gerät teilt
function karte(weg, stand, ich = null) {
  const leute = stand.spieler.map((p, i) => ({ name: p.name, punkte: p.punkte, raus: Boolean(p.raus), dran: i === stand.amZug, ich: i === ich }));
  return { weg, leute, brett: stand.brett, text: ich !== null && stand.amZug === ich ? stand.spieler[ich].team?.length > 1 ? "Ihr seid dran" : "Du bist dran" : `${leute[stand.amZug].name} ist dran` };
}

// Übers Internet. raum: welche es ist. zuEnde: beendet, aber noch nicht lange her
function netzKarte(p) {
  const stand = aktuell(p.fach), leute = stand?.spieler ?? [], ich = p.name ? leute.findIndex(l => l.name === p.name) : p.ich ?? -1;
  const fertig = k => ({ ...k, raum: p.raum });
  if (!stand || stand.phase === "lobby") return fertig({ weg: "netz", leute: leute.map((l, i) => ({ name: l.name, ich: i === ich })), brett: null, text: stand && ich >= 0 ? "Warten auf Mitspieler" : p.zuschauer ? "Geht bald los" : "Du bist eingeladen", zuschauer: Boolean(p.zuschauer) });
  if (istRunde(stand)) return ich < 0 ? null : rundenKarte(p, stand, ich, fertig);
  if (p.fach.offen) return fertig({ ...karte("netz", stand, ich < 0 ? null : ich), text: "Noch nicht gesendet" });
  if (ich < 0 && !p.zuschauer) return null;
  if (spielt(stand)) return ich < 0 ? fertig({ ...karte("netz", stand), text: "Du schaust zu", zuschauer: true }) : leute[ich].raus ? null : fertig(karte("netz", stand, ich));
  if (Date.now() - (p.zeit ?? 0) > FERTIG_ZEIGEN_MS) return null;
  const k = karte("netz", stand, ich < 0 ? null : ich);
  return fertig({ ...k, leute: k.leute.map(l => ({ ...l, dran: false })), text: "Zu Ende", zuEnde: true });
}

// Hier ist niemand dran. Bei vielen stehen nur die vordersten auf der Karte und dieses Gerät.
const AUF_DER_KARTE = 6;
function rundenKarte(p, stand, ich, fertig) {
  const alle = stand.spieler.flatMap((l, i) => l.raus ? [] : [{ name: l.name, punkte: l.punkte, ich: i === ich }]).sort((a, b) => b.punkte - a.punkte), vorn = alle.slice(0, AUF_DER_KARTE);
  const leute = alle.length <= AUF_DER_KARTE || vorn.some(l => l.ich) ? vorn : [...vorn.slice(0, -1), alle.find(l => l.ich)];
  if (stand.spieler[ich].raus) return null;
  const k = { weg: "netz", leute, brett: stand.brett, gleichzeitig: true };
  if (stand.phase !== "ende") return fertig({ ...k, text: p.fach.offen ? "Noch nicht gesendet" : `Runde ${stand.runde}${alle.length > leute.length ? `, ${alle.length} Leute` : ""}` });
  return Date.now() - (p.zeit ?? 0) > FERTIG_ZEIGEN_MS ? null : fertig({ ...k, text: "Zu Ende", zuEnde: true });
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
  for (const p of netzPartien()) versuchen(() => netzKarte(p));
  versuchen(() => {
    const p = lesen("bankpartie"), alt = p && Date.now() - p.zeit;
    return p?.offen && lesen("raum") && (p.offen === "spiel" ? alt < RAUM_GILT_MS : alt < FRISCH_MS && istFrisch())
      && { weg: "raum", leute: (p.leute ?? []).map(l => ({ ...l, punkte: undefined })), brett: null, text: "Neben dem iPad" };
  });
  const zuletzt = lesen("zuletzt");
  return liste.sort((a, b) => Boolean(a.zuEnde) - Boolean(b.zuEnde) || (b.weg === zuletzt) - (a.weg === zuletzt));
}

// Was sich beim Öffnen der App von allein fortsetzt
export const zuletztGespielt = () => istFrisch() ? laufende().find(o => o.weg === lesen("zuletzt") && !o.zuEnde && (o.weg !== "netz" || o.raum === netzPartien()[0].raum)) ?? null : null;

// ---------- Entfernen ----------

const mitWem = ({ leute }) => aufzaehlen(leute.filter(l => !l.ich && !l.raus).map(l => l.name));

// Fragt nach und nimmt die Partie von der Startseite. Liefert "weg", "aufgeben" (übers Internet: Die anderen sollen es erfahren) oder null.
export async function entfernenFragen(k) {
  if (k.zuEnde || k.zuschauer) { entfernen(k); return "weg"; }
  if (k.gleichzeitig) return await fragen("Partie entfernen?", "Die anderen spielen ohne dich weiter.", [["weg", "Entfernen", "haupt"], ["nein", "Behalten"]]) === "weg" ? (entfernen(k), "weg") : null;
  const mit = mitWem(k), offen = k.weg === "netz" && k.brett && k.leute.some(l => l.ich);
  const wahl = await fragen(mit ? `Partie mit ${mit} entfernen?` : "Partie entfernen?", offen ? "" : k.weg === "raum" || k.weg === "offline" ? `Auf dem iPad bleibt sie. Mit dem Code von dort kommst du wieder hinein.` : "Der Spielstand geht verloren.", offen
    ? [["aufgeben", "Aufgeben", "haupt", `${mit} ${k.leute.filter(l => !l.raus).length > 2 ? "spielen weiter." : "gewinnt."}`], ["weg", "Nur hier entfernen", "", `${mit} ${k.leute.filter(l => !l.raus).length > 2 ? "warten" : "wartet"} dann vergeblich.`]]
    : [["weg", "Entfernen", "haupt"], ["nein", "Behalten"]]);
  if (wahl === "weg") entfernen(k);
  return wahl === "weg" || wahl === "aufgeben" ? wahl : null;
}

export function entfernen({ weg, raum: welche }) {
  if (weg === "netz") return netzEntfernen(welche);
  if (weg === "raum") return schreiben("bankpartie", null);
  if (weg !== "brett") return partieSichern(weg, null);
  // Die Handys finden das Brett über dieselbe Kennung wieder, und die Einstellungen bleiben.
  const { raum, vermittlerToken, einstellungen, offline } = lesen("partie");
  schreiben("partie", offline ? null : neuerStand({ raum, vermittlerToken, einstellungen }));
}

