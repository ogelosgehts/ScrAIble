// Spielablauf: Phasen, erlaubte Aktionen, Spielstand als Datei.
// Alles hier ist rein: ausfuehren() bekommt einen Stand und liefert einen neuen.

import {
  STEINSATZ, BAENKCHEN, STRAFE_ANZWEIFELN, ANZAHL_STEINE, JOKER_BUCHSTABEN,
  alleSteine, steinInfo, istJoker, feldPos, mischen, zufallszahl, losRang,
  naechstesFreiesFeld, pruefeEntwurf, schlussabrechnung
} from "./regeln.js";

export const VERSION = 1;
const PASSEN_BIS_ENDE = 4; // beide zweimal hintereinander
const PHASEN = ["lobby", "legen", "pruefen", "nachschlagen", "ende"];

export function neuerStand({ raum, vermittlerToken, einstellungen }) {
  return {
    version: VERSION,
    steinsatz: STEINSATZ,
    raum,
    vermittlerToken,
    einstellungen: { strafeAnzweifeln: true, gegenueber: true, drehen: false, ...einstellungen },
    phase: "lobby",       // lobby | legen | pruefen | nachschlagen | ende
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
    abrechnung: null,     // je Person die Punkteänderung am Ende
    verlauf: []           // nur zur Fehlersuche
  };
}

export const saubererName = roh =>
  [...String(roh ?? "").normalize("NFC").replace(/\s+/g, " ").trim()].slice(0, 16).join("");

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
  while (steine.length < BAENKCHEN && s.beutel.length) steine.push(s.beutel.pop());
}

function festhalten(s, zug) {
  s.letzterZug = { wer: s.amZug, ...zug };
  s.verlauf.push({ zugNr: s.zugNr, ...s.letzterZug });
}

function weitergeben(s) {
  s.inHand = s.inHandBuchstabe = s.marke = null;
  s.amZug = andere(s);
  s.zugNr++;
  s.phase = "legen";
}

function beenden(s, fertig = null) {
  entwurfZurueck(s);
  s.abrechnung = schlussabrechnung(s.spieler.map(p => p.steine), fertig);
  s.spieler.forEach((p, i) => { p.punkte += s.abrechnung[i]; });
  s.phase = "ende";
}

function werten(s, strafe) {
  const { punkte, woerter, extra } = pruefeEntwurf(s.brett, s.entwurf);
  const person = s.spieler[s.amZug];
  festhalten(s, { art: "gelegt", punkte, woerter, extra, strafe, felder: s.entwurf.map(e => e.feld) });
  for (const { feld, stein, buchstabe } of s.entwurf) s.brett[feld] = { stein, buchstabe };
  s.entwurf = [];
  person.punkte += punkte;
  if (strafe) s.spieler[andere(s)].punkte -= strafe;
  s.passenInFolge = 0;
  auffuellen(s, s.amZug);
  if (!person.steine.length) beenden(s, s.amZug); else weitergeben(s);
}

function starten(s, zufall) {
  s.beutel = alleSteine();
  s.brett = {};
  s.entwurf = [];
  s.inHand = s.inHandBuchstabe = s.marke = s.letzterZug = s.abrechnung = null;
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
  s.inHand = s.inHandBuchstabe = null;
}

// wer: "amZug" = Person am Zug, "andere" = Gegenüber, "beide" = jede Person, "ipad" = nur das Brett.
// Das iPad darf zusätzlich alles, wo ipad: true steht.
const AKTIONEN = {
  beitreten: {
    phasen: ["lobby"], wer: "ipad",
    tun(s, { geraet, name }) {
      const sauber = saubererName(name);
      if (!sauber) ablehnen("Bitte einen Namen eingeben");
      const gleich = p => p.token !== geraet && p.name.toLowerCase() === sauber.toLowerCase();
      if (s.spieler.some(gleich)) ablehnen("Dieser Name ist schon vergeben");
      const bekannt = s.spieler.find(p => p.token === geraet);
      if (bekannt) { bekannt.name = sauber; return; }
      if (s.spieler.length >= 2) ablehnen("Es sind schon zwei Personen dabei");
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
  geraetErsetzen: {
    phasen: PHASEN, wer: "ipad",
    tun(s, { person, geraet }) {
      if (!s.spieler[person]) ablehnen();
      s.spieler[person].token = geraet;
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
    tun(s, _, zufall) {
      if (s.spieler.length !== 2) ablehnen("Es fehlt noch jemand");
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
        if (!JOKER_BUCHSTABEN.includes(buchstabe)) ablehnen("Bitte einen Buchstaben für den Joker wählen");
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
      if (s.brett[feld]) ablehnen(s.inHand ? `Feld ${feld} ist belegt` : null);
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
      const { gueltig, grund } = pruefeEntwurf(s.brett, s.entwurf);
      if (!gueltig) ablehnen(grund);
      s.inHand = s.inHandBuchstabe = s.marke = null;
      s.phase = "pruefen";
    }
  },
  tauschen: {
    phasen: ["legen"], wer: "amZug",
    tun(s, { steine }, zufall) {
      if (s.beutel.length < BAENKCHEN) ablehnen(`Tauschen geht erst ab ${BAENKCHEN} Steinen im Beutel`);
      entwurfZurueck(s);
      const person = s.spieler[s.amZug];
      const weg = Array.isArray(steine) ? [...new Set(steine)] : [];
      if (!weg.length || !weg.every(nr => person.steine.includes(nr))) ablehnen("Bitte Steine zum Tauschen wählen");
      // Erst ziehen, dann zurücklegen, damit die eigenen Steine nicht sofort wiederkommen.
      const neu = s.beutel.splice(-weg.length);
      person.steine = [...person.steine.filter(nr => !weg.includes(nr)), ...neu];
      s.beutel = mischen([...s.beutel, ...weg], zufall);
      s.passenInFolge = 0;
      festhalten(s, { art: "getauscht", anzahl: weg.length, punkte: 0 });
      weitergeben(s);
    }
  },
  passen: {
    phasen: ["legen"], wer: "amZug",
    tun(s) {
      entwurfZurueck(s);
      festhalten(s, { art: "gepasst", punkte: 0 });
      s.passenInFolge++;
      if (s.passenInFolge >= PASSEN_BIS_ENDE) beenden(s); else weitergeben(s);
    }
  },
  beenden: {
    phasen: ["legen"], wer: "ipad",
    tun: s => beenden(s)
  },
  akzeptieren: {
    phasen: ["pruefen"], wer: "andere", ipad: true,
    tun: s => werten(s, 0)
  },
  anzweifeln: {
    phasen: ["pruefen"], wer: "andere", ipad: true,
    tun(s) { s.phase = "nachschlagen"; }
  },
  urteil: {
    phasen: ["nachschlagen"], wer: "ipad",
    tun(s, { gueltig }) {
      if (gueltig) return werten(s, s.einstellungen.strafeAnzweifeln ? STRAFE_ANZWEIFELN : 0);
      const { woerter } = pruefeEntwurf(s.brett, s.entwurf);
      entwurfZurueck(s);
      s.passenInFolge = 0;
      festhalten(s, { art: "abgelehnt", punkte: 0, woerter });
      weitergeben(s);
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
  if (vomIpad ? !(regel.wer === "ipad" || regel.ipad) : regel.wer === "ipad" || !stand.spieler[aktion.wer]) return nein();
  if (!regel.phasen.includes(stand.phase)) return nein();
  if (!vomIpad && regel.wer === "amZug" && aktion.wer !== stand.amZug) return nein("Du bist nicht dran");
  if (!vomIpad && regel.wer === "andere" && aktion.wer === stand.amZug) return nein("Das entscheidet die andere Person");

  const neu = structuredClone(stand);
  try {
    regel.tun(neu, aktion, zufall);
  } catch (e) {
    if (e instanceof Abgelehnt) return nein(e.message || null);
    throw e;
  }
  if (!bestandStimmt(neu)) {
    console.error("Steinbestand stimmt nicht, Aktion verworfen", aktion);
    return nein("Interner Fehler, die Aktion wurde verworfen");
  }
  return { stand: neu, ok: true, fehler: null };
}

// ---------- Sicht eines Smartphones ----------

// Enthält ausschließlich die eigenen Steine, vom Gegenüber nur die Anzahl.
export function fuerSmartphone(stand, ich, verbunden = [true, true]) {
  const du = stand.spieler[ich];
  const gegner = stand.spieler[1 - ich];
  const dran = stand.phase !== "lobby" && stand.phase !== "ende" && stand.amZug === ich;
  const pruefung = pruefeEntwurf(stand.brett, stand.entwurf);
  const inPruefung = stand.phase === "pruefen" || stand.phase === "nachschlagen";
  const z = stand.letzterZug;

  return {
    typ: "stand",
    version: VERSION,
    zugNr: stand.zugNr,
    phase: stand.phase,
    duBistDran: dran,
    name: du.name,
    steine: du.steine.map(stein => ({ stein, ...steinInfo(stein) })),
    imEntwurf: dran ? stand.entwurf.map(e => e.stein) : [],
    inHand: dran ? stand.inHand : null,
    marke: dran ? stand.marke : null,
    entwurf: dran ? { gueltig: pruefung.gueltig, punkte: pruefung.punkte, grund: pruefung.grund } : null,
    // Was gerade zur Prüfung auf dem Brett liegt, dürfen beide sehen.
    pruefung: inPruefung ? { woerter: pruefung.woerter, extra: pruefung.extra, punkte: pruefung.punkte } : null,
    punkte: { ich: du.punkte, andere: gegner?.punkte ?? 0 },
    andere: gegner
      ? { name: gegner.name, anzahlSteine: gegner.steine.length, verbunden: Boolean(verbunden[1 - ich]) }
      : null,
    beutel: stand.beutel.length,
    tauschenErlaubt: stand.beutel.length >= BAENKCHEN,
    strafe: stand.einstellungen.strafeAnzweifeln ? STRAFE_ANZWEIFELN : 0,
    letzterZug: z && {
      ich: z.wer === ich, art: z.art, punkte: z.punkte, anzahl: z.anzahl ?? null,
      woerter: z.woerter ?? [], strafe: z.strafe ?? 0
    },
    abrechnung: stand.abrechnung && { ich: stand.abrechnung[ich], andere: stand.abrechnung[1 - ich] }
  };
}

// ---------- Prüfen und Laden ----------

const istZahl = Number.isInteger;
const istText = (t, max = 200) => typeof t === "string" && t.length > 0 && t.length <= max;
const istObjekt = o => typeof o === "object" && o !== null && !Array.isArray(o);

function buchstabePasst(stein, buchstabe) {
  const info = steinInfo(stein);
  return Boolean(info) && (istJoker(stein) ? JOKER_BUCHSTABEN.includes(buchstabe) : info.buchstabe === buchstabe);
}

// Prüft einen gespeicherten Stand. Liefert null oder eine verständliche Fehlermeldung.
export function pruefeStand(s) {
  if (!istObjekt(s)) return "Das ist kein Spielstand.";
  if (s.version !== VERSION) return `Der Spielstand hat eine unbekannte Version (${String(s.version).slice(0, 20)}).`;
  if (s.steinsatz !== STEINSATZ) return "Der Spielstand gehört zu einem anderen Steinsatz.";
  const kaputt = "Der Spielstand ist beschädigt.";
  if (!PHASEN.includes(s.phase) || !istZahl(s.zugNr) || !istZahl(s.passenInFolge)) return kaputt;
  if (!Array.isArray(s.beutel) || !istObjekt(s.brett) || !Array.isArray(s.entwurf)) return kaputt;
  if (!istObjekt(s.einstellungen) || !Array.isArray(s.spieler) || !Array.isArray(s.verlauf)) return kaputt;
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
  if (!bestandStimmt(s)) return `Der Spielstand enthält nicht genau ${ANZAHL_STEINE} verschiedene Steine.`;
  return null;
}

// Als Base64 gegen versehentliches Mitlesen der Steine, das ist kein echter Schutz.
export function alsDatei(stand, jetzt = new Date()) {
  const s = structuredClone(stand);
  if (s.phase === "pruefen" || s.phase === "nachschlagen") s.phase = "legen";
  entwurfZurueck(s);
  // Raum und Token gelten nur für dieses iPad. Beim Laden entstehen neue.
  delete s.raum;
  delete s.vermittlerToken;
  const bytes = new TextEncoder().encode(JSON.stringify({ ...s, datum: jetzt.toISOString() }));
  let binaer = "";
  for (const b of bytes) binaer += String.fromCharCode(b);
  const tag = [jetzt.getFullYear(), jetzt.getMonth() + 1, jetzt.getDate()]
    .map(n => String(n).padStart(2, "0")).join("-");
  return { name: `Wortspiel_${tag}_Zug-${stand.zugNr}.txt`, text: btoa(binaer) };
}

// Ergebnis: { stand } oder { fehler }.
export function ausDatei(text, { raum, vermittlerToken }) {
  let roh;
  try {
    const binaer = atob(text.replace(/\s+/g, ""));
    roh = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(binaer, z => z.charCodeAt(0))));
  } catch {
    return { fehler: "Diese Datei ist kein Spielstand oder unvollständig." };
  }
  const fehler = pruefeStand(roh) ?? (roh.phase === "lobby" ? "Diese Datei enthält keine begonnene Partie." : null);
  if (fehler) return { fehler };
  // Nur bekannte, geprüfte Felder übernehmen. Reine Anzeigedaten wie der letzte Zug entfallen.
  const stand = neuerStand({ raum, vermittlerToken });
  for (const feld of ["phase", "zugNr", "amZug", "passenInFolge", "beutel", "brett", "verlauf"]) stand[feld] = roh[feld];
  for (const name of Object.keys(stand.einstellungen)) {
    if (typeof roh.einstellungen[name] === "boolean") stand.einstellungen[name] = roh.einstellungen[name];
  }
  stand.spieler = roh.spieler.map(({ token, name, steine, punkte }) => ({ token, name: saubererName(name) || "?", steine, punkte }));
  if (stand.phase === "ende") {
    stand.abrechnung = [0, 1].map(i => istZahl(roh.abrechnung?.[i]) ? roh.abrechnung[i] : 0);
  }
  return { stand };
}
