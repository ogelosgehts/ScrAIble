// Zu zweit bis zu sechst übers Internet: Jedes Handy rechnet selbst, der Briefkasten merkt sich nur den letzten Stand.
// Hier steht, was mit einem Brief passiert. Reine Funktionen, getestet in tests.js. Die Leitung steht in briefkasten.js.
//
// fach: { nr, stand, ids, offen }
//   nr, stand: der letzte Stand, den der Server angenommen hat
//   ids:       die letzten Aktionen, die darin stecken. So merkt ein Handy, ob sein Zug doch angekommen ist
//   offen:     eine eigene Aktion, die noch nicht bestätigt ist: { aktion, nr, stand, ids, hier }
//              hier: Sie hat dieses Handy sicher noch nicht verlassen

import { neuerStand, ausfuehren, saubererName, pruefeStand, anheben, passenBisEnde, wieOftZurueck } from "./partie.js";
import { partieAus, partieLesen, bonusPasst } from "./verlauf.js";
import { steinInfo, PERSONEN_BIS } from "./regeln.js";
import { inTeams, teamsAufstellen, insTeam, besetzte, teamsPassen } from "./teams.js";
import * as runde from "./runde.js"; // die Spielart „Alle gleichzeitig“ hat einen eigenen Stand

export const FASSUNG = 7; // Aufbau der Briefe. 1: nur zwei Personen, 2: bis zu vier, 3: bis zu sechs, 4: Spielarten für große Runden, 5: Überraschung vom Otter mit Punkten, 6: Überraschung für alle, 7: Abstimmen und Nachlese bei „Alle gleichzeitig“
// Kleinere Partien sehen aus wie früher. So kann auch mitspielen, wessen App noch eine alte Fassung hat.
const fassungFuer = stand => { if (runde.istRunde(stand)) return 7; if (stand.geschenk) return 6; const leute = Math.max(stand.spieler.length, stand.erwartet ?? 2); return inTeams(stand) ? 4 : leute > 4 ? 3 : leute > 2 ? 2 : 1; };
const MERKEN = 12, MERKEN_GROSS = 40; // Spielen zwanzig gleichzeitig, kommen auch so viele Briefe auf einmal
const merken = stand => runde.istRunde(stand) ? MERKEN_GROSS : MERKEN;

export const neuesFach = () => ({ nr: 0, stand: null, ids: [], offen: null });

// Was gerade gilt, die eigene unbestätigte Aktion eingerechnet
export const aktuell = fach => fach.offen?.stand ?? fach.stand;

// personen: So viele wollen mitspielen. Sind sie da, geht es von allein los.
// teams: So viele Teams gibt es zur Wahl. Dann geht es los, wenn jemand es sagt.
const eroeffnen = ({ name, strafe, personen = 2, teams = 0 }) => {
  const stand = neuerStand({ raum: "netz", vermittlerToken: "netz", einstellungen: { strafeAnzweifeln: strafe !== false } });
  stand.spieler = [{ token: "platz-0", name: saubererName(name) || "?", steine: [], punkte: 0 }];
  stand.erwartet = Math.min(PERSONEN_BIS, Math.max(2, Math.trunc(personen) || 2));
  if (teams) { stand.spieler = teamsAufstellen(teams, stand.spieler[0].name); stand.erwartet = stand.spieler.length; }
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

// aktion: { id, typ, wer, zugNr, zurueck, … }. Die Zugnummer sagt, worauf sich die Aktion bezog. Passt sie nicht mehr, ist sie hinfällig.
// zurueck: Nimmt jemand ein Wort zurück und legt ein anderes, ist es wieder dieselbe Zugnummer. Deshalb zählt auch, wie oft das war.
export function anwenden(stand, aktion, zufall) {
  const nein = { stand, ok: false, fehler: null };
  if (aktion.typ === "eroeffnen") return stand ? nein : aktion.art === runde.ART ? runde.eroeffnen(aktion) : eroeffnen(aktion);
  if (!stand) return nein;
  if (runde.istRunde(stand)) return runde.anwenden(stand, aktion, zufall);
  // Ins Team kann man jederzeit, gleich, wer gerade gezogen hat.
  if (aktion.typ === "insTeam") { const { spieler, fehler } = insTeam(stand, aktion); return spieler ? { stand: { ...stand, spieler }, ok: true, fehler: null } : { ...nein, fehler }; }
  // Auch die Überraschung vom Otter hängt an keinem Zug. Sie kommt von jemandem, der zuschaut.
  if (aktion.typ === "geschenk") return ausfuehren(stand, { typ: "geschenk", wer: "ipad", von: aktion.name }, zufall);
  // Wer aufgibt, meint die Partie und nicht den Zug: Das gilt auch, wenn inzwischen jemand gelegt oder etwas zurückgenommen hat.
  const seither = stand.zugNr - aktion.zugNr;
  if (seither && !(aktion.typ === "aufgeben" && seither >= -1 && seither < stand.spieler.length)) return nein;
  if (aktion.zurueck !== undefined && aktion.zurueck !== wieOftZurueck(stand) && aktion.typ !== "aufgeben") return nein;
  const { typ, wer } = aktion;
  if (inTeams(stand) && typ === "beitreten") return nein;
  if (inTeams(stand) && typ === "starten") {
    const spieler = besetzte(stand);
    return !stand.spieler[wer] ? nein : spieler.length < 2 ? { ...nein, fehler: "Es fehlt noch ein zweites Team" } : ausfuehren({ ...stand, spieler, erwartet: spieler.length }, { typ, wer: "ipad" }, zufall);
  }
  if (typ === "beitreten") {
    if (stand.phase !== "lobby") return { ...nein, fehler: "Die Partie hat schon angefangen" };
    const e = ausfuehren(stand, { typ, wer: "ipad", geraet: `platz-${stand.spieler.length}`, name: aktion.name });
    return e.ok && e.stand.spieler.length >= (stand.erwartet ?? 2) ? ausfuehren(e.stand, { typ: "starten", wer: "ipad" }, zufall) : e;
  }
  // Wer eingeladen hat, muss nicht auf alle warten.
  if (typ === "starten") return wer === 0 ? ausfuehren(stand, { typ, wer: "ipad" }, zufall) : nein;
  if (!stand.spieler[wer] || stand.spieler[wer].raus) return nein; // wer ausgestiegen ist, schaut nur noch zu
  // gegen: wessen Wort gemeint war. Legt jemand mit dem letzten Stein das Schlusswort, bleibt die Zugnummer gleich.
  if (aktion.gegen !== undefined && aktion.gegen !== stand.offen?.wer) return nein;
  if (typ === "wort") return wortLegen(stand, wer, aktion.steine, zufall);
  // Wer das letzte Wort gelegt hat, wartet: Die anderen sollen es noch sehen und anzweifeln können.
  // Die alte reist mit: Wer das Ende noch nicht gesehen hat, kann sie trotzdem nachlesen, siehe aufzuheben() in verlauf.js.
  if (typ === "neuePartie") {
    if (stand.phase !== "ende" || stand.offen?.wer === wer) return nein;
    const e = ausfuehren(stand, { typ, wer: "ipad" }, zufall);
    return e.ok ? { ...e, stand: { ...e.stand, vorige: partieAus(stand) } } : e;
  }
  // Nur wer es anzweifeln darf, kann das letzte Wort auch annehmen.
  if (typ === "annehmen") return stand.offen && stand.offen.wer !== wer ? ausfuehren(stand, { typ, wer: "ipad" }, zufall) : nein;
  // Auszählen beendet die Partie für alle und nimmt das Wort davor an. Deshalb geht es wie Passen nur im eigenen Zug.
  if (typ === "beenden") return wer === stand.amZug ? ausfuehren(stand, { typ, wer: "ipad", person: wer }, zufall) : { ...nein, fehler: "Auszählen geht nur, wenn du am Zug bist." };
  if (typ === "aufgeben") return ausfuehren(stand, { typ, wer }, zufall);
  if (typ === "aussteigen") return ausfuehren(stand, { typ, wer: "ipad", person: aktion.person }, zufall);
  if (["tauschen", "passen", "zuruecknehmen", "anzweifeln", "zweifelZurueckziehen", "stimmen", "poken"].includes(typ)) return ausfuehren(stand, aktion, zufall);
  return nein;
}

const naechster = (fach, aktion, stand) => ({ aktion, nr: fach.nr + 1, stand, ids: [...fach.ids, aktion.id].slice(-merken(stand)), hier: true });

// Eine eigene Aktion. Solange die vorige nicht bestätigt ist, geht keine neue.
export function einwerfen(fach, aktion, zufall) {
  if (fach.offen) return { fach, ok: false, fehler: "Dein letzter Zug ist noch unterwegs" };
  const e = anwenden(fach.stand, aktion, zufall);
  return e.ok ? { fach: { ...fach, offen: naechster(fach, aktion, e.stand) }, ok: true, fehler: null } : { fach, ok: false, fehler: e.fehler };
}

// Vor dem Abschicken aufrufen und sichern: Ab jetzt könnte die Aktion beim Server liegen.
export const abgeschickt = fach => fach.offen?.hier ? { ...fach, offen: { ...fach.offen, hier: false } } : fach;
// Ein Wort, das ohne Internet noch hier wartet, hat nie jemand gesehen. Es lässt sich einfach streichen.
export const streichbar = fach => Boolean(fach.offen?.hier) && fach.offen.aktion.typ === "wort";
export const gestrichen = fach => streichbar(fach) ? { ...fach, offen: null } : fach;

// Der Server hat den eigenen Brief angenommen.
export const bestaetigt = (fach, nr) => fach.offen?.nr === nr ? { nr, stand: fach.offen.stand, ids: fach.offen.ids, offen: null } : fach;

// Ein Brief von einem anderen Handy, oder der eigene, dessen Bestätigung verloren ging.
// verworfen: Die eigene Aktion passt nicht mehr zum neuen Stand, weil jemand schneller war.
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

function zugPasst(z, personen) {
  if (z === null) return true;
  if (!Number.isInteger(z?.wer) || z.wer < 0 || z.wer >= personen || !Number.isInteger(z.punkte) || !bonusPasst(z)) return false;
  if (z.zweifler !== undefined && !(Number.isInteger(z.zweifler) && z.zweifler >= 0 && z.zweifler < personen)) return false;
  if (z.art === "gelegt") return Array.isArray(z.woerter) && z.woerter.length > 0 && z.woerter.every(istWort) && Array.isArray(z.felder) && z.felder.every(f => typeof f === "string");
  if (z.art === "abgelehnt") return Array.isArray(z.woerter) && z.woerter.length > 0 && z.woerter.every(istWort);
  return z.art === "gepasst" || (z.art === "getauscht" && Number.isInteger(z.anzahl));
}

// Beides ist neu und darf fehlen. Ältere Fassungen reichen es unbesehen weiter.
const davorPasst = (d, personen) => d === undefined || (typeof d === "object" && d !== null && zugPasst(d.letzterZug ?? null, personen));
const zurueckPasst = (z, personen) => z === undefined || z === null || (Number.isInteger(z.anzahl) && z.anzahl >= 0 && Number.isInteger(z.wer) && z.wer >= 0 && z.wer < personen
  && Array.isArray(z.woerter) && z.woerter.every(w => typeof w === "string" && w.length <= 15));

export const briefSchreiben = ({ stand, ids }) => ({ v: fassungFuer(stand), ids, stand });

// Liefert { stand, ids } oder { fehler: "neuer" | "kaputt" }. Wer den Link hat, kann alles schicken, deshalb wird alles geprüft.
export function briefLesen(brief) {
  if (!Number.isInteger(brief?.v)) return { fehler: "kaputt" };
  if (brief.v > FASSUNG) return { fehler: "neuer" };
  const eigene = runde.istRunde(brief.stand), stand = eigene ? runde.lesen(brief.stand) : anheben(brief.stand), ids = brief.ids;
  if (!Array.isArray(ids) || ids.length > merken(brief.stand) || !ids.every(i => typeof i === "string")) return { fehler: "kaputt" };
  if (eigene) return stand ? { stand, ids } : { fehler: "kaputt" };
  if (pruefeStand(stand) || !zugPasst(stand.letzterZug, stand.spieler.length) || stand.entwurf.length || stand.offline) return { fehler: "kaputt" };
  if (stand.offen && !(stand.letzterZug?.art === "gelegt" && stand.offen.woerter.every(istWort) && davorPasst(stand.offen.davor, stand.spieler.length))) return { fehler: "kaputt" };
  if (!zurueckPasst(stand.zurueck, stand.spieler.length)) return { fehler: "kaputt" };
  const plaetze = stand.spieler.length; // auch die von Ausgestiegenen
  if (!(stand.auslosung === null || (Array.isArray(stand.auslosung) && stand.auslosung.length === plaetze && stand.auslosung.every(steinInfo)))) return { fehler: "kaputt" };
  if (!(stand.abrechnung === null || (Array.isArray(stand.abrechnung) && stand.abrechnung.length === plaetze && stand.abrechnung.every(Number.isInteger)))) return { fehler: "kaputt" };
  if (!Number.isInteger(stand.passenInFolge) || stand.passenInFolge < 0 || stand.passenInFolge > passenBisEnde(stand)) return { fehler: "kaputt" };
  if (new Set(stand.spieler.map(p => p.token)).size < stand.spieler.length) return { fehler: "kaputt" };
  if (!stand.spieler.length || stand.spieler.some(p => p.name !== saubererName(p.name))) return { fehler: "kaputt" };
  if (stand.erwartet !== null && !(Number.isInteger(stand.erwartet) && stand.erwartet >= 2 && stand.erwartet <= PERSONEN_BIS)) return { fehler: "kaputt" };
  if (!teamsPassen(stand)) return { fehler: "kaputt" };
  if (stand.ausgezaehlt !== undefined && stand.ausgezaehlt !== null && !stand.spieler[stand.ausgezaehlt]) return { fehler: "kaputt" };
  // Startet eine ältere Fassung die Revanche, steht hier noch etwas aus der Partie davor.
  const veraltet = { ...stand.zurueck?.laenge > stand.verlauf.length ? { zurueck: null } : {}, ...stand.ausgezaehlt != null && stand.phase !== "ende" ? { ausgezaehlt: null } : {},
    ...stand.gepokt.some(g => g.zugNr > stand.zugNr + 1) ? { gepokt: [] } : {}, // nach „Rückgängig“ darf es einer mehr sein
    ...stand.vorige && !partieLesen(stand.vorige) ? { vorige: null } : {} };
  return { stand: { ...stand, marke: null, inHand: null, inHandBuchstabe: null, ...veraltet }, ids };
}

// ---------- Was nebenan liegt ----------

// Im Nebenraum hat jedes Gerät einen Eintrag: { Gerät: { um, … } }, siehe nebenraum.js.
const ZETTEL_FASSUNG = 1, ZETTEL_BIS = 60; // so viele Einträge, die jüngsten bleiben

// Je Gerät gilt der jüngste Eintrag. um: wann er geschrieben wurde. Die Reihenfolge der Briefe ist damit gleich.
export function zusammenlegen(a, b) {
  const alle = { ...a };
  for (const [id, e] of Object.entries(b)) if (!alle[id] || e.um > alle[id].um) alle[id] = e;
  return Object.fromEntries(Object.entries(alle).sort((x, y) => y[1].um - x[1].um || (x[0] < y[0] ? -1 : 1)).slice(0, ZETTEL_BIS));
}

export const zettelSchreiben = leute => ({ v: ZETTEL_FASSUNG, leute });
// Wer den Link hat, kann alles schicken. Was nicht passt, fällt einzeln heraus.
export function zettelLesen(brief, passt = () => true) {
  if (brief?.v !== ZETTEL_FASSUNG || typeof brief.leute !== "object" || brief.leute === null) return {};
  return Object.fromEntries(Object.entries(brief.leute).filter(([id, e]) => /^[a-z0-9]{8,32}$/.test(id) && typeof e === "object" && e !== null && Number.isSafeInteger(e.um) && passt(e)).slice(0, 2 * ZETTEL_BIS));
}
