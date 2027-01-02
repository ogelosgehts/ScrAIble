// Spielablauf: Phasen, erlaubte Aktionen, Spielstand als Datei.
// Alles hier ist rein: ausfuehren() bekommt einen Stand und liefert einen neuen.

import {
  STEINSATZ, BAENKCHEN, STRAFE_ANZWEIFELN, PERSONEN_BIS, ANZAHL_STEINE, JOKER_BUCHSTABEN,
  alleSteine, steinInfo, istJoker, feldPos, feldName, bonusAuf, mischen, zufallszahl, wuerfel, losRang,
  naechstesFreiesFeld, pruefeEntwurf, schlussabrechnung, ziehen
} from "./regeln.js";
import { bankText, gelegtText, eintragPasst, partieAus } from "./verlauf.js";

export const VERSION = 1;    // Aufbau des gespeicherten Spielstands
export const PROTOKOLL = 4;  // Aufbau der Nachrichten an die Smartphones
const PHASEN = ["lobby", "legen", "nachschlagen", "ende"];
const EINSTELLUNGEN = {
  strafeAnzweifeln: true,
  drehen: false,         // im Querformat dreht sich das Brett zur Person am Zug
  seitenTauschen: false, // nur zu zweit: Person 1 steht rechts auf dem Zettel statt links
  toene: true,
  locker: true           // Steine liegen nie ganz gerade und verrutschen beim Kippen
};

export function neuerStand({ raum, vermittlerToken, einstellungen }) {
  return {
    version: VERSION,
    steinsatz: STEINSATZ,
    raum,
    vermittlerToken,
    einstellungen: { ...EINSTELLUNGEN, ...einstellungen },
    phase: "lobby",       // lobby | legen | nachschlagen | ende
    zugNr: 0,             // steigt bei jedem Wechsel der Person am Zug
    amZug: 0,             // Index in spieler
    passenInFolge: 0,
    beutel: alleSteine(),
    brett: {},            // { "H8": { stein: 5, buchstabe: "E" } }
    entwurf: [],          // [ { stein: 20, feld: "H9", buchstabe: "N" } ]
    inHand: null,         // nur Markierung, der Stein bleibt auf dem Bänkchen
    inHandBuchstabe: null,
    marke: null,          // { feld: "H10", richtung: "senkrecht" }
    spieler: [],          // { token, name, steine, punkte } in der Reihenfolge am Tisch, dazu raus: true, wer ausgestiegen ist,
                          // und aufgegeben: true, wer zu zweit aufgegeben und die Partie damit beendet hat
    auslosung: null,      // je Person der gezogene Stein
    letzterZug: null,
    offen: null,          // zuletzt gelegtes Wort, bis die nächste Person selbst zu legen beginnt
    zurueck: null,        // wie oft jemand ein Wort zurückgenommen hat, und welches zuletzt, siehe zurueckgenommen()
    zweifler: null,       // wer das offene Wort gerade anzweifelt, siehe zweiflerVon()
    stimmen: null,        // je Person true, false oder null, wenn jede am eigenen Handy übers Wort entscheidet
    erwartet: null,       // übers Internet: Sind so viele da, geht es von allein los
    offline: null,        // iPad und Handys ohne Verbindung: { kennung, nr, faellig }, siehe offline.js
    abrechnung: null,     // je Person die Punkteänderung am Ende
    gepokt: [],           // wer in dieser Partie wann zuletzt den Poke-Otter geschickt hat: { id, wer, an, zugNr }, siehe pokeotter.js
    geschenk: null,       // die Überraschung, die jemand beim Zuschauen geschickt hat: { feld, art, von }, siehe darfSchenken()
    ausgezaehlt: null,    // wer die Partie mit „Jetzt auszählen“ beendet hat, siehe ausgezaehlt()
    verlauf: []           // jeder Zug, für den Punktezettel und die Nachlese, siehe verlauf.js
  };
}

export const saubererName = roh =>
  [...String(roh ?? "").normalize("NFC").replace(/\s+/g, " ").trim()].slice(0, 16).join("");

// Allein spielen heißt: Ein Handy hält beide Bänkchen. Mehr unterscheidet so eine Partie nicht,
// deshalb kann jederzeit ein zweites Handy eine der beiden Seiten übernehmen.
export const spieltAllein = s => s.spieler.length === 2 && s.spieler[0].token === s.spieler[1].token;

// Welches Bänkchen zeigt dieses Handy gerade? Wer allein spielt, sieht immer die Seite, die handeln kann.
export function sitzVon(s, geraet) {
  const sitz = s.spieler.findIndex(p => p.token === geraet);
  if (sitz < 0 || !spieltAllein(s)) return sitz;
  return s.phase === "ende" && s.offen ? 1 - s.offen.wer : s.amZug;
}

// ---------- Reihenfolge ----------

// Wer noch mitspielt, als Liste von Plätzen
export const dabei = s => s.spieler.flatMap((p, i) => p.raus ? [] : [i]);

// Wer nach dieser Person an der Reihe ist. Wer ausgestiegen ist, wird übersprungen.
export function naechste(s, person) {
  let i = person;
  do i = (i + 1) % s.spieler.length; while (s.spieler[i].raus && i !== person);
  return i;
}

// So oft hintereinander gepasst ist Schluss: alle zweimal
export const passenBisEnde = s => 2 * dabei(s).length;

// Endete die Partie mit „Jetzt auszählen“? Liefert { wer } oder null. wer: null, wenn der Stand es nicht sagt, etwa aus einer älteren Fassung
export function ausgezaehlt(s) {
  const fertig = !s.beutel.length && dabei(s).some(i => !s.spieler[i].steine.length);
  return s.phase !== "ende" || fertig || s.passenInFolge >= passenBisEnde(s) || s.spieler.some(p => p.aufgegeben) ? null : { wer: s.ausgezaehlt ?? null };
}

// Wer seit dem letzten Zug aufgegeben hat, während die anderen weiterspielen, als Liste von Plätzen
export const geradeAusgestiegen = s => s.verlauf.slice(s.verlauf.findLastIndex(z => ["gelegt", "getauscht", "gepasst"].includes(z.art)) + 1)
  .filter(z => z.art === "ausgestiegen").map(z => z.wer);

// Woran sich das zuletzt gelegte Wort wiedererkennen lässt, auch nach dem Neuladen. null: Zuletzt wurde nichts gelegt.
export const wortKennung = s => s.letzterZug?.art === "gelegt" ? s.letzterZug.felder.map(f => `${f}${s.brett[f]?.stein}`).join(" ") : null;

// Alle außer der Person, die es gelegt hat, dürfen das offene Wort anzweifeln.
export const darfZweifeln = (s, wer) => Boolean(s.offen) && s.offen.wer !== wer && Boolean(s.spieler[wer]) && !s.spieler[wer].raus;

// Wer gerade anzweifelt. Zu zweit kann es nur die andere Person sein, ältere Fassungen merken es sich deshalb nicht.
export const zweiflerVon = s => s.phase !== "nachschlagen" || !s.offen ? null : s.spieler.length === 2 ? 1 - s.offen.wer : s.zweifler;

// Wer das letzte Wort gelegt hat, darf es zurücknehmen, bis jemand anderes etwas tut: Dann ist `offen` weg, wird angezweifelt,
// oder im Verlauf steht schon mehr. `davor` fehlt, wo es nicht geht: bei Partien mit Codes und in Ständen älterer Fassungen.
export function darfZuruecknehmen(s, wer) {
  const o = s.offen, d = o?.davor, person = s.spieler[o?.wer], zug = s.verlauf.at(-1);
  if (!d || s.offline || !["legen", "ende"].includes(s.phase) || s.spieler[wer]?.token !== person.token) return false; // wer allein spielt, hält beide Bänkchen
  return zug?.art === "gelegt" && zug.wer === o.wer && istZahl(d.zugNr) && istZahl(d.passenInFolge)
    && Array.isArray(d.gezogen) && d.gezogen.every(nr => person.steine.includes(nr));
}
export const wieOftZurueck = s => s.zurueck?.anzahl ?? 0;
// Was gerade zurückgenommen wurde: { wer, woerter }. Sobald diese Person neu gezogen hat, ist es vorbei.
export function zurueckgenommen(s) {
  const z = s.zurueck;
  return z && s.phase === "legen" && z.wer === s.amZug && z.zugNr === s.zugNr && z.laenge === s.verlauf.length ? z : null;
}

// Was aus dem letzten Wort dieser Person wurde, wenn danach schon jemand anderes gezogen hat: { gilt, woerter } oder null.
// Sonst ersetzt „Toto hat gepasst“ die Nachricht, dass das eigene Wort nicht mehr da ist.
export function vorigesUrteil(s, wer) {
  const zug = z => ["gelegt", "getauscht", "gepasst"].includes(z.art);
  const i = s.verlauf.findLastIndex(z => z.wer === wer && zug(z)), eigener = s.verlauf[i];
  const [urteil, ...danach] = s.verlauf.slice(i + 1).filter(z => z.art !== "ausgestiegen");
  if (eigener?.art !== "gelegt" || !["abgelehnt", "zuUnrechtAngezweifelt"].includes(urteil?.art) || !danach.some(zug)) return null;
  return { gilt: urteil.art !== "abgelehnt", woerter: (eigener.woerter ?? []).map(w => String(w?.wort)) };
}

// Nach einem Besuch ruht sich der Poke-Otter aus, bis die Person, die ihn geschickt hat, selbst zweimal dran war.
// Dann ist er in jeder Runde mit halber Wahrscheinlichkeit zurück, nach vier Runden sicher. Gewürfelt wird mit der Kennung, also überall gleich.
const POKE_PAUSE = 2, POKE_SICHER = 4;
function ausgeruht(s, { id, wer, zugNr }) {
  const runden = s.verlauf.filter(z => z.wer === wer && z.zugNr > zugNr && ["gelegt", "getauscht", "gepasst"].includes(z.art)).length;
  for (let r = POKE_PAUSE; r <= runden; r++) if (r >= POKE_SICHER || !wuerfel(`${id} ${r}`)(2)) return true;
  return false;
}
// Er braucht eine Leitung und jemand anderen, der ihn wegklickt.
// Ob schon lange genug überlegt wird, weiß nur das Gerät, das wartet.
export const darfPoken = (s, wer) => s.phase === "legen" && wer !== s.amZug && !s.offline && !spieltAllein(s) && !s.spieler[wer].raus && (s.gepokt ?? []).every(g => g.wer !== wer || ausgeruht(s, g));

// ---------- Überraschung vom Otter ----------

// Wer übers Internet zuschaut, kann einen Otter schicken, zusammen einmal je Partie. Er versteckt eine Überraschung auf einem freien Feld.
// Punkte bringt sie niemandem: Belegt jemand das Feld, feiern alle, und die Lichter am Brett bleiben an. Wie gefeiert wird, entscheidet der Zufall.
// Wo sie liegt, sieht nur, wer zuschaut. Die anderen erfahren nach jedem Wort, wie nah es war, und suchen gemeinsam.
// Ob sie noch daliegt, sagt das Brett. Kommt das Wort wieder herunter, liegt sie also auch wieder da.
export const GESCHENKE = ["parade", "feuerwerk", "blasen"];
export const geschenkFeld = s => s.geschenk && !s.brett[s.geschenk.feld] ? s.geschenk.feld : null;
export const geschenkGefunden = s => Boolean(s.geschenk && s.brett[s.geschenk.feld]);
// Wie nah das letzte Wort der Überraschung kam: „heiß“, „warm“, „kalt“ oder null. Gezählt wird in Feldern, nicht schräg.
export function geschenkNaehe(s) {
  const feld = geschenkFeld(s);
  if (!feld || s.letzterZug?.art !== "gelegt") return null;
  const g = feldPos(feld), weit = Math.min(...s.letzterZug.felder.map(feldPos).map(({ x, y }) => Math.abs(x - g.x) + Math.abs(y - g.y)));
  return weit <= 2 ? "heiß" : weit <= 5 ? "warm" : "kalt";
}
export const darfSchenken = s => s.phase === "legen" && !s.geschenk && !s.offline && geschenkFelder(s.brett).length > 0;

// Felder, an die man mit einem Wort gut herankommt: in einer Linie mit einem Stein, aber nicht direkt daneben. Bonusfelder bleiben frei.
export function geschenkFelder(brett) {
  const belegt = (x, y) => Boolean(brett[feldName(x, y)]), nah = [], daneben = [];
  for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) {
    const feld = feldName(x, y), rundum = weit => [[weit, 0], [-weit, 0], [0, weit], [0, -weit]].some(([dx, dy]) => belegt(x + dx, y + dy));
    if (brett[feld] || bonusAuf(feld)) continue;
    if (rundum(1)) daneben.push(feld); else if (rundum(2)) nah.push(feld);
  }
  return nah.length ? nah : daneben;
}
const geschenkPasst = g => g === undefined || g === null || istObjekt(g) && Boolean(feldPos(g.feld)) && GESCHENKE.includes(g.art) && istText(g.von, 32) && g.von === saubererName(g.von);

// Sich selbst anzuzweifeln ist nur ein Nachschlagen und kostet nichts.
const strafeFuer = s => s.einstellungen.strafeAnzweifeln && !spieltAllein(s) ? STRAFE_ANZWEIFELN : 0;

// ---------- Bestand ----------

export function alleSteineImSpiel(stand) {
  return [
    ...stand.beutel,
    ...Object.values(stand.brett).map(f => f.stein),
    ...stand.entwurf.map(e => e.stein),
    ...stand.spieler.flatMap(s => s.steine)
  ];
}

// Jeder Stein liegt an genau einem Ort, zusammen immer 102.
export function bestandStimmt(stand) {
  const steine = alleSteineImSpiel(stand);
  return steine.length === ANZAHL_STEINE
    && new Set(steine).size === ANZAHL_STEINE
    && steine.every(nr => Number.isInteger(nr) && nr >= 1 && nr <= ANZAHL_STEINE);
}

// ---------- Aktionen ----------

// Fehler mit Text sieht die Person. Fehler ohne Text sind Doppeltipps und werden still verworfen.
class Abgelehnt extends Error {}
const ablehnen = (text = null) => { throw new Abgelehnt(text ?? ""); };

function entwurfZurueck(s) {
  s.spieler[s.amZug]?.steine.push(...s.entwurf.map(e => e.stein));
  s.entwurf = [];
  s.inHand = s.inHandBuchstabe = s.marke = null;
}

function auffuellen(s, person) {
  const { steine } = s.spieler[person];
  const { gezogen, rest } = ziehen(s.beutel, BAENKCHEN - steine.length, Boolean(s.offline) && person === 1);
  steine.push(...gezogen);
  s.beutel = rest;
}

// bank und gelegt kommen nur in den Verlauf. Sie verraten Steine und dürfen deshalb auf kein Handy, solange gespielt wird.
function festhalten(s, zug, bank, gelegt = []) {
  s.letzterZug = { wer: s.amZug, ...zug };
  s.verlauf.push({ zugNr: s.zugNr, ...s.letzterZug, bank, gelegt });
}
const bankVor = s => bankText([...s.spieler[s.amZug].steine, ...s.entwurf.map(e => e.stein)]);

function weitergeben(s) {
  s.inHand = s.inHandBuchstabe = s.marke = null;
  s.amZug = naechste(s, s.amZug);
  s.zugNr++;
  s.phase = "legen";
}

const hatAllesGelegt = (s, person) => !s.spieler[person].steine.length && !s.beutel.length;

function beenden(s, fertig = null) {
  entwurfZurueck(s);
  s.abrechnung = schlussabrechnung(s.spieler.map(p => p.steine), fertig);
  s.spieler.forEach((p, i) => { p.punkte += s.abrechnung[i]; });
  s.phase = "ende";
}

const nurWorte = woerter => woerter.map(({ wort, punkte, felder }) =>
  ({ wort, punkte, steine: felder.map(f => [f.buchstabe, f.wert]) }));

// Ein gelegtes Wort zählt sofort, nachgezogen wird gleich mit. Es steht in `offen` und lässt sich
// anzweifeln, bis die nächste Person ihren ersten Stein legt. Damit ist es angenommen, auch für alle anderen.
function werten(s, { punkte, woerter, extra }) {
  const wer = s.amZug, person = s.spieler[wer];
  const zug = { punkte, woerter: nurWorte(woerter), extra };
  const davor = { zugNr: s.zugNr, passenInFolge: s.passenInFolge, letzterZug: s.letzterZug }, blieb = [...person.steine]; // für ungeschehen()
  festhalten(s, { art: "gelegt", ...zug, strafe: 0, felder: s.entwurf.map(e => e.feld) }, bankVor(s), gelegtText(s.entwurf));
  for (const { feld, stein, buchstabe } of s.entwurf) s.brett[feld] = { stein, buchstabe };
  const gelegt = s.entwurf;
  s.entwurf = [];
  person.punkte += punkte;
  s.passenInFolge = 0;
  auffuellen(s, wer);
  s.offen = { wer, ...zug, steine: gelegt, davor: { ...davor, gezogen: person.steine.filter(nr => !blieb.includes(nr)) } };
  if (hatAllesGelegt(s, wer)) beenden(s, wer); else weitergeben(s);
}

// Ein ungültiges Wort wirkt wie ein Tausch: Seine Steine gehen in den Beutel, die nachgezogenen bleiben.
// Die sind ja schon gesehen. War der Beutel zu leer zum Nachziehen, wird jetzt wieder aufgefüllt.
function zuruecknehmen(s, zufall) {
  const { wer, steine, punkte } = s.offen;
  for (const { feld } of steine) delete s.brett[feld];
  s.beutel = mischen([...s.beutel, ...steine.map(e => e.stein)], zufall);
  s.spieler[wer].punkte -= punkte;
  auffuellen(s, wer);
}

// Die Partie ging mit dem offenen Wort zu Ende und geht jetzt doch weiter.
function abrechnungZurueck(s) {
  s.spieler.forEach((p, i) => { p.punkte -= s.abrechnung[i]; });
  s.abrechnung = null;
}

// Verlegt: Alles ist wieder wie vor dem Wort, auch im Verlauf. Was dafür nachgezogen war, kommt zurück in den Beutel, und zwar
// genau dorthin, wo es lag: Wer noch einmal legt, zieht dieselben Steine. Sonst könnte man ziehen, bis sie einem gefallen.
function ungeschehen(s) {
  const { wer, steine, punkte, woerter, davor } = s.offen, person = s.spieler[wer];
  if (s.phase === "ende") abrechnungZurueck(s);
  for (const { feld } of steine) delete s.brett[feld];
  person.steine = [...person.steine.filter(nr => !davor.gezogen.includes(nr)), ...steine.map(e => e.stein)];
  person.punkte -= punkte;
  s.beutel = [...s.beutel, ...[...davor.gezogen].reverse()];
  s.verlauf.pop();
  s.phase = "legen";
  s.amZug = wer;
  s.zugNr = davor.zugNr;
  s.passenInFolge = davor.passenInFolge;
  s.letzterZug = davor.letzterZug ?? null;
  s.offen = s.inHand = s.inHandBuchstabe = s.marke = null;
  s.zurueck = { anzahl: wieOftZurueck(s) + 1, wer, woerter: woerter.map(w => w.wort), zugNr: s.zugNr, laenge: s.verlauf.length };
}

function urteilen(s, gueltig, zufall) {
  const { wer, woerter } = s.offen, zweifler = zweiflerVon(s);
  s.phase = "legen";
  if (gueltig) {
    const strafe = strafeFuer(s); // nur, wer angezweifelt hat
    s.spieler[zweifler].punkte -= strafe;
    s.letzterZug = { ...s.letzterZug, geprueft: true, strafe, zweifler };
    s.verlauf.push({ zugNr: s.zugNr, wer: zweifler, art: "zuUnrechtAngezweifelt", strafe });
  } else {
    entwurfZurueck(s);
    zuruecknehmen(s, zufall);
    s.letzterZug = { wer, art: "abgelehnt", punkte: 0, woerter };
    s.verlauf.push({ zugNr: s.zugNr, ...s.letzterZug });
  }
  s.offen = s.zweifler = s.stimmen = null;
  if (hatAllesGelegt(s, wer)) beenden(s, wer);
}

function starten(s, zufall) {
  s.beutel = alleSteine();
  s.brett = {};
  s.entwurf = [];
  s.inHand = s.inHandBuchstabe = s.marke = s.letzterZug = s.offen = s.zweifler = s.stimmen = s.abrechnung = s.zurueck = s.geschenk = s.ausgezaehlt = null;
  s.passenInFolge = 0;
  s.verlauf = [];
  s.gepokt = [];

  // Alle ziehen einen Stein. Teilen sich mehrere das beste Los, wird neu gezogen.
  let lose, raenge, bester;
  do {
    lose = mischen(s.beutel, zufall).slice(0, s.spieler.length);
    raenge = lose.map(losRang);
    bester = Math.min(...raenge);
  } while (raenge.indexOf(bester) !== raenge.lastIndexOf(bester));
  s.auslosung = lose;
  s.amZug = raenge.indexOf(bester);

  s.beutel = mischen(s.beutel, zufall);
  s.spieler.forEach((p, i) => { p.punkte = 0; p.steine = []; delete p.aufgegeben; auffuellen(s, i); });
  s.zugNr = 1;
  s.phase = "legen";
}

function aufsFeld(s, stein, buchstabe, feld) {
  const { steine } = s.spieler[s.amZug];
  steine.splice(steine.indexOf(stein), 1);
  s.entwurf.push({ stein, feld, buchstabe });
  s.offen = null; // wer selbst legt, hat das Wort davor angenommen
  s.inHand = s.inHandBuchstabe = null;
}

function plaetzeVergeben(s, namen, hoechstens = PERSONEN_BIS) {
  const sauber = Array.isArray(namen) ? namen.map(saubererName) : [];
  if (sauber.length < 2 || !sauber.every(Boolean)) ablehnen("Es fehlt noch ein Name");
  if (sauber.length > hoechstens) ablehnen(ZU_VIELE);
  if (new Set(sauber.map(n => n.toLowerCase())).size < sauber.length) ablehnen(sauber.length === 2 ? "Nehmt zwei verschiedene Namen" : "Jeder Name darf nur einmal vorkommen");
  s.spieler = sauber.map((name, i) => ({ token: `platz-${i}`, name, steine: [], punkte: 0 }));
}
const ZU_VIELE = "Hier spielen schon sechs";

// Ohne Verbindung zählt jede Änderung an Bänkchen oder Beutel. Einen neuen Code brauchen die Handys immer dann,
// wenn sie etwas nicht selbst wissen können: nach dem Mischen und sobald sich beide Enden des Beutels zu nahe kommen.
function codeZaehlen(s, vorher, typ) {
  const gemischt = ["offlineStarten", "neuePartie", "tauschen"].includes(typ) || (typ === "urteil" && s.letzterZug.art === "abgelehnt");
  if (!gemischt && typ !== "zugLegen") return;
  s.offline.nr++;
  if (gemischt || (vorher.beutel.length && s.beutel.length < BAENKCHEN)) s.offline.faellig = true;
}

// wer: "amZug" = Person am Zug, "andere" = alle, die das offene Wort nicht gelegt haben, "zweifler" = wer es anzweifelt,
// "gelegt" = wer das offene Wort gelegt hat, "alle" = jede Person, die noch mitspielt, "ipad" = nur das Brett.
const DARF = {
  amZug: (s, wer) => wer === s.amZug,
  andere: darfZweifeln,
  zweifler: (s, wer) => wer === zweiflerVon(s),
  gelegt: darfZuruecknehmen,
  alle: (s, wer) => !s.spieler[wer].raus
};
const AKTIONEN = {
  beitreten: {
    phasen: ["lobby"], wer: "ipad",
    tun(s, { geraet, name }) {
      const sauber = saubererName(name);
      if (!sauber) ablehnen("Gib deinen Namen ein");
      const gleich = p => p.token !== geraet && p.name.toLowerCase() === sauber.toLowerCase();
      if (s.spieler.some(gleich)) ablehnen("Den Namen gibt es hier schon");
      const bekannt = s.spieler.find(p => p.token === geraet);
      if (bekannt) { bekannt.name = sauber; return; }
      if (s.spieler.length >= PERSONEN_BIS) ablehnen(ZU_VIELE);
      s.spieler.push({ token: geraet, name: sauber, steine: [], punkte: 0 });
    }
  },
  platzFreigeben: {
    phasen: ["lobby"], wer: "ipad",
    tun(s, { person }) { s.spieler.splice(person, 1); }
  },
  // Gespielt wird reihum, so wie die Namen stehen. Zwei Personen tauschen ihren Platz.
  plaetzeTauschen: {
    phasen: ["lobby"], wer: "ipad",
    tun(s, { person, mit }) {
      const { spieler } = s;
      if (person === mit || !spieler[person] || !spieler[mit]) ablehnen();
      [spieler[person], spieler[mit]] = [spieler[mit], spieler[person]];
    }
  },
  starten: {
    phasen: ["lobby"], wer: "ipad",
    tun(s, _, zufall) {
      if (s.spieler.length < 2) ablehnen("Es fehlt noch jemand");
      starten(s, zufall);
    }
  },
  // person: wessen Handy bleibt. Die anderen Plätze werden dabei frei.
  alleinStarten: {
    phasen: ["lobby"], wer: "ipad",
    tun(s, { person = null }, zufall) {
      const bleibt = person === null && s.spieler.length === 1 ? s.spieler[0] : s.spieler[person];
      if (!bleibt) ablehnen();
      const { token, name } = bleibt;
      s.spieler = [name, `${[...name].slice(0, 14).join("").trim()} 2`].map(n => ({ token, name: n, steine: [], punkte: 0 }));
      starten(s, zufall);
    }
  },
  // iPad und zwei Handys ohne Verbindung. Die Handys erfahren alles Nötige aus dem QR-Code, siehe offline.js.
  offlineStarten: {
    phasen: ["lobby"], wer: "ipad",
    tun(s, { namen, kennung }, zufall) {
      plaetzeVergeben(s, namen, 2); // vorn und hinten ziehen geht nur zu zweit
      s.offline = { kennung, nr: 0, faellig: false };
      starten(s, zufall);
    }
  },
  gescannt: {
    phasen: PHASEN, wer: "ipad",
    tun(s) { if (!s.offline) ablehnen(); s.offline.faellig = false; }
  },
  // Alle Namen auf einmal, für Partien ohne iPad.
  mitNamenStarten: {
    phasen: ["lobby"], wer: "ipad",
    tun(s, { namen }, zufall) { plaetzeVergeben(s, namen); starten(s, zufall); }
  },
  // Jemand hört mitten in der Partie auf: Die Steine gehen in den Beutel, die Punkte bleiben auf dem Zettel stehen,
  // gewinnen kann die Person nicht mehr. Bleibt sonst niemand übrig, ist die Partie vorbei, siehe beenden.
  aussteigen: {
    phasen: ["legen"], wer: "ipad",
    tun(s, { person }, zufall) {
      const p = s.spieler[person];
      if (!p || p.raus) ablehnen();
      if (dabei(s).length < 3) ablehnen("Zu zweit könnt ihr die Partie nur beenden");
      const amZug = person === s.amZug;
      if (amZug) entwurfZurueck(s);
      s.beutel = mischen([...s.beutel, ...p.steine], zufall);
      p.steine = [];
      p.raus = true;
      s.passenInFolge = 0;
      if (s.offen?.wer === person) s.offen = null; // ein Wort von jemandem, der nicht mehr da ist, nimmt niemand zurück
      s.verlauf.push({ zugNr: s.zugNr, wer: person, art: "ausgestiegen" });
      if (amZug) weitergeben(s);
    }
  },
  // Zu zweit gewinnt damit die andere Person, egal wie es steht. Abgerechnet wird nicht, die Punkte bleiben, wie sie sind.
  // Sind es mehr, spielen die anderen weiter, siehe aussteigen.
  aufgeben: {
    phasen: ["legen", "nachschlagen"], wer: "alle",
    tun(s, { wer }, zufall) {
      if (dabei(s).length > 2) {
        if (s.phase !== "legen") ablehnen("Klärt erst, ob das Wort gilt");
        return AKTIONEN.aussteigen.tun(s, { person: wer }, zufall);
      }
      entwurfZurueck(s);
      s.offen = s.zweifler = s.stimmen = null;
      s.spieler[wer].aufgegeben = true;
      s.abrechnung = s.spieler.map(() => 0);
      s.phase = "ende";
    }
  },
  // beide: Das neue Handy übernimmt eine allein gespielte Partie ganz.
  geraetErsetzen: {
    phasen: PHASEN, wer: "ipad",
    tun(s, { person, geraet, beide = false }) {
      if (!s.spieler[person]) ablehnen();
      for (const p of beide ? s.spieler : [s.spieler[person]]) p.token = geraet;
    }
  },
  einstellen: {
    phasen: PHASEN, wer: "ipad",
    tun(s, { name, wert }) {
      if (!(name in s.einstellungen)) ablehnen();
      s.einstellungen[name] = Boolean(wert);
    }
  },
  neuePartie: {
    phasen: PHASEN, wer: "ipad",
    tun(s, { kennung }, zufall) {
      s.spieler = s.spieler.filter(p => !p.raus); // wer ausgestiegen ist, spielt auch die Revanche nicht mit
      if (s.spieler.length < 2) ablehnen("Es fehlt noch jemand");
      if (s.offline) s.offline = { kennung, nr: 0, faellig: false };
      starten(s, zufall);
    }
  },

  sortieren: {
    phasen: PHASEN, wer: "alle",
    tun(s, { wer, steine }) {
      // Überschneidet sich das Sortieren mit einem Nachziehen, bleiben unbekannte Steine hinten stehen.
      if (!Array.isArray(steine)) ablehnen();
      const eigene = s.spieler[wer].steine;
      const vorn = [...new Set(steine)].filter(nr => eigene.includes(nr));
      s.spieler[wer].steine = [...vorn, ...eigene.filter(nr => !vorn.includes(nr))];
    }
  },
  steinWaehlen: {
    phasen: ["legen"], wer: "amZug",
    tun(s, { stein, buchstabe }) {
      if (stein === null) { s.inHand = s.inHandBuchstabe = null; return; }
      if (!s.spieler[s.amZug].steine.includes(stein)) ablehnen();
      let zeichen = steinInfo(stein).buchstabe;
      if (istJoker(stein)) {
        if (!JOKER_BUCHSTABEN.includes(buchstabe)) ablehnen("Wähle einen Buchstaben für den Joker");
        zeichen = buchstabe;
      }
      if (!s.marke) { s.inHand = stein; s.inHandBuchstabe = zeichen; return; }
      const { feld, richtung } = s.marke;
      aufsFeld(s, stein, zeichen, feld);
      const belegt = f => Boolean(s.brett[f]) || s.entwurf.some(e => e.feld === f);
      const weiter = naechstesFreiesFeld(belegt, feld, richtung);
      s.marke = weiter && { feld: weiter, richtung };
    }
  },
  // Tipp auf ein Feld des Bretts. Mit Stein in der Hand wird gelegt (Variante A),
  // ohne Stein wird das Startfeld gesetzt: waagerecht, senkrecht, aus (Variante B).
  feldTippen: {
    phasen: ["legen"], wer: "ipad",
    tun(s, { feld }) {
      if (!feldPos(feld)) ablehnen();
      if (s.brett[feld]) ablehnen(s.inHand ? "Da liegt schon ein Stein" : null);
      const i = s.entwurf.findIndex(e => e.feld === feld);
      if (i >= 0) {
        s.spieler[s.amZug].steine.push(s.entwurf.splice(i, 1)[0].stein);
        if (s.marke) s.marke.feld = feld;
      } else if (s.inHand) {
        aufsFeld(s, s.inHand, s.inHandBuchstabe, feld);
      } else if (s.marke?.feld !== feld) {
        s.marke = { feld, richtung: s.marke?.richtung ?? "waagerecht" };
      } else {
        s.marke = s.marke.richtung === "waagerecht" ? { feld, richtung: "senkrecht" } : null;
      }
    }
  },
  zurueckholen: {
    phasen: ["legen"], wer: "amZug",
    tun: s => entwurfZurueck(s)
  },
  zugLegen: {
    phasen: ["legen"], wer: "amZug",
    tun(s) {
      const wertung = pruefeEntwurf(s.brett, s.entwurf);
      if (!wertung.gueltig) ablehnen(wertung.grund);
      werten(s, wertung);
    }
  },
  // Geht auch noch, wenn das Wort die Partie beendet hat.
  zuruecknehmen: {
    phasen: ["legen", "ende"], wer: "gelegt",
    tun: s => ungeschehen(s)
  },
  tauschen: {
    phasen: ["legen"], wer: "amZug",
    tun(s, { steine }, zufall) {
      if (s.beutel.length < BAENKCHEN) ablehnen("Im Beutel sind zu wenige Steine zum Tauschen");
      entwurfZurueck(s);
      const person = s.spieler[s.amZug];
      const weg = Array.isArray(steine) ? [...new Set(steine)] : [];
      if (!weg.length || !weg.every(nr => person.steine.includes(nr))) ablehnen("Wähle erst Steine aus");
      const bank = bankVor(s);
      // Erst ziehen, dann zurücklegen, damit die eigenen Steine nicht sofort wiederkommen.
      const neu = s.beutel.splice(-weg.length);
      person.steine = [...person.steine.filter(nr => !weg.includes(nr)), ...neu];
      s.beutel = mischen([...s.beutel, ...weg], zufall);
      s.passenInFolge = 0;
      s.offen = null;
      festhalten(s, { art: "getauscht", anzahl: weg.length, punkte: 0 }, bank);
      weitergeben(s);
    }
  },
  passen: {
    phasen: ["legen"], wer: "amZug",
    tun(s) {
      entwurfZurueck(s);
      festhalten(s, { art: "gepasst", punkte: 0 }, bankVor(s));
      s.passenInFolge++;
      s.offen = null;
      if (s.passenInFolge >= passenBisEnde(s)) beenden(s); else weitergeben(s);
    }
  },
  // Ändert nichts am Spiel, siehe pokeotter.js.
  poken: {
    phasen: ["legen"], wer: "alle",
    tun(s, { wer, id }) {
      if (!darfPoken(s, wer) || !istText(id, 64)) ablehnen();
      s.gepokt = [...(s.gepokt ?? []).filter(g => g.wer !== wer), { id, wer, an: s.amZug, zugNr: s.zugNr }];
    }
  },
  // Kommt von jemandem, der zuschaut, siehe anwenden() in post.js.
  geschenk: {
    phasen: ["legen"], wer: "ipad",
    tun(s, { von }, zufall) {
      const name = saubererName(von), felder = geschenkFelder(s.brett);
      if (!name || !darfSchenken(s)) ablehnen();
      s.geschenk = { feld: felder[zufall(felder.length)], art: GESCHENKE[zufall(GESCHENKE.length)], von: name };
    }
  },
  // Gleich auszählen, ohne zu Ende zu spielen. person: wer das wollte, falls das Gerät es weiß
  beenden: {
    phasen: ["legen"], wer: "ipad",
    tun(s, { person = null }) { s.offen = null; beenden(s); s.ausgezaehlt = person; }
  },
  // Das letzte Wort gilt. Bis dahin bleibt die Nachlese zu, sonst verrät sie, ob es gilt.
  annehmen: {
    phasen: ["ende"], wer: "ipad",
    tun(s) { if (!s.offen) ablehnen(); s.offen = null; }
  },
  // Geht auch noch, wenn das letzte Wort die Partie beendet hat.
  anzweifeln: {
    phasen: ["legen", "ende"], wer: "andere",
    tun(s, { wer }) {
      if (s.phase === "ende") {
        abrechnungZurueck(s);
        s.amZug = naechste(s, s.offen.wer);
        s.zugNr++;
      }
      s.phase = "nachschlagen";
      s.zweifler = wer;
      s.stimmen = null;
    }
  },
  zweifelZurueckziehen: {
    phasen: ["nachschlagen"], wer: "zweifler",
    tun(s) {
      s.phase = "legen";
      s.zweifler = s.stimmen = null;
      if (hatAllesGelegt(s, s.offen.wer)) beenden(s, s.offen.wer);
    }
  },
  urteil: {
    phasen: ["nachschlagen"], wer: "ipad",
    tun(s, { gueltig }, zufall) { urteilen(s, Boolean(gueltig), zufall); }
  },
  // Jede Person stimmt am eigenen Handy ab. Es gilt, was mehr als die Hälfte sagt: zu zweit also beide, zu viert drei, zu sechst vier.
  stimmen: {
    phasen: ["nachschlagen"], wer: "alle",
    tun(s, { wer, gueltig }, zufall) {
      if (typeof gueltig !== "boolean") ablehnen();
      s.stimmen ??= s.spieler.map(() => null);
      s.stimmen[wer] = gueltig;
      if (s.stimmen.filter(w => w === gueltig).length >= mehrheit(s)) urteilen(s, gueltig, zufall);
    }
  }
};

export const mehrheit = s => Math.floor(dabei(s).length / 2) + 1;

// aktion: { typ, wer: Index der Person oder "ipad", ... }
// Ergebnis: { stand, ok, fehler }. Bei ok: false ist der Stand unverändert.
export function ausfuehren(stand, aktion, zufall = zufallszahl) {
  const nein = (fehler = null) => ({ stand, ok: false, fehler });
  const regel = Object.hasOwn(AKTIONEN, aktion.typ) ? AKTIONEN[aktion.typ] : null;
  if (!regel) return nein();

  const vomIpad = aktion.wer === "ipad";
  if (vomIpad !== (regel.wer === "ipad") || (!vomIpad && !stand.spieler[aktion.wer])) return nein();
  if (!regel.phasen.includes(stand.phase)) return nein();
  if (!vomIpad && !DARF[regel.wer](stand, aktion.wer)) return nein({ amZug: "Du bist nicht dran", gelegt: "Zu spät, es ging schon weiter." }[regel.wer]);

  const neu = structuredClone(stand);
  try {
    regel.tun(neu, aktion, zufall);
    if (neu.offline) {
      codeZaehlen(neu, stand, aktion.typ);
      if (neu.phase === "ende") neu.offline.faellig = false;
    }
  } catch (e) {
    if (e instanceof Abgelehnt) return nein(e.message || null);
    throw e;
  }
  if (!bestandStimmt(neu)) {
    console.error("Steinbestand stimmt nicht, Aktion verworfen", aktion);
    return nein("Das hat nicht geklappt. Versuch es noch mal.");
  }
  return { stand: neu, ok: true, fehler: null };
}

// ---------- Punktezettel ----------

// Der Zettel einer Person, wie man ihn von Hand führt: Summe, darunter der nächste Posten, darunter die neue Summe.
// Liefert [{ art: "summe" | "posten", wert, weg, haken, alle }]. weg: durchgestrichen, weil das Wort nicht galt.
// haken: zu Unrecht angezweifelt. alle: Zug mit allen sieben Steinen.
// mitText: An jeder Zeile steht noch, woher sie kommt, etwa das Wort. Dann gibt es auch { art: "ohne", was } für Züge ohne Punkte.
// Was auf den Bänkchen lag oder getauscht wurde, kommt hier nie vor, denn alle dürfen den Zettel sehen.
export function rechnungVon(stand, person, mitAbrechnung = true, mitText = false) {
  const zeilen = [], abrechnung = stand.abrechnung?.[person] ?? 0;
  let summe = 0, letzter = 0, zuletztGelegt = null, leer = true;
  const dazu = (wert, was, mehr = {}) => {
    letzter = zeilen.length;
    summe += wert;
    if (mitText && was) mehr = { ...mehr, was };
    if (leer) zeilen.push({ art: "summe", wert, ...mehr });
    else zeilen.push({ art: "posten", wert, ...mehr }, { art: "summe", wert: summe });
    leer = false;
  };
  const woerter = z => (Array.isArray(z.woerter) ? z.woerter : []).map(w => String(w?.wort ?? "")).filter(Boolean).join(", ");
  for (const z of stand.verlauf) {
    const eigen = z.wer === person;
    if (z.art === "gelegt") zuletztGelegt = z.wer;
    if (z.art === "gelegt" && eigen) dazu(z.punkte, `${woerter(z)}${z.bonus ? `, Otter +${z.bonus}` : ""}`, z.extra ? { alle: true } : {});
    if (mitText && eigen && z.art === "gepasst") zeilen.push({ art: "ohne", was: "gepasst" });
    if (mitText && eigen && z.art === "getauscht") zeilen.push({ art: "ohne", was: `${Number(z.anzahl)} getauscht` });
    if (z.art === "abgelehnt" && eigen) {
      const weg = zeilen.slice(letzter);
      for (const zeile of weg) zeile.weg = true;
      summe -= weg[0]?.wert ?? 0;
      zeilen.push({ art: "summe", wert: summe });
    }
    if (z.art === "zuUnrechtAngezweifelt") {
      if (zuletztGelegt === person && zeilen[letzter]) zeilen[letzter].haken = true;
      if (eigen && z.strafe) dazu(-z.strafe, "falsch gezweifelt");
    }
  }
  if (mitAbrechnung && abrechnung) dazu(abrechnung, "übrige Steine");
  // Der Verlauf ist nur Beiwerk. Passt er nicht zum Punktestand, zählt der Punktestand.
  const soll = stand.spieler[person].punkte - (mitAbrechnung ? 0 : abrechnung);
  return summe === soll ? zeilen : [{ art: "summe", wert: soll }];
}

// ---------- Sicht eines Smartphones ----------

// Enthält ausschließlich die eigenen Steine, von den anderen nur die Anzahl.
// leute: alle am Tisch in ihrer Reihenfolge, die eigene Person auf dem Platz `sitz`. verbunden: je Platz, ob das Handy da ist
// Ist der Beutel leer, zählt, wer noch wie viele Steine hat. null: noch zu früh oder nicht mehr dabei
// legt: wem die Steine gehören, die als Entwurf auf dem Brett liegen. Sie zählen mit, bis das Wort wirklich gelegt ist.
export function steineImEndspiel(stand, wer, legt = stand.amZug) {
  if (!["legen", "nachschlagen"].includes(stand.phase) || stand.beutel.length || stand.spieler[wer].raus) return null;
  return stand.spieler[wer].steine.length + (wer === legt ? stand.entwurf.length : 0);
}

export function fuerSmartphone(stand, ich, verbunden = stand.spieler.map(() => true)) {
  const du = stand.spieler[ich];
  const dran = stand.phase !== "lobby" && stand.phase !== "ende" && stand.amZug === ich;
  const pruefung = pruefeEntwurf(stand.brett, stand.entwurf);
  const z = stand.letzterZug, weg = zurueckgenommen(stand);

  return {
    typ: "stand",
    version: PROTOKOLL,
    zugNr: stand.zugNr,
    phase: stand.phase,
    duBistDran: dran,
    sitz: ich,
    amZug: stand.amZug,
    danach: naechste(stand, ich),
    allein: spieltAllein(stand),
    name: du.name,
    raus: Boolean(du.raus),
    leute: stand.spieler.map((p, i) => ({ name: p.name, punkte: p.punkte, anzahlSteine: p.steine.length, verbunden: Boolean(verbunden[i]), raus: Boolean(p.raus), aufgegeben: Boolean(p.aufgegeben) })),
    aufgebbar: true, // dieses iPad versteht „aufgeben“ vom Handy, ältere Fassungen nicht
    steine: du.steine.map(stein => ({ stein, ...steinInfo(stein) })),
    imEntwurf: dran ? stand.entwurf.map(e => e.stein) : [],
    inHand: dran ? stand.inHand : null,
    inHandBuchstabe: dran ? stand.inHandBuchstabe : null,
    marke: dran ? stand.marke : null,
    entwurf: dran ? { gueltig: pruefung.gueltig, punkte: pruefung.punkte, grund: pruefung.grund } : null,
    nachzulesen: partieAus(stand) !== null, // die Partie selbst kommt mit nachleseFuerHandy()
    offenVon: stand.offen?.wer ?? null,
    anzweifelbar: darfZweifeln(stand, ich) && stand.phase !== "nachschlagen",
    zweifler: zweiflerVon(stand),
    zuruecknehmbar: darfZuruecknehmen(stand, ich),
    zurueckNr: wieOftZurueck(stand),
    ausgestiegen: geradeAusgestiegen(stand),
    zurueckgenommen: weg && weg.wer !== ich ? { wer: weg.wer, woerter: weg.woerter } : null, // nur für die anderen
    pokbar: darfPoken(stand, ich),
    gepokt: dran && stand.phase === "legen" ? (stand.gepokt ?? []).filter(g => g.an === ich && g.zugNr === stand.zugNr).map(({ id, wer }) => ({ id, name: stand.spieler[wer].name })) : [],
    vorigesUrteil: vorigesUrteil(stand, ich),
    tauschenErlaubt: stand.beutel.length >= BAENKCHEN,
    passenBeendet: stand.passenInFolge === passenBisEnde(stand) - 1,
    toene: stand.einstellungen.toene,
    locker: stand.einstellungen.locker,
    strafe: strafeFuer(stand),
    letzterZug: z && {
      wer: z.wer, ich: z.wer === ich, art: z.art, punkte: z.punkte, anzahl: z.anzahl ?? null,
      woerter: z.woerter ?? [], extra: z.extra ?? 0, strafe: z.strafe ?? 0, geprueft: Boolean(z.geprueft)
    },
    abrechnung: stand.abrechnung
  };
}

// ---------- Prüfen und Laden ----------

const KEINE_PARTIE = "In dieser Datei ist keine Partie.";
const ANDERE_VERSION = "Die Partie stammt aus einer anderen Version von Wortotter.";

const istZahl = Number.isInteger;
export const KENNUNG = /^[0-9a-f]{14}$/; // Startzeit in Sekunden, dann Zufall. Eine jüngere Partie steht so immer hinter einer älteren.
export const neueKennung = (jetzt = Date.now()) => Math.floor(jetzt / 1000).toString(16).padStart(8, "0")
  + Array.from(crypto.getRandomValues(new Uint8Array(3)), b => b.toString(16).padStart(2, "0")).join("");
const istText = (t, max = 200) => typeof t === "string" && t.length > 0 && t.length <= max;
const istObjekt = o => typeof o === "object" && o !== null && !Array.isArray(o);

function buchstabePasst(stein, buchstabe) {
  const info = steinInfo(stein);
  return Boolean(info) && (istJoker(stein) ? JOKER_BUCHSTABEN.includes(buchstabe) : info.buchstabe === buchstabe);
}

// Das offene Wort muss so auf dem Brett liegen, dass es sich zurücknehmen lässt.
function offenPasst(s) {
  const o = s.offen;
  if (o === null || o === undefined) return s.phase !== "nachschlagen";
  if (!istObjekt(o) || !istZahl(o.wer)) return false;
  if (s.phase === "nachschlagen" && !(istZahl(zweiflerVon(s)) && darfZweifeln(s, zweiflerVon(s)))) return false;
  return Boolean(s.spieler[o.wer]) && !s.spieler[o.wer].raus && istZahl(o.punkte)
    && Array.isArray(o.woerter) && o.woerter.every(w => istObjekt(w) && istText(w.wort, 15) && istZahl(w.punkte))
    && Array.isArray(o.steine) && o.steine.length > 0 && o.steine.every(e => istObjekt(e) && s.brett[e.feld]?.stein === e.stein);
}

// Am ersten Tag brachte die Überraschung noch Punkte.
const geschenkAnheben = g => istObjekt(g) && g.art === undefined && [5, 10, 15, 20].includes(g.wert) ? { feld: g.feld, art: GESCHENKE[0], von: g.von } : g ?? null;

// Hebt einen Stand aus einer älteren Fassung an. Dort wartete ein gelegtes Wort noch auf Zustimmung,
// es liegt jetzt wieder als Entwurf da.
export function anheben(s) {
  if (!istObjekt(s) || !istObjekt(s.einstellungen)) return s;
  const wartet = s.phase === "pruefen" || (s.phase === "nachschlagen" && !s.offen);
  return { ...s, phase: wartet ? "legen" : s.phase, offen: s.offen ?? null, zweifler: s.zweifler ?? null, stimmen: s.stimmen ?? null, erwartet: s.erwartet ?? null, offline: s.offline ?? null, gepokt: s.gepokt ?? [], geschenk: geschenkAnheben(s.geschenk), einstellungen: { ...EINSTELLUNGEN, ...s.einstellungen } };
}

// Prüft einen gespeicherten Stand. Liefert null oder eine verständliche Fehlermeldung.
export function pruefeStand(s) {
  if (!istObjekt(s)) return KEINE_PARTIE;
  if (s.version !== VERSION) return ANDERE_VERSION;
  if (s.steinsatz !== STEINSATZ) return ANDERE_VERSION;
  const kaputt = "Die Datei ist beschädigt.";
  if (!PHASEN.includes(s.phase) || !istZahl(s.zugNr) || !istZahl(s.passenInFolge)) return kaputt;
  if (!Array.isArray(s.beutel) || !istObjekt(s.brett) || !Array.isArray(s.entwurf)) return kaputt;
  if (!istObjekt(s.einstellungen) || !Array.isArray(s.spieler) || !Array.isArray(s.verlauf)) return kaputt;
  if (!s.verlauf.every(eintragPasst)) return kaputt;
  const personen = s.spieler.length;
  if (personen > PERSONEN_BIS || (s.phase !== "lobby" && personen < 2)) return kaputt;
  if (!istZahl(s.amZug) || s.amZug < 0 || s.amZug >= Math.max(2, personen)) return kaputt;
  for (const p of s.spieler) {
    if (!istObjekt(p) || !istText(p.token) || !istText(p.name) || !istZahl(p.punkte)
      || !Array.isArray(p.steine) || p.steine.length > BAENKCHEN) return kaputt;
  }
  if (s.spieler.some(p => p.raus)) {
    if (s.spieler.some(p => p.raus && (p.raus !== true || p.steine.length)) || dabei(s).length < 2) return kaputt;
    if (["legen", "nachschlagen"].includes(s.phase) && s.spieler[s.amZug].raus) return kaputt;
  }
  const aufgegeben = s.spieler.filter(p => p.aufgegeben !== undefined);
  if (aufgegeben.length && !(s.phase === "ende" && personen === 2 + s.spieler.filter(p => p.raus).length && aufgegeben.length === 1 && aufgegeben[0].aufgegeben === true && !aufgegeben[0].raus)) return kaputt;
  for (const [feld, f] of Object.entries(s.brett)) {
    if (!feldPos(feld) || !istObjekt(f) || !buchstabePasst(f.stein, f.buchstabe)) return kaputt;
  }
  for (const e of s.entwurf) {
    if (!istObjekt(e) || !feldPos(e.feld) || s.brett[e.feld] || !buchstabePasst(e.stein, e.buchstabe)) return kaputt;
  }
  if (s.phase === "ende" && s.abrechnung?.length !== personen) return kaputt;
  if (!offenPasst(s)) return kaputt;
  if (s.stimmen && !(Array.isArray(s.stimmen) && s.stimmen.length === personen && s.stimmen.every(w => w === null || typeof w === "boolean"))) return kaputt;
  if (s.gepokt !== undefined && !(Array.isArray(s.gepokt) && s.gepokt.length <= personen && s.gepokt.every(g => istObjekt(g) && istText(g.id, 64) && [g.zugNr, g.wer, g.an].every(istZahl) && s.spieler[g.wer] && s.spieler[g.an]))) return kaputt;
  if (!geschenkPasst(s.geschenk)) return kaputt;
  if (s.offline && personen > 2) return kaputt;
  if (s.offline && !(KENNUNG.test(s.offline.kennung) && istZahl(s.offline.nr))) return kaputt;
  if (!bestandStimmt(s)) return kaputt;
  return null;
}

// Als Base64 gegen versehentliches Mitlesen der Steine, das ist kein echter Schutz.
export function alsDatei(stand, jetzt = new Date()) {
  const s = structuredClone(stand);
  entwurfZurueck(s);
  // Mitten im Nachschlagen: zurück zu dem Punkt, an dem angezweifelt werden kann.
  if (s.phase === "nachschlagen") {
    s.phase = "legen";
    s.zweifler = s.stimmen = null;
    if (hatAllesGelegt(s, s.offen.wer)) beenden(s, s.offen.wer);
  }
  // Raum und Token gelten nur für dieses iPad. Beim Laden entstehen neue.
  delete s.raum;
  delete s.vermittlerToken;
  const bytes = new TextEncoder().encode(JSON.stringify({ ...s, datum: jetzt.toISOString() }));
  let binaer = "";
  for (const b of bytes) binaer += String.fromCharCode(b);
  const tag = [jetzt.getFullYear(), jetzt.getMonth() + 1, jetzt.getDate()]
    .map(n => String(n).padStart(2, "0")).join("-");
  return { name: `Wortotter_${tag}_Zug-${stand.zugNr}.txt`, text: btoa(binaer) };
}

// Ergebnis: { stand } oder { fehler }.
// kennung: für eine Partie ohne Verbindung. Die Handys sollen den geladenen Stand nicht für einen alten halten.
export function ausDatei(text, { raum, vermittlerToken, kennung = neueKennung() }) {
  let roh;
  try {
    const binaer = atob(text.replace(/\s+/g, ""));
    roh = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(binaer, z => z.charCodeAt(0))));
  } catch {
    return { fehler: KEINE_PARTIE };
  }
  roh = anheben(roh);
  const fehler = pruefeStand(roh) ?? (roh.phase === "lobby" ? KEINE_PARTIE : null);
  if (fehler) return { fehler };
  // Nur bekannte, geprüfte Felder übernehmen. Reine Anzeigedaten wie der letzte Zug entfallen, und mit ihm das Zurücknehmen.
  if (roh.offen) delete roh.offen.davor;
  const stand = neuerStand({ raum, vermittlerToken });
  for (const feld of ["phase", "zugNr", "amZug", "passenInFolge", "beutel", "brett", "offen", "zweifler", "verlauf", "gepokt"]) stand[feld] = roh[feld];
  for (const name of Object.keys(stand.einstellungen)) {
    if (typeof roh.einstellungen[name] === "boolean") stand.einstellungen[name] = roh.einstellungen[name];
  }
  stand.spieler = roh.spieler.map(({ token, name, steine, punkte, raus, aufgegeben }) => ({ token, name: saubererName(name) || "?", steine, punkte, ...raus ? { raus } : {}, ...aufgegeben ? { aufgegeben } : {} }));
  if (roh.offline) stand.offline = { kennung, nr: 1, faellig: stand.phase !== "ende" };
  if (stand.phase === "ende") {
    stand.abrechnung = stand.spieler.map((_, i) => istZahl(roh.abrechnung?.[i]) ? roh.abrechnung[i] : 0);
  }
  return { stand };
}
