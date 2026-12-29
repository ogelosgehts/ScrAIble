// Spielablauf: Phasen, erlaubte Aktionen, Spielstand als Datei.
// Alles hier ist rein: ausfuehren() bekommt einen Stand und liefert einen neuen.

import {
  STEINSATZ, BAENKCHEN, STRAFE_ANZWEIFELN, ANZAHL_STEINE, JOKER_BUCHSTABEN,
  alleSteine, steinInfo, istJoker, feldPos, mischen, zufallszahl, losRang,
  naechstesFreiesFeld, pruefeEntwurf, schlussabrechnung, ziehen
} from "./regeln.js";
import { bankText, gelegtText, eintragPasst, partieAus } from "./verlauf.js";

export const VERSION = 1;    // Aufbau des gespeicherten Spielstands
export const PROTOKOLL = 3;  // Aufbau der Nachrichten an die Smartphones
export const PASSEN_BIS_ENDE = 4; // beide zweimal hintereinander
const PHASEN = ["lobby", "legen", "nachschlagen", "ende"];
const EINSTELLUNGEN = {
  strafeAnzweifeln: true,
  drehen: false,         // im Querformat dreht sich das Brett zur Person am Zug
  seitenTauschen: false, // Person 1 steht rechts auf dem Zettel statt links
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
    spieler: [],          // { token, name, steine, punkte }
    auslosung: null,      // je Person der gezogene Stein
    letzterZug: null,
    offen: null,          // zuletzt gelegtes Wort, bis die andere Person selbst zu legen beginnt
    stimmen: null,        // je Person true, false oder null, wenn jede am eigenen Handy übers Wort entscheidet
    offline: null,        // iPad und Handys ohne Verbindung: { kennung, nr, faellig }, siehe offline.js
    abrechnung: null,     // je Person die Punkteänderung am Ende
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

const andere = s => 1 - s.amZug;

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
  s.amZug = andere(s);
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
// anzweifeln, bis die andere Person ihren ersten Stein legt. Damit hat sie es angenommen.
function werten(s, { punkte, woerter, extra }) {
  const wer = s.amZug, person = s.spieler[wer];
  const zug = { punkte, woerter: nurWorte(woerter), extra };
  festhalten(s, { art: "gelegt", ...zug, strafe: 0, felder: s.entwurf.map(e => e.feld) }, bankVor(s), gelegtText(s.entwurf));
  for (const { feld, stein, buchstabe } of s.entwurf) s.brett[feld] = { stein, buchstabe };
  const gelegt = s.entwurf;
  s.entwurf = [];
  person.punkte += punkte;
  s.passenInFolge = 0;
  auffuellen(s, wer);
  s.offen = { wer, ...zug, steine: gelegt };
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

function urteilen(s, gueltig, zufall) {
  const { wer, woerter } = s.offen;
  s.phase = "legen";
  if (gueltig) {
    const strafe = strafeFuer(s);
    s.spieler[1 - wer].punkte -= strafe;
    s.letzterZug = { ...s.letzterZug, geprueft: true, strafe };
    s.verlauf.push({ zugNr: s.zugNr, wer: 1 - wer, art: "zuUnrechtAngezweifelt", strafe });
  } else {
    entwurfZurueck(s);
    zuruecknehmen(s, zufall);
    s.letzterZug = { wer, art: "abgelehnt", punkte: 0, woerter };
    s.verlauf.push({ zugNr: s.zugNr, ...s.letzterZug });
  }
  s.offen = s.stimmen = null;
  if (hatAllesGelegt(s, wer)) beenden(s, wer);
}

function starten(s, zufall) {
  s.beutel = alleSteine();
  s.brett = {};
  s.entwurf = [];
  s.inHand = s.inHandBuchstabe = s.marke = s.letzterZug = s.offen = s.stimmen = s.abrechnung = null;
  s.passenInFolge = 0;
  s.verlauf = [];

  let lose;
  do lose = mischen(s.beutel, zufall).slice(0, 2);
  while (losRang(lose[0]) === losRang(lose[1]));
  s.auslosung = lose;
  s.amZug = losRang(lose[0]) < losRang(lose[1]) ? 0 : 1;

  s.beutel = mischen(s.beutel, zufall);
  s.spieler.forEach((p, i) => { p.punkte = 0; p.steine = []; auffuellen(s, i); });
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

function zweiPlaetze(s, namen) {
  const [a, b] = [0, 1].map(i => saubererName(namen?.[i]));
  if (!a || !b) ablehnen("Es fehlt noch ein Name");
  if (a.toLowerCase() === b.toLowerCase()) ablehnen("Nehmt zwei verschiedene Namen");
  s.spieler = [a, b].map((name, i) => ({ token: `platz-${i}`, name, steine: [], punkte: 0 }));
}

// Ohne Verbindung zählt jede Änderung an Bänkchen oder Beutel. Einen neuen Code brauchen die Handys immer dann,
// wenn sie etwas nicht selbst wissen können: nach dem Mischen und sobald sich beide Enden des Beutels zu nahe kommen.
function codeZaehlen(s, vorher, typ) {
  const gemischt = ["offlineStarten", "neuePartie", "tauschen"].includes(typ) || (typ === "urteil" && s.letzterZug.art === "abgelehnt");
  if (!gemischt && typ !== "zugLegen") return;
  s.offline.nr++;
  if (gemischt || (vorher.beutel.length && s.beutel.length < BAENKCHEN)) s.offline.faellig = true;
}

// wer: "amZug" = Person am Zug, "zweifler" = wer das offene Wort nicht gelegt hat,
// "beide" = jede Person, "ipad" = nur das Brett.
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
      if (s.spieler.length >= 2) ablehnen("Hier spielen schon zwei");
      s.spieler.push({ token: geraet, name: sauber, steine: [], punkte: 0 });
    }
  },
  platzFreigeben: {
    phasen: ["lobby"], wer: "ipad",
    tun(s, { person }) { s.spieler.splice(person, 1); }
  },
  starten: {
    phasen: ["lobby"], wer: "ipad",
    tun(s, _, zufall) {
      if (s.spieler.length !== 2) ablehnen("Es fehlt noch jemand");
      starten(s, zufall);
    }
  },
  // person: wessen Handy bleibt. Ein zweiter Platz, dessen Handy längst weg ist, wird dabei frei.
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
      zweiPlaetze(s, namen);
      s.offline = { kennung, nr: 0, faellig: false };
      starten(s, zufall);
    }
  },
  gescannt: {
    phasen: PHASEN, wer: "ipad",
    tun(s) { if (!s.offline) ablehnen(); s.offline.faellig = false; }
  },
  // Beide Namen auf einmal, für Partien ohne iPad.
  zuZweitStarten: {
    phasen: ["lobby"], wer: "ipad",
    tun(s, { namen }, zufall) { zweiPlaetze(s, namen); starten(s, zufall); }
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
      if (s.spieler.length !== 2) ablehnen("Es fehlt noch jemand");
      if (s.offline) s.offline = { kennung, nr: 0, faellig: false };
      starten(s, zufall);
    }
  },

  sortieren: {
    phasen: PHASEN, wer: "beide",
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
      if (s.passenInFolge >= PASSEN_BIS_ENDE) beenden(s); else weitergeben(s);
    }
  },
  beenden: {
    phasen: ["legen"], wer: "ipad",
    tun(s) { s.offen = null; beenden(s); }
  },
  // Das letzte Wort gilt. Bis dahin bleibt die Nachlese zu, sonst verrät sie, ob es gilt.
  annehmen: {
    phasen: ["ende"], wer: "ipad",
    tun(s) { if (!s.offen) ablehnen(); s.offen = null; }
  },
  // Geht auch noch, wenn das letzte Wort die Partie beendet hat.
  anzweifeln: {
    phasen: ["legen", "ende"], wer: "zweifler",
    tun(s) {
      if (s.phase === "ende") {
        s.spieler.forEach((p, i) => { p.punkte -= s.abrechnung[i]; });
        s.abrechnung = null;
        s.amZug = 1 - s.offen.wer;
        s.zugNr++;
      }
      s.phase = "nachschlagen";
      s.stimmen = null;
    }
  },
  zweifelZurueckziehen: {
    phasen: ["nachschlagen"], wer: "zweifler",
    tun(s) {
      s.phase = "legen";
      s.stimmen = null;
      if (hatAllesGelegt(s, s.offen.wer)) beenden(s, s.offen.wer);
    }
  },
  urteil: {
    phasen: ["nachschlagen"], wer: "ipad",
    tun(s, { gueltig }, zufall) { urteilen(s, Boolean(gueltig), zufall); }
  },
  // Jede Person stimmt am eigenen Handy ab. Das Urteil gilt erst, wenn sich beide einig sind.
  stimmen: {
    phasen: ["nachschlagen"], wer: "beide",
    tun(s, { wer, gueltig }, zufall) {
      if (typeof gueltig !== "boolean") ablehnen();
      s.stimmen ??= [null, null];
      s.stimmen[wer] = gueltig;
      if (s.stimmen[1 - wer] === gueltig) urteilen(s, gueltig, zufall);
    }
  }
};

// aktion: { typ, wer: Index der Person oder "ipad", ... }
// Ergebnis: { stand, ok, fehler }. Bei ok: false ist der Stand unverändert.
export function ausfuehren(stand, aktion, zufall = zufallszahl) {
  const nein = (fehler = null) => ({ stand, ok: false, fehler });
  const regel = Object.hasOwn(AKTIONEN, aktion.typ) ? AKTIONEN[aktion.typ] : null;
  if (!regel) return nein();

  const vomIpad = aktion.wer === "ipad";
  if (vomIpad !== (regel.wer === "ipad") || (!vomIpad && !stand.spieler[aktion.wer])) return nein();
  if (!regel.phasen.includes(stand.phase)) return nein();
  if (!vomIpad && regel.wer === "amZug" && aktion.wer !== stand.amZug) return nein("Du bist nicht dran");
  if (regel.wer === "zweifler" && aktion.wer !== (stand.offen ? 1 - stand.offen.wer : null)) return nein();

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
export function rechnungVon(stand, person, mitAbrechnung = true) {
  const zeilen = [], abrechnung = stand.abrechnung?.[person] ?? 0;
  let summe = 0, letzter = 0;
  const dazu = (wert, mehr = {}) => {
    letzter = zeilen.length;
    summe += wert;
    if (letzter) zeilen.push({ art: "posten", wert, ...mehr }, { art: "summe", wert: summe });
    else zeilen.push({ art: "summe", wert, ...mehr });
  };
  for (const z of stand.verlauf) {
    const eigen = z.wer === person;
    if (z.art === "gelegt" && eigen) dazu(z.punkte, z.extra ? { alle: true } : {});
    if (z.art === "abgelehnt" && eigen) {
      const weg = zeilen.slice(letzter);
      for (const zeile of weg) zeile.weg = true;
      summe -= weg[0]?.wert ?? 0;
      zeilen.push({ art: "summe", wert: summe });
    }
    if (z.art === "zuUnrechtAngezweifelt") {
      if (!eigen && zeilen[letzter]) zeilen[letzter].haken = true;
      if (eigen && z.strafe) dazu(-z.strafe);
    }
  }
  if (mitAbrechnung && abrechnung) dazu(abrechnung);
  // Der Verlauf ist nur Beiwerk. Passt er nicht zum Punktestand, zählt der Punktestand.
  const soll = stand.spieler[person].punkte - (mitAbrechnung ? 0 : abrechnung);
  return summe === soll ? zeilen : [{ art: "summe", wert: soll }];
}

// ---------- Sicht eines Smartphones ----------

// Enthält ausschließlich die eigenen Steine, vom Gegenüber nur die Anzahl.
export function fuerSmartphone(stand, ich, verbunden = [true, true]) {
  const du = stand.spieler[ich];
  const gegner = stand.spieler[1 - ich];
  const dran = stand.phase !== "lobby" && stand.phase !== "ende" && stand.amZug === ich;
  const pruefung = pruefeEntwurf(stand.brett, stand.entwurf);
  const z = stand.letzterZug;

  return {
    typ: "stand",
    version: PROTOKOLL,
    zugNr: stand.zugNr,
    phase: stand.phase,
    duBistDran: dran,
    sitz: ich,
    allein: spieltAllein(stand),
    name: du.name,
    steine: du.steine.map(stein => ({ stein, ...steinInfo(stein) })),
    imEntwurf: dran ? stand.entwurf.map(e => e.stein) : [],
    inHand: dran ? stand.inHand : null,
    inHandBuchstabe: dran ? stand.inHandBuchstabe : null,
    marke: dran ? stand.marke : null,
    entwurf: dran ? { gueltig: pruefung.gueltig, punkte: pruefung.punkte, grund: pruefung.grund } : null,
    nachzulesen: partieAus(stand) !== null, // die Partie selbst kommt mit nachleseFuerHandy()
    anzweifelbar: Boolean(stand.offen) && stand.offen.wer !== ich && stand.phase !== "nachschlagen",
    punkte: { ich: du.punkte, andere: gegner?.punkte ?? 0 },
    andere: gegner
      ? { name: gegner.name, anzahlSteine: gegner.steine.length, verbunden: Boolean(verbunden[1 - ich]) }
      : null,
    tauschenErlaubt: stand.beutel.length >= BAENKCHEN,
    passenBeendet: stand.passenInFolge === PASSEN_BIS_ENDE - 1,
    toene: stand.einstellungen.toene,
    locker: stand.einstellungen.locker,
    strafe: strafeFuer(stand),
    letzterZug: z && {
      ich: z.wer === ich, art: z.art, punkte: z.punkte, anzahl: z.anzahl ?? null,
      woerter: z.woerter ?? [], extra: z.extra ?? 0, strafe: z.strafe ?? 0, geprueft: Boolean(z.geprueft)
    },
    abrechnung: stand.abrechnung && { ich: stand.abrechnung[ich], andere: stand.abrechnung[1 - ich] }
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
  return istObjekt(o) && (o.wer === 0 || o.wer === 1) && istZahl(o.punkte)
    && Array.isArray(o.woerter) && o.woerter.every(w => istObjekt(w) && istText(w.wort, 15) && istZahl(w.punkte))
    && Array.isArray(o.steine) && o.steine.length > 0 && o.steine.every(e => istObjekt(e) && s.brett[e.feld]?.stein === e.stein);
}

// Hebt einen Stand aus einer älteren Fassung an. Dort wartete ein gelegtes Wort noch auf Zustimmung,
// es liegt jetzt wieder als Entwurf da.
export function anheben(s) {
  if (!istObjekt(s) || !istObjekt(s.einstellungen)) return s;
  const wartet = s.phase === "pruefen" || (s.phase === "nachschlagen" && !s.offen);
  return { ...s, phase: wartet ? "legen" : s.phase, offen: s.offen ?? null, stimmen: s.stimmen ?? null, offline: s.offline ?? null, einstellungen: { ...EINSTELLUNGEN, ...s.einstellungen } };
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
  if (s.spieler.length > 2 || (s.phase !== "lobby" && s.spieler.length !== 2)) return kaputt;
  if (s.amZug !== 0 && s.amZug !== 1) return kaputt;
  for (const p of s.spieler) {
    if (!istObjekt(p) || !istText(p.token) || !istText(p.name) || !istZahl(p.punkte)
      || !Array.isArray(p.steine) || p.steine.length > BAENKCHEN) return kaputt;
  }
  for (const [feld, f] of Object.entries(s.brett)) {
    if (!feldPos(feld) || !istObjekt(f) || !buchstabePasst(f.stein, f.buchstabe)) return kaputt;
  }
  for (const e of s.entwurf) {
    if (!istObjekt(e) || !feldPos(e.feld) || s.brett[e.feld] || !buchstabePasst(e.stein, e.buchstabe)) return kaputt;
  }
  if (s.phase === "ende" && s.abrechnung?.length !== 2) return kaputt;
  if (!offenPasst(s)) return kaputt;
  if (s.stimmen && !(Array.isArray(s.stimmen) && s.stimmen.length === 2 && s.stimmen.every(w => w === null || typeof w === "boolean"))) return kaputt;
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
    s.stimmen = null;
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
  // Nur bekannte, geprüfte Felder übernehmen. Reine Anzeigedaten wie der letzte Zug entfallen.
  const stand = neuerStand({ raum, vermittlerToken });
  for (const feld of ["phase", "zugNr", "amZug", "passenInFolge", "beutel", "brett", "offen", "verlauf"]) stand[feld] = roh[feld];
  for (const name of Object.keys(stand.einstellungen)) {
    if (typeof roh.einstellungen[name] === "boolean") stand.einstellungen[name] = roh.einstellungen[name];
  }
  stand.spieler = roh.spieler.map(({ token, name, steine, punkte }) => ({ token, name: saubererName(name) || "?", steine, punkte }));
  if (roh.offline) stand.offline = { kennung, nr: 1, faellig: stand.phase !== "ende" };
  if (stand.phase === "ende") {
    stand.abrechnung = [0, 1].map(i => istZahl(roh.abrechnung?.[i]) ? roh.abrechnung[i] : 0);
  }
  return { stand };
}
