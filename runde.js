// Die Spielart „Alle gleichzeitig“: In jeder Runde haben alle dieselben Steine und gleich viel Zeit. Jede Person bekommt die Punkte für ihr
// eigenes Wort, das beste kommt aufs Brett. So wartet niemand, auch nicht zu zwanzigst. Nur übers Internet, jede Person am eigenen Handy.
// Reine Funktionen, getestet in tests.js. Was mit den Briefen passiert, steht in post.js, zu sehen ist es in rundenbild.js.
//
// Ein eigener Stand, nicht der aus partie.js: Dort liegt jeder Stein auf genau einem Bänkchen, hier liegt das eine Bänkchen vor allen.

import {
  STEINSATZ, BAENKCHEN, ANZAHL_STEINE, JOKER_BUCHSTABEN, alleSteine, steinInfo, istJoker, feldPos, feldName,
  mischen, zufallszahl, ziehen, pruefeEntwurf
} from "./regeln.js";
import { saubererName } from "./partie.js";
import { bankText, gelegtText, hauptwort } from "./verlauf.js";

export const ART = "gleichzeitig";
export const LEUTE_BIS = 20;
export const RUNDEN = [5, 10, null]; // null: bis der Beutel leer ist
export const DAUER_MS = 120000;
export const PRUEFEN_MS = 90000; // reicht für einen Blick in den Duden. So lange stimmt ihr über Wörter ab, die nicht in unserer Liste stehen
const VERSION = 1;

export const istRunde = stand => stand?.art === ART;

// phase: lobby | legen (die Uhr läuft) | pruefen (gilt ein Wort, das unsere Liste nicht kennt?) | zeigen (wer was hatte) | ende
function neueRunde({ runden, dauer }) {
  return {
    art: ART,
    version: VERSION,
    steinsatz: STEINSATZ,
    phase: "lobby",
    zugNr: 0,        // steigt bei jedem Wechsel der Phase und fängt nie neu an. So passt ein verspäteter Brief in keine andere Runde
    runden,          // so viele werden gespielt, oder null
    dauer,           // Millisekunden je Runde
    runde: 0,
    begonnen: 0,     // wann die Runde oder die Abstimmung anfing, nach der Uhr des Geräts, das sie gestartet hat
    beutel: alleSteine(),
    brett: {},       // wie in partie.js
    bank: [],        // die Steine, die gerade alle haben
    spieler: [],     // { name, punkte, bestes: { wort, punkte } oder null }, dazu raus: true, wer ausgestiegen ist
    abgaben: [],     // je Platz null oder { steine, punkte, woerter, um }. Ohne Steine heißt es: nichts gefunden. um: die wievielte Abgabe es war
                     // Dazu, wenn nötig: fremd: Wörter, die nicht in unserer Liste stehen, ersatz: die eigene Abgabe davor, falls sie nicht gelten,
                     // abgelehnt: das Wort, das nicht galt
    stimmen: null,   // beim Prüfen: { Wort: { Platz: true oder false } }
    urteile: {},     // worüber ihr schon abgestimmt habt: { Wort: true oder false }
    verlauf: [],     // je Runde { bank, wer, zuege }, siehe rundenlese.js. Fehlt in Partien aus älteren Fassungen
    zuletzt: null,   // was zuletzt aufs Brett kam: { wer, punkte, woerter, extra, felder }
    ergebnis: null   // von der letzten Runde: { bank, abgaben: dieselbe Liste wie oben }, solange sie gezeigt wird
  };
}

export const aktive = s => s.spieler.flatMap((p, i) => p.raus ? [] : [i]);
export const fehlende = s => aktive(s).filter(i => !s.abgaben[i]);

// ---------- Steine ----------

const VOKALE = "AEIOUÄÖÜ";
const zaehlen = steine => steine.reduce(([v, k], nr) => istJoker(nr) ? [v + 1, k + 1] : VOKALE.includes(steinInfo(nr).buchstabe) ? [v + 1, k] : [v, k + 1], [0, 0]);
// Mit sieben Konsonanten säßen alle zwei Minuten lang ratlos da. Ein Joker kann beides sein.
export const brauchbar = steine => zaehlen(steine).every(n => n >= 2);

// Zieht nach. Kommt nichts Brauchbares heraus, geht alles noch einmal in den Beutel, solange der genug hergibt.
function auffuellen(s, zufall) {
  const nach = () => { const { gezogen, rest } = ziehen(s.beutel, BAENKCHEN - s.bank.length); s.bank = [...s.bank, ...gezogen]; s.beutel = rest; };
  nach();
  for (let i = 0; i < 200 && !brauchbar(s.bank) && s.beutel.length && brauchbar([...s.bank, ...s.beutel]); i++) { allesZurueck(s, zufall); nach(); }
}
function allesZurueck(s, zufall) {
  s.beutel = mischen([...s.beutel, ...s.bank], zufall);
  s.bank = [];
}

// ---------- Ablauf ----------

function rundeBeginnen(s, jetzt, zufall) {
  s.runde++;
  s.zugNr++;
  s.phase = "legen";
  s.begonnen = jetzt;
  s.ergebnis = null;
  s.abgaben = s.spieler.map(() => null);
  s.stimmen = null;
  auffuellen(s, zufall);
}

function partieBeginnen(s, jetzt, zufall) {
  s.spieler = s.spieler.filter(p => !p.raus).map(p => ({ name: p.name, punkte: 0, bestes: null }));
  Object.assign(s, { runde: 0, beutel: mischen(alleSteine(), zufall), brett: {}, bank: [], zuletzt: null, verlauf: [], urteile: Object.fromEntries(Object.entries(s.urteile ?? {}).filter(([, gilt]) => gilt)) });
  rundeBeginnen(s, jetzt, zufall);
}

const nurWorte = woerter => woerter.map(({ wort, punkte, felder }) => ({ wort, punkte, steine: felder.map(f => [f.buchstabe, f.wert]) }));

// Wer vorn ist: die meisten Punkte, bei gleich vielen das frühere Wort. null: Niemand hat etwas gefunden
export function bestesVon(abgaben) {
  let vorn = null;
  abgaben.forEach((a, i) => {
    const b = abgaben[vorn];
    if (a?.steine.length && (!b || a.punkte > b.punkte || (a.punkte === b.punkte && a.um < b.um))) vorn = i;
  });
  return vorn;
}

// ---------- Wörter, die unsere Liste nicht kennt ----------

const gekippt = (s, a) => Boolean(a?.fremd?.some(w => s.urteile?.[w] === false));
// Worüber noch abzustimmen ist: [{ wort, wer, darf }]. wer: hat es gelegt, darf: stimmt ab, also alle anderen
export function fragliche(s) {
  const woerter = [...new Set(s.abgaben.flatMap(a => a?.fremd && !gekippt(s, a) ? a.fremd.filter(w => s.urteile?.[w] === undefined) : []))];
  return woerter.map(wort => { const wer = s.abgaben.flatMap((a, i) => a?.fremd?.includes(wort) ? [i] : []); return { wort, wer, darf: aktive(s).filter(i => !wer.includes(i)) }; });
}

// Ein Wort gilt, sobald mehr als die Hälfte derer dafür ist, die abstimmen dürfen. Haben es alle gelegt, gilt es ohne Frage.
// schluss: Die Zeit ist um. Dann zählen nur die Stimmen, die da sind, und ohne Ja gilt es nicht.
function abstimmen(s, zufall, schluss = false) {
  for (const { wort, darf } of fragliche(s)) {
    const stimmen = darf.map(i => s.stimmen[wort]?.[i]), ja = stimmen.filter(x => x === true).length, nein = stimmen.filter(x => x === false).length;
    if (!darf.length || ja > darf.length / 2) s.urteile[wort] = true;
    else if (nein >= darf.length / 2) s.urteile[wort] = false;
    else if (schluss) s.urteile[wort] = ja > nein;
  }
  if (!fragliche(s).length) abrechnen(s, zufall);
}

function auswerten(s, zufall, jetzt) {
  s.stimmen = {};
  s.urteile ??= {};
  if (fragliche(s).some(f => f.darf.length)) {
    for (const { wort } of fragliche(s)) s.stimmen[wort] = {};
    s.phase = "pruefen";
    s.zugNr++;
    if (uhrzeit(jetzt)) s.begonnen = jetzt;
  } else abstimmen(s, zufall);
}

function abrechnen(s, zufall) {
  s.stimmen = null;
  s.abgaben = s.abgaben.map(a => {
    if (gekippt(s, a)) return { ...a.ersatz ?? { steine: [], punkte: 0, woerter: [], extra: 0, um: a.um }, abgelehnt: a.fremd.find(w => s.urteile[w] === false) };
    if (a) delete a.ersatz;
    return a;
  });
  s.verlauf?.push({ bank: bankText(s.bank), wer: bestesVon(s.abgaben), zuege: s.abgaben.map(a => a?.steine.length ? [a.punkte, ...gelegtText(a.steine)].join(" ") : "") });
  const wer = bestesVon(s.abgaben), bank = s.bank;
  s.spieler.forEach((p, i) => {
    const a = s.abgaben[i];
    if (!a) return;
    p.punkte += a.punkte;
    if (a.steine.length && a.punkte > (p.bestes?.punkte ?? -1)) p.bestes = { wort: a.woerter[0].wort, punkte: a.punkte };
  });
  if (wer === null) { s.zuletzt = null; if (s.beutel.length) allesZurueck(s, zufall); } // mit diesen Steinen ging nichts, also kommen andere
  else {
    const { steine, punkte, woerter, extra } = s.abgaben[wer];
    for (const { feld, stein, buchstabe } of steine) s.brett[feld] = { stein, buchstabe };
    s.bank = bank.filter(nr => !steine.some(e => e.stein === nr));
    s.zuletzt = { wer, punkte, woerter, extra, felder: steine.map(e => e.feld) };
  }
  s.ergebnis = { bank, abgaben: s.abgaben };
  s.abgaben = [];
  s.zugNr++;
  s.phase = s.runde === s.runden || (!s.beutel.length && (wer === null || !s.bank.length)) ? "ende" : "zeigen";
}

// Sobald niemand mehr fehlt, muss auch niemand auf die Uhr warten.
const wennAlleDa = (s, zufall, jetzt) => { if (s.phase === "legen" && !fehlende(s).length) auswerten(s, zufall, jetzt); };

export function eroeffnen({ name, runden = 10, dauer = DAUER_MS }) {
  const stand = neueRunde({ runden: RUNDEN.includes(runden) ? runden : 10, dauer: dauerPasst(dauer) ? dauer : DAUER_MS });
  stand.spieler = [{ name: saubererName(name) || "?", punkte: 0, bestes: null }];
  return { stand, ok: true, fehler: null };
}

// Dieselbe Form wie anwenden() in post.js: { stand, ok, fehler }
export function anwenden(stand, aktion, zufall = zufallszahl) {
  const nein = (fehler = null) => ({ stand, ok: false, fehler }), { typ, wer, jetzt } = aktion;
  const s = structuredClone(stand), ja = () => ({ stand: s, ok: true, fehler: null });

  // Dazukommen geht immer, auch mitten in der Runde. Deshalb zählt hier nicht, worauf sich der Brief bezog.
  if (typ === "beitreten") {
    const name = saubererName(aktion.name);
    if (!name) return nein("Gib deinen Namen ein");
    const schon = s.spieler.find(p => p.name.toLowerCase() === name.toLowerCase());
    if (schon && !schon.raus) return nein("Den Namen gibt es hier schon");
    if (aktive(s).length >= LEUTE_BIS || !schon && s.spieler.length >= 2 * LEUTE_BIS) return nein(`Hier spielen schon ${LEUTE_BIS}`);
    if (schon) delete schon.raus; else {
      s.spieler.push({ name, punkte: 0, bestes: null });
      if (["legen", "pruefen"].includes(s.phase)) s.abgaben.push(null);
      if (s.ergebnis) s.ergebnis.abgaben.push(null);
    }
    return ja();
  }
  if (!s.spieler[wer] || s.spieler[wer].raus) return nein();
  if (typ === "aussteigen") {
    if (s.phase === "lobby") s.spieler.splice(wer, 1); else s.spieler[wer].raus = true;
    if (!aktive(s).length) return nein("Ohne dich ist niemand mehr da");
    wennAlleDa(s, zufall, jetzt);
    if (s.phase === "pruefen") abstimmen(s, zufall);
    return ja();
  }

  if (aktion.zugNr !== s.zugNr) return nein();
  const neuAnfangen = { starten: s.phase === "lobby" && wer === 0, neuePartie: s.phase === "ende" }[typ];
  if (neuAnfangen !== undefined) {
    if (!neuAnfangen || !uhrzeit(jetzt)) return nein();
    if (aktive(s).length < 2) return nein("Es fehlt noch jemand");
    partieBeginnen(s, jetzt, zufall);
    return ja();
  }
  if (typ === "weiter") {
    if (s.phase !== "zeigen" || !uhrzeit(jetzt)) return nein();
    rundeBeginnen(s, jetzt, zufall);
    return ja();
  }
  // Ob die Zeit um ist, weiß nur das Gerät, siehe rundenbild.js.
  if (s.phase === "pruefen") {
    if (typ === "auswerten") { abstimmen(s, zufall, true); return ja(); }
    if (typ !== "stimmen" || typeof aktion.gueltig !== "boolean" || !fragliche(s).some(f => f.wort === aktion.wort && f.darf.includes(wer))) return nein();
    s.stimmen[aktion.wort][wer] = aktion.gueltig;
    abstimmen(s, zufall);
    return ja();
  }
  if (s.phase !== "legen") return nein();
  if (typ === "auswerten") { auswerten(s, zufall, jetzt); return ja(); }
  if (typ === "abgeben") {
    const a = abgabeVon(s, aktion.steine);
    if (!a) return nein("Das Wort passt hier nicht");
    // fremd: Welche Wörter nicht in unserer Liste stehen, weiß nur das Gerät. Worüber ihr schon abgestimmt habt, fragt niemand noch einmal.
    const fremd = [...new Set(a.woerter.map(w => w.wort))].filter(w => Array.isArray(aktion.fremd) && aktion.fremd.includes(w) && s.urteile?.[w] !== true);
    const gekipptes = fremd.find(w => s.urteile?.[w] === false), davor = s.abgaben[wer], ersatz = davor?.fremd ? davor.ersatz : davor;
    if (gekipptes) return nein(`${gekipptes} gilt bei euch nicht`);
    s.abgaben[wer] = { ...a, um: 1 + Math.max(0, ...s.abgaben.map(x => x?.um ?? 0)), ...fremd.length ? { fremd, ...ersatz?.steine.length ? { ersatz } : {} } : {} };
    wennAlleDa(s, zufall, jetzt);
    return ja();
  }
  return nein();
}

// Aus gelegten Steinen wird eine Abgabe. null: Sie liegen nicht auf diesem Bänkchen, oder der Zug ist nicht erlaubt.
function abgabeVon(s, roh) {
  if (!Array.isArray(roh) || roh.length > BAENKCHEN || !roh.every(istObjekt)) return null;
  const steine = roh.map(({ stein, feld, buchstabe }) => ({ stein, feld, buchstabe }));
  if (!steine.length) return { steine, punkte: 0, woerter: [], extra: 0 };
  if (new Set(steine.map(e => e.stein)).size < steine.length || !steine.every(e => s.bank.includes(e.stein) && feldGibtEs(e.feld) && buchstabePasst(e.stein, e.buchstabe))) return null;
  const { gueltig, punkte, woerter, extra } = pruefeEntwurf(s.brett, steine);
  return gueltig ? { steine, punkte, woerter: nurWorte(woerter), extra } : null;
}

// ---------- Anzeige ----------

// Derselbe Stand, wie ihn Brett und Bänkchen kennen: Nur dieses Gerät hat Steine, und es ist immer dran. Alle anderen stehen mit leeren
// Händen da. So gelten Ziehen, Tastatur, Joker und Entwurf aus der gewöhnlichen Partie auch hier, siehe handpartie.js.
export function alsPartie(s, ich) {
  const legt = s.phase === "legen";
  return {
    runde: s, // daran erkennt man sie
    phase: legt ? "legen" : "ende", zugNr: 2 * s.runde - legt, amZug: ich ?? 0, passenInFolge: 0,
    einstellungen: { strafeAnzweifeln: false, toene: true, locker: true },
    beutel: s.beutel, brett: s.brett, entwurf: [], inHand: null, inHandBuchstabe: null, marke: null,
    spieler: s.spieler.map((p, i) => ({ token: p.name, name: p.name, punkte: p.punkte, steine: i === (ich ?? 0) ? [...s.bank] : [], ...p.raus ? { raus: true } : {} })),
    auslosung: [s.zugNr], // ein Entwurf gilt nur in dieser Runde, siehe entwurf.js
    letzterZug: s.zuletzt && { art: "gelegt", strafe: 0, ...s.zuletzt },
    offen: null, zurueck: null, zweifler: null, stimmen: null, abrechnung: null, offline: null, gepokt: [], ausgezaehlt: null, verlauf: []
  };
}

// Alle, die noch mitspielen, und darunter, wer ausgestiegen ist: [{ wer, name, punkte, platz, raus, bestes }]. Bei gleich vielen Punkten teilt man sich den Platz.
export function rangliste(s) {
  const leute = s.spieler.map((p, wer) => ({ wer, name: p.name, punkte: p.punkte, bestes: p.bestes, raus: Boolean(p.raus) })).sort((a, b) => a.raus - b.raus || b.punkte - a.punkte || a.wer - b.wer);
  return leute.map(l => ({ ...l, platz: l.raus ? null : 1 + leute.filter(m => !m.raus && m.punkte > l.punkte).length }));
}

// Was in der letzten Runde kam, das beste zuerst: [{ wer, name, wort, punkte, gesamt, vorn }]. wort: null, wenn jemand nichts fand oder zu spät war
export function rundenliste(s) {
  const { abgaben } = s.ergebnis, vorn = bestesVon(abgaben);
  return s.spieler.flatMap((p, wer) => p.raus && !abgaben[wer] ? [] : [{ wer, name: p.name, wort: abgaben[wer]?.woerter[0]?.wort ?? null, abgelehnt: abgaben[wer]?.abgelehnt ?? null, punkte: abgaben[wer]?.punkte ?? 0, um: abgaben[wer]?.um ?? Infinity, gesamt: p.punkte, vorn: wer === vorn }])
    .sort((a, b) => Boolean(b.wort) - Boolean(a.wort) || b.punkte - a.punkte || (a.um < b.um ? -1 : a.um > b.um ? 1 : a.wer - b.wer));
}

// Das Brett ohne das, was zuletzt daraufkam, wie in s.brett
export const brettDavor = s => Object.fromEntries(Object.entries(s.brett).filter(([feld]) => !s.zuletzt?.felder.includes(feld)));

// Was alle in der Runde davor hatten, während schon die nächste läuft: [{ wer, name, wort, punkte, vorn }], das beste zuerst
export function rundeDavor(s) {
  const letzte = s.verlauf?.at(-1);
  if (!letzte) return [];
  const { zeilen } = stellungDavor({ ...s, ergebnis: { bank: [] } });
  return letzte.zuege.flatMap((text, wer) => {
    if (!text) return [];
    const [punkte, ...gelegt] = text.split(" ");
    return [{ wer, name: s.spieler[wer].name, wort: hauptwort({ brett: zeilen, gelegt }).toUpperCase(), punkte: Number(punkte), vorn: wer === letzte.wer }];
  }).sort((a, b) => b.vorn - a.vorn || b.punkte - a.punkte);
}

// Das Brett vor der letzten Runde und das Bänkchen dazu, wie es zuege() in woerterbuch.js braucht
export function stellungDavor(s) {
  const felder = new Set(s.zuletzt?.felder ?? []);
  return {
    zeilen: Array.from({ length: 15 }, (_, y) => Array.from({ length: 15 }, (_, x) => {
      const name = feldName(x, y), f = felder.has(name) ? null : s.brett[name];
      return !f ? "." : istJoker(f.stein) ? f.buchstabe.toLowerCase() : f.buchstabe;
    }).join("")),
    bank: s.ergebnis.bank.map(nr => steinInfo(nr).buchstabe)
  };
}

// ---------- Briefe von außen ----------

const istZahl = Number.isInteger, istObjekt = o => typeof o === "object" && o !== null && !Array.isArray(o);
const uhrzeit = n => Number.isSafeInteger(n) && n > 0;
const dauerPasst = n => istZahl(n) && n >= 2000 && n <= 600000;
const feldGibtEs = feld => typeof feld === "string" && Boolean(feldPos(feld));
const buchstabePasst = (stein, buchstabe) => Boolean(steinInfo(stein)) && (istJoker(stein) ? JOKER_BUCHSTABEN.includes(buchstabe) : steinInfo(stein).buchstabe === buchstabe);
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Die Steine liegen immer alle 102 irgendwo: im Beutel, auf dem Brett oder auf dem einen Bänkchen.
export function bestandStimmt(s) {
  const steine = [...s.beutel, ...Object.values(s.brett).map(f => f.stein), ...s.bank];
  return steine.length === ANZAHL_STEINE && new Set(steine).size === ANZAHL_STEINE && steine.every(nr => istZahl(nr) && nr >= 1 && nr <= ANZAHL_STEINE);
}

// Rechnet jede Abgabe nach. s: Bänkchen und Brett, von denen sie stammt
const abgabePasst = (s, a) => a === null || (istObjekt(a) && istZahl(a.um) && a.um > 0 && gleich(abgabeVon(s, a.steine), { steine: a.steine, punkte: a.punkte, woerter: a.woerter, extra: a.extra })
  && (a.fremd === undefined || Array.isArray(a.fremd) && a.fremd.length > 0 && a.fremd.every(f => a.woerter.some(w => w.wort === f)))
  && (a.ersatz === undefined || istObjekt(a.ersatz) && !a.ersatz.ersatz && !a.ersatz.fremd && abgabePasst(s, a.ersatz))
  && (a.abgelehnt === undefined || istWort(a.abgelehnt)));

const istWort = w => typeof w === "string" && /^[A-ZÄÖÜ]{2,15}$/.test(w);
const ZUG = /^(\d{1,4}( [A-O]([1-9]|1[0-5])[A-ZÄÖÜa-zäöü]){1,7})?$/;
const verlaufPasst = (liste, anzahl) => Array.isArray(liste) && liste.length <= ANZAHL_STEINE && liste.every(z => istObjekt(z) && typeof z.bank === "string" && /^[A-ZÄÖÜ_]{1,7}$/.test(z.bank)
  && Array.isArray(z.zuege) && z.zuege.length <= anzahl && z.zuege.every(t => typeof t === "string" && ZUG.test(t)) && (z.wer === null || Boolean(z.zuege[z.wer])));
const stimmenPassen = s => istObjekt(s.stimmen) && fragliche(s).length > 0 && fragliche(s).every(f => istObjekt(s.stimmen[f.wort]))
  && Object.entries(s.stimmen).every(([wort, x]) => istWort(wort) && istObjekt(x) && Object.entries(x).every(([i, ja]) => s.spieler[i] && typeof ja === "boolean"));

function passt(s) {
  if (!istObjekt(s) || s.art !== ART || s.version !== VERSION || s.steinsatz !== STEINSATZ) return false;
  if (!["lobby", "legen", "pruefen", "zeigen", "ende"].includes(s.phase) || ![s.zugNr, s.runde].every(n => istZahl(n) && n >= 0) || !RUNDEN.includes(s.runden) || !dauerPasst(s.dauer)) return false;
  if (!Array.isArray(s.beutel) || !istObjekt(s.brett) || !Array.isArray(s.bank) || s.bank.length > BAENKCHEN || !Array.isArray(s.spieler) || !Array.isArray(s.abgaben)) return false;
  const anzahl = s.spieler.length;
  if (!anzahl || anzahl > 2 * LEUTE_BIS) return false;
  for (const p of s.spieler) {
    if (!istObjekt(p) || typeof p.name !== "string" || !p.name || p.name !== saubererName(p.name) || !istZahl(p.punkte) || p.punkte < 0 || ![undefined, true].includes(p.raus)) return false;
    if (p.bestes !== null && !(istObjekt(p.bestes) && typeof p.bestes.wort === "string" && p.bestes.wort.length <= 15 && istZahl(p.bestes.punkte))) return false;
  }
  if (new Set(s.spieler.map(p => p.name.toLowerCase())).size < anzahl || aktive(s).length > LEUTE_BIS || !aktive(s).length) return false;
  if (!Object.entries(s.brett).every(([feld, f]) => feldGibtEs(feld) && istObjekt(f) && buchstabePasst(f.stein, f.buchstabe)) || !bestandStimmt(s)) return false;
  if (s.urteile !== undefined && !(istObjekt(s.urteile) && Object.keys(s.urteile).length <= 1000 && Object.entries(s.urteile).every(([w, ja]) => istWort(w) && typeof ja === "boolean"))) return false;
  if (s.verlauf !== undefined && !verlaufPasst(s.verlauf, anzahl)) return false;
  if (s.phase === "lobby") return s.zuletzt === null && s.ergebnis === null;
  if (!uhrzeit(s.begonnen) || !s.runde || (s.runden && s.runde > s.runden)) return false;

  const z = s.zuletzt, davor = { ...s.brett };
  if (z !== null) {
    if (!istObjekt(z) || !s.spieler[z.wer] || !Array.isArray(z.felder) || !z.felder.length || !z.felder.every(f => typeof f === "string" && Object.hasOwn(s.brett, f))) return false;
    for (const feld of z.felder) delete davor[feld];
    const { gueltig, punkte, woerter, extra } = pruefeEntwurf(davor, z.felder.map(feld => ({ feld, ...s.brett[feld] })));
    if (!gueltig || !gleich([punkte, nurWorte(woerter), extra], [z.punkte, z.woerter, z.extra])) return false;
  }
  if (["legen", "pruefen"].includes(s.phase)) return s.ergebnis === null && s.abgaben.length === anzahl && s.abgaben.every(a => abgabePasst(s, a)) && (s.phase === "legen" || stimmenPassen(s));
  const e = s.ergebnis;
  return istObjekt(e) && Array.isArray(e.bank) && e.bank.length <= BAENKCHEN && e.bank.every(nr => steinInfo(nr)) && Array.isArray(e.abgaben) && e.abgaben.length === anzahl
    && e.abgaben.every(a => abgabePasst({ bank: e.bank, brett: davor }, a)) && (bestesVon(e.abgaben) ?? null) === (z?.wer ?? null);
}

// null: Das ist keine.
export const lesen = s => { try { return passt(s) ? s : null; } catch { return null; } };
