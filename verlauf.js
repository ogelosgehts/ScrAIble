// Aus dem Verlauf einer Partie jeden Zug nachbauen: das Brett davor, das Bänkchen davor, die gelegten Steine.
// Davon lebt die Nachlese. Fehlt etwas, etwa in einem alten Spielstand, gibt es lieber keine als eine halbe.
// Reine Funktionen, getestet in tests.js. Schreibweise wie in daten/aufgaben.js:
//   bank:   das Bänkchen vor dem Zug, "NENTEI_", "_" ist der Joker
//   gelegt: ["I7E", "I8n"], ein Kleinbuchstabe ist ein Joker. Leer beim Tauschen und Passen
//   brett:  15 Zeilen, "." ist leer

import { ANZAHL_STEINE, BAENKCHEN, STRAFE_ANZWEIFELN, PERSONEN_BIS, steinInfo, istJoker, feldPos } from "./regeln.js";

export const LEER = Array(15).fill(".".repeat(15));

export function brettDanach(zeilen, gelegt) {
  const neu = zeilen.map(zeile => [...zeile]);
  for (const g of gelegt) { const { x, y } = feldPos(g.slice(0, -1)); neu[y][x] = g.at(-1); }
  return neu.map(zeile => zeile.join(""));
}

const zeichenVon = ({ stein, buchstabe }) => istJoker(stein) ? buchstabe.toLowerCase() : buchstabe;
export const bankText = steine => steine.map(nr => steinInfo(nr).buchstabe).join("");
export const gelegtText = entwurf => entwurf.map(e => e.feld + zeichenVon(e));

// Das Wort, um das es bei einem Zug ging, samt dem, was schon lag: "LöWE", ein Kleinbuchstabe ist ein Joker.
// Ein einzelner Stein gehört oft zu zwei Wörtern, dann zählt wie in zugliste() das längere.
export function hauptwort({ brett, gelegt }) {
  if (!gelegt.length) return "";
  const danach = brettDanach(brett, gelegt), orte = gelegt.map(g => feldPos(g.slice(0, -1))), da = (x, y) => (danach[y]?.[x] ?? ".") !== ".";
  const lesen = (dx, dy) => {
    let { x, y } = orte[0], wort = "";
    while (da(x - dx, y - dy)) { x -= dx; y -= dy; }
    for (; da(x, y); x += dx, y += dy) wort += danach[y][x];
    return wort;
  };
  const quer = lesen(1, 0), hoch = lesen(0, 1);
  return (orte.length === 1 ? quer.length >= hoch.length : orte.every(o => o.y === orte[0].y)) ? quer : hoch;
}

const istZahl = Number.isInteger;
const ZUEGE = ["gelegt", "getauscht", "gepasst"];

// Sind die Steine auf dem Bänkchen, die gelegt wurden?
export function reichtAus(bank, gelegt) {
  const da = [...bank];
  return gelegt.every(g => {
    const b = g.at(-1), i = da.indexOf(b === b.toUpperCase() ? b : "_");
    return i >= 0 && da.splice(i, 1);
  });
}

// Was eine Überraschung vom Otter gebracht hat. Es steckt schon in den Punkten.
export const bonusPasst = z => z.bonus === undefined || istZahl(z.bonus) && z.bonus > 0 && z.bonus <= 20;

// Prüft einen Eintrag von außen. Beide Felder sind freiwillig, aber wenn sie da sind, müssen sie stimmen.
export function eintragPasst(z) {
  if (typeof z !== "object" || z === null || Array.isArray(z) || !bonusPasst(z)) return false;
  if (z.bank === undefined && z.gelegt === undefined) return true;
  return typeof z.bank === "string" && /^[A-ZÄÖÜ_]{1,7}$/.test(z.bank)
    && Array.isArray(z.gelegt) && z.gelegt.every(g => typeof g === "string" && /^[A-O]([1-9]|1[0-5])[A-ZÄÖÜa-zäöü]$/.test(g))
    && new Set(z.gelegt.map(g => g.slice(0, -1))).size === z.gelegt.length
    && (z.gelegt.length > 0) === (z.art === "gelegt") && reichtAus(z.bank, z.gelegt);
}

// Liefert je Zug { nr, wer, art, punkte, bank, gelegt, brett, beutel, stand } oder null, wenn der Verlauf Lücken hat.
// nr zählt ab 0. art: gelegt, getauscht, gepasst oder abgelehnt. Ein abgelehntes Wort zählt 0 und liegt danach nicht mehr da,
// gelegt sagt noch, wo es lag. beutel: so viele Steine waren vor dem Zug noch drin.
// stand: Punkte von allen danach, samt Strafe fürs Anzweifeln dieses Zugs, ohne die Abrechnung am Ende.
// personen: so viele saßen am Anfang am Tisch.
export function zuegeAus(verlauf, personen = 2) {
  const zuege = [], voll = Array(personen).fill(BAENKCHEN), raus = new Set();
  let brett = LEER, beutel = ANZAHL_STEINE - personen * BAENKCHEN, stand = voll.map(() => 0), ausgelassen = false;
  const danach = wer => { let i = wer; do i = (i + 1) % personen; while (raus.has(i) && i !== wer); return i; };
  const auffuellen = wer => { const n = Math.min(beutel, BAENKCHEN - voll[wer]); voll[wer] += n; beutel -= n; };
  if (!Array.isArray(verlauf) || !verlauf.every(eintragPasst)) return null;

  for (const z of verlauf) {
    const letzter = zuege.at(-1), { wer } = z;
    if (!istZahl(wer) || wer < 0 || wer >= personen || raus.has(wer)) return null;
    if (z.art === "ausgestiegen") {
      raus.add(wer);
      beutel += voll[wer];
      voll[wer] = 0;
      ausgelassen = true; // war die Person gerade dran, fehlt ihre Zugnummer
      continue;
    }
    if (z.art === "zuUnrechtAngezweifelt") {
      if (letzter?.art !== "gelegt" || wer === letzter.wer || !istZahl(z.strafe)) return null;
      stand = letzter.stand = stand.map((p, i) => i === wer ? p - z.strafe : p);
      continue;
    }
    if (z.art === "abgelehnt") {
      if (letzter?.art !== "gelegt" || wer !== letzter.wer) return null;
      stand = letzter.stand = stand.map((p, i) => i === wer ? p - letzter.punkte : p);
      Object.assign(letzter, { art: "abgelehnt", punkte: 0, ...letzter.bonus ? { bonus: 0 } : {} });
      brett = letzter.brett;
      beutel += letzter.gelegt.length;
      auffuellen(wer);
      continue;
    }
    if (!ZUEGE.includes(z.art) || z.bank === undefined || !istZahl(z.zugNr) || !istZahl(z.punkte)) return null;
    // Es geht reihum, und die Zugnummern haben keine Lücke. Nur nach einem Streit ums letzte Wort springt sie, oder wenn jemand aussteigt.
    const nrDavor = letzter?.zugNr ?? 0, darfSpringen = ausgelassen || letzter?.art === "abgelehnt";
    if (letzter && wer !== danach(letzter.wer)) return null;
    if (z.zugNr !== nrDavor + 1 && !(darfSpringen && z.zugNr > nrDavor)) return null;
    ausgelassen = false;
    if (z.bank.length !== voll[wer]) return null;
    if (z.gelegt.some(g => { const { x, y } = feldPos(g.slice(0, -1)); return brett[y][x] !== "."; })) return null;
    stand = stand.map((p, i) => i === wer ? p + z.punkte : p);
    zuege.push({ nr: zuege.length, zugNr: z.zugNr, wer, art: z.art, punkte: z.punkte, bank: z.bank, gelegt: z.gelegt, brett, beutel, stand, ...z.art === "getauscht" ? { anzahl: istZahl(z.anzahl) ? z.anzahl : 0 } : {}, ...z.bonus ? { bonus: z.bonus } : {} });
    if (z.art !== "gelegt") continue;
    brett = brettDanach(brett, z.gelegt);
    voll[wer] -= z.gelegt.length;
    auffuellen(wer);
  }
  return zuege;
}

// ---------- Eine beendete Partie zum Aufheben ----------

const MITNEHMEN = ["zugNr", "wer", "art", "punkte", "bonus", "anzahl", "strafe", "bank", "gelegt"];

// Was von einer Partie bleibt: { namen, verlauf, abrechnung }, dazu aufgegeben: der Platz, wenn jemand aufgegeben hat. null, solange sie läuft oder wenn im Verlauf etwas fehlt.
// Ob das letzte Wort noch angezweifelt werden kann, muss vorher geklärt sein: Die Nachlese verrät, ob es gilt.
export function partieAus(stand) {
  if (stand.phase !== "ende" || stand.spieler.length < 2 || !stand.abrechnung) return null;
  const aufgegeben = stand.spieler.findIndex(p => p.aufgegeben);
  const partie = {
    namen: stand.spieler.map(p => p.name), abrechnung: [...stand.abrechnung], ...aufgegeben < 0 ? {} : { aufgegeben },
    verlauf: stand.verlauf.map(z => Object.fromEntries(MITNEHMEN.filter(feld => z?.[feld] !== undefined).map(feld => [feld, z[feld]])))
  };
  const zuege = partieLesen(partie);
  if (!zuege) return null;
  const brett = zuege.reduce((b, z) => z.art === "gelegt" ? brettDanach(b, z.gelegt) : b, LEER);
  const jetzt = brettDanach(LEER, Object.entries(stand.brett).map(([feld, f]) => feld + zeichenVon(f)));
  const passt = brett.join() === jetzt.join() && stand.spieler.every((p, i) => p.punkte === endstandVon(zuege, partie.abrechnung)[i]);
  return passt ? partie : null;
}

// Nachricht vom iPad an die Handys. Sie enthält alle Bänkchen, deshalb gibt es sie erst nach dem Ende und erst, wenn das letzte
// Wort angenommen ist. Vorher null. Während der Partie kennt jedes Handy nur die eigenen Steine, siehe fuerSmartphone() in partie.js.
export function nachleseFuerHandy(stand) {
  const partie = stand.offen ? null : partieAus(stand);
  return partie && { typ: "nachlese", partie };
}

// Was nach dieser Änderung aufgehoben werden soll oder null. Steht das letzte Wort noch zur Debatte, ist die Partie nicht
// entschieden. Mit der nächsten Partie ist es dann angenommen.
export function aufzuheben(vorher, jetzt) {
  if (jetzt.phase === "ende") return jetzt.offen ? null : partieAus(jetzt);
  // Kürzer wird der Verlauf auch, wenn jemand das letzte Wort zurücknimmt. Dann geht dieselbe Partie weiter.
  const zurueck = (jetzt.zurueck?.anzahl ?? 0) > (vorher?.zurueck?.anzahl ?? 0);
  // Übers Internet: Während hier niemand hinsah, ging die Partie zu Ende, und jemand hat schon die Revanche gestartet.
  if (vorher && !["lobby", "ende"].includes(vorher.phase) && jetzt.vorige && JSON.stringify(jetzt.vorige) !== JSON.stringify(vorher.vorige)) return jetzt.vorige;
  const neue = jetzt.phase === "lobby" || (!zurueck && jetzt.verlauf.length < (vorher?.verlauf.length ?? 0));
  return neue && vorher?.phase === "ende" && vorher.offen ? partieAus(vorher) : null;
}

export const endstandVon = (zuege, abrechnung) => abrechnung.map((n, i) => n + (zuege.at(-1)?.stand[i] ?? 0));

// Wer mittendrin ausgestiegen ist, als Liste von Plätzen
export const ausgestiegen = verlauf => verlauf.filter(z => z.art === "ausgestiegen").map(z => z.wer);

// Liefert die Züge einer aufgehobenen oder empfangenen Partie oder null. Ohne ein einziges Wort gibt es nichts nachzulesen.
export function partieLesen(partie) {
  const { namen, abrechnung, verlauf } = partie ?? {};
  if (!Array.isArray(namen) || namen.length < 2 || namen.length > PERSONEN_BIS || !namen.every(n => typeof n === "string" && n && [...n].length <= 16)) return null;
  if (!Array.isArray(abrechnung) || abrechnung.length !== namen.length || !abrechnung.every(istZahl)) return null;
  const zuege = zuegeAus(verlauf, namen.length);
  return zuege?.some(z => z.art === "gelegt") ? zuege : null;
}

// Die Züge, zu Runden gebündelt. Eine neue beginnt, sobald jemand zum zweiten Mal dran ist.
export function rundenVon(zuege) {
  const runden = [];
  for (const z of zuege) {
    if (!runden.length || runden.at(-1).some(x => x.wer === z.wer)) runden.push([]);
    runden.at(-1).push(z);
  }
  return runden;
}

// Zu zweit der Vorsprung nach jeder Runde: [0, 5, -8, …], der letzte Wert nach der Abrechnung. Über null liegt Person 0 vorn.
// Nach jedem einzelnen Zug gemessen, zackt er nur hin und her. Strafen und Abzüge sind drin, am Ende kommt der Zettel heraus.
export function vorsprung(zuege, abrechnung) {
  const vorn = ([a, b]) => a - b;
  return [0, ...rundenVon(zuege).map(r => vorn(r.at(-1).stand)), vorn(endstandVon(zuege, abrechnung))];
}

// Dieselbe Kurve in einem Satz, zum Vorlesen
export function vorsprungSatz(namen, werte) {
  const ende = werte.at(-1), punkte = n => `${n} ${n === 1 ? "Punkt" : "Punkten"}`, seite = d => d > 0 ? 0 : 1;
  const vorn = werte.map((d, runde) => ({ wer: seite(d), runde, d })).filter(v => v.d), wechsel = vorn.filter((v, i) => i && v.wer !== vorn[i - 1].wer).length;
  const schluss = ende ? `${namen[seite(ende)]} mit ${punkte(Math.abs(ende))}` : "gleich viele Punkte";
  if (!vorn.length) return "Ihr wart die ganze Partie gleichauf.";
  if (ende && !wechsel) return `${namen[seite(ende)]} lag die ganze Partie vorn, am Ende mit ${punkte(Math.abs(ende))}.`;
  if (wechsel > 1) return `Die Führung hat ${wechsel}-mal gewechselt, am Ende ${ende ? `liegt ${schluss} vorn` : schluss}.`;
  const letzte = (ende ? vorn.filter(v => v.wer !== seite(ende)) : vorn).at(-1), abrechnung = letzte.runde === werte.length - 2;
  return `${namen[letzte.wer]} lag ${abrechnung ? "bis zur Abrechnung" : `bis Runde ${letzte.runde}`} vorn, am Ende ${schluss}.`;
}

// ---------- Partien mit QR-Codes ----------

// Im Code steckt kein Verlauf, deshalb schreibt jedes Handy selbst mit. alt: der eigene Stand vor dem Code oder null.
// neu: der Stand aus dem Code. von: wer ihn gezeigt hat. urteil: über das eigene Wort davor.
export function verlaufNachCode(alt, { stand: neu, von, urteil }) {
  const verlauf = [...alt?.verlauf ?? []], z = neu.letzterZug, wort = verlauf.findLast(e => e.art === "gelegt");
  if (urteil === "gilt") verlauf.push({ zugNr: alt?.zugNr ?? 1, wer: von, art: "zuUnrechtAngezweifelt", strafe: neu.einstellungen.strafeAnzweifeln ? STRAFE_ANZWEIFELN : 0 });
  if (urteil === "giltNicht") verlauf.push({ zugNr: alt?.zugNr ?? 1, wer: 1 - von, art: "abgelehnt", punkte: 0, woerter: wort?.woerter ?? [] });
  if (z?.wer !== von || !ZUEGE.includes(z.art)) return verlauf;

  const gelegt = z.art === "gelegt" ? gelegtText(z.felder.map(feld => ({ feld, ...neu.brett[feld] }))) : [];
  const bank = alt ? bankText(alt.spieler[von].steine) : ersteBank(neu.spieler[von].steine, z.art, gelegt);
  return [...verlauf, { zugNr: neu.phase === "ende" ? neu.zugNr : neu.zugNr - 1, ...z, strafe: 0, ...bank === null ? {} : { bank, gelegt } }];
}

// Der erste Code wurde übersprungen, im zweiten steckt schon ein Zug. Beim Nachziehen kommen neue Steine immer hinten an,
// deshalb lässt sich das Bänkchen davor trotzdem nennen. Nur nach einem Tausch nicht: Was weg ist, weiß dann niemand.
function ersteBank(steine, art, gelegt) {
  if (art === "getauscht") return null;
  const blieb = bankText(steine.slice(0, steine.length - gelegt.length));
  return blieb + gelegt.map(g => g.at(-1) === g.at(-1).toUpperCase() ? g.at(-1) : "_").join("");
}
