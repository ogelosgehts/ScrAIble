// Turnierzüge auswerten: Stellung aufbauen, einen Zug mit dem besten vergleichen. Reine Funktionen, getestet in tests.js.
// Gelegte Steine stehen überall als Feld und Buchstabe, zum Beispiel "H1D". Ein Kleinbuchstabe ist ein Joker.

import { alleSteine, steinInfo, feldName, feldPos, pruefeEntwurf, punkteText } from "./regeln.js";

// Name, was dahintersteckt, und ein Denkanstoß als Tipp. Der Denkanstoß darf kein Lösungswort enthalten.
export const THEMEN = {
  mauer: ["Nebeneinander", "Zwei Wörter liegen Seite an Seite, dazwischen lauter Zweier.", "Passt ein Wort direkt neben ein anderes, statt es zu kreuzen?"],
  doppelt: ["Teurer Stein zählt zweimal", "Y, Q, X, J oder Ö auf einem Prämienfeld, in zwei Richtungen.", "Wo zählt dein teuerster Stein in zwei Richtungen?"],
  rest: ["Weniger ist mehr", "Der teuerste Zug ist nicht der beste. Oft geht es um den Joker.", "Welche Steine willst du behalten?"],
  vorn: ["Davor und dahinter", "Ein liegendes Wort wächst und wird noch einmal bezahlt.", "Welches Wort auf dem Brett lässt sich verlängern?"],
  endspiel: ["Endspiel", "Der Beutel ist leer, du kennst die Steine gegenüber.", "Was legt gegenüber als Nächstes?"],
  alle: ["Alle sieben", "Nur mit Wörtern, die man kennt.", "Alle sieben Steine gehen weg."]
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
// genau: derselbe Zug. gut: zählt als gelöst. kopf: Überschrift der Auflösung, deshalb in der Vergangenheit.
// besser: nur mit einem Wort, das unserer Liste fehlt, sonst wäre es ja die Lösung.
// art: genau, besser, fast, gewinnt, remis, verliert, offen (nicht durchgerechnet), teuerster, rest (viele Punkte, schwacher Rest), mehr, vielMehr
export function urteil(m, gelegt) {
  const loesung = m.ent.split(","), { punkte } = pruefen(m, gelegt), behalten = rest(m.bank, gelegt);
  const gleich = (a, b) => schluessel(a) === schluessel(b);
  if (gleich(gelegt, loesung) && punkte === m.p && behalten.sort().join() === rest(m.bank, loesung).sort().join()) {
    return { art: "genau", genau: true, gut: true, kopf: "Gefunden" };
  }
  const nein = (art, kopf) => ({ art, genau: false, gut: false, kopf }), ja = (art, kopf) => ({ art, genau: false, gut: true, kopf });
  if (m.th === "endspiel") {
    const ende = endstand(m, gelegt);
    if (ende === null) return nein("offen", "Nicht durchgerechnet");
    return ende > 0 ? ja("gewinnt", "Gewinnt auch") : ende ? nein("verliert", "Das reicht nicht") : nein("remis", "Nur unentschieden");
  }
  const vorsprung = punkte - m.p + (m.gier ? restwert(behalten) - restwert(rest(m.bank, loesung)) : 0);
  if (vorsprung > 0.05) return ja("besser", "Besser als unsere Lösung"); // etwas Luft, Kommazahlen runden
  if (m.gier) {
    if (vorsprung >= -3) return ja("fast", "Fast genauso gut");
    if (punkte >= m.max) return nein("teuerster", "Der teuerste, nicht der beste");
    if (punkte >= m.p) return nein("rest", "Viele Punkte, schwacher Rest");
  } else if (punkte >= 0.85 * m.p) return ja("fast", "Fast genauso gut");
  return punkte >= 0.55 * m.p ? nein("mehr", "Solide, da lag mehr") : nein("vielMehr", "Da lag viel mehr");
}

// Wie nah ein Zug an der Lösung liegt, ohne sie zu verraten. Beim Endspiel führt das nur in die Irre.
function naehe(m, gelegt) {
  if (m.th === "endspiel") return null;
  const loesung = m.ent.split(","), hauptwort = zug => pruefen(m, zug).woerter[0].wort, felder = new Set(gelegt.map(g => g.slice(0, -1)));
  if (schluessel(gelegt) === schluessel(loesung)) return "Wort und Stelle stimmen, nur der Joker nicht.";
  if (hauptwort(gelegt) === hauptwort(loesung)) return "Das Wort stimmt, die Stelle noch nicht.";
  return loesung.filter(g => felder.has(g.slice(0, -1))).length * 2 >= loesung.length ? "Die Stelle stimmt schon." : null;
}

// Was nach dem Legen dasteht, solange man noch weitersuchen kann. platz: aus platzUnter()
export function rueckmeldung(m, gelegt, platz) {
  const { art, gut } = urteil(m, gelegt), { punkte, woerter } = pruefen(m, gelegt), ende = endstand(m, gelegt);
  const zug = `${woerter[0].wort}: ${punkteText(punkte)}`, mitPlatz = `${zug}. ${platz === 1 ? "Mehr bringt keiner." : platz === 2 ? "Ein Zug bringt mehr." : `${platz - 1} Züge bringen mehr.`}`;
  const [kopf, ...saetze] = {
    genau: ["Gefunden", mitPlatz],
    besser: ["Besser als unsere Lösung", `${zug}. ${m.gier ? "Samt dem Rest auf dem Bänkchen ist das mehr" : `Das sind ${punkte - m.p} mehr`} als bei uns. Gilt als gelöst.`],
    fast: ["Fast genauso gut", `${mitPlatz} Gilt als gelöst.`],
    gewinnt: ["Damit gewinnst du", `${zug}. Gilt als gelöst, aber es geht noch besser.`],
    remis: ["Das reicht nicht", `${zug}. Damit endet es unentschieden.`],
    verliert: ["Das reicht nicht", `${zug}. Damit verlierst du um ${punkteText(-ende)}.`],
    offen: ["Ende offen", `${zug}. Diesen Zug haben wir nicht durchgerechnet.`],
    teuerster: ["Mehr Punkte bringt kein Zug", `${zug}. Trotzdem gibt es einen besseren.`],
    rest: ["Es gibt einen besseren", `${mitPlatz} Viele Punkte, aber ein schwacher Rest.`],
    mehr: ["Da liegt mehr", mitPlatz],
    vielMehr: ["Da liegt viel mehr", mitPlatz]
  }[art];
  return { art, gut, kopf, satz: [...saetze, art !== "genau" && art !== "besser" && naehe(m, gelegt)].filter(Boolean).join(" ") };
}

// Die Frage unter der Lösung, bevor die Begründung kommt
export function warumFrage(m) {
  const teurer = m.gier ?? m.teuer;
  return teurer ? `${teurer.wort.toUpperCase()} bringt ${punkteText(teurer.p - m.p)} mehr. Warum ist ${m.wort.toUpperCase()} trotzdem besser?` : "Was macht diesen Zug so gut?";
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
