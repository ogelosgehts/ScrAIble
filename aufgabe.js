// Turnierzüge auswerten: Stellung aufbauen, einen Zug mit dem besten vergleichen. Reine Funktionen, getestet in tests.js.
// Gelegte Steine stehen überall als Feld und Buchstabe, zum Beispiel "H1D". Ein Kleinbuchstabe ist ein Joker.

import { alleSteine, steinInfo, feldName, feldPos, pruefeEntwurf } from "./regeln.js";

export const THEMEN = {
  mauer: ["Nebeneinander", "Zwei Wörter liegen Seite an Seite, dazwischen lauter Zweier."],
  doppelt: ["Teurer Stein zählt zweimal", "Y, Q, X, J oder Ö auf einem Prämienfeld, in zwei Richtungen."],
  rest: ["Weniger ist mehr", "Der teuerste Zug ist nicht der beste. Oft geht es um den Joker."],
  vorn: ["Davor und dahinter", "Ein liegendes Wort wächst und wird noch einmal bezahlt."],
  endspiel: ["Endspiel", "Der Beutel ist leer, du kennst die Steine gegenüber."],
  alle: ["Alle sieben", "Nur mit Wörtern, die man kennt."]
};

const istJoker = b => b === "_" || b !== b.toUpperCase();
const NUMMERN = new Map(alleSteine().map(nr => [steinInfo(nr).buchstabe, nr]));
export const steinNummer = b => NUMMERN.get(istJoker(b) ? "_" : b);

// Das Brett, wie regeln.js es erwartet
export const brettVon = zeilen => Object.fromEntries(zeilen.flatMap((zeile, y) => [...zeile].flatMap((b, x) =>
  b === "." ? [] : [[feldName(x, y), { stein: steinNummer(b), buchstabe: b.toUpperCase() }]])));

export const entwurfVon = gelegt => gelegt.map(g => ({ feld: g.slice(0, -1), stein: steinNummer(g.at(-1)), buchstabe: g.at(-1).toUpperCase() }));
export const pruefen = (m, gelegt) => pruefeEntwurf(brettVon(m.brett), entwurfVon(gelegt));

// Gleiche Buchstaben auf gleichen Feldern. Welcher davon der Joker ist, bleibt außen vor.
export const schluessel = gelegt => gelegt.map(g => g.toUpperCase()).sort().join();

export function rest(bank, gelegt) {
  const uebrig = [...bank];
  for (const g of gelegt) uebrig.splice(uebrig.indexOf(istJoker(g.at(-1)) ? "_" : g.at(-1)), 1);
  return uebrig;
}

// So viel ändert ein behaltener Stein am nächsten eigenen Zug, verglichen mit einem durchschnittlichen.
// Gerechnet aus 6.000 Partien Rechner gegen Rechner. Eine Faustregel, mehr nicht.
const RESTWERT = { _: 16.9, Y: 4.6, E: 2.5, "Ö": 1.5, S: 1.1, R: 0.9, T: 0.8, K: 0.8, N: 0.4, U: -2, D: -2.5, C: -3.3, Z: -3.4, V: -3.4, "Ü": -4, J: -4, W: -4.9 };
const DOPPELT = -4.7;
export function restwert(steine) {
  const doppelte = steine.filter((b, i) => b !== "_" && steine.indexOf(b) !== i).length;
  return steine.reduce((summe, b) => summe + (RESTWERT[b] ?? 0), 0) + DOPPELT * doppelte;
}

// Endstand der Partie nach diesem Zug, aus eigener Sicht. null: Der Zug wurde nicht durchgerechnet.
export function endstand(m, gelegt) {
  const wert = m.werte?.[schluessel(gelegt)];
  return wert === undefined ? null : wert - m.rueckstand;
}

// Vergleicht nicht nur, ob es derselbe Zug ist, sondern wie viel fehlt.
// genau: derselbe Zug. gut: zählt als gelöst.
export function urteil(m, gelegt) {
  const loesung = m.ent.split(","), { punkte } = pruefen(m, gelegt), behalten = rest(m.bank, gelegt);
  const gleich = (a, b) => schluessel(a) === schluessel(b);
  if (gleich(gelegt, loesung) && punkte === m.p && behalten.sort().join() === rest(m.bank, loesung).sort().join()) {
    return { genau: true, gut: true, kopf: "Gefunden" };
  }
  const nein = kopf => ({ genau: false, gut: false, kopf }), ja = kopf => ({ genau: false, gut: true, kopf });
  if (m.th === "endspiel") {
    const ende = endstand(m, gelegt);
    if (ende === null) return nein("Nicht durchgerechnet");
    return ende > 0 ? ja("Gewinnt auch") : nein(ende ? "Das reicht nicht" : "Nur unentschieden");
  }
  if (m.gier) {
    if (punkte + restwert(behalten) >= m.p + restwert(rest(m.bank, loesung)) - 3) return ja("Fast genauso gut");
    if (gleich(gelegt, m.gier.ent.split(","))) return nein("Der teuerste, nicht der beste");
    if (punkte >= m.p) return nein("Viele Punkte, schwacher Rest");
  } else if (punkte >= 0.85 * m.p) return ja("Fast genauso gut");
  return nein(punkte >= 0.55 * m.p ? "Solide, da lag mehr" : "Da lag viel mehr");
}

// Der wievielte unter allen Zügen, wenn nur die Punkte zählen. zuege: Liste aus zugliste()
export const platzUnter = (zuege, punkte) => new Set(zuege.filter(z => z.punkte > punkte).map(z => schluessel(z.gelegt))).size + 1;

// Die Wörter, die durch ein Feld laufen, erst quer, dann senkrecht. steine: Feld → Buchstabe
export function woerterDurch(steine, feld) {
  const { x, y } = feldPos(feld), an = (x, y) => x >= 0 && y >= 0 && x < 15 && y < 15 ? steine.get(feldName(x, y)) : undefined;
  return [[1, 0], [0, 1]].flatMap(([dx, dy]) => {
    let von = 0, bis = 0;
    while (an(x + dx * (von - 1), y + dy * (von - 1))) von--;
    while (an(x + dx * (bis + 1), y + dy * (bis + 1))) bis++;
    if (von === bis || !an(x, y)) return [];
    const wort = Array.from({ length: bis - von + 1 }, (_, i) => an(x + dx * (von + i), y + dy * (von + i))).join("").toUpperCase();
    return [{ wort, x: x + dx * von, y: y + dy * von, bisX: x + dx * bis, bisY: y + dy * bis }];
  });
}

// Die Gegend um die Lösung als Rechteck, je Seite ein Feld Luft
export function gegend(m) {
  const orte = m.ent.split(",").map(g => feldPos(g.slice(0, -1))), xs = orte.map(o => o.x), ys = orte.map(o => o.y);
  return { x: Math.max(0, Math.min(...xs) - 1), y: Math.max(0, Math.min(...ys) - 1), bisX: Math.min(14, Math.max(...xs) + 1), bisY: Math.min(14, Math.max(...ys) + 1) };
}
