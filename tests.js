// Testfälle aus dem PID. Im Browser: tests.html öffnen. Auf der Kommandozeile: node tests.js
// Nur einzelne Gruppen: node tests.js Offline Codes. Alle anderen: node tests.js --ohne Offline Codes

import * as r from "./regeln.js";
import * as p from "./partie.js";
import { steinwelt, neuerStein } from "./physik.js";
import { tischwelt, freierStein, festes, beruehrung, KANTE } from "./tischphysik.js";
import { entpacken, hat, alleWoerter, zugliste } from "./zuggenerator.js";
import { wortschatzPacken, wortschatzLesen } from "./wortschatz.js";
import { DAZU, NAMEN, WEG, niemals } from "./daten/ausnahmen.js";
import { AUFGABEN } from "./daten/aufgaben.js";
import { BEDEUTUNGEN } from "./daten/bedeutungen.js";
import { ZWEIER, UNGEWOHNT, GRUPPEN, TAFEL, FALSCHE, gilt } from "./daten/zweier.js";
import { DREIER, TEUER, GELAEUFIG, TAFEL_TEUER, FALSCHE_DREIER, gilt as giltKurz, wert, sinn, auskunft as auskunftKurz } from "./daten/dreier.js";
import { THEMEN, brettVon, entwurfVon, pruefen, rest, schluessel, urteil, rueckmeldung, warumFrage, endstand, platzUnter, woerterDurch } from "./aufgabe.js";
import { WOERTER, MUSTER, mauerAufgabe, luecke, stapel, stapelMitFalschen, wegAufgabe, wegMit, mehrAufgabe, passt, zweierIn } from "./kurzaufgaben.js";
import { standText, standLesen, zugDesTages, zugVorEinerWoche, teilText, bildText } from "./uebstand.js";
import * as packen from "./packen.js";
import * as offline from "./offline.js";
import * as entwurf from "./entwurf.js";
import * as post from "./post.js";
import * as runde from "./runde.js";
import * as lese from "./rundenlese.js";
import * as teamregeln from "./teams.js";
import * as t from "./tipps.js";
import * as rufe from "./rufe.js";
import { einladungLesen } from "./verbindung.js";
import * as v from "./verlauf.js";
import { blickwinkel, vorwissen, stationen, punktestaende, rueckstaende, rennenSatz } from "./rechnen.js";
import { LIEBLINGE } from "./daten/lieblinge.js";
import { WITZE } from "./daten/witze.js";
import { FAKTEN, naechsterFakt } from "./daten/fakten.js";
import * as garderobe from "./garderobe.js";
import { MOMENTE, sagen, momentVon, mitnehmen, schlusssatz } from "./otterbot.js";
import { GEPRUEFT } from "./werkzeug/geprueft.js";
import { OHNE_LUECKE } from "./werkzeug/lueckenbuch.js";
import { vermutungen, gefahren, ueberholt, stellungsAbdruck, lueckenLesen } from "./werkzeug/luecken.js";
import { woerterDerApp, falscheDerApp, bedeutungenDerApp, abdruck, buchLesen, klingtNachName, WORTDATEIEN } from "./werkzeug/woerter.js";
import { ZUEGE as ENTWURF } from "./entwuerfe/nachlese/beispiel.js";

const faelle = [];
const test = (gruppe, name, tun) => faelle.push({ gruppe, name, tun });
const gleich = (ist, soll, was = "") => {
  const [a, b] = [JSON.stringify(ist), JSON.stringify(soll)];
  if (a !== b) throw new Error(`${was} erwartet ${b}, ist ${a}`.trim());
};

// ---------- Hilfen ----------

// Vergibt echte Steinnummern, jede höchstens einmal. "?x" steht für einen Joker als x.
function steinkasten() {
  const frei = new Set(r.alleSteine());
  return buchstabe => {
    const nr = [...frei].find(n => r.steinInfo(n).buchstabe === buchstabe);
    if (!nr) throw new Error(`Kein Stein ${buchstabe} mehr frei`);
    frei.delete(nr);
    return nr;
  };
}

// lege("WARTEN", "D8", "w") → Entwurf. Kleinbuchstaben sind Joker, belegte Felder werden übersprungen.
function legen(nimm, brett, wort, feld, richtung) {
  let { x, y } = r.feldPos(feld);
  const entwurf = [];
  for (const zeichen of wort) {
    const name = r.feldName(x, y);
    if (!brett[name]) {
      const gross = zeichen.toUpperCase();
      entwurf.push({ stein: nimm(zeichen === gross ? gross : "_"), feld: name, buchstabe: gross });
    }
    if (richtung === "w") x++; else y++;
  }
  return entwurf;
}

function lage(...liegend) {
  const nimm = steinkasten(), brett = {};
  for (const [wort, feld, richtung] of liegend) {
    for (const e of legen(nimm, brett, wort, feld, richtung)) brett[e.feld] = { stein: e.stein, buchstabe: e.buchstabe };
  }
  return { nimm, brett };
}

// Partie mit festgelegten Bänkchen. beutel: gewünschte Anzahl, der Rest landet auf dem Brett.
const NAMENSLISTE = ["Anna", "Ben", "Cem", "Dora", "Emil", "Fee"], GERAETE = ["a", "b", "c", "d", "e", "f"];
function partie({ personen = 2, steine = [], beutel = null, amZug = 0, brett } = {}) {
  let s = p.neuerStand({ raum: "test", vermittlerToken: "test" });
  for (let i = 0; i < personen; i++) s = p.ausfuehren(s, { typ: "beitreten", wer: "ipad", geraet: GERAETE[i], name: NAMENSLISTE[i] }).stand;
  s = p.ausfuehren(s, { typ: "starten", wer: "ipad" }).stand;
  s.amZug = amZug;
  const nimm = steinkasten();
  const fest = (brett ?? []).map(([zeichen, feld]) => [feld, nimm(zeichen)]);
  const baenke = steine.map(b => b && [...b].map(z => nimm(z)));
  const vergeben = new Set([...fest.map(f => f[1]), ...baenke.flatMap(b => b ?? [])]);
  const rest = r.mischen(r.alleSteine().filter(n => !vergeben.has(n)));
  s.spieler.forEach((sp, i) => { sp.steine = baenke[i] ?? rest.splice(0, 7); });
  s.brett = Object.fromEntries(fest.map(([feld, stein]) => [feld, { stein, buchstabe: r.steinInfo(stein).buchstabe }]));
  s.beutel = beutel === null ? rest.splice(0) : rest.splice(0, beutel);
  for (let y = 14; y >= 0 && rest.length; y--) {
    for (let x = 14; x >= 0 && rest.length; x--) {
      const feld = r.feldName(x, y);
      if (s.brett[feld]) continue;
      const stein = rest.pop();
      s.brett[feld] = { stein, buchstabe: r.istJoker(stein) ? "E" : r.steinInfo(stein).buchstabe };
    }
  }
  if (!p.bestandStimmt(s)) throw new Error("Testaufbau falsch");
  return s;
}

const tu = (s, typ, wer, mehr = {}) => {
  const e = p.ausfuehren(s, { typ, wer, ...mehr });
  if (!e.ok) throw new Error(`${typ} abgelehnt: ${e.fehler}`);
  return e.stand;
};
const abgelehnt = (s, typ, wer, mehr = {}) => {
  const e = p.ausfuehren(s, { typ, wer, ...mehr });
  if (e.ok) throw new Error(`${typ} hätte abgelehnt werden müssen`);
  gleich(e.stand === s, true, "Stand unverändert:");
  return e.fehler;
};
// Legt ein Wort aus den Steinen der Person am Zug, wie über Variante A.
const lege = (s, wort, feld, richtung) => {
  let { x, y } = r.feldPos(feld);
  for (const z of wort) {
    const stein = s.spieler[s.amZug].steine.find(n => r.steinInfo(n).buchstabe === z);
    s = tu(s, "steinWaehlen", s.amZug, { stein });
    s = tu(s, "feldTippen", "ipad", { feld: r.feldName(x, y) });
    if (richtung === "w") x++; else y++;
  }
  return s;
};

// ---------- Steinsatz und Brett ----------

test("Steinsatz", "102 Steine, 2 Joker, 202 Punkte", () => {
  gleich(r.ANZAHL_STEINE, 102);
  gleich(r.wertVon(r.alleSteine()), 202);
  gleich(r.alleSteine().filter(r.istJoker), [1, 2]);
});
test("Steinsatz", "Nummern folgen der Reihenfolge: 3–17 E, 18–26 N", () => {
  gleich([3, 17, 18, 26, 27].map(n => r.steinInfo(n).buchstabe), ["E", "E", "N", "N", "S"]);
});
test("Brett", "61 Bonusfelder: 8 T, 17 D, 12 t, 24 d", () => {
  const zeichen = r.BRETT.join("");
  gleich(["T", "D", "t", "d"].map(z => zeichen.split(z).length - 1), [8, 17, 12, 24]);
});
test("Brett", "15 × 15 und in beide Richtungen symmetrisch", () => {
  gleich([r.BRETT.length, ...new Set(r.BRETT.map(z => z.length))], [15, 15]);
  gleich([...r.BRETT].reverse(), r.BRETT);
  gleich(r.BRETT.map(z => [...z].reverse().join("")), r.BRETT);
  gleich(r.BRETT.map((_, x) => r.BRETT.map(z => z[x]).join("")), r.BRETT);
});
test("Mischen", "Behält alle Steine und ist etwa gleichverteilt", () => {
  gleich(r.mischen(r.alleSteine()).sort((a, b) => a - b), r.alleSteine());
  const treffer = [0, 0, 0];
  for (let i = 0; i < 6000; i++) treffer[r.mischen([0, 1, 2]).indexOf(0)]++;
  if (treffer.some(t => t < 1800 || t > 2200)) throw new Error(`schief: ${treffer}`);
});

// ---------- Wertung ----------

test("Tisch", "Umlegen: Freies bleibt frei, Volles rückt auf oder tauscht", () => {
  const lage = text => [...text.replace(" ", "")].map(z => z === "." ? null : z);
  const faelle = [
    ["ABCDEFG .......", 0, 2, "BCADEFG ......."],  // volles Bänkchen rückt auf
    ["ABCDEFG .......", 2, 9, "AB.DEFG ..C...."],  // auf den Tisch, nichts rückt
    ["AB.DEFG ..C....", 0, 2, ".BADEFG ..C...."],  // in eine Lücke
    ["AB.DEFG ..C....", 9, 5, "ABDEFCG ......."], // zurück, die nächste Lücke schließt sich
    ["AB.DEFG ..C....", 0, 9, "CB.DEFG ..A...."],  // auf dem Tisch tauschen beide
    ["A...... BC.....", 7, 8, "A...... CB....."]
  ];
  for (const [vorher, von, nach, nachher] of faelle) gleich(r.umlegen(lage(vorher), von, nach), lage(nachher), vorher);
});

const wertung = (name, liegend, zug, punkte, woerter) => test("Wertung", name, () => {
  const { nimm, brett } = lage(...liegend);
  const e = r.pruefeEntwurf(brett, legen(nimm, brett, ...zug));
  gleich([e.gueltig, e.punkte], [true, punkte]);
  if (woerter) gleich(e.woerter.map(w => [w.wort, w.punkte]), woerter);
  // Die Einzelschritte der Animation müssen dieselbe Summe ergeben.
  for (const w of e.woerter) gleich(w.felder.reduce((s, f) => s + f.punkte, 0) * w.faktor, w.punkte, `${w.wort}:`);
  for (const w of e.woerter) gleich(w.felder.map(f => f.buchstabe).join(""), w.wort);
});
const nurWertung = (name, liegend, zug, punkte) => test("Wertung", `${name} (nur Wertung)`, () => {
  const { nimm, brett } = lage(...liegend);
  gleich(r.werteEntwurf(brett, legen(nimm, brett, ...zug)).punkte, punkte);
});

wertung("WARTEN ab D8 = 22", [], ["WARTEN", "D8", "w"], 22);
wertung("WARTEN ab D8, W als Joker = 10", [], ["wARTEN", "D8", "w"], 10);
wertung("SPIELEN ab B8, alle 7 Steine = 74", [], ["SPIELEN", "B8", "w"], 74);
wertung("HAUS ab H8 = 10", [], ["HAUS", "H8", "w"], 10);
wertung("ENTE senkrecht ab L8 an HAUS = 12", [["HAUS", "H8", "w"]], ["ENTE", "L8", "s"], 12, [["ENTE", 5], ["HAUSE", 7]]);
wertung("AB ab H9 unter HAUS = 17", [["HAUS", "H8", "w"]], ["AB", "H9", "w"], 17, [["AB", 7], ["HA", 3], ["AB", 7]]);
wertung("Nur M auf I9 = 14", [["DU", "H8", "w"], ["A", "H9", "w"]], ["M", "I9", "w"], 14, [["AM", 7], ["UM", 7]]);
nurWertung("ZEHN ab F6 = 13", [], ["ZEHN", "F6", "w"], 13);
nurWertung("ZEHN ab F6, Z als Joker = 4", [], ["zEHN", "F6", "w"], 4);
nurWertung("TOR ab A1 = 12", [], ["TOR", "A1", "w"], 12);
nurWertung("WARTEND ab E5, T liegt = 36", [["T", "H5", "w"]], ["WARTEND", "E5", "w"], 36);

// ---------- Platzierung ----------

const ungueltig = (name, liegend, felder, code, betrifft = []) => test("Platzierung", name, () => {
  const { nimm, brett } = lage(...liegend);
  const e = r.pruefeEntwurf(brett, felder.map(([z, feld]) => ({ stein: nimm(z), feld, buchstabe: z })));
  gleich([e.gueltig, e.code, e.punkte], [false, code, 0]);
  gleich(e.felder, betrifft, "Betroffene Felder:");
});
const HAUS = [["HAUS", "H8", "w"]];

ungueltig("HAUS ab A1: Mitte nicht bedeckt", [], [["H", "A1"], ["A", "B1"], ["U", "C1"], ["S", "D1"]], "mitte", ["H8"]);
ungueltig("Nur E auf H8: weniger als 2 Buchstaben", [], [["E", "H8"]], "zukurz");
ungueltig("H auf H8, A auf I9: nicht in einer Reihe", [], [["H", "H8"], ["A", "I9"]], "reihe");
ungueltig("H auf H8, A auf J8: Lücke auf I8", [], [["H", "H8"], ["A", "J8"]], "luecke", ["I8"]);
ungueltig("TOR ab A1 bei HAUS: keine Berührung", HAUS, [["T", "A1"], ["O", "B1"], ["R", "C1"]], "beruehrung");
ungueltig("E auf H8 bei HAUS: Feld ist belegt", HAUS, [["E", "H8"]], "belegt", ["H8"]);
ungueltig("Kein Stein gelegt", HAUS, [], "leer");
ungueltig("Nur schräg daneben berührt nicht", HAUS, [["E", "G7"], ["R", "F7"]], "beruehrung");

// ---------- Spielende ----------

test("Spielende", "Beutel leer, Person 1 fertig, Person 2 hält X und A: +9 und −9", () => {
  let s = partie({ steine: ["E", "XA"], beutel: 0, brett: [["D", "H1"]] });
  // Brett ist aufgefüllt, aber oben frei. E neben D auf H1 ergibt DE.
  gleich(Boolean(s.brett.I1), false);
  s = lege(s, "E", "I1", "w");
  s = tu(s, "zugLegen", 0);
  gleich([s.phase, s.abrechnung], ["ende", [9, -9]]);
  gleich(s.spieler[1].punkte, -9);
});
test("Spielende", "Auch das letzte Wort lässt sich anzweifeln", () => {
  const start = partie({ steine: ["E", "XA"], beutel: 0, brett: [["D", "H1"]] });
  const ende = tu(lege(start, "E", "I1", "w"), "zugLegen", 0);
  const offen = tu(ende, "anzweifeln", 1);
  gleich([offen.phase, offen.amZug, offen.abrechnung, offen.spieler[1].punkte], ["nachschlagen", 1, null, 0]);
  // Gilt es doch, endet die Partie wie zuvor, abzüglich der Strafe.
  const gilt = tu(offen, "urteil", "ipad", { gueltig: true });
  gleich([gilt.phase, gilt.abrechnung, gilt.spieler[0].punkte, gilt.spieler[1].punkte], ["ende", [9, -9], ende.spieler[0].punkte, -14]);
  gleich(tu(offen, "zweifelZurueckziehen", 1).abrechnung, [9, -9]);
  const nicht = tu(offen, "urteil", "ipad", { gueltig: false });
  gleich([nicht.phase, nicht.amZug, nicht.spieler[0].punkte, nicht.spieler[0].steine, nicht.brett.I1], ["legen", 1, 0, start.spieler[0].steine, undefined]);
  // Mitten im Nachschlagen gesichert: Nach dem Laden ist die Partie zu Ende und wieder anzweifelbar.
  const { stand } = p.ausDatei(p.alsDatei(offen).text, neu);
  gleich([stand.phase, stand.abrechnung], ["ende", [9, -9]]);
  tu(stand, "anzweifeln", 1);
});
test("Spielende", "Beide passen zweimal, E gegen Q: −1 und −10", () => {
  let s = partie({ steine: ["E", "Q"], beutel: 0 });
  for (const wer of [0, 1, 0, 1]) {
    gleich(p.fuerSmartphone(s, wer).passenBeendet, s.passenInFolge === 3);
    s = tu(s, "passen", wer);
  }
  gleich([s.phase, s.abrechnung], ["ende", [-1, -10]]);
});
test("Spielende", "Passen, Passen, Tauschen, Passen: läuft weiter", () => {
  let s = partie();
  s = tu(tu(s, "passen", 0), "passen", 1);
  s = tu(s, "tauschen", 0, { steine: s.spieler[0].steine.slice(0, 2) });
  s = tu(s, "passen", 1);
  gleich([s.phase, s.passenInFolge], ["legen", 1]);
});
test("Spielende", "Passen, Passen, abgelehntes Wort, Passen: läuft weiter", () => {
  let s = partie({ steine: ["HAUSENT", null] });
  s = tu(tu(s, "passen", 0), "passen", 1);
  s = tu(tu(lege(s, "HAUS", "H8", "w"), "zugLegen", 0), "anzweifeln", 1);
  s = tu(s, "urteil", "ipad", { gueltig: false });
  s = tu(s, "passen", 1);
  gleich([s.phase, s.passenInFolge], ["legen", 1]);
});
test("Spielende", "Partie beenden holt den Entwurf zurück und rechnet ab", () => {
  let s = lege(partie({ steine: ["HAUSENT", "QYXEEEE"] }), "HA", "H8", "w");
  s = tu(s, "beenden", "ipad");
  gleich([s.phase, s.entwurf, s.abrechnung], ["ende", [], [-8, -32]]);
});

// ---------- Auslosung ----------

test("Auslosung", "Joker vor A, dann A, Ä, B, O, Ö, P, U, Ü, V", () => {
  const nimm = steinkasten();
  const raenge = [..."_AÄBOÖPUÜV"].map(z => r.losRang(nimm(z)));
  gleich(raenge, [...raenge].sort((a, b) => a - b));
  gleich(new Set(raenge).size, raenge.length);
});
test("Auslosung", "Wer näher am Anfang liegt, beginnt, nie Gleichstand", () => {
  for (let i = 0; i < 300; i++) {
    const s = partie();
    const [a, b] = p.ausfuehren(s, { typ: "neuePartie", wer: "ipad" }).stand.auslosung.map(r.losRang);
    if (a === b) throw new Error("Gleichstand");
  }
  const s = tu(partie(), "neuePartie", "ipad");
  const [a, b] = s.auslosung.map(r.losRang);
  gleich(s.amZug, a < b ? 0 : 1);
  gleich([s.spieler[0].steine.length, s.spieler[1].steine.length, s.beutel.length], [7, 7, 88]);
});

// ---------- Ablauf ----------

test("Ablauf", "Ein gelegtes Wort zählt sofort, ohne Zustimmung", () => {
  const s = tu(lege(partie({ steine: ["HAUSENT", null] }), "HAUS", "H8", "w"), "zugLegen", 0);
  gleich([s.phase, s.amZug, s.zugNr, s.spieler[0].steine.length, s.spieler[0].punkte], ["legen", 1, 2, 7, 10]);
  gleich([p.fuerSmartphone(s, 0).anzweifelbar, p.fuerSmartphone(s, 1).anzweifelbar], [false, true]);
});
test("Ablauf", "Anzweifeln geht, bis die andere Person selbst einen Stein legt", () => {
  const s = tu(lege(partie({ steine: ["HAUSENT", "ERNTEXY"] }), "HAUS", "H8", "w"), "zugLegen", 0);
  abgelehnt(s, "anzweifeln", 0);
  abgelehnt(s, "anzweifeln", "ipad");
  // Einen Stein in die Hand nehmen oder ein Feld antippen legt noch nichts fest.
  const t = tu(tu(s, "feldTippen", "ipad", { feld: "L8" }), "anzweifeln", 1);
  abgelehnt(t, "anzweifeln", 1);
  abgelehnt(t, "zweifelZurueckziehen", 0);
  gleich(tu(t, "zweifelZurueckziehen", 1).offen.wer, 0, "Weiter anzweifelbar:");
  const nicht = tu(t, "urteil", "ipad", { gueltig: false });
  gleich([nicht.phase, nicht.entwurf, nicht.spieler[1].steine.length], ["legen", [], 7]);
  // Ab dem ersten eigenen Stein ist das Wort angenommen, auch wenn der Stein wieder zurückkommt.
  const entwurf = lege(s, "E", "L8", "s");
  for (const danach of [entwurf, tu(entwurf, "zurueckholen", 1), tu(s, "passen", 1), tu(s, "tauschen", 1, { steine: [s.spieler[1].steine[0]] }), tu(s, "beenden", "ipad")]) {
    gleich(danach.offen, null);
    abgelehnt(danach, "anzweifeln", 1);
  }
  const eigenes = tu(lege(entwurf, "R", "L9", "s"), "zugLegen", 1);
  gleich(eigenes.offen.wer, 1);
  abgelehnt(eigenes, "anzweifeln", 1);
});
test("Ablauf", "Gültiges Wort angezweifelt: 5 Punkte Strafe, abschaltbar", () => {
  for (const [an, punkte] of [[true, -5], [false, 0]]) {
    let s = tu(partie({ steine: ["HAUSENT", null] }), "einstellen", "ipad", { name: "strafeAnzweifeln", wert: an });
    s = tu(tu(lege(s, "HAUS", "H8", "w"), "zugLegen", 0), "anzweifeln", 1);
    s = tu(s, "urteil", "ipad", { gueltig: true });
    gleich([s.spieler[0].punkte, s.spieler[1].punkte], [10, punkte]);
  }
});
test("Ablauf", "Ungültiges Wort: gelegte Steine in den Beutel, neue bleiben, 0 Punkte, Zug verbraucht", () => {
  const start = partie({ steine: ["HAUSENT", null] });
  let s = tu(tu(lege(start, "HAUS", "H8", "w"), "zugLegen", 0), "anzweifeln", 1);
  const vorher = s.spieler[0].steine, gelegt = s.offen.steine.map(e => e.stein);
  s = tu(s, "urteil", "ipad", { gueltig: false });
  gleich([s.spieler[0].punkte, s.amZug, s.zugNr, s.offen, Object.keys(s.brett).length], [0, 1, 2, null, 0]);
  gleich(s.spieler[0].steine, vorher, "Bänkchen unverändert:");
  gleich([s.beutel.length, gelegt.every(nr => s.beutel.includes(nr))], [start.beutel.length, true]);
});
test("Ablauf", "Ungültiges Wort bei fast leerem Beutel: Das Bänkchen wird wieder voll", () => {
  for (const beutel of [0, 2, 4]) {
    const start = partie({ steine: ["HAUSENT", null], beutel, brett: [["S", "A1"]] });
    let s = structuredClone(start);
    const feld = ["B1", "C1", "D1", "E1"].every(f => !s.brett[f]);
    gleich(feld, true, "Testaufbau:");
    s = tu(tu(lege(s, "HAUS", "B1", "w"), "zugLegen", 0), "anzweifeln", 1);
    const vorher = s.spieler[0].steine;
    gleich(vorher.length, 3 + beutel);
    s = tu(s, "urteil", "ipad", { gueltig: false });
    gleich([s.spieler[0].steine.length, s.beutel.length, vorher.every(nr => s.spieler[0].steine.includes(nr))], [7, beutel, true]);
  }
});
test("Ablauf", "Tausch von 1, 3 und 7 Steinen: wieder 7, Zug wechselt", () => {
  for (const n of [1, 3, 7]) {
    const s = partie();
    const weg = s.spieler[0].steine.slice(0, n);
    const t = tu(s, "tauschen", 0, { steine: weg });
    gleich([t.spieler[0].steine.length, t.beutel.length, t.amZug], [7, s.beutel.length, 1]);
    gleich(t.spieler[0].steine.some(nr => weg.includes(nr)), false, "eigene Steine zurück:");
  }
});
test("Ablauf", "Bei 6 Steinen im Beutel ist Tauschen gesperrt, bei 7 nicht", () => {
  const s6 = partie({ beutel: 6 });
  abgelehnt(s6, "tauschen", 0, { steine: [s6.spieler[0].steine[0]] });
  gleich(p.fuerSmartphone(s6, 0).tauschenErlaubt, false);
  const s7 = partie({ beutel: 7 });
  tu(s7, "tauschen", 0, { steine: [...s7.spieler[0].steine] });
});
test("Ablauf", "Variante B: Marke rückt weiter und überspringt belegte Felder", () => {
  let s = partie({ steine: ["HAUSENT", null] });
  s = tu(lege(s, "HAUS", "H8", "w"), "zugLegen", 0);
  s = tu(s, "passen", 1);
  s = tu(tu(s, "feldTippen", "ipad", { feld: "I7" }), "feldTippen", "ipad", { feld: "I7" });
  gleich(s.marke, { feld: "I7", richtung: "senkrecht" });
  const [eins, zwei] = s.spieler[0].steine.filter(n => !r.istJoker(n));
  s = tu(s, "steinWaehlen", 0, { stein: eins });
  gleich(s.marke, { feld: "I9", richtung: "senkrecht" });
  s = tu(s, "steinWaehlen", 0, { stein: zwei });
  gleich(s.entwurf.map(e => e.feld), ["I7", "I9"]);
});
test("Ablauf", "Joker braucht einen erlaubten Buchstaben, ß geht nicht", () => {
  const s = partie({ steine: ["_AUSENT", null] });
  abgelehnt(s, "steinWaehlen", 0, { stein: 1 });
  abgelehnt(s, "steinWaehlen", 0, { stein: 1, buchstabe: "ß" });
  gleich(tu(s, "steinWaehlen", 0, { stein: 1, buchstabe: "Ü" }).inHandBuchstabe, "Ü");
});
test("Ablauf", "Sortieren ändert nur die Reihenfolge, auch außerhalb des eigenen Zugs", () => {
  const s = partie();
  const vorher = s.spieler[1].steine;
  const t = tu(s, "sortieren", 1, { steine: [...vorher].reverse() });
  gleich(t.spieler[1].steine, [...vorher].reverse());
  // Fremde, doppelte und fehlende Nummern schaden nicht.
  const u = tu(s, "sortieren", 1, { steine: [vorher[3], vorher[3], s.beutel[0], 999, "x"] });
  gleich(u.spieler[1].steine, [vorher[3], ...vorher.filter(n => n !== vorher[3])]);
});
test("Ablauf", "Falsche Person, falsche Phase und unbekannte Aktionen werden abgelehnt", () => {
  const s = partie({ steine: ["HAUSENT", null] });
  gleich(abgelehnt(s, "passen", 1), "Du bist nicht dran");
  abgelehnt(s, "anzweifeln", 1);
  abgelehnt(s, "urteil", 0, { gueltig: true });
  abgelehnt(s, "beenden", 0);
  abgelehnt(s, "feldTippen", 0, { feld: "H8" });
  abgelehnt(s, "toString", 0);
  abgelehnt(s, "steinWaehlen", 0, { stein: s.spieler[1].steine[0] });
  const t = tu(lege(s, "HAUS", "H8", "w"), "zugLegen", 0);
  abgelehnt(t, "zugLegen", 0);
  abgelehnt(t, "anzweifeln", 0);
});
// ---------- Allein ----------

const allein = (name = "Anna") => {
  const lobby = p.ausfuehren(p.neuerStand({ raum: "test", vermittlerToken: "test" }), { typ: "beitreten", wer: "ipad", geraet: "a", name }).stand;
  return p.ausfuehren(lobby, { typ: "alleinStarten", wer: "ipad" }).stand;
};

test("Allein", "Startet nur mit genau einem Handy, der zweite Name passt immer", () => {
  const leer = p.neuerStand({ raum: "test", vermittlerToken: "test" });
  gleich(p.ausfuehren(leer, { typ: "alleinStarten", wer: "ipad" }).ok, false);
  const s = allein("Sechzehn Zeichen");
  gleich(s.spieler.map(x => x.name), ["Sechzehn Zeichen", "Sechzehn Zeich 2"]);
  gleich([s.phase, p.spieltAllein(s), p.spieltAllein(partie())], ["legen", true, false]);
  gleich(p.pruefeStand(s), null);
});

test("Allein", "Ein Handy kann allein anfangen, obwohl der andere Platz noch belegt ist", () => {
  let lobby = p.neuerStand({ raum: "test", vermittlerToken: "test" });
  for (const [geraet, name] of [["a", "Anna"], ["b", "Ben"]]) lobby = p.ausfuehren(lobby, { typ: "beitreten", wer: "ipad", geraet, name }).stand;
  gleich(p.ausfuehren(lobby, { typ: "alleinStarten", wer: "ipad" }).ok, false, "ohne Angabe bleibt offen, wer gemeint ist");
  const s = p.ausfuehren(lobby, { typ: "alleinStarten", wer: "ipad", person: 1 }).stand;
  gleich([s.spieler.map(x => x.name), p.spieltAllein(s), p.sitzVon(s, "a"), s.phase], [["Ben", "Ben 2"], true, -1, "legen"]);
});

test("Allein", "Das Handy zeigt immer die Seite, die handeln kann", () => {
  let s = allein();
  for (let i = 0; i < 3; i++) {
    const sitz = p.sitzVon(s, "a"), sicht = p.fuerSmartphone(s, sitz);
    gleich([sitz, sicht.sitz, sicht.duBistDran, sicht.allein], [s.amZug, s.amZug, true, true]);
    s = tu(s, "passen", sitz);
  }
  gleich(p.sitzVon(s, "fremd"), -1);
  // Auch das letzte Wort lässt sich noch nachschlagen, und zwar von der anderen Seite.
  gleich(p.sitzVon({ ...s, phase: "ende", amZug: 0, offen: { wer: 0 } }, "a"), 1);
  gleich(p.sitzVon(partie({ amZug: 1 }), "a"), 0, "zu zweit");
});

test("Allein", "Nachschlagen kostet nichts", () => {
  let s = partie({ steine: ["TISCHEN", null] });
  s.spieler[1].token = s.spieler[0].token;
  for (const [i, stein] of s.spieler[0].steine.slice(0, 5).entries()) {
    s = tu(s, "steinWaehlen", 0, { stein });
    s = tu(s, "feldTippen", "ipad", { feld: r.feldName(5 + i, 7) });
  }
  s = tu(s, "zugLegen", 0);
  gleich(p.fuerSmartphone(s, 1).strafe, 0);
  s = tu(tu(s, "anzweifeln", 1), "urteil", "ipad", { gueltig: true });
  gleich([s.spieler[1].punkte, s.letzterZug.strafe, s.letzterZug.geprueft], [0, 0, true]);
});

test("Allein", "Ein zweites Handy übernimmt eine Seite oder beide", () => {
  const s = allein();
  const eine = p.ausfuehren(s, { typ: "geraetErsetzen", wer: "ipad", person: 1, geraet: "b" }).stand;
  gleich([eine.spieler.map(x => x.token), p.spieltAllein(eine)], [["a", "b"], false]);
  const beide = p.ausfuehren(s, { typ: "geraetErsetzen", wer: "ipad", person: 1, geraet: "b", beide: true }).stand;
  gleich([beide.spieler.map(x => x.token), p.spieltAllein(beide)], [["b", "b"], true]);
});

test("Allein", "Bleibt nach Sichern und Laden allein", () => {
  const { stand } = p.ausDatei(p.alsDatei(allein()).text, { raum: "neu", vermittlerToken: "neu" });
  gleich(p.spieltAllein(stand), true);
});

test("Ablauf", "Siebte Person, doppelter und leerer Name werden abgelehnt", () => {
  let s = p.neuerStand({ raum: "r", vermittlerToken: "t" });
  s = tu(s, "beitreten", "ipad", { geraet: "a", name: "  Anna  " });
  gleich(s.spieler[0].name, "Anna");
  abgelehnt(s, "beitreten", "ipad", { geraet: "b", name: "anna" });
  abgelehnt(s, "beitreten", "ipad", { geraet: "b", name: "   " });
  abgelehnt(s, "starten", "ipad");
  for (const [geraet, name] of [["b", "Ben"], ["c", "Cem"], ["d", "Dora"], ["e", "Emil"], ["f", "Fee"]]) s = tu(s, "beitreten", "ipad", { geraet, name });
  gleich(abgelehnt(s, "beitreten", "ipad", { geraet: "g", name: "Gero" }), "Hier spielen schon sechs");
  gleich(tu(s, "beitreten", "ipad", { geraet: "f", name: "Finn" }).spieler.map(x => x.name), ["Anna", "Ben", "Cem", "Dora", "Emil", "Finn"], "wer schon da ist, darf sich umbenennen:");
});

// ---------- Geheimhaltung ----------

test("Geheimhaltung", "Kein Smartphone erhält Steine der anderen Person oder aus dem Beutel", () => {
  let s = lege(partie({ steine: ["HAUSENT", null] }), "HAUS", "H8", "w");
  for (const typ of [null, "zugLegen", "anzweifeln"]) {
    if (typ) s = tu(s, typ, typ === "zugLegen" ? 0 : 1);
    for (const ich of [0, 1]) {
      const sicht = p.fuerSmartphone(s, ich);
      const eigene = [...s.spieler[ich].steine, ...(s.amZug === ich ? s.entwurf.map(e => e.stein) : [])];
      gleich([...sicht.steine.map(x => x.stein), ...sicht.imEntwurf].every(n => eigene.includes(n)), true);
      for (const x of sicht.leute) gleich(Object.keys(x).sort(), ["anzahlSteine", "aufgegeben", "name", "punkte", "raus", "verbunden"]);
      if (s.amZug !== ich) gleich([sicht.entwurf, sicht.imEntwurf], [null, []], "Entwurf:");
      const text = JSON.stringify(sicht);
      for (const geheim of ["raum", "vermittlerToken", "token", "verlauf", "bank", "gelegt", "offen", "gezogen"]) gleich(text.includes(`"${geheim}":`), false, geheim);
    }
  }
});

test("Geheimhaltung", "Die ganze Partie bekommt ein Handy erst nach dem Ende und erst, wenn das letzte Wort angenommen ist", () => {
  const nachrichten = s => [0, 1].flatMap(ich => [p.fuerSmartphone(s, ich), v.nachleseFuerHandy(s)]).filter(Boolean);
  const verraet = s => /"(bank|gelegt|verlauf)":/.test(JSON.stringify(nachrichten(s)));
  let offen = null;
  while (!offen) {
    let s = partie();
    while (s.phase !== "ende") {
      const zug = irgendwas(s);
      gleich(verraet(s), false, "in der Partie:");
      s = zug.typ === "wort" ? post.wortLegen(s, s.amZug, zug.steine).stand : tu(s, zug.typ, s.amZug, zug.typ === "tauschen" ? { steine: zug.steine } : {});
    }
    if (s.offen) offen = s;
  }
  gleich([verraet(offen), v.nachleseFuerHandy(offen), p.fuerSmartphone(offen, 0).nachzulesen], [false, null, true], "letztes Wort offen:");
  const zweifel = tu(offen, "anzweifeln", 1 - offen.offen.wer), revanche = tu(offen, "neuePartie", "ipad"), angenommen = tu(offen, "annehmen", "ipad");
  gleich([verraet(zweifel), verraet(revanche), verraet(angenommen)], [false, false, true]);
  gleich(/"(bank|gelegt|verlauf)":/.test(JSON.stringify(p.fuerSmartphone(angenommen, 0))), false, "nie im Stand selbst:");
  gleich(v.nachleseFuerHandy(angenommen), { typ: "nachlese", partie: v.aufzuheben(offen, revanche) }, "die Revanche nimmt es genauso an:");
  ja(v.partieLesen(JSON.parse(JSON.stringify(v.nachleseFuerHandy(angenommen))).partie));
});

// ---------- Datei ----------

const neu = { raum: "neu", vermittlerToken: "neu" };
const umpacken = (text, aendern) => {
  const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text), z => z.charCodeAt(0))));
  aendern(o);
  return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o))));
};
test("Datei", "Sichern und Laden mitten im Anzweifeln, Name mit Emoji", () => {
  let s = lege(partie({ steine: ["HAUSENT", null] }), "HAUS", "H8", "w");
  s.spieler[0].name = "Jörg 🦊";
  s = tu(tu(s, "zugLegen", 0), "anzweifeln", 1);
  const datei = p.alsDatei(s, new Date(2026, 11, 27, 12));
  gleich(datei.name, "Wortotter_2026-12-27_Zug-2.txt");
  gleich(datei.text.includes("HAUS"), false);
  const { stand } = p.ausDatei(datei.text, neu);
  gleich([stand.phase, stand.entwurf, stand.spieler[0].steine.length, stand.spieler[0].name], ["legen", [], 7, "Jörg 🦊"]);
  gleich([stand.raum, p.bestandStimmt(stand)], ["neu", true]);
});
test("Datei", "Stand aus der Fassung mit Zustimmung: Das wartende Wort liegt wieder als Entwurf da", () => {
  const { offen, ...alt } = lege(partie({ steine: ["HAUSENT", null] }), "HAUS", "H8", "w");
  delete alt.einstellungen.toene;
  for (const phase of ["pruefen", "nachschlagen"]) {
    const s = p.anheben({ ...alt, phase });
    gleich([p.pruefeStand(s), s.phase, s.entwurf.length, s.offen, s.einstellungen.toene], [null, "legen", 4, null, true]);
    tu(s, "zugLegen", 0);
  }
});
test("Datei", "Nach dem Laden bleibt das letzte Wort anzweifelbar", () => {
  const s = tu(lege(partie({ steine: ["HAUSENT", null] }), "HAUS", "H8", "w"), "zugLegen", 0);
  const { stand } = p.ausDatei(p.alsDatei(s).text, neu);
  const t = tu(tu(stand, "anzweifeln", 1), "urteil", "ipad", { gueltig: false });
  gleich([t.spieler[0].punkte, Object.keys(t.brett).length], [0, 0]);
});
test("Datei", "Beschädigte Dateien geben eine Meldung statt eines Absturzes", () => {
  const { text } = p.alsDatei(partie());
  const kaputt = [
    "", "Hallo", text.slice(0, 200), btoa("[]"), btoa("null"),
    umpacken(text, o => { o.version = 99; }),
    umpacken(text, o => { o.beutel[0] = o.beutel[1]; }),
    umpacken(text, o => { o.beutel.pop(); }),
    umpacken(text, o => { o.spieler.pop(); }),
    umpacken(text, o => { o.brett.Z99 = { stein: o.beutel.pop(), buchstabe: "E" }; }),
    umpacken(text, o => { o.spieler[0].punkte = "<b>"; }),
    umpacken(text, o => { o.offen = { wer: 0, punkte: 5, woerter: [], steine: [{ feld: "H8", stein: 5 }] }; }),
    umpacken(text, o => { o.phase = "nachschlagen"; o.offen = {}; })
  ];
  for (const k of kaputt) if (!p.ausDatei(k, neu).fehler) throw new Error("wurde angenommen");
});

// ---------- Punktezettel ----------

// Kurzform einer Rechnung: "4 +8 =12", ~ steht für durchgestrichen, ✓ für den Haken, * für alle sieben.
const zettel = (s, wer, ...mehr) => p.rechnungVon(s, wer, ...mehr).map((z, i) => (z.weg ? "~" : "")
  + (z.art === "posten" ? (z.wert < 0 ? "" : "+") : i ? "=" : "") + z.wert + (z.haken ? "✓" : "") + (z.alle ? "*" : "")).join(" ");

test("Punktezettel", "Erst die Summe, dann Posten und neue Summe", () => {
  let s = partie({ steine: ["HAUSENT", "TISCHEN"] });
  gleich([zettel(s, 0), zettel(s, 1)], ["", ""]);
  s = tu(lege(s, "HA", "H8", "w"), "zugLegen", 0);
  s = tu(lege(s, "I", "I9", "s"), "zugLegen", 1);
  s = tu(lege(s, "U", "J8", "w"), "zugLegen", 0);
  const [a, b] = s.verlauf.filter(z => z.wer === 0).map(z => z.punkte);
  gleich(zettel(s, 0), `${a} +${b} =${a + b}`);
  gleich(zettel(s, 1), String(s.spieler[1].punkte));
});
test("Punktezettel", "Abgelehnt: durchgestrichen, die alte Summe gilt wieder", () => {
  let s = tu(lege(partie({ steine: ["HAUSENT", "TISCHEN"] }), "HA", "H8", "w"), "zugLegen", 0);
  const a = s.spieler[0].punkte;
  gleich(zettel(tu(tu(s, "anzweifeln", 1), "urteil", "ipad", { gueltig: false }), 0), `~${a} =0`);
  s = tu(tu(s, "passen", 1), "steinWaehlen", 0, { stein: s.spieler[0].steine[0] });
  s = tu(tu(s, "feldTippen", "ipad", { feld: "J8" }), "zugLegen", 0);
  const b = s.spieler[0].punkte - a;
  s = tu(tu(s, "anzweifeln", 1), "urteil", "ipad", { gueltig: false });
  gleich(zettel(s, 0), `${a} ~+${b} ~=${a + b} =${a}`);
});
test("Punktezettel", "Zu Unrecht angezweifelt: Haken hier, Strafe dort", () => {
  let s = tu(lege(partie({ steine: ["HAUSENT", "TISCHEN"] }), "HA", "H8", "w"), "zugLegen", 0);
  s = tu(tu(s, "anzweifeln", 1), "urteil", "ipad", { gueltig: true });
  gleich([zettel(s, 0), zettel(s, 1)], [`${s.spieler[0].punkte}✓`, "-5"]);
});
test("Punktezettel", "Alle sieben gelegt steht dabei", () => {
  const s = tu(lege(partie({ steine: ["HAUSENT", null] }), "HAUSENT", "H8", "w"), "zugLegen", 0);
  gleich(zettel(s, 0), `${s.spieler[0].punkte}*`);
});
test("Punktezettel", "Am Ende kommt die Abrechnung dazu, auf Wunsch noch nicht", () => {
  const start = partie({ steine: ["E", "XA"], beutel: 0, brett: [["D", "H1"]] });
  const s = tu(lege(start, "E", "I1", "w"), "zugLegen", 0), wort = s.spieler[0].punkte - 9;
  gleich([zettel(s, 0), zettel(s, 1)], [`${wort} +9 =${wort + 9}`, "-9"]);
  gleich([zettel(s, 0, false), zettel(s, 1, false)], [String(wort), ""]);
});
test("Punktezettel", "Passt der Verlauf nicht, zählt der Punktestand", () => {
  const s = tu(lege(partie({ steine: ["HAUSENT", null] }), "HA", "H8", "w"), "zugLegen", 0);
  s.spieler[0].punkte = 77;
  gleich(zettel(s, 0), "77");
});

// ---------- Zufallspartien ----------

test("Zufallspartien", "40 Partien bis zum Ende, Bestand immer 102", () => {
  const wuerfel = r.zufallszahl;
  for (let i = 0; i < 40; i++) {
    let s = partie();
    for (let n = 0; s.phase !== "ende"; n++) {
      if (n > 5000) throw new Error("Partie endet nicht");
      const ich = s.amZug, eigene = s.spieler[ich].steine;
      let typ, wer = ich, mehr = {};
      if (s.offen && !wuerfel(5) && s.phase === "legen") typ = "anzweifeln";
      else if (s.phase === "nachschlagen") [typ, wer, mehr] = ["urteil", "ipad", { gueltig: Boolean(wuerfel(2)) }];
      else {
        const zug = zufallszug(s, wuerfel);
        if (zug) {
          for (const { stein, feld, buchstabe } of zug) {
            s = tu(s, "steinWaehlen", ich, { stein, buchstabe });
            s = tu(s, "feldTippen", "ipad", { feld });
          }
          typ = "zugLegen";
        } else if (s.beutel.length >= 7 && wuerfel(3)) [typ, mehr] = ["tauschen", { steine: eigene.slice(0, 1 + wuerfel(eigene.length)) }];
        else typ = "passen";
      }
      s = tu(s, typ, wer, mehr);
      if (!p.bestandStimmt(s)) throw new Error(`Bestand falsch nach ${typ}`);
      for (const i of [0, 1]) gleich(p.rechnungVon(s, i).findLast(z => z.art === "summe")?.wert ?? 0, s.spieler[i].punkte, "Zettel:");
    }
    gleich(p.pruefeStand(s), null);
  }
});

// Sucht irgendeine erlaubte Platzierung, das Wort selbst ist egal.
function zufallszug(s, wuerfel) {
  const steine = r.mischen(s.spieler[s.amZug].steine, wuerfel);
  for (let versuch = 0; versuch < 60; versuch++) {
    const waagerecht = wuerfel(2), anzahl = 1 + wuerfel(steine.length);
    let x = wuerfel(15), y = wuerfel(15);
    const zug = [];
    while (zug.length < anzahl && x < 15 && y < 15) {
      const feld = r.feldName(x, y), stein = steine[zug.length];
      if (!s.brett[feld]) zug.push({ stein, feld, buchstabe: r.istJoker(stein) ? "E" : r.steinInfo(stein).buchstabe });
      if (waagerecht) x++; else y++;
    }
    if (zug.length === anzahl && r.pruefeEntwurf(s.brett, zug).gueltig) return zug;
  }
  return null;
}

// ---------- Offline mit iPad ----------

const KENNUNG = "6a0000000000ab";
const offlinePartie = (kennung = p.neueKennung()) => tu(p.neuerStand({ raum: "test", vermittlerToken: "test" }), "offlineStarten", "ipad", { namen: ["Anna", "Ben"], kennung });
const buchstaben = steine => steine.map(nr => r.steinInfo(nr).buchstabe).join("");
const sortiert = steine => [...buchstaben(steine)].sort().join("");

// Ein zufälliger Zug als Aktion ohne Entwurf: { typ, … }, Wörter als { typ: "wort", steine }
function irgendwas(s, wuerfel = r.zufallszahl) {
  const zug = zufallszug(s, wuerfel);
  if (zug) return { typ: "wort", steine: zug };
  const eigene = s.spieler[s.amZug].steine;
  return s.beutel.length >= 7 && wuerfel(3) ? { typ: "tauschen", steine: eigene.slice(0, 1 + wuerfel(eigene.length)) } : { typ: "passen" };
}

test("Offline", "Vorn und hinten ziehen trifft sich nicht", () => {
  gleich(r.ziehen([1, 2, 3, 4, 5], 2), { gezogen: [5, 4], rest: [1, 2, 3] });
  gleich(r.ziehen([1, 2, 3, 4, 5], 2, true), { gezogen: [1, 2], rest: [3, 4, 5] });
  gleich(r.ziehen([1, 2], 7, true), { gezogen: [1, 2], rest: [] });
  gleich(r.ziehen([], 3), { gezogen: [], rest: [] });
});
test("Offline", "60 ganze Partien: Handys und iPad haben nach jedem Zug dieselben Steine", () => {
  let codes = 0, ohneCode = 0;
  for (let i = 0; i < 60; i++) {
    let s = offlinePartie(), handys = [null, null];
    const scannen = () => {
      codes++;
      const code = packen.beutelAuspacken(packen.beutelPacken(s));
      handys = handys.map((h, wer) => { const e = offline.codeAnnehmen(h, code, h ? null : wer); if (!e.h) throw new Error(JSON.stringify(e)); return e.h; });
      s = tu(s, "gescannt", "ipad");
    };
    const vergleichen = was => handys.forEach((h, wer) => gleich(sortiert(h.steine), sortiert(s.spieler[wer].steine), `${was}, Person ${wer + 1}:`));
    scannen();
    vergleichen("Start");
    while (s.phase !== "ende") {
      const ich = s.amZug, zug = irgendwas(s);
      const nr = s.offline.nr;
      if (zug.typ === "wort") {
        // Das iPad sucht den Stein zum getippten Buchstaben, das Handy nimmt den angetippten. Bei zwei E sind das oft verschiedene.
        const frei = [...s.spieler[ich].steine], getippt = zug.steine.map(e => {
          const stein = offline.steinFuer(frei, r.steinInfo(e.stein).buchstabe);
          frei.splice(frei.indexOf(stein), 1);
          return { ...e, stein };
        });
        const eigene = r.mischen(handys[ich].steine), geschoben = zug.steine.map(e => eigene.splice(eigene.findIndex(nr => r.steinInfo(nr).buchstabe === r.steinInfo(e.stein).buchstabe), 1)[0]);
        s = post.wortLegen(s, ich, getippt).stand;
        const h = offline.gelegt(handys[ich], geschoben);
        gleich(Boolean(h), !offline.brauchtCode(handys[ich]));
        if (h) { handys[ich] = h; ohneCode++; }
        else ja(s.offline.faellig || s.phase === "ende", "Handy braucht den Code, das iPad zeigt keinen");
        gleich(s.offline.nr, nr + 1);
        if (!r.zufallszahl(8)) {
          s = tu(s, "anzweifeln", 1 - ich);
          s = tu(s, "urteil", "ipad", { gueltig: false });
          ja(s.offline.faellig || s.phase === "ende", "nach abgelehntem Wort fehlt der Code");
        }
      } else {
        gleich(buchstaben(offline.tauschNummern(handys[ich].steine, s.offline.kennung)), buchstaben(offline.tauschNummern(s.spieler[ich].steine, s.offline.kennung)), "Nummern beim Tauschen:");
        s = tu(s, zug.typ, ich, zug.typ === "tauschen" ? { steine: zug.steine } : {});
        gleich(s.offline.faellig, zug.typ === "tauschen");
      }
      if (s.phase === "ende") break;
      if (s.offline.faellig) scannen();
      vergleichen(zug.typ);
    }
  }
  ja(ohneCode > codes, `${ohneCode} Züge ohne, ${codes} mit Code`);
});
test("Offline", "Zwei Partien hintereinander sind verschieden gemischt", () => {
  const s = tu(offlinePartie(), "beenden", "ipad"), t = tu(s, "neuePartie", "ipad", { kennung: p.neueKennung() });
  ja(JSON.stringify(s.beutel) !== JSON.stringify(t.beutel) && s.offline.kennung !== t.offline.kennung, "gleich");
  gleich([t.offline.nr, t.offline.faellig], [1, true]);
});
test("Offline", "Alte und fremde Codes werden erkannt, dieselben Leute bleiben sitzen", () => {
  const s = offlinePartie(KENNUNG), code = packen.beutelAuspacken(packen.beutelPacken(s));
  gleich(offline.codeAnnehmen(null, code), { wer: ["Anna", "Ben"] });
  const h = { ...offline.codeAnnehmen(null, code, 1).h, nr: 5 };
  ja(offline.codeAnnehmen(h, { ...code, nr: 4 }).fehler, "alter Code angenommen");
  gleich(offline.codeAnnehmen(h, { ...code, nr: 5 }).h.ich, 1);
  gleich(offline.codeAnnehmen(h, { ...code, kennung: "690000000000ab" }), { frage: true });
  gleich(offline.codeAnnehmen(h, { ...code, kennung: "690000000000ab" }, null, true).h.kennung, "690000000000ab");
  gleich(offline.codeAnnehmen(h, { ...code, kennung: "6b0000000000ab" }).h.ich, 1);
  gleich(offline.codeAnnehmen(h, { ...code, kennung: "6b0000000000ab", namen: ["Anna", "Cem"] }), { wer: ["Anna", "Cem"] });
});
test("Offline", "„Gelegt“ lässt sich zurücknehmen", () => {
  const h = offline.codeAnnehmen(null, packen.beutelAuspacken(packen.beutelPacken(offlinePartie())), 1).h;
  const danach = offline.gelegt(h, h.steine.slice(0, 3));
  gleich(danach.steine.length, 7);
  gleich(offline.zurueck(danach), h);
  gleich(offline.gelegt(h, []), null);
});
test("Offline", "Nummern beim Tauschen: auf beiden Geräten gleich, verraten keine Buchstaben", () => {
  const summe = Array(7).fill(0), laeufe = 4000;
  for (let i = 0; i < laeufe; i++) {
    const steine = r.mischen(r.alleSteine()).slice(0, 7), kennung = p.neueKennung(), nummern = offline.tauschNummern(steine, kennung);
    gleich(offline.tauschNummern(r.mischen(steine), kennung), nummern);
    // Auf welchem Platz landet der erste Buchstabe im Alphabet?
    summe[nummern.indexOf([...steine].sort((a, b) => r.losRang(a) - r.losRang(b))[0])]++;
  }
  ja(summe.every(n => Math.abs(n - laeufe / 7) < 110), `nicht gleichverteilt: ${summe}`);
});
test("Offline", "Buchstabe zu Stein: Der Joker kommt nie von allein", () => {
  const steine = [1, 3, 4, 18];
  gleich(offline.steinFuer(steine, "E"), 3);
  gleich(offline.steinFuer(steine, "Q"), null);
  gleich(offline.steinFuer(steine, "_"), 1);
});
test("Offline", "Sichern und Laden: neue Kennung, der Code wird wieder fällig", () => {
  const s = tu(offlinePartie(KENNUNG), "gescannt", "ipad");
  const { stand } = p.ausDatei(p.alsDatei(s).text, { raum: "neu", vermittlerToken: "neu" });
  ja(stand.offline.kennung > KENNUNG && stand.offline.faellig, JSON.stringify(stand.offline));
  gleich([p.pruefeStand(stand), stand.beutel], [null, s.beutel]);
});

// ---------- Codes ----------

test("Codes", "Zug von Handy zu Handy: 40 Partien, beide haben immer denselben Stand", () => {
  let laengster = 0;
  for (let i = 0; i < 40; i++) {
    let s = tu(p.neuerStand({ raum: "ohne", vermittlerToken: "ohne" }), "mitNamenStarten", "ipad", { namen: ["Anna 🦦", "Ben"] }), urteil = null;
    for (let nr = 1; ; nr++) {
      const paket = { kennung: KENNUNG, nr, von: 1 - s.amZug, urteil, stand: s }, text = packen.zugPacken(paket), e = packen.zugAuspacken(text);
      ja(e, `nicht lesbar: ${JSON.stringify(s)}`);
      gleich([e.kennung, e.nr, e.von, e.urteil], [KENNUNG, nr, 1 - s.amZug, urteil]);
      gleich(p.pruefeStand(e.stand), null);
      gleich(packen.zugPacken(e), text, "noch einmal gepackt:");
      const ordnen = x => Object.fromEntries(Object.entries(x).sort(([a], [b]) => a < b ? -1 : 1));
      const kern = x => [x.phase, x.zugNr, x.amZug, x.passenInFolge, x.beutel, ordnen(x.brett), x.spieler, x.auslosung, x.abrechnung, x.offen && ordnen(x.offen), x.letzterZug && x.letzterZug.art !== "abgelehnt" && ordnen({ strafe: 0, ...x.letzterZug })];
      gleich(kern(e.stand).slice(0, 9), kern(s).slice(0, 9));
      if (s.offen) gleich([e.stand.offen.punkte, e.stand.offen.woerter, e.stand.offen.wer], [s.offen.punkte, s.offen.woerter, s.offen.wer]);
      laengster = Math.max(laengster, text.length);
      s = e.stand;
      urteil = null;
      if (s.phase === "ende") break;
      if (s.offen && !r.zufallszahl(6)) {
        const gueltig = Boolean(r.zufallszahl(2));
        s = tu(tu(s, "anzweifeln", s.amZug), "urteil", "ipad", { gueltig });
        urteil = gueltig ? "gilt" : "giltNicht";
      }
      if (s.phase === "ende") continue;
      const zug = irgendwas(s);
      s = zug.typ === "wort" ? post.wortLegen(s, s.amZug, zug.steine).stand : tu(s, zug.typ, s.amZug, zug.typ === "tauschen" ? { steine: zug.steine } : {});
    }
  }
  ja(laengster <= 366, `längster Code: ${laengster} Zeichen, Version 11 mit Fehlerstufe M fasst 366`);
});
test("Codes", "Aufgeben reist im Code mit, die Punkte bleiben", () => {
  for (const wer of [0, 1]) {
    let s = tu(p.neuerStand({ raum: "ohne", vermittlerToken: "ohne" }), "mitNamenStarten", "ipad", { namen: ["Anna", "Ben"] });
    s.spieler[wer].punkte = 40;
    s = tu(s, "aufgeben", wer);
    const e = packen.zugAuspacken(packen.zugPacken({ kennung: KENNUNG, nr: 2, von: wer, stand: s }));
    gleich([e.stand.phase, e.stand.abrechnung, e.stand.passenInFolge, e.stand.spieler.map(x => [x.punkte, Boolean(x.aufgegeben)])], ["ende", [0, 0], 0, [0, 1].map(i => [i === wer ? 40 : 0, i === wer])]);
    gleich([p.pruefeStand(e.stand), r.sieger(e.stand.spieler)], [null, [1 - wer]]);
  }
});
test("Codes", "Fremdes, Abgeschnittenes und Verändertes wird abgelehnt", () => {
  const s = tu(p.neuerStand({ raum: "ohne", vermittlerToken: "ohne" }), "mitNamenStarten", "ipad", { namen: ["Anna", "Ben"] });
  const text = packen.zugPacken({ kennung: KENNUNG, nr: 1, von: 0, stand: s }), beutel = packen.beutelPacken(offlinePartie());
  gleich([text, beutel, "WO:Z9:ABC", "https://example.org", null].map(packen.codeArt), ["zug", "beutel", "neuer", null, null]);
  for (const kaputt of [null, "", "WO:Z1:", text.slice(0, -6), text + "000", beutel, text.replace("WO:Z1:", "WO:Z1:%%%"), "WO:Z1:ä"]) gleich(packen.zugAuspacken(kaputt), null, String(kaputt));
  for (const kaputt of [null, "WO:B1:", beutel.slice(0, -6), beutel + "000", text]) gleich(packen.beutelAuspacken(kaputt), null, String(kaputt));
});

test("Codes", "Alte, eigene und fremde Züge: ablehnen oder nachfragen, je nachdem", () => {
  const stand = tu(p.neuerStand({ raum: "ohne", vermittlerToken: "ohne" }), "mitNamenStarten", "ipad", { namen: ["Anna", "Ben"] });
  const h = { kennung: KENNUNG, nr: 5, ich: 1, stand }, paket = mehr => ({ kennung: KENNUNG, nr: 6, von: 0, urteil: null, stand, ...mehr });
  gleich(packen.zugAnnehmen(h, paket()).h.nr, 6);
  for (const falsch of [{ nr: 5 }, { nr: 4 }, { von: 1 }]) ja(packen.zugAnnehmen(h, paket(falsch)).fehler, JSON.stringify(falsch));
  const frueher = "600000000000ab", spaeter = "7f0000000000ab", fertig = { ...h, stand: tu(stand, "beenden", "ipad") };
  for (const kennung of [frueher, spaeter]) gleich([packen.zugAnnehmen(h, paket({ kennung })), packen.zugAnnehmen(h, paket({ kennung }), true).h.kennung], [{ frage: true }, kennung]);
  gleich([packen.zugAnnehmen(fertig, paket({ kennung: spaeter })).h?.kennung, packen.zugAnnehmen(fertig, paket({ kennung: frueher }))], [spaeter, { frage: true }]);
});

// ---------- Übers Internet ----------

// Der Briefkasten auf dem Server, auf das Wesentliche gekürzt: siehe briefkasten/worker.js
function server() {
  let last = null;
  return {
    ablegen(offen) {
      if (offen.nr !== (last?.nr ?? 0) + 1) return false;
      last = { nr: offen.nr, brief: JSON.stringify(post.briefSchreiben(offen)) };
      return true;
    },
    holen: () => last && { nr: last.nr, ...post.briefLesen(JSON.parse(last.brief)) }
  };
}
let laufnummer = 0;
const aktion = (fach, typ, wer, mehr = {}) => ({ id: `a${++laufnummer}`, typ, wer, zugNr: post.aktuell(fach)?.zugNr ?? 0, ...mehr });
const werfen = (fach, a) => { const e = post.einwerfen(fach, a); if (!e.ok) throw new Error(`${a.typ}: ${e.fehler}`); return e.fach; };
function zuZweit() {
  const s = server();
  let a = werfen(post.neuesFach(), { id: "e", typ: "eroeffnen", name: "Anna" }), b = post.neuesFach();
  ja(s.ablegen(a.offen), "eröffnen");
  a = post.bestaetigt(a, 1);
  b = post.zugestellt(b, s.holen()).fach;
  b = werfen(b, aktion(b, "beitreten", 1, { name: "Ben" }));
  ja(s.ablegen(b.offen), "beitreten");
  b = post.bestaetigt(b, 2);
  a = post.zugestellt(a, s.holen()).fach;
  return { s, a, b };
}

test("Übers Internet", "Nebenraum: Je Gerät gilt der jüngste Eintrag, gleich in welcher Reihenfolge, Fremdes fällt heraus", () => {
  const a = { geraeta1: { um: 5, x: 1 }, geraetb1: { um: 2, x: 2 } }, b = { geraetb1: { um: 3, x: 3 }, geraetc1: { um: 1, x: 4 } };
  gleich(post.zusammenlegen(a, b), post.zusammenlegen(b, a));
  gleich(post.zusammenlegen(a, b).geraetb1.x, 3);
  const viele = Object.fromEntries(Array.from({ length: 90 }, (_, i) => [`geraet${100 + i}`, { um: i }]));
  gleich(Object.keys(post.zusammenlegen(viele, {})).length, 60);
  gleich("geraet189" in post.zusammenlegen(viele, {}), true);
  const brief = post.zettelSchreiben({ ...a, "GERÄT": { um: 1 }, geraetx1: { um: "1" }, geraety1: null, geraetz1: { um: 9, x: 99 } });
  gleich(Object.keys(post.zettelLesen(brief, e => e.x < 50)), ["geraeta1", "geraetb1"]);
  for (const kaputt of [null, {}, { v: 2, leute: a }, { v: 1, leute: null }]) gleich(post.zettelLesen(kaputt), {});
});

test("Übers Internet", "Treten zwei gleichzeitig bei, bekommt nur einer den Platz", () => {
  const { s, b } = zuZweit();
  let c = { nr: 1, stand: { ...p.neuerStand({ raum: "netz", vermittlerToken: "netz" }), spieler: [{ token: "platz-0", name: "Anna", steine: [], punkte: 0 }] }, ids: ["e"], offen: null };
  c = werfen(c, aktion(c, "beitreten", 1, { name: "Cem" }));
  gleich(s.ablegen(c.offen), false);
  const e = post.zugestellt(c, s.holen());
  gleich([e.verworfen, e.fach.stand.spieler[1].name], [true, "Ben"]);
  gleich(e.fach.stand, b.stand);
});
test("Übers Internet", "Zwei stimmen gleichzeitig ab: Beide Stimmen zählen, das Urteil fällt einmal", () => {
  let { s, a, b } = zuZweit();
  // Bis ein Wort liegt
  while (!a.stand.offen) {
    const wer = a.stand.amZug, vorn = wer ? b : a, zug = irgendwas(vorn.stand);
    const neu = werfen(vorn, aktion(vorn, zug.typ, wer, { steine: zug.steine }));
    ja(s.ablegen(neu.offen), "ablegen");
    a = post.zugestellt(a, s.holen()).fach; b = post.zugestellt(b, s.holen()).fach;
  }
  const wer = 1 - a.stand.offen.wer, vorher = a.stand;
  a = werfen(a, aktion(a, "anzweifeln", wer));
  ja(s.ablegen(a.offen), "anzweifeln");
  a = post.bestaetigt(a, a.offen.nr); b = post.zugestellt(b, s.holen()).fach;
  a = werfen(a, aktion(a, "stimmen", 0, { gueltig: false }));
  b = werfen(b, aktion(b, "stimmen", 1, { gueltig: false }));
  gleich(post.aktuell(a).phase, "nachschlagen");
  gleich([s.ablegen(a.offen), s.ablegen(b.offen)], [true, false]);
  a = post.bestaetigt(a, a.offen.nr);
  const e = post.zugestellt(b, s.holen());
  gleich([e.verworfen, post.aktuell(e.fach).phase, post.aktuell(e.fach).letzterZug.art], [false, "legen", "abgelehnt"]);
  gleich(s.ablegen(e.fach.offen), true);
  a = post.zugestellt(a, s.holen()).fach;
  gleich(a.stand.spieler[1 - wer].punkte, vorher.spieler[1 - wer].punkte - vorher.offen.punkte);
  gleich(p.bestandStimmt(a.stand), true);
});
test("Übers Internet", "Die Revanche startet nicht, wer das letzte Wort gelegt hat", () => {
  let { a } = zuZweit(), stand = a.stand;
  while (!stand.offen) { const zug = irgendwas(stand); stand = post.anwenden(stand, { ...zug, zugNr: stand.zugNr, wer: stand.amZug }).stand; }
  const gelegt = stand.offen.wer, ende = { ...tu(stand, "beenden", "ipad"), offen: stand.offen }; // wie nach dem letzten Stein
  gleich(ende.phase, "ende");
  gleich([gelegt, 1 - gelegt].map(wer => post.anwenden(ende, { typ: "neuePartie", wer, zugNr: ende.zugNr }).ok), [false, true]);
  gleich([gelegt, 1 - gelegt].map(wer => post.anwenden(ende, { typ: "annehmen", wer, zugNr: ende.zugNr }).ok), [false, true], "annehmen:");
});
test("Übers Internet", "Geht die Bestätigung verloren, wird der Zug nicht doppelt gelegt", () => {
  let { s, a, b } = zuZweit();
  const wer = a.stand.amZug;
  let vorn = wer ? b : a, hinten = wer ? a : b;
  vorn = werfen(vorn, aktion(vorn, "passen", wer));
  ja(s.ablegen(vorn.offen), "ablegen"); // die Antwort kommt nie an
  const e = post.zugestellt(vorn, s.holen());
  gleich([e.verworfen, e.fach.offen, e.fach.stand.zugNr], [false, null, 2]);
  // Auch dann nicht, wenn die andere Person inzwischen weitergespielt hat.
  hinten = post.zugestellt(hinten, s.holen()).fach;
  hinten = werfen(hinten, aktion(hinten, "passen", 1 - wer));
  ja(s.ablegen(hinten.offen), "ablegen");
  const spaet = post.zugestellt(vorn, s.holen());
  gleich([spaet.verworfen, spaet.fach.offen, spaet.fach.stand.zugNr], [false, null, 3]);
});
test("Übers Internet", "25 Partien mit Aussetzern: kein Zug verloren, kein Stein doppelt", () => {
  const w = r.zufallszahl;
  for (let i = 0; i < 25; i++) {
    let { s, a, b } = zuZweit();
    const faecher = [a, b];
    const eingeworfen = []; // Kennungen aller Züge, die ein Handy für erledigt hält
    for (let n = 0; ; n++) {
      ja(n < 20000, "Partie endet nicht");
      const wer = w(2), fach = faecher[wer], jetzt = post.aktuell(fach);
      const tat = w(4);
      if (tat === 0) { // Post holen
        const neu = s.holen(), vorher = fach.offen?.aktion;
        const e = post.zugestellt(fach, neu);
        faecher[wer] = e.fach;
        if (vorher && e.verworfen) ja(["stimmen", "anzweifeln", "zweifelZurueckziehen"].includes(vorher.typ), `${vorher.typ} verworfen`);
      } else if (tat === 1 && fach.offen) { // abschicken, die Antwort kommt nur manchmal an
        if (s.ablegen(fach.offen) && w(3)) faecher[wer] = post.bestaetigt(fach, fach.offen.nr);
      } else if (!fach.offen) {
        let zug = null;
        if (jetzt.phase === "nachschlagen") zug = { typ: "stimmen", gueltig: Boolean(w(2)) };
        else if (jetzt.offen && jetzt.offen.wer !== wer && !w(6)) zug = { typ: "anzweifeln" };
        else if (jetzt.phase === "legen" && jetzt.amZug === wer) zug = irgendwas(jetzt);
        if (zug) { const mein = aktion(fach, zug.typ, wer, zug); faecher[wer] = werfen(fach, mein); if (zug.typ !== "stimmen") eingeworfen.push(mein); }
      }
      for (const f of faecher) gleich(p.bestandStimmt(post.aktuell(f)), true);
      if (faecher.every(f => !f.offen && f.stand.phase === "ende") && faecher[0].nr === faecher[1].nr) break;
    }
    gleich(faecher[0].stand, faecher[1].stand);
    const gelegt = faecher[0].stand.verlauf.filter(z => ["gelegt", "getauscht", "gepasst"].includes(z.art)).length;
    gleich(gelegt, eingeworfen.filter(x => x.typ !== "anzweifeln").length, "Züge im Verlauf:");
  }
});
test("Übers Internet", "Briefe werden geprüft, jüngere Fassungen erkannt", () => {
  const { a } = zuZweit(), brief = post.briefSchreiben(a);
  gleich(post.briefLesen(JSON.parse(JSON.stringify(brief))), { stand: a.stand, ids: a.ids });
  gleich(post.briefLesen({ ...brief, v: post.FASSUNG + 1 }).fehler, "neuer");
  const mit = mehr => ({ ...brief, stand: { ...a.stand, ...mehr } });
  for (const kaputt of [null, {}, { ...brief, ids: "x" }, { ...brief, stand: null }, mit({ beutel: [] }), mit({ letzterZug: { art: "gelegt", wer: 0, punkte: 1 } }), mit({ letzterZug: 5 }), mit({ spieler: [] }), mit({ auslosung: [999, 999] }), mit({ abrechnung: [{}, {}] }), mit({ passenInFolge: -3 })]) gleich(post.briefLesen(kaputt).fehler, "kaputt", JSON.stringify(kaputt)?.slice(0, 40));
});

// Diese Dateien fragen beim Laden den Bildschirm. Den gibt es auf der Kommandozeile nicht.
globalThis.matchMedia ??= () => ({ matches: false });
globalThis.screen ??= { width: 390, height: 844 };
const { netzEinladungLesen } = await import("./briefkasten.js"), { einpacken, fachName } = await import("./umweg.js"), { mitLink } = await import("./hilfen.js");

const { istKurz } = await import("./zurecht.js");
test("Seite", "Nur wenn genau die Statusleiste fehlt, ist die Seite zu kurz", () => {
  gleich([istKurz({ seite: 1101, schirm: 1133, oben: 32 }), istKurz({ seite: 812, schirm: 874, oben: 62 })], [true, true], "zu kurz");
  gleich([istKurz({ seite: 1133, schirm: 1133, oben: 32 }), istKurz({ seite: 700, schirm: 1133, oben: 32 }), istKurz({ seite: 1133, schirm: 1133, oben: 0 })], [false, false, false], "volle Höhe, Tastatur, ohne Rand");
});

test("Übers Internet", "Der Link steht im Text der Einladung und lässt sich mitsamt Text einfügen", () => {
  const raum = "abcdefghijkmnpqrstuvwxyz", schluessel = "A".repeat(21) + "-_" + "b".repeat(20), text = mitLink("Lust auf eine Partie? #Wort", `https://wortotter.de/#netz=${raum}.${schluessel}`);
  ja(text.endsWith(`\n\nhttps://wortotter.de/#netz=${raum}.${schluessel}`), text);
  for (const t of [text, `${text}\nBis gleich!`]) gleich(netzEinladungLesen(t), { raum, schluessel });
  for (const t of [`https://wortotter.de/#raum=${raum}`, mitLink("Spiel mit uns.", `https://wortotter.de/#raum=${raum}`), `https://wortotter.de/#raum=${raum}\nBis gleich!`]) gleich(einladungLesen(t), { raum, vermittler: "" });
});
const FACHNAME = await fachName("abcdefghijkmnpqrstuvwxyz", "klingel");
test("Übers Internet", "Umweg: Der Name vom Fach passt zum Briefkasten und verrät den Raum nicht", () => {
  ja(/^[a-z0-9]{24}$/.test(FACHNAME) && FACHNAME !== "abcdefghijkmnpqrstuvwxyz", FACHNAME);
});
test("Übers Internet", "Umweg: Kein Brief wird zu groß, und keine Nachricht geht verloren", () => {
  const n = laenge => ({ typ: "x", t: "a".repeat(laenge) }), alle = [n(10), n(20000), n(20000), n(50000), n(5), n(5)], schlange = [...alle], briefe = [];
  while (schlange.length) briefe.push(einpacken(schlange));
  gleich(briefe.map(b => b.length), [2, 1, 1, 2]);
  gleich(briefe.flat(), alle);
  gleich(einpacken([]), []);
});

// ---------- Verlauf für die Nachlese ----------

const brettText = brett => v.brettDanach(v.LEER, Object.entries(brett).map(([feld, f]) => feld + (r.istJoker(f.stein) ? f.buchstabe.toLowerCase() : f.buchstabe)));

// ---------- Zu dritt und zu viert ----------

const spieleZug = (s, zug) => zug.typ === "wort" ? post.wortLegen(s, s.amZug, zug.steine).stand : tu(s, zug.typ, s.amZug, zug.typ === "tauschen" ? { steine: zug.steine } : {});
// Bis irgendein Wort offen liegt
function bisZumWort(s) { while (!s.offen) s = spieleZug(s, irgendwas(s)); return s; }

test("Mehr als zwei", "Es geht reihum, und nur wer dran ist, darf legen", () => {
  for (const personen of [3, 4, 5, 6]) {
    let s = partie({ personen, amZug: 1 });
    const folge = [];
    for (let i = 0; i < 2 * personen - 1; i++) {
      for (let wer = 0; wer < personen; wer++) if (wer !== s.amZug) gleich(abgelehnt(s, "passen", wer), "Du bist nicht dran");
      gleich(p.fuerSmartphone(s, s.amZug).danach, (s.amZug + 1) % personen);
      folge.push(s.amZug);
      s = tu(s, "passen", s.amZug);
    }
    gleich(folge, Array.from({ length: 2 * personen - 1 }, (_, i) => (1 + i) % personen));
  }
});
test("Mehr als zwei", "Jede Person bekommt sieben Steine, der Rest bleibt im Beutel", () => {
  for (const personen of [3, 4, 5, 6]) {
    const s = partie({ personen });
    gleich([s.spieler.map(x => x.steine.length), s.beutel.length, p.bestandStimmt(s)], [Array(personen).fill(7), 102 - 7 * personen, true]);
  }
});
test("Mehr als zwei", "Auslosung: Das beste Los fängt an, nur bei Gleichstand an der Spitze wird neu gezogen", () => {
  for (const personen of [3, 4, 5, 6]) {
    const dran = new Set();
    let hinten = 0;
    for (let i = 0; i < 300; i++) {
      const s = tu(p.neuerStand({ raum: "r", vermittlerToken: "t" }), "mitNamenStarten", "ipad", { namen: NAMENSLISTE.slice(0, personen) });
      const raenge = s.auslosung.map(r.losRang), beste = Math.min(...raenge);
      gleich([raenge.length, raenge.filter(x => x === beste).length, s.amZug], [personen, 1, raenge.indexOf(beste)]);
      if (new Set(raenge).size < personen) hinten++;
      dran.add(s.amZug);
    }
    gleich([...dran].sort(), [...Array(personen).keys()]);
    ja(hinten > 0, "Gleichstand hinter der Spitze kam nicht vor");
  }
});
test("Mehr als zwei", "Schluss ist, wenn alle zweimal hintereinander gepasst haben", () => {
  for (const [personen, bis] of [[2, 4], [3, 6], [4, 8], [6, 12]]) {
    let s = partie({ personen });
    for (let i = 1; i < bis; i++) {
      s = tu(s, "passen", s.amZug);
      gleich([s.phase, p.fuerSmartphone(s, s.amZug).passenBeendet], ["legen", i === bis - 1], `${personen} Personen, ${i} gepasst:`);
    }
    gleich(tu(s, "passen", s.amZug).phase, "ende");
  }
});
test("Mehr als zwei", "Wer fertig ist, bekommt die Restpunkte von allen. Das letzte Wort dürfen alle anderen anzweifeln", () => {
  let s = partie({ personen: 4, steine: ["E", "XA", "Q", "N"], beutel: 0, brett: [["D", "H1"]] });
  const start = s;
  s = tu(lege(s, "E", "I1", "w"), "zugLegen", 0);
  gleich([s.phase, s.abrechnung], ["ende", [20, -9, -10, -1]]);
  const vorher = s.spieler.map(x => x.punkte);
  for (const zweifler of [1, 2, 3]) {
    const offen = tu(s, "anzweifeln", zweifler);
    gleich([offen.phase, offen.amZug, offen.abrechnung], ["nachschlagen", 1, null], "weiter ginge es mit der nächsten Person:");
    gleich(tu(offen, "urteil", "ipad", { gueltig: true }).spieler.map((x, i) => x.punkte - vorher[i]), [0, 1, 2, 3].map(i => i === zweifler ? -5 : 0));
    const nicht = tu(offen, "urteil", "ipad", { gueltig: false });
    gleich([nicht.phase, nicht.amZug, nicht.spieler.map(x => x.steine)], ["legen", 1, start.spieler.map(x => x.steine)]);
  }
  gleich(tu(partie({ personen: 3, steine: ["E", "XA", "Q"], beutel: 0 }), "beenden", "ipad").abrechnung, [-1, -9, -10], "vorzeitig verlieren alle:");
});
test("Mehr als zwei", "Anzweifeln dürfen alle anderen, bis die nächste Person ihren ersten Stein legt", () => {
  const s = bisZumWort(partie({ personen: 4 })), { wer } = s.offen, andere = [0, 1, 2, 3].filter(i => i !== wer);
  if (s.phase === "ende") return;
  gleich([0, 1, 2, 3].map(i => p.fuerSmartphone(s, i).anzweifelbar), [0, 1, 2, 3].map(i => i !== wer));
  abgelehnt(s, "anzweifeln", wer);
  for (const zweifler of andere) {
    const t = tu(s, "anzweifeln", zweifler);
    gleich([t.phase, p.zweiflerVon(t), p.fuerSmartphone(t, wer).zweifler], ["nachschlagen", zweifler, zweifler]);
    for (const i of [0, 1, 2, 3]) if (i !== zweifler) abgelehnt(t, "zweifelZurueckziehen", i);
    for (const i of andere) abgelehnt(t, "anzweifeln", i);
    const zurueck = tu(t, "zweifelZurueckziehen", zweifler);
    gleich([zurueck.phase, zurueck.amZug, zurueck.offen.wer, zurueck.zweifler], ["legen", s.amZug, wer, null]);
    const gilt = tu(t, "urteil", "ipad", { gueltig: true }), giltNicht = tu(t, "urteil", "ipad", { gueltig: false });
    gleich(gilt.spieler.map((x, i) => x.punkte - s.spieler[i].punkte), [0, 1, 2, 3].map(i => i === zweifler ? -r.STRAFE_ANZWEIFELN : 0), "nur wer gezweifelt hat, zahlt:");
    gleich([gilt.letzterZug.zweifler, gilt.amZug, gilt.offen], [zweifler, s.amZug, null]);
    gleich(giltNicht.spieler.map((x, i) => x.punkte - s.spieler[i].punkte), [0, 1, 2, 3].map(i => i === wer ? -s.offen.punkte : 0));
    gleich([giltNicht.amZug, giltNicht.letzterZug.art, p.bestandStimmt(giltNicht)], [s.amZug, "abgelehnt", true]);
  }
  const { steine } = s.spieler[s.amZug], stein = steine.find(n => !r.istJoker(n)), frei = Array.from({ length: 225 }, (_, i) => r.feldName(i % 15, Math.floor(i / 15))).find(f => !s.brett[f]);
  const gelegt = tu(tu(s, "steinWaehlen", s.amZug, { stein }), "feldTippen", "ipad", { feld: frei });
  gleich([0, 1, 2, 3].map(i => p.fuerSmartphone(gelegt, i).anzweifelbar), [false, false, false, false]);
});
test("Mehr als zwei", "Abstimmen: Es gilt, was mehr als die Hälfte sagt", () => {
  for (const [personen, noetig] of [[2, 2], [3, 2], [4, 3]]) for (const gueltig of [true, false]) {
    let s = bisZumWort(partie({ personen }));
    gleich(p.mehrheit(s), noetig);
    s = tu(s, "anzweifeln", p.naechste(s, s.offen.wer));
    s = tu(s, "stimmen", 0, { gueltig: !gueltig });
    s = tu(s, "stimmen", 0, { gueltig }); // umentschieden zählt einmal
    for (let i = 1; i < noetig; i++) {
      gleich(s.phase, "nachschlagen", `${personen} Personen, ${i} Stimmen:`);
      s = tu(s, "stimmen", i, { gueltig });
    }
    gleich([s.phase === "nachschlagen", s.stimmen, s.letzterZug.art], [false, null, gueltig ? "gelegt" : "abgelehnt"]);
  }
});
test("Mehr als zwei", "Aussteigen: Steine in den Beutel, Punkte bleiben, die anderen spielen weiter", () => {
  let s = partie({ personen: 4, amZug: 1 });
  s.spieler[1].punkte = 30;
  s = tu(s, "steinWaehlen", 1, { stein: s.spieler[1].steine.find(n => !r.istJoker(n)) });
  s = tu(s, "feldTippen", "ipad", { feld: "A1" });
  const beutel = s.beutel.length, a = tu(s, "aussteigen", "ipad", { person: 1 });
  gleich([a.amZug, a.zugNr, a.entwurf, a.beutel.length, a.spieler[1].steine, a.spieler[1].punkte, p.dabei(a)], [2, s.zugNr + 1, [], beutel + 7, [], 30, [0, 2, 3]]);
  gleich([p.bestandStimmt(a), p.pruefeStand(a), p.passenBisEnde(a), p.mehrheit(a)], [true, null, 6, 2]);
  const b = tu(a, "aussteigen", "ipad", { person: 0 });
  gleich([b.amZug, b.zugNr, p.naechste(b, 3)], [2, a.zugNr, 2], "wer nicht dran war, ändert die Reihe nicht:");
  abgelehnt(b, "aussteigen", "ipad", { person: 0 });
  gleich(abgelehnt(b, "aussteigen", "ipad", { person: 2 }), "Zu zweit könnt ihr die Partie nur beenden");
  for (const typ of ["passen", "sortieren", "anzweifeln"]) abgelehnt(b, typ, 1, { steine: [] });
  let c = b;
  const dran = [];
  while (c.phase !== "ende") { dran.push(c.amZug); c = tu(c, "passen", c.amZug); }
  gleich([dran, c.abrechnung[0], c.abrechnung[1], c.spieler[1].punkte], [[2, 3, 2, 3], 0, 0, 30]);
  gleich(r.sieger(c.spieler).some(i => i < 2), false, "auch mit den meisten Punkten gewinnt nicht, wer nicht mehr da ist:");
  const neu = tu(c, "neuePartie", "ipad");
  gleich([neu.spieler.map(x => [x.name, Boolean(x.raus)]), neu.spieler.length === neu.auslosung.length], [[["Cem", false], ["Dora", false]], true]);
});
test("Spielende", "Aufgeben zu zweit: Die andere Person gewinnt, die Punkte bleiben", () => {
  for (const wer of [0, 1]) {
    let s = lege(partie({ steine: ["HAUSENT", "QYXEEEE"] }), "HA", "H8", "w");
    s.spieler[wer].punkte = 80;
    const e = tu(s, "aufgeben", wer);
    gleich([e.phase, e.entwurf, e.abrechnung, e.spieler[wer].punkte, r.sieger(e.spieler)], ["ende", [], [0, 0], 80, [1 - wer]], "auch wer vorn liegt, verliert:");
    gleich([p.pruefeStand(e), p.bestandStimmt(e), p.fuerSmartphone(e, 0).leute.map(l => l.aufgegeben)], [null, true, [wer === 0, wer === 1]]);
    for (const typ of ["aufgeben", "anzweifeln", "passen"]) abgelehnt(e, typ, 1 - wer);
    gleich(p.ausDatei(p.alsDatei(e).text, neu).stand.spieler.map(x => Boolean(x.aufgegeben)), [wer === 0, wer === 1]);
    gleich(tu(e, "neuePartie", "ipad").spieler.some(x => x.aufgegeben), false, "die Revanche fängt frisch an:");
  }
  let s = partie({ steine: ["HAUSENT", null] });
  s = tu(tu(lege(s, "HAUS", "H8", "w"), "zugLegen", 0), "anzweifeln", 1);
  const e = tu(s, "aufgeben", 1);
  gleich([e.phase, e.offen, e.zweifler, p.pruefeStand(e)], ["ende", null, null, null], "auch während ein Wort geprüft wird:");
  for (const falsch of [x => { x.spieler[0].aufgegeben = true; }, x => { x.phase = "legen"; }, x => { x.spieler[1].aufgegeben = 1; }]) { const x = structuredClone(e); falsch(x); ja(p.pruefeStand(x), String(falsch)); }
});
test("Mehr als zwei", "Aufgeben heißt aussteigen, bis nur noch zwei da sind", () => {
  let s = partie({ personen: 3, amZug: 1 });
  s = tu(s, "aufgeben", 1);
  gleich([s.phase, s.amZug, p.dabei(s), s.spieler.some(x => x.aufgegeben)], ["legen", 2, [0, 2], false]);
  s = tu(s, "aufgeben", 0);
  gleich([s.phase, r.sieger(s.spieler), s.abrechnung, p.pruefeStand(s)], ["ende", [2], [0, 0, 0], null]);
});
test("Übers Internet", "Aufgeben gilt auch, wenn die andere Person inzwischen gezogen hat", () => {
  let { s, a, b } = zuZweit();
  const dran = post.aktuell(a).amZug, [ich, du] = dran ? [a, b] : [b, a], wer = 1 - dran;
  const meins = werfen(ich, aktion(ich, "aufgeben", wer)), seins = werfen(du, aktion(du, "passen", dran));
  ja(s.ablegen(seins.offen), "passen");
  const e = post.zugestellt(meins, s.holen());
  gleich([e.verworfen, post.aktuell(e.fach).phase, r.sieger(post.aktuell(e.fach).spieler)], [false, "ende", [dran]]);
  ja(s.ablegen(e.fach.offen), "aufgeben");
  gleich(post.aktuell(post.zugestellt(post.bestaetigt(seins, seins.offen.nr), s.holen()).fach).phase, "ende");
});
test("Mehr als zwei", "Steigt aus, wer das offene Wort gelegt hat, gilt es. Steigt jemand anderes aus, bleibt es offen", () => {
  let s; do s = bisZumWort(partie({ personen: 3 })); while (s.phase === "ende");
  const { wer } = s.offen;
  gleich(tu(s, "aussteigen", "ipad", { person: wer }).offen, null);
  const weiter = tu(s, "aussteigen", "ipad", { person: s.amZug });
  gleich([weiter.offen.wer, weiter.amZug, p.darfZweifeln(weiter, s.amZug), p.darfZweifeln(weiter, weiter.amZug)], [wer, 3 - wer - s.amZug, false, true]);
  gleich(p.pruefeStand(weiter), null);
});
test("Mehr als zwei", "In der Lobby lassen sich Plätze tauschen", () => {
  let s = p.neuerStand({ raum: "r", vermittlerToken: "t" });
  for (let i = 0; i < 3; i++) s = tu(s, "beitreten", "ipad", { geraet: GERAETE[i], name: NAMENSLISTE[i] });
  gleich(tu(s, "plaetzeTauschen", "ipad", { person: 0, mit: 2 }).spieler.map(x => x.name), ["Cem", "Ben", "Anna"]);
  for (const falsch of [{ person: 0, mit: 0 }, { person: 0, mit: 3 }, { person: -1, mit: 1 }]) abgelehnt(s, "plaetzeTauschen", "ipad", falsch);
  abgelehnt(tu(s, "starten", "ipad"), "plaetzeTauschen", "ipad", { person: 0, mit: 1 });
});
test("Mehr als zwei", "Kein Handy erfährt fremde Steine, die ganze Partie lang", () => {
  for (const personen of [3, 4, 5, 6]) {
    let s = partie({ personen }), n = 0;
    while (s.phase !== "ende") {
      for (let ich = 0; ich < personen; ich++) {
        const sicht = p.fuerSmartphone(s, ich), text = JSON.stringify(sicht), nummern = [...sicht.steine.map(x => x.stein), ...sicht.imEntwurf];
        gleich(nummern.every(nr => s.spieler[ich].steine.includes(nr)), true);
        gleich([sicht.sitz, sicht.leute.map(x => x.anzahlSteine)], [ich, s.spieler.map(x => x.steine.length)]);
        for (const geheim of ["token", "verlauf", "bank", "gelegt", "gezogen", "beutel", "raum"]) gleich(text.includes(`"${geheim}":`), false, geheim);
        n++;
      }
      s = spieleZug(s, irgendwas(s));
    }
    ja(n > 20, "zu kurz");
  }
});
test("Mehr als zwei", "Nur mit iPad und Codes bleibt es bei zwei: Der Beutel hat nur zwei Enden", () => {
  const leer = p.neuerStand({ raum: "r", vermittlerToken: "t" });
  abgelehnt(leer, "offlineStarten", "ipad", { namen: ["Anna", "Ben", "Cem"], kennung: p.neueKennung() });
  abgelehnt(leer, "mitNamenStarten", "ipad", { namen: ["Anna"] });
  abgelehnt(leer, "mitNamenStarten", "ipad", { namen: ["Anna", "Ben", "anna"] });
  abgelehnt(leer, "mitNamenStarten", "ipad", { namen: [...NAMENSLISTE, "Gero"] });
  ja(p.pruefeStand({ ...partie({ personen: 3 }), offline: { kennung: p.neueKennung(), nr: 1, faellig: false } }), "ein Stand mit dreien und Codes ist kaputt");
});
test("Mehr als zwei", "Sichern und Laden mitten in der Partie, auch wenn jemand ausgestiegen ist", () => {
  let s = partie({ personen: 4 });
  for (let i = 0; i < 5; i++) s = spieleZug(s, irgendwas(s));
  s = tu(s, "aussteigen", "ipad", { person: 2 });
  const { stand } = p.ausDatei(p.alsDatei(s).text, neu);
  gleich([stand.spieler, stand.amZug, stand.zugNr, stand.verlauf], [s.spieler, s.amZug, s.zugNr, s.verlauf]);
  gleich(p.pruefeStand(stand), null);
  for (const kaputt of [
    { spieler: [...s.spieler, s.spieler[0]] },
    { amZug: 2 }, // ist ausgestiegen
    { spieler: s.spieler.map((x, i) => ({ ...x, raus: i < 3 || undefined })) },
    { spieler: s.spieler.map((x, i) => i === 1 ? { ...x, raus: true } : x) } // hat noch Steine
  ]) ja(p.pruefeStand({ ...s, ...kaputt }), JSON.stringify(Object.keys(kaputt)));
});
test("Mehr als zwei", "Wer gelegt hat und wer zweifelt, muss eine Zahl sein, die es gibt", () => {
  for (const personen of [2, 3]) {
    const s = bisZumWort(partie({ personen })), n = tu(s, "anzweifeln", p.naechste(s, s.offen.wer));
    gleich([p.pruefeStand(s), p.pruefeStand(n)], [null, null]);
    for (const wer of ["0", "length", "map", 9, null, undefined, 0.5]) ja(p.pruefeStand({ ...s, offen: { ...s.offen, wer } }), `offen von ${wer}`);
    if (personen > 2) for (const zweifler of ["1", "length", 9, null, undefined, s.offen.wer]) ja(p.pruefeStand({ ...n, zweifler }), `Zweifel von ${zweifler}`);
    // Eine Datei schreibt den Zweifel nie mit. Steht er doch darin, muss der geladene Stand stimmen.
    const { stand } = p.ausDatei(btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(n)))), neu);
    gleich([p.pruefeStand(stand), stand.zweifler], [null, n.zweifler]);
  }
});
test("Mehr als zwei", "Stände zu zweit aus älteren Fassungen laden weiter", () => {
  let s = bisZumWort(partie());
  if (s.phase === "ende") return;
  const alt = x => { const { zweifler, erwartet, ...rest } = structuredClone(x); return rest; };
  gleich(p.pruefeStand(p.anheben(alt(s))), null);
  const streit = p.anheben(alt(tu(s, "anzweifeln", 1 - s.offen.wer))); // mitten im Nachschlagen, ohne zweifler
  gleich([p.pruefeStand(streit), p.zweiflerVon(streit)], [null, 1 - s.offen.wer]);
  gleich(tu(streit, "urteil", "ipad", { gueltig: true }).spieler[1 - s.offen.wer].punkte, s.spieler[1 - s.offen.wer].punkte - r.STRAFE_ANZWEIFELN);
  ja(p.ausDatei(p.alsDatei(alt(s)).text, neu).stand);
});
test("Mehr als zwei", "Jedes Handy erfährt je Platz, wer verbunden ist, und sich selbst am eigenen Platz", () => {
  let s = partie({ personen: 4 });
  const da = [true, false, true, false];
  for (let ich = 0; ich < 4; ich++) gleich(p.fuerSmartphone(s, ich, da).leute.map(x => x.verbunden), da);
  s = tu(s, "aussteigen", "ipad", { person: 2 });
  gleich(p.fuerSmartphone(s, 0, da).leute.map(x => [x.verbunden, x.raus]), [[true, false], [false, false], [true, true], [false, false]]);
});
test("Mehr als zwei", "Nach dem Tausch der Plätze geht es in der neuen Reihenfolge reihum", () => {
  let s = p.neuerStand({ raum: "r", vermittlerToken: "t" });
  for (let i = 0; i < 4; i++) s = tu(s, "beitreten", "ipad", { geraet: GERAETE[i], name: NAMENSLISTE[i] });
  s = tu(tu(s, "plaetzeTauschen", "ipad", { person: 1, mit: 3 }), "starten", "ipad");
  const reihe = s.spieler.map(x => x.name), dran = [];
  gleich(reihe, [0, 3, 2, 1].map(i => NAMENSLISTE[i]));
  for (let i = 0, erste = s.amZug; i < 4; i++) { gleich(s.amZug, (erste + i) % 4); dran.push(s.spieler[s.amZug].name); s = tu(s, "passen", s.amZug); }
  gleich([...dran].sort(), [...reihe].sort());
});
test("Mehr als zwei", "Ganze Partien mit Zweifeln und Aussteigen: Verlauf, Zettel und Nachlese stimmen", () => {
  const n = zaehlen(), w = r.zufallszahl;
  let raus = 0;
  for (const personen of [3, 4, 5, 6]) for (let i = 0; i < 20; i++) {
    const { s, zuege } = ganzePartie(partie({ personen, amZug: w(personen) }), x => {
      if (p.dabei(x).length < 3 || w(25)) return x;
      const da = p.dabei(x);
      raus++;
      return tu(x, "aussteigen", "ipad", { person: da[w(da.length)] });
    });
    n.dazu(zuege);
    gleich(p.bestandStimmt(s), true);
    gleich(v.ausgestiegen(s.verlauf).sort(), s.spieler.flatMap((x, i) => x.raus ? [i] : []));
    s.spieler.forEach((sp, i) => {
      const summen = p.rechnungVon(s, i).filter(z => z.art === "summe");
      gleich(summen.at(-1)?.wert ?? 0, sp.punkte, "Zettel:");
    });
  }
  n.alles();
  ja(raus > 0, "niemand ist ausgestiegen");
});

// ---------- Übers Internet zu dritt und zu viert ----------

// Alle Handys am Briefkasten. Jedes holt sich nach jedem Brief den neuen Stand.
function zuMehrt(personen, kommen = personen) {
  const s = server(), faecher = [werfen(post.neuesFach(), { id: `e${++laufnummer}`, typ: "eroeffnen", name: "Anna", personen })];
  ja(s.ablegen(faecher[0].offen), "eröffnen");
  faecher[0] = post.bestaetigt(faecher[0], 1);
  for (let i = 1; i < kommen; i++) {
    let f = post.zugestellt(post.neuesFach(), s.holen()).fach;
    gleich(f.stand.phase, "lobby", `${i} von ${personen} sind da:`);
    f = werfen(f, aktion(f, "beitreten", i, { name: NAMENSLISTE[i] }));
    ja(s.ablegen(f.offen), "beitreten");
    faecher.push(post.bestaetigt(f, f.offen.nr));
  }
  return { s, faecher: faecher.map(f => post.zugestellt(f, s.holen()).fach) };
}

test("Übers Internet", "Los geht es, sobald alle da sind, oder früher, wenn die einladende Person will", () => {
  for (const personen of [3, 4, 5, 6]) {
    const { faecher } = zuMehrt(personen);
    for (const f of faecher) gleich([f.stand.phase, f.stand.spieler.map(x => x.name)], ["legen", NAMENSLISTE.slice(0, personen)]);
  }
  let { s, faecher: [a, b] } = zuMehrt(4, 2);
  gleich(a.stand.phase, "lobby");
  gleich(post.einwerfen(b, aktion(b, "starten", 1)).ok, false, "wer nur beigetreten ist, startet nicht:");
  a = werfen(a, aktion(a, "starten", 0));
  ja(s.ablegen(a.offen));
  b = post.zugestellt(b, s.holen()).fach;
  gleich([b.stand.phase, b.stand.spieler.length], ["legen", 2]);
  const allein = zuMehrt(4, 1).faecher[0];
  gleich(post.einwerfen(allein, aktion(allein, "starten", 0)).fehler, "Es fehlt noch jemand");
});
test("Übers Internet", "Treten zwei gleichzeitig bei und beide haben Platz, sind beide dabei", () => {
  const { s } = zuMehrt(4, 2), frisch = () => post.zugestellt(post.neuesFach(), s.holen()).fach;
  let c = frisch(), d = frisch();
  c = werfen(c, aktion(c, "beitreten", 2, { name: "Cem" }));
  d = werfen(d, aktion(d, "beitreten", 2, { name: "Dora" }));
  gleich([s.ablegen(c.offen), s.ablegen(d.offen)], [true, false]);
  const e = post.zugestellt(d, s.holen());
  gleich([e.verworfen, post.aktuell(e.fach).spieler.map(x => [x.token, x.name]), post.aktuell(e.fach).phase],
    [false, [["platz-0", "Anna"], ["platz-1", "Ben"], ["platz-2", "Cem"], ["platz-3", "Dora"]], "legen"]);
  ja(s.ablegen(e.fach.offen));
  // Kommt jemand mit demselben Namen dazwischen, muss die zweite Person neu wählen.
  const { s: t } = zuMehrt(4, 2);
  let x = post.zugestellt(post.neuesFach(), t.holen()).fach, y = post.zugestellt(post.neuesFach(), t.holen()).fach;
  x = werfen(x, aktion(x, "beitreten", 2, { name: "Cem" }));
  y = werfen(y, aktion(y, "beitreten", 2, { name: "cem" }));
  ja(t.ablegen(x.offen));
  gleich(post.zugestellt(y, t.holen()).verworfen, true);
});
test("Übers Internet", "Ein Zweifel trifft nur das Wort, das gemeint war, auch wenn gleichzeitig jemand fertig wird", () => {
  // Anna legt DE. Ben macht mit dem letzten Stein DER daraus, während Cem noch DE anzweifelt. Die Zugnummer bleibt gleich.
  let s = tu(lege(partie({ personen: 3, steine: ["EX", "R", "Q"], beutel: 0, brett: [["D", "H1"]] }), "E", "I1", "w"), "zugLegen", 0);
  const fach = { nr: 5, stand: s, ids: [], offen: null }, zug = lege(s, "R", "J1", "w").entwurf;
  const b = werfen(fach, aktion(fach, "wort", 1, { steine: zug })), c = werfen(fach, aktion(fach, "anzweifeln", 2, { gegen: 0 }));
  gleich([post.aktuell(b).phase, post.aktuell(b).zugNr, post.aktuell(b).offen.wer], ["ende", s.zugNr, 1]);
  const e = post.zugestellt(c, { nr: 6, stand: b.offen.stand, ids: b.offen.ids });
  gleich([e.verworfen, post.aktuell(e.fach).phase], [true, "ende"]);
  gleich(post.aktuell(werfen(e.fach, aktion(e.fach, "anzweifeln", 2, { gegen: 1 }))).zweifler, 2, "das neue Wort darf Cem natürlich anzweifeln:");
  gleich(post.anwenden(s, { typ: "anzweifeln", wer: 2, zugNr: s.zugNr }).ok, true, "ohne die Angabe wie früher:");
});
test("Übers Internet", "Zu zweit bleiben die Briefe, wie sie waren. Ab drei und ab fünf brauchen alle eine neuere Fassung", () => {
  const { faecher: [a] } = zuMehrt(2), { faecher: [b] } = zuMehrt(3), { faecher: [c] } = zuMehrt(3, 1), { faecher: [d] } = zuMehrt(4), { faecher: [e] } = zuMehrt(5), { faecher: [f] } = zuMehrt(6, 1);
  gleich([a, b, c, d, e, f].map(f => post.briefSchreiben(f).v), [1, 2, 2, 2, 3, 3]);
  for (const f of [a, b, c]) gleich(post.briefLesen(JSON.parse(JSON.stringify(post.briefSchreiben(f)))), { stand: f.stand, ids: f.ids });
  // Eine Einladung aus der alten Fassung kennt die Zahl der Plätze nicht: Es bleiben zwei.
  const { erwartet, ...alt } = zuMehrt(2, 1).faecher[0].stand;
  const da = post.briefLesen({ v: 1, ids: ["e"], stand: alt });
  gleich(post.anwenden(da.stand, { typ: "beitreten", wer: 1, zugNr: 0, name: "Ben" }).stand.phase, "legen");
  const kaputt = mehr => post.briefLesen({ ...post.briefSchreiben(b), stand: { ...b.stand, ...mehr } }).fehler;
  gleich([kaputt({}), kaputt({ passenInFolge: 6 }), kaputt({ passenInFolge: 7 }), kaputt({ erwartet: 9 }), kaputt({ auslosung: b.stand.auslosung.slice(1) }), kaputt({ letzterZug: { wer: 3, art: "gepasst", punkte: 0 } }), kaputt({ letzterZug: { wer: 0, art: "gepasst", punkte: 0, zweifler: 7 } }),
    kaputt({ spieler: b.stand.spieler.map(x => ({ ...x, token: "platz-0" })) })], [undefined, undefined, "kaputt", "kaputt", "kaputt", "kaputt", "kaputt", "kaputt"]);
});
test("Übers Internet", "16 Partien zu dritt und zu viert mit Aussetzern, Zweifeln, Abstimmen und Aussteigen", () => {
  const w = r.zufallszahl;
  let raus = 0, urteile = 0;
  for (let i = 0; i < 16; i++) {
    const personen = 3 + i % 2, { s, faecher } = zuMehrt(personen);
    for (let n = 0; ; n++) {
      ja(n < 40000, "Partie endet nicht");
      const ich = w(personen), fach = faecher[ich], jetzt = post.aktuell(fach), tat = w(4);
      if (tat < 2) faecher[ich] = post.zugestellt(fach, s.holen()).fach;
      else if (fach.offen) { if (s.ablegen(fach.offen) && w(3)) faecher[ich] = post.bestaetigt(fach, fach.offen.nr); }
      else if (!jetzt.spieler[ich].raus) {
        let zug = null;
        if (jetzt.phase === "nachschlagen") { zug = { typ: "stimmen", gueltig: Boolean(w(2)) }; urteile++; }
        else if (p.darfZweifeln(jetzt, ich) && !w(6)) zug = { typ: "anzweifeln" };
        else if (jetzt.phase === "legen" && p.dabei(jetzt).length > 2 && !w(120)) { zug = { typ: "aussteigen", person: w(personen) }; raus++; }
        else if (jetzt.phase === "legen" && jetzt.amZug === ich) zug = irgendwas(jetzt);
        const e = zug && post.einwerfen(fach, aktion(fach, zug.typ, ich, zug));
        if (e?.ok) faecher[ich] = e.fach;
      }
      gleich(p.bestandStimmt(post.aktuell(faecher[ich])), true);
      if (faecher.every(f => !f.offen && f.stand.phase === "ende" && f.nr === faecher[0].nr)) break;
    }
    for (const f of faecher) gleich(f.stand, faecher[0].stand);
    ja(v.zuegeAus(faecher[0].stand.verlauf, personen), "Der Verlauf hat Lücken");
    gleich(post.briefLesen(JSON.parse(JSON.stringify(post.briefSchreiben(faecher[0])))).stand, faecher[0].stand);
  }
  ja(raus > 0 && urteile > 0, "nicht alles kam vor");
});

// Schreibt neben der Partie her, was die Nachlese später aus dem Verlauf lesen soll.
function mitschreiber() {
  const zuege = [];
  return {
    zuege,
    vorher(s, zug) {
      const art = { wort: "gelegt", tauschen: "getauscht", passen: "gepasst" }[zug.typ];
      zuege.push({ nr: zuege.length, wer: s.amZug, art, bank: sortiert(s.spieler[s.amZug].steine), brett: brettText(s.brett), beutel: s.beutel.length,
        gelegt: (zug.steine ?? []).filter(() => art === "gelegt").map(e => e.feld + (r.istJoker(e.stein) ? e.buchstabe.toLowerCase() : e.buchstabe)) });
    },
    nachher(s) { Object.assign(zuege.at(-1), { stand: s.spieler.map((p, i) => p.punkte - (s.abrechnung?.[i] ?? 0)) }); },
    abgelehnt() { zuege.at(-1).art = "abgelehnt"; },
    vergleichen(s) {
      const ist = v.zuegeAus(s.verlauf, s.spieler.length);
      ja(ist, "Der Verlauf hat Lücken");
      gleich(ist.map(({ nr, wer, art, bank, brett, beutel, gelegt, stand }) => ({ nr, wer, art, bank: [...bank].sort().join(""), brett, beutel, gelegt, stand })), zuege);
      const partie = v.partieAus(s);
      gleich(Boolean(partie), zuege.some(z => z.art === "gelegt"), "aufgehoben:");
      if (partie) gleich(v.endstandVon(v.partieLesen(JSON.parse(JSON.stringify(partie))), partie.abrechnung), s.spieler.map(p => p.punkte));
      return zuege;
    }
  };
}
// Wie oft kam was vor? Sonst prüft ein Test womöglich gar nichts.
const zaehlen = () => { const n = {}; return { dazu(zuege) { for (const z of zuege) { n[z.art] = (n[z.art] ?? 0) + 1; if (z.gelegt.some(g => g.at(-1) !== g.at(-1).toUpperCase())) n.joker = (n.joker ?? 0) + 1; } }, alles() { for (const art of ["gelegt", "getauscht", "gepasst", "abgelehnt", "joker"]) ja(n[art] > 0, `${art} kam nicht vor`); } }; };

const irgendeinZug = s => r.zufallszahl(12) ? irgendwas(s) : { typ: "passen" }; // auch mal passen, obwohl etwas ginge

// Eine ganze Partie auf einem Gerät: iPad mit Handys, iPad ohne Internet, ein Handy reihum
function ganzePartie(s, unterwegs = x => x) {
  const m = mitschreiber(), w = r.zufallszahl;
  for (;;) {
    while (s.offen && !w(5)) { // auch das letzte Wort, auch zweimal hintereinander
      const andere = p.dabei(s).filter(i => i !== s.offen.wer), zweifler = andere[w(andere.length)];
      s = tu(s, "anzweifeln", zweifler);
      if (!w(3)) { s = tu(s, "zweifelZurueckziehen", zweifler); continue; }
      const gueltig = Boolean(w(2));
      s = tu(s, "urteil", "ipad", { gueltig });
      if (!gueltig) m.abgelehnt();
      m.nachher(s);
    }
    if (s.phase === "ende") return { s, zuege: m.vergleichen(s) };
    s = unterwegs(s);
    const zug = irgendeinZug(s);
    m.vorher(s, zug);
    s = zug.typ === "wort" ? post.wortLegen(s, s.amZug, zug.steine).stand : tu(s, zug.typ, s.amZug, zug.typ === "tauschen" ? { steine: zug.steine } : {});
    m.nachher(s);
  }
}

// Bis jemand mit dem letzten Stein fertig wird. null, wenn die Partie anders endet.
function ganzePartieBisZuletzt() {
  let s = partie();
  while (s.phase !== "ende") { const zug = irgendwas(s); s = zug.typ === "wort" ? post.wortLegen(s, s.amZug, zug.steine).stand : tu(s, zug.typ, s.amZug, zug.typ === "tauschen" ? { steine: zug.steine } : {}); }
  return s.offen ? s : null;
}

test("Verlauf", "Jedes Brett und jedes Bänkchen lässt sich nachbauen: iPad, iPad ohne Internet, ein Handy reihum", () => {
  const wege = [() => partie(), () => offlinePartie(), () => tu(p.neuerStand({ raum: "ohne", vermittlerToken: "ohne" }), "mitNamenStarten", "ipad", { namen: ["Anna", "Ben"] })];
  for (const weg of wege) {
    const n = zaehlen();
    for (let i = 0; i < 25; i++) n.dazu(ganzePartie(weg()).zuege);
    n.alles();
  }
});
test("Verlauf", "Auch nach Sichern und Laden mitten in der Partie", () => {
  for (let i = 0; i < 10; i++) ganzePartie(partie(), s => r.zufallszahl(4) ? s : p.ausDatei(p.alsDatei(s).text, neu).stand);
});
test("Verlauf", "Zwei Handys mit QR-Codes: Jedes schreibt selbst mit, beide wissen dasselbe", () => {
  const n = zaehlen(), w = r.zufallszahl;
  for (let i = 0; i < 40; i++) {
    const m = mitschreiber(), start = tu(p.neuerStand({ raum: "ohne", vermittlerToken: "ohne" }), "mitNamenStarten", "ipad", { namen: ["Anna", "Ben"] });
    const handys = [{ kennung: KENNUNG, nr: 0, ich: 0, stand: start }, null];
    let spaeter = !w(3); // die erste Person legt schon, bevor jemand ihren ersten Code gescannt hat
    const zeigen = (wer, urteil = null) => {
      const h = handys[wer], e = packen.zugAbschicken({ kennung: KENNUNG, nr: ++h.nr, von: wer, urteil, stand: h.stand });
      h.stand = e.stand;
      if (spaeter && h.nr === 1 && h.stand.amZug === wer) return;
      const da = packen.zugAnnehmen(handys[1 - wer], packen.zugAuspacken(e.text));
      ja(da.h, da.fehler);
      handys[1 - wer] = da.h;
    };
    zeigen(0);
    let getauschtVorher = false;
    for (;;) {
      const vorn = handys.find(h => h && (h.stand.phase === "ende" ? h.stand.offen && h.stand.offen.wer !== h.ich : h.stand.amZug === h.ich));
      if (!vorn) break;
      const { ich } = vorn;
      let s = vorn.stand, urteil = null;
      if (s.offen && s.offen.wer !== ich && !w(5)) {
        const gueltig = Boolean(w(2));
        s = tu(tu(s, "anzweifeln", ich), "urteil", "ipad", { gueltig });
        urteil = gueltig ? "gilt" : "giltNicht";
        if (!gueltig) m.abgelehnt();
        m.nachher(s);
      } else if (s.phase === "ende") break;
      if (s.phase !== "ende") {
        const zug = irgendeinZug(s);
        if (!handys[1]) getauschtVorher = zug.typ === "tauschen";
        m.vorher(s, zug);
        s = zug.typ === "wort" ? post.wortLegen(s, ich, zug.steine).stand : tu(s, zug.typ, ich, zug.typ === "tauschen" ? { steine: zug.steine } : {});
        m.nachher(s);
      }
      vorn.stand = s;
      zeigen(ich, urteil);
    }
    n.dazu(m.vergleichen(handys[0].stand));
    // Wer erst nach einem Tausch dazukam, weiß nicht, was weg ist. Dann keine Nachlese statt einer halben.
    if (getauschtVorher) gleich(v.partieAus(handys[1].stand), null);
    else m.vergleichen(handys[1].stand);
  }
  n.alles();
});
test("Verlauf", "Übers Internet reist er mit", () => {
  const n = zaehlen(), w = r.zufallszahl;
  for (let i = 0; i < 15; i++) {
    let { s: post_, a, b } = zuZweit();
    const faecher = [a, b], m = mitschreiber();
    const los = (wer, typ, mehr) => {
      faecher[wer] = werfen(faecher[wer], aktion(faecher[wer], typ, wer, mehr));
      ja(post_.ablegen(faecher[wer].offen), typ);
      faecher[wer] = post.bestaetigt(faecher[wer], faecher[wer].offen.nr);
      faecher[1 - wer] = post.zugestellt(faecher[1 - wer], post_.holen()).fach;
    };
    for (;;) {
      const s = faecher[0].stand;
      if (s.offen && !w(5)) {
        const gueltig = Boolean(w(2)), wer = 1 - s.offen.wer;
        los(wer, "anzweifeln");
        los(0, "stimmen", { gueltig }); los(1, "stimmen", { gueltig });
        if (!gueltig) m.abgelehnt();
        m.nachher(faecher[0].stand);
        continue;
      }
      if (s.phase === "ende") break;
      const zug = irgendeinZug(s);
      m.vorher(s, zug);
      los(s.amZug, zug.typ, { steine: zug.steine });
      m.nachher(faecher[0].stand);
    }
    for (const f of faecher) n.dazu(m.vergleichen(f.stand));
  }
  n.alles();
});
test("Verlauf", "Kaputte Bänkchen und Steine werden abgelehnt, alte Stände ohne sie laden weiter", () => {
  const s = tu(lege(partie({ steine: ["HAUSENT", null] }), "HAUS", "H8", "w"), "zugLegen", 0), brief = z => ({ v: post.FASSUNG, ids: [], stand: { ...s, verlauf: [{ ...s.verlauf[0], ...z }] } });
  gleich(s.verlauf[0].gelegt, ["H8H", "I8A", "J8U", "K8S"]);
  gleich(post.briefLesen(brief({})).fehler, undefined);
  const falsch = [{ bank: 5 }, { bank: "" }, { bank: "HAUSENTE" }, { bank: "<b>" }, { bank: "HAU" }, { bank: undefined }, { gelegt: undefined }, { gelegt: "H8H" }, { gelegt: [] }, { gelegt: ["Z9H"] }, { gelegt: ["H8H", "H8A"] }, { gelegt: ["H8h"] }, { gelegt: [null] }, { gelegt: ["H8Q"] }, { art: "gepasst" }];
  for (const f of falsch) {
    gleich(post.briefLesen(brief(f)).fehler, "kaputt", JSON.stringify(f));
    ja(p.ausDatei(umpacken(p.alsDatei(s).text, o => { Object.assign(o.verlauf[0], f); for (const k in f) if (f[k] === undefined) delete o.verlauf[0][k]; }), neu).fehler, JSON.stringify(f));
  }
  const alt = brief({ bank: undefined, gelegt: undefined });
  gleich(post.briefLesen(alt).fehler, undefined);
  gleich(v.partieAus(tu(alt.stand, "beenden", "ipad")), null, "ohne Bänkchen keine Nachlese:");
});
test("Verlauf", "Fehlt ein Zug, gibt es keine Nachlese", () => {
  let s;
  do ({ s } = ganzePartie(partie())); while (s.verlauf.at(-1).art !== "gelegt" || !v.partieAus(s));
  const { verlauf } = s, erster = verlauf.findIndex(z => z.art === "gelegt");
  for (const luecke of [verlauf.slice(1), verlauf.slice(0, -1), verlauf.toSpliced(erster, 1), verlauf.toSpliced(erster, 2), []]) gleich(v.partieAus({ ...s, verlauf: luecke }), null);
  gleich(v.partieAus({ ...s, spieler: s.spieler.map(x => ({ ...x, punkte: x.punkte + 1 })) }), null, "anderer Punktestand");
  for (const kaputt of [null, {}, 5, { namen: ["A", "B"], abrechnung: [0, 0], verlauf: [null] }, { ...v.partieAus(s), namen: ["A"] }, { ...v.partieAus(s), abrechnung: ["1", 2] }]) gleich(v.partieLesen(kaputt), null);
});
test("Verlauf", "Aufgehoben wird eine Partie erst, wenn das letzte Wort angenommen ist, spätestens durch die Revanche", () => {
  let offen;
  do offen = ganzePartieBisZuletzt(); while (!offen);
  const angenommen = tu(offen, "annehmen", "ipad"), partie = v.partieAus(offen);
  gleich([offen.phase, v.aufzuheben(null, offen)], ["ende", null]);
  gleich(v.aufzuheben(offen, angenommen), partie);
  gleich({ ...angenommen, offen: offen.offen }, offen, "sonst ändert sich nichts:");
  gleich(abgelehnt(angenommen, "annehmen", "ipad"), null);
  abgelehnt(angenommen, "anzweifeln", 1 - offen.offen.wer);
  gleich(v.aufzuheben(offen, tu(offen, "neuePartie", "ipad")), partie);
  gleich(v.aufzuheben(offen, p.neuerStand({ raum: "test", vermittlerToken: "test" })), partie);
  gleich(v.aufzuheben(offen, tu(offen, "anzweifeln", 1 - offen.offen.wer)), null);
  gleich(v.aufzuheben(angenommen, tu(angenommen, "neuePartie", "ipad")), null, "schon aufgehoben:");
});
test("Verlauf", "Bleibt klein genug für den Briefkasten", () => {
  let groesster = 0;
  for (let i = 0; i < 10; i++) groesster = Math.max(groesster, JSON.stringify(ganzePartie(partie()).s).length);
  ja(groesster < 40000, `${groesster} Zeichen, der Briefkasten nimmt 64 KB und verschlüsselt braucht mehr`);
});

// ---------- Physik ----------

// Eine Reihe von Steinen auf den Feldern 0, 1, 2 …
function reihe(...haftungen) {
  const steine = new Map(haftungen.map((h, i) => [i, neuerStein(h)]));
  const welt = steinwelt({ steine, nachbarn: i => [[i + 1, "x"]], weit: 0.065, kante: 0.95 });
  // Rechnet, bis Ruhe ist. Liefert Dauer in ms und alle Stöße.
  const abwarten = () => {
    const stoesse = [];
    for (let n = 1; n <= 240; n++) {
      const e = welt.weiter(1 / 60);
      stoesse.push(...e.stoesse.values());
      if (e.ruht) return { ms: n * 1000 / 60, stoesse };
    }
    throw new Error("kommt nicht zur Ruhe");
  };
  return { steine, welt, abwarten };
}
const ja = (wert, was) => { if (!wert) throw new Error(was); };

test("Physik", "unter der Haftgrenze rührt sich nichts", () => {
  const { steine, welt } = reihe(0.4, 0.4);
  for (let n = 0; n < 200; n++) ja(!welt.ziehen({ x: 0.3 + Math.sin(n) * 0.08, y: 0, z: 0.95 }), "geweckt");
  gleich(steine.get(0).x, 0);
});
test("Physik", "stark gekippt: schnell bis an die Kante, ein Stoß, dann Ruhe", () => {
  const { steine, welt, abwarten } = reihe(0.4);
  ja(welt.ziehen({ x: 0.6, y: 0, z: 0.8 }), "rutscht nicht");
  const { ms, stoesse } = abwarten();
  gleich(steine.get(0).x, 0.065);
  ja(ms < 350, `braucht ${ms} ms`);
  ja(stoesse.length >= 1 && stoesse.length <= 2, `${stoesse.length} Stöße`);
  ja(!welt.ziehen({ x: 0.6, y: 0, z: 0.8 }), "wacht ohne Anlass auf");
});
test("Physik", "jeder Stein löst sich für sich", () => {
  const { steine, welt, abwarten } = reihe(0.5, 0.35);
  welt.ziehen({ x: 0.4, y: 0, z: 0.92 });
  abwarten();
  gleich([steine.get(0).x, steine.get(1).x], [0, 0.065]);
});
test("Physik", "Schubs: kurzer Ruck, bleibt liegen und schiebt den Nachbarn", () => {
  const { steine, welt, abwarten } = reihe(0.4, 0.4);
  welt.schubsen(0, 1.8, 0);
  const { ms, stoesse } = abwarten();
  ja(ms < 250, `braucht ${ms} ms`);
  ja(stoesse.length > 0, "kein Stoß");
  ja(steine.get(1).x > 0.002, "Nachbar unberührt");
  ja(1 + steine.get(1).x - steine.get(0).x >= 0.949, "Steine liegen ineinander");
});

// ---------- Freie Steine auf dem Tisch ----------

// Der Schriftzug von der Startseite auf einem Tisch, so groß wie auf einem Handy. In der Mitte einer Zelle liegt die Mitte vom Stein.
function tisch(orte = [[0, 0], [1, 0], [2, 0], [3, 0], [1, 1], [1, 2], [1, 3], [1, 4]]) {
  const steine = new Map(orte.map(([x, y], i) => [i, freierStein(x * 1.065, y * 1.065, (i % 3 - 1) * 0.02)]));
  const waende = new Map([["links", festes(-12.5, 3, 20, 60)], ["rechts", festes(15.8, 3, 20, 60)], ["oben", festes(1.5, -12.5, 60, 20)], ["unten", festes(1.5, 15.3, 60, 20)]]);
  const welt = tischwelt(steine, () => waende);
  const lauf = (sekunden, dabei = () => {}) => {
    const stoesse = [];
    for (let n = 0; n < sekunden * 60; n++) { dabei(n / 60); const e = welt.weiter(1 / 60); stoesse.push(...e.stoesse); if (e.ruht) return { ruht: true, nach: n / 60, stoesse }; }
    return { ruht: false, stoesse };
  };
  const enge = () => {
    const alle = [...steine.values()];
    return Math.max(0, ...alle.flatMap((a, i) => [...alle.slice(i + 1), ...waende.values()].map(b => Math.max(0, ...beruehrung(a, b)?.punkte.map(p => p.tiefe) ?? []))));
  };
  return { steine, welt, lauf, enge };
}

test("Freie Steine", "zwei Steine berühren sich genau dann, wenn sie sich überlappen", () => {
  gleich(beruehrung(freierStein(0, 0), freierStein(KANTE + 0.01, 0)), null);
  const k = beruehrung(freierStein(0, 0), freierStein(KANTE - 0.1, 0.2));
  gleich([Math.round(k.nx), Math.round(k.ny) + 0, k.punkte.map(p => Number(p.tiefe.toFixed(3)))], [1, 0, [0.1, 0.1]]);
  // Übereck: Der gedrehte Stein ragt mit einer Spitze hinein.
  gleich(beruehrung(freierStein(0, 0), freierStein(1.15, 0, Math.PI / 4)).punkte.length, 1);
  gleich(beruehrung(freierStein(0, 0), freierStein(1.2, 0, Math.PI / 4)), null);
});
test("Freie Steine", "ohne Anlass bleibt alles liegen, wie es liegt", () => {
  const { steine, lauf } = tisch(), vorher = JSON.stringify([...steine.values()]);
  ja(lauf(1).ruht, "keine Ruhe");
  gleich(JSON.stringify([...steine.values()]), vorher);
});
test("Freie Steine", "ein Stein folgt dem Finger und dreht sich, wenn man ihn an der Ecke zieht", () => {
  const { steine, welt, lauf } = tisch([[0, 0]]);
  welt.anfassen(1, 0, 0.35, 0.35);
  lauf(0.6, t => welt.mitnehmen(1, 0.35 + Math.min(3, t * 10), 0.35));
  const k = steine.get(0), c = Math.cos(k.w), s = Math.sin(k.w);
  ja(Math.hypot(k.x + c * 0.35 - s * 0.35 - 3.35, k.y + s * 0.35 + c * 0.35 - 0.35) < 0.05, "der Finger ist nicht mehr da, wo er zugefasst hat");
  ja(Math.abs(k.w) > 0.2, `nur ${k.w} gedreht`);
});
test("Freie Steine", "wer einen Stein durch die anderen schiebt, schiebt sie mit und keiner liegt im anderen", () => {
  const { steine, welt, lauf, enge } = tisch(), vorher = [...steine.values()].map(k => [k.x, k.y]);
  welt.anfassen(1, 0, 0.1, 0);
  let schlimmste = 0;
  const { stoesse } = lauf(1, t => { welt.mitnehmen(1, 0.1 + 4 * t, 3 * t); schlimmste = Math.max(schlimmste, enge()); });
  welt.loslassen(1);
  ja(lauf(4).ruht, "keine Ruhe");
  ja([...steine.values()].filter((k, i) => Math.hypot(k.x - vorher[i][0], k.y - vorher[i][1]) > 0.1).length >= 4, "zu wenige bewegt");
  ja(stoesse.length > 0, "kein Stoß");
  ja(schlimmste < 0.12, `unterwegs ${schlimmste.toFixed(3)} ineinander`);
  ja(enge() < 0.02, `am Ende ${enge().toFixed(3)} ineinander`);
});
test("Freie Steine", "gegen die Wand gedrückt bleibt jeder Stein auf dem Tisch", () => {
  const { steine, welt, lauf, enge } = tisch();
  welt.anfassen(1, 3, 3.2, 0);
  lauf(1.5, t => welt.mitnehmen(1, 3.2 - 30 * t, 4 * Math.sin(t * 9)));
  ja(enge() < 0.12, `${enge().toFixed(3)} ineinander`);
  welt.loslassen(1);
  lauf(4);
  for (const k of steine.values()) ja(k.x > -2.5 && k.x < 5.8 && k.y > -2.5 && k.y < 5.3, `Stein bei ${k.x.toFixed(2)}, ${k.y.toFixed(2)}`);
});
test("Freie Steine", "kräftig weggeschnippt: Es kracht, und nach spätestens zwei Sekunden liegt alles still auf dem Tisch", () => {
  for (let i = 0; i < 24; i++) {
    const { steine, welt, lauf, enge } = tisch();
    welt.schubsen(i % 8, 50 * Math.cos(i), 50 * Math.sin(i), 20 * Math.sin(i * 3));
    const e = lauf(4);
    ja(e.ruht && e.nach < 2, `Wurf ${i} braucht ${e.nach} s`);
    ja(e.stoesse.length > 0, "kein Stoß");
    ja(enge() < 0.02, `Wurf ${i}: ${enge().toFixed(3)} ineinander`);
    for (const k of steine.values()) ja(k.x > -2.5 && k.x < 5.8 && k.y > -2.5 && k.y < 5.3, `Wurf ${i}: Stein bei ${k.x.toFixed(2)}, ${k.y.toFixed(2)}`);
  }
});
test("Freie Steine", "zwei Finger, zwei Steine", () => {
  const { steine, welt, lauf } = tisch([[0, 0], [2, 0]]);
  welt.anfassen("a", 0, 0, 0);
  welt.anfassen("b", 1, 2.13, 0);
  lauf(0.5, () => { welt.mitnehmen("a", 0, 2); welt.mitnehmen("b", 2.13, 3); });
  gleich([...steine.values()].map(k => Math.round(k.y * 10) / 10), [2, 3]);
});

// ---------- Allein üben: Wörterbuch und Zuggenerator ----------

const gepackt = async datei => entpacken(await (typeof document === "undefined"
  ? (await import("node:fs/promises")).readFile(new URL(datei, import.meta.url))
  : (await fetch(new URL(datei, import.meta.url))).arrayBuffer()));
const GRAPH = await gepackt("daten/woerter.bin"), BEKANNT = await gepackt("daten/bekannt.bin");
const LEERES_BRETT = Array(15).fill(".".repeat(15));
const kurzeWoerter = [];
let anzahlWoerter = 0;
for (const w of alleWoerter(GRAPH)) { anzahlWoerter++; if (w.length <= 4) kurzeWoerter.push(w); }

test("Wörterbuch", "ist vollständig geladen", () => gleich(anzahlWoerter, 589930));
test("Wörterbuch", "kennt genau die 78 Zweier", () => gleich(kurzeWoerter.filter(w => w.length === 2).sort(), Object.keys(ZWEIER).sort()));
test("Wörterbuch", "Berichtigungen sind drin", () => {
  gleich(DAZU.filter(w => !hat(GRAPH, w)), []);
  gleich(WEG.filter(w => hat(GRAPH, w)), []);
  gleich(["APP", "HAUS", "ÄQUATOR", "HAU", "HAUSX", "XYZ"].map(w => hat(GRAPH, w)), [true, true, true, true, false, false]);
});
test("Wörterbuch", "Namen gelten nicht, gleich geschriebene Wörter schon", () => {
  gleich(NAMEN.filter(w => hat(GRAPH, w)), []);
  gleich(["HANS", "KLAUS", "LAURA", "PLUTO", "APPLE", "STOCKHOLM"].filter(w => hat(GRAPH, w)), []);
  gleich(["KURT", "AXEL", "KAI", "POLEN", "AUDI"].filter(w => !hat(GRAPH, w)), [], "gelten laut Turnierliste");
});

test("Wörterbuch", "nur bei kurzen Wörtern und Namen ist sicher, dass etwas nicht gilt", () => {
  gleich(["KRIECHERIN", "KRIECHERINNEN", "GAMER"].map(w => hat(GRAPH, w)), [true, true, true]);
  gleich(["XYZ", "QU", "STOCKHOLM", "HANS"].map(niemals), [true, true, true, true]);
  gleich(["HAUSX", "KRIECHERINX"].map(niemals), [false, false]); // fehlen nur, entscheiden muss man selbst
});

const WORTSCHATZ = wortschatzLesen(GRAPH, BEKANNT);
test("Wortschatz", "kennt Alltagswörter und alle Zweier", () => {
  gleich(["AUSTERN", "FISCH", "ENDET", "CLOQUE", "HAUSX"].map(w => WORTSCHATZ.has(w)), [true, true, true, false, false]);
  gleich(Object.keys(ZWEIER).filter(w => !WORTSCHATZ.has(w)), []);
  gleich(WORTSCHATZ.size, 23568);
});
test("Wortschatz", "gehört zu genau diesem Wortgraphen", () => {
  const scheitert = tun => { try { tun(); return false; } catch { return true; } };
  const andererGraph = GRAPH.slice(), andereZahl = BEKANNT.slice();
  andererGraph[andererGraph.length - 1] ^= 1; // ein anderer Buchstabe, gleich viele Wörter
  andereZahl[0]--;
  ja(scheitert(() => wortschatzLesen(andererGraph, BEKANNT)), "anderer Wortgraph fällt nicht auf");
  ja(scheitert(() => wortschatzLesen(GRAPH, andereZahl)), "andere Zahl der Wörter fällt nicht auf");
  gleich([...wortschatzPacken(GRAPH, w => WORTSCHATZ.has(w))], [...BEKANNT]);
});

// ---------- Nachlese: Kurve ----------

test("Kurve", "endet genau beim Zettel, auch mit Strafen, Abgelehntem und Abrechnung", () => {
  for (let i = 0; i < 40; i++) {
    const { s, zuege } = ganzePartie(partie()), werte = v.vorsprung(zuege, s.abrechnung);
    gleich(werte.at(-1), s.spieler[0].punkte - s.spieler[1].punkte);
    gleich(werte.length, 2 + Math.ceil(zuege.length / 2), "ein Punkt je Runde, dazu Anfang und Abrechnung");
  }
});
test("Kurve", "in einem Satz", () => {
  const satz = (...werte) => v.vorsprungSatz(["Ada", "Ben"], werte);
  gleich(satz(0, 5, 20, 3, -4, -25), "Ada lag bis Runde 3 vorn, am Ende Ben mit 25 Punkten.");
  gleich(satz(0, 5, 20, -1), "Ada lag bis zur Abrechnung vorn, am Ende Ben mit 1 Punkt.");
  gleich(satz(0, -5, -20, -30), "Ben lag die ganze Partie vorn, am Ende mit 30 Punkten.");
  gleich(satz(0, -5, 5, -5, 9), "Die Führung hat 3-mal gewechselt, am Ende liegt Ada mit 9 Punkten vorn.");
  gleich(satz(0, 5, 3, 0), "Ada lag bis zur Abrechnung vorn, am Ende gleich viele Punkte.");
  gleich(satz(0, 0, 0), "Ihr wart die ganze Partie gleichauf.");
});
test("Kurve", "Punkte nach jeder Runde, am Ende steht, was auf dem Zettel steht", () => {
  const zug = (wer, ...stand) => ({ wer, stand }), zuege = [zug(0, 10, 0, 0), zug(1, 10, 30, 0), zug(2, 10, 30, 25), zug(0, 40, 30, 25), zug(2, 40, 30, 35)];
  gleich(punktestaende(zuege, [-5, 0, 5], [1]).reihen, [{ wer: 0, raus: false, werte: [0, 10, 40, 35] }, { wer: 1, raus: true, werte: [0, 30] }, { wer: 2, raus: false, werte: [0, 25, 35, 40] }]);
  for (let i = 0; i < 20; i++) { const { s, zuege } = ganzePartie(partie()); gleich(punktestaende(zuege, s.abrechnung).reihen.map(x => x.werte.at(-1)), s.spieler.map(x => x.punkte)); }
});
test("Kurve", "Ab drei Personen: Rückstand auf die Spitze, wer aussteigt, zählt danach nicht mehr", () => {
  const zug = (wer, ...stand) => ({ wer, stand }), zuege = [zug(0, 10, 0, 0), zug(1, 10, 30, 0), zug(2, 10, 30, 25), zug(0, 40, 30, 25), zug(2, 40, 30, 35), zug(0, 45, 30, 35)];
  const { runden, reihen } = rueckstaende(zuege, [-5, 0, 5], [1]);
  gleich(runden.map(x => x.length), [3, 2, 1]);
  gleich(reihen, [{ wer: 0, raus: false, werte: [0, -20, 0, 0, 0] }, { wer: 1, raus: true, werte: [0, 0] }, { wer: 2, raus: false, werte: [0, -5, -5, -10, 0] }]);
  gleich(rueckstaende(zuege.filter(z => z.wer !== 1), [0, 0, 0], [1]).reihen[1].werte, [0], "ausgestiegen vor dem ersten Zug:");
});
test("Kurve", "Ab drei Personen endet jede Linie beim Zettel, jemand liegt immer vorn", () => {
  const w = r.zufallszahl;
  for (let i = 0; i < 24; i++) {
    const personen = 3 + i % 2, { s, zuege } = ganzePartie(partie({ personen }), x => i % 3 && !w(12) && x.phase === "legen" && p.dabei(x).length > 2 ? tu(x, "aussteigen", "ipad", { person: p.dabei(x)[w(p.dabei(x).length)] }) : x);
    const raus = v.ausgestiegen(s.verlauf), { runden, reihen } = rueckstaende(zuege, s.abrechnung, raus), hoechste = Math.max(...p.dabei(s).map(x => s.spieler[x].punkte));
    gleich(runden.flat().length, zuege.length);
    for (const { wer, raus: weg, werte } of reihen) {
      gleich(weg, raus.includes(wer));
      ja(werte.every(d => d <= 0), "über der Spitze");
      if (!weg) gleich([werte.length, werte.at(-1)], [runden.length + 2, s.spieler[wer].punkte - hoechste]);
      else ja(werte.length <= runden.length + 1, "wer aussteigt, erlebt die Abrechnung nicht");
    }
    for (let k = 0; k < runden.length + 2; k++) ja(reihen.some(x => x.werte[k] === 0), `Punkt ${k}: niemand vorn`);
    ja(!/undefined|null|NaN|Infinity/.test(rennenSatz(NAMENSLISTE.slice(0, personen), { reihen })), "Satz kaputt");
  }
});
test("Kurve", "Ab drei Personen in einem Satz", () => {
  // Punkte nach jeder Runde, kürzere Listen gehören zu Ausgestiegenen.
  const satz = (...punkte) => {
    const n = Math.max(...punkte.map(x => x.length)), spitze = Array.from({ length: n }, (_, i) => Math.max(...punkte.map(x => x[i] ?? -Infinity)));
    return rennenSatz(["Ada", "Ben", "Cem", "Dora"], { reihen: punkte.map((x, wer) => ({ wer, raus: x.length < n, werte: x.map((q, i) => q - spitze[i]) })) });
  };
  gleich(satz([0, 9, 20], [0, 5, 8], [0, 5, 7]), "Ada lag die ganze Partie vorn, am Ende mit 12 Punkten vor Ben.");
  gleich(satz([0, 9, 9], [0, 5, 8], [0, 5, 8]), "Ada lag die ganze Partie vorn, am Ende mit 1 Punkt vor Ben und Cem.");
  gleich(satz([0, 9, 12, 12], [0, 5, 8, 30], [0, 5, 8, 9]), "Ada lag bis zur Abrechnung vorn, am Ende Ben mit 18 Punkten vor Ada.");
  gleich(satz([0, 9, 12, 12, 12], [0, 5, 8, 30, 31], [0, 5, 8, 9, 9]), "Ada lag bis Runde 2 vorn, am Ende Ben mit 19 Punkten vor Ada.");
  gleich(satz([0, 9, 12, 40], [0, 5, 18, 30], [0, 5, 8, 9]), "Die Führung hat 2-mal gewechselt, am Ende liegt Ada mit 10 Punkten vor Ben.");
  gleich(satz([0, 9, 12, 30], [0, 5, 8, 30], [0, 5, 8, 9]), "Ada lag bis zur Abrechnung vorn, am Ende liegen Ada und Ben gleichauf.");
  gleich(satz([0, 3, 5, 9, 9], [0, 4, 4, 4, 9], [0, 1, 1, 10, 9]), "Die Führung hat 2-mal gewechselt, am Ende liegen Ada, Ben und Cem gleichauf.");
  gleich(satz([0, 0], [0, 0], [0, 0]), "Ihr wart die ganze Partie gleichauf.");
  gleich(satz([0, 9, 20], [0, 5, 8], [0], [0, 4]), "Ada lag die ganze Partie vorn, am Ende mit 12 Punkten vor Ben. Cem hat gleich am Anfang aufgehört. Dora hat nach Runde 1 aufgehört.");
});
test("Kurve", "Hauptwort: samt dem, was schon lag, Joker klein, bei einem Stein das längere", () => {
  const auf = (liegt, gelegt) => v.hauptwort({ brett: v.brettDanach(v.LEER, liegt), gelegt });
  gleich(auf([], ["H8L", "I8ö", "J8W", "K8E"]), "LöWE");
  gleich(auf(["H8L", "I8Ö", "J8W", "K8E"], ["L8N"]), "LÖWEN");
  gleich(auf(["H8E", "H9I", "G10D"], ["H10A"]), "EIA");
  gleich(auf([], []), "");
});

// ---------- Nachlese: Was der Otter sagt ----------

const WERTE = { w: "FEUCHTFRÖHLICHE", f: "FEUCHTFRÖHLICHE", p: 112, P: "112 Punkte", eigene: 14, n: "Sechs Stellen", ruf: "!" };
const TABU = /fehler|verpasst|leider|besser|optimal|schade|falsch|schlecht/i, satzzahl = s => (s.match(/[.!?…]( |$)/g) ?? []).length;
test("Otterbot", "sagt nie, was er nicht sagen soll, und höchstens zwei Sätze, bei seinen Lieblingen drei", () => {
  const themen = [...LIEBLINGE.values()];
  for (const [moment, [, saetze]] of Object.entries(MOMENTE)) {
    const alle = saetze.flatMap(s => [WERTE, { ...WERTE, w: "OTTER" }].map(s)).filter(Boolean);
    gleich(saetze.length >= 4 && saetze.length <= 6, true, `Anzahl bei ${moment}:`);
    gleich(alle.find(s => TABU.test(s)), undefined, moment);
    gleich(alle.find(s => satzzahl(s) > (themen.includes(moment) ? 3 : 2)), undefined, moment);
    gleich(alle.find(s => /undefined|null|NaN/.test(s)), undefined, moment);
  }
  gleich(schlusssatz("AUSTERN"), "Was besser war, entscheidet ihr. Ich bin für AUSTERN.");
  gleich(schlusssatz(null), "Was besser war, entscheidet ihr. Ich hab jetzt Hunger.");
});
test("Otterbot", "Witze: nur zu Lieblingen, kurz, freundlich und mit dem Wort darin", () => {
  gleich([...WITZE.keys()].filter(w => !LIEBLINGE.has(w)), []);
  for (const [wort, { satz, stamm }] of WITZE) {
    if (satz.length > 75 || satzzahl(satz) > 4 || TABU.test(satz) || satz.includes("{")) throw new Error(`${wort}: ${satz}`);
    ja(new RegExp(`(?<!\\p{L})(${wort}|${stamm})(?!\\p{L})`, "u").test(satz), `${wort} fehlt in: ${satz}`);
    gleich(LIEBLINGE.get(wort), LIEBLINGE.get(stamm), `${wort} und ${stamm}:`);
  }
});
test("Otterbot", "erzählt den Witz zuerst, danach Sätze aus dem Thema, und bei GIN und GINS nicht zweimal denselben", () => {
  const erster = sagen("schwips", { ...WERTE, w: "GIN" });
  gleich([erster.haltung, erster.satz, erster.kennung], ["schwips", WITZE.get("GIN").satz, "witz-GIN"]);
  gleich(sagen("schwips", { ...WERTE, w: "GINS" }, [erster.kennung]).kennung, "schwips-0");
  gleich(sagen("rot", { ...WERTE, w: "GIN" }).kennung, "rot-0", "in anderen Momenten kein Witz:");
});
test("Otterbot", "verkleidet sich auch zu Wörtern, die ihr selbst gelegt habt", () => {
  const e = (wort, mehr = {}) => ({ art: "gelegt", wort, punkte: 10, hoechste: 26, fremd: [], andere: [{ art: "rot", wort: "GIN", punkte: 12, gelegt: ["A1G"] }, { art: "blau", wort: "TEEKANNE", punkte: 9, gelegt: ["A1T"] }], ...mehr });
  const moment = (...a) => momentVon({ bank: "GINTEEX", gelegt: ["A1X"] }, ...a)[0];
  gleich(moment(e("GIN"), "eigen"), "schwips");
  gleich(moment(e("GIN", { hoechste: 10 }), "eigen", true), "schwips", "der Witz geht vor:");
  gleich(moment(e("TEEKANNE"), "eigen"), "kaffee");
  gleich(moment(e("TEEKANNE", { hoechste: 10 }), "eigen"), "spitze", "ohne Witz geht das Lob vor:");
  gleich(moment(e("GIN", { art: "abgelehnt" }), "eigen"), "abgelehnt");
  gleich(moment(e("GIN", { fremd: ["GINX"] }), "eigen"), "fremd");
  gleich([moment(e("HAUS"), "rot"), moment(e("HAUS"), "blau")], ["schwips", "blau"], "Blau muss er erklären:");
});
test("Otterbot", "wiederholt sich erst, wenn alle dran waren", () => {
  let gesagt = [];
  const noch = () => { const s = sagen("rot", WERTE, gesagt); gesagt = [...gesagt.filter(k => k !== s.kennung), s.kennung]; return s.satz; };
  const runde = MOMENTE.rot[1].map(noch), zweite = MOMENTE.rot[1].map(noch);
  gleich(new Set(runde).size, 6);
  gleich(zweite, runde, "danach von vorn, der älteste zuerst:");
  gleich(sagen("spitze", { ...WERTE, p: 12 }, MOMENTE.spitze[1].slice(0, 5).map((_, i) => `spitze-${i}`)).kennung, "spitze-0", "was nicht passt, kommt auch nicht, wenn es dran wäre:");
});
test("Otterbot", "findet zu jedem Zug den Moment", () => {
  const e = { art: "gelegt", wort: "SÄ", punkte: 10, hoechste: 26, fremd: [], andere: [{ art: "rot", wort: "DIENTEN", punkte: 71, gelegt: ["A1D", "B1I", "C1E", "D1N", "E1T", "F1E", "G1N"] },
    { art: "blau", wort: "ÖL", punkte: 20, gelegt: ["A1Ö", "B1L"] }, { art: "muschel", wort: "AAL", punkte: 5, gelegt: [] }, { art: "gruen", wort: "SÄ", punkte: 26, gelegt: [] }] };
  const zug = (gelegt, bank = "SÄÖL_XY") => ({ bank, gelegt }), moment = (...a) => momentVon(...a)[0];
  gleich(moment(zug(["A1S", "B1Ä"]), e, "eigen"), "eigen");
  gleich(moment(zug(["A1S", "B1Ä"]), e, "eigen", true), "lecker");
  gleich(moment(zug([]), { ...e, hoechste: 10 }, "eigen"), "spitze");
  gleich(moment(zug([]), { ...e, fremd: ["SÄ"] }, "eigen"), "fremd");
  for (const art of ["getauscht", "gepasst", "abgelehnt"]) gleich(moment(zug([]), { ...e, art }, "eigen"), art);
  gleich(moment(zug([]), e, "rot"), "sieben");
  gleich(moment(zug(["A1S", "B1Ä"]), e, "blau"), "blau", "der Joker blieb auch so liegen:");
  gleich(moment(zug(["A1s", "B1Ä"]), e, "blau"), "joker");
  gleich(moment(zug([]), e, "gruen"), "gruen");
  gleich(moment(zug([]), e, "muschel"), "essen");
  gleich([...new Set(LIEBLINGE.values())].filter(g => !MOMENTE[g]), [], "Lieblingsgruppen ohne Sätze:");
});
test("Otterbot", "Zum Mitnehmen: angesehene Zweier zuerst, nur Aufgedecktes, nie leer", () => {
  const zug = (nr, wort, punkte, merken = [], andere = []) => ({ nr, wer: nr % 2, art: "gelegt", wort, punkte, merken, andere, gelegt: ["A1A"] });
  const neben = (art, wort, punkte, merken = [], gelegt = []) => ({ art, wort, punkte, merken, gelegt });
  const fertig = [zug(0, "HAUS", 12, [], [neben("rot", "DIENTEN", 71, [], Array(7).fill("A1A"))]), zug(1, "SÄ", 10, ["SÄ"], [neben("muschel", "AUSTERN", 14), neben("rot", "QI", 30, ["QI"])]), zug(2, "BAUM", 20), zug(3, "ZU", 4)];
  const mit = (aufgedeckt, angesehen = [], stellen = [0, 1]) => mitnehmen({ zuege: fertig, fertig, stellen: stellen.map(nr => ({ nr })), aufgedeckt: new Set(aufgedeckt), angesehen: new Set(angesehen) });
  const worte = m => m.zettel.map(z => z.wort);
  gleich(worte(mit(["0-rot", "1-rot", "1-muschel"], ["QI"])), ["QI", "SÄ", "DIENTEN"]);
  gleich(mit(["1-muschel"]).liebling, "AUSTERN");
  gleich([worte(mit([])), mit([]).liebling], [["SÄ", "BAUM"], null], "nichts angetippt, nichts verraten:");
  gleich(worte(mit([], [], [2])), ["BAUM", "SÄ"], "ohne Ungewohntes die teuersten Züge:");
  gleich(worte(mit([], [], [])), ["BAUM", "SÄ"]);
});
test("Otterbot", "Zum Mitnehmen: Ohne Besonderes bekommt auch zu viert jede Person ihren teuersten Zug", () => {
  const zug = (nr, wer, wort, punkte, merken = []) => ({ nr, wer, art: "gelegt", wort, punkte, merken, andere: [], gelegt: ["A1A"] });
  const mit = (fertig, stellen = [0]) => mitnehmen({ zuege: fertig, fertig, stellen: stellen.map(nr => ({ nr })), aufgedeckt: new Set(), angesehen: new Set() }).zettel.map(z => [z.wort, z.wer]);
  const fertig = [zug(0, 3, "HAUS", 12), zug(1, 0, "BAUM", 20), zug(2, 1, "TISCH", 9), zug(3, 2, "ZAUN", 4), zug(4, 3, "GARTEN", 16)];
  gleich(mit(fertig), [["BAUM", 0], ["TISCH", 1], ["ZAUN", 2], ["GARTEN", 3]]);
  gleich(mit([zug(0, 3, "SÄ", 12, ["SÄ"]), ...fertig.slice(1)]).map(([wort]) => wort), ["SÄ", "BAUM", "TISCH", "ZAUN", "GARTEN"]);
});

// ---------- Nachlese: Was ging noch? ----------

// Die erfundene Partie aus dem Entwurf, so wie zuegeAus() sie liefert
const BEISPIEL = v.zuegeAus(ENTWURF.map(({ wer, art, punkte, bank, gelegt }, i) => ({ zugNr: i + 1, wer, art, punkte, bank, gelegt })));
const HEFT = { gilt: w => hat(GRAPH, w), bekannt: w => WORTSCHATZ.has(w) };
// Ein Zug auf einem kleinen Brett, Punkte wie in der Partie. liegt und gelegt: ["H8A", ...]
function zugAuf(liegt, bank, gelegt, mehr = {}) {
  const brett = v.brettDanach(v.LEER, liegt), e = pruefen({ brett }, gelegt);
  return { nr: 0, wer: 0, art: "gelegt", brett, bank, gelegt, punkte: e.punkte, beutel: 50, ...mehr };
}
const nachlesen = (zug, wissen = {}) => blickwinkel(zug, zugliste(GRAPH, zug.brett, zug.bank), { ...HEFT, ...wissen });
const nurArt = (e, art) => e.andere.filter(z => z.art === art).map(z => [z.wort, z.punkte]);
const wortAuf = (wort, feld) => [...wort].map((b, i) => String.fromCharCode(feld.charCodeAt(0) + i) + feld.slice(1) + b);

test("Nachlese", "Rot: der teuerste mit anderem Wort, nur wenn er mehr bringt", () => {
  gleich(nurArt(nachlesen(zugAuf([], "FISCHAU", wortAuf("AUF", "H8"))), "rot"), [["SCHAF", 32]]);
  gleich(nurArt(nachlesen(zugAuf([], "FISCHAU", ["D8F", "E8I", "F8S", "G8C", "H8H"])), "rot"), [], "gleich viel ist nicht mehr");
});
test("Nachlese", "Blau: billiger als Rot, aber der Rest ist besser. Nicht bei leerem Beutel", () => {
  const zug = zugAuf([], "IILREÖ_", ["E8L", "F8Ö", "G8w", "H8E"]), e = nachlesen(zug);
  gleich([nurArt(e, "rot"), nurArt(e, "blau")], [[["LIKÖRE", 30]], [["ÖL", 20]]]);
  ja(e.gewinnAmRest >= 5, `nur ${e.gewinnAmRest}`);
  gleich(nurArt(nachlesen({ ...zug, beutel: 0 }), "blau"), [], "Beutel leer");
  gleich(nurArt(nachlesen(zugAuf([], "IILREÖ_", ["H8Ö", "I8L"])), "blau"), [], "schon selbst gelegt");
});
test("Nachlese", "Grün: dasselbe Wort an anderer Stelle", () => {
  gleich(nurArt(nachlesen(zugAuf([], "FISCHAU", wortAuf("FISCH", "G8"))), "gruen"), [["FISCH", 32]]);
  gleich(nurArt(nachlesen(zugAuf([], "FISCHAU", wortAuf("AUF", "H8"))), "gruen"), []);
});
test("Nachlese", "Muschel: erst etwas Neues, dann ein Witz, dann das längste, jedes nur einmal", () => {
  const zug = zugAuf([], "FISCHAU", wortAuf("AUF", "H8")), gin = zugAuf([], "GINSXXX", wortAuf("INS", "H8")), wort = (...a) => nurArt(nachlesen(...a), "muschel")[0]?.[0];
  gleich([wort(zug), wort(zug, { gehabt: ["HAI"] })], ["HAI", "FISCH"]);
  gleich([wort(zug, { neulich: ["HAIS"] }), wort(zug, { neulich: ["HAI", "FISCH"] })], ["FISCH", "HAI"], "neulich schon, aber sonst fällt ihm nichts ein:");
  gleich([wort(gin), wort(gin, { gehabt: ["GINS"] })], ["GIN", undefined], "GIN und GINS sind eins:");
  const eis = zugAuf([], "EISIGXX", wortAuf("SIE", "H8"));
  gleich([wort(eis), wort(eis, { neulich: ["EIS", "EI"] })], ["EIS", "EISIG"], "der Witz geht vor, Neues noch mehr:");
  ja(nachlesen(zugAuf([], "TÜMPELX", wortAuf("LE", "H8"))).andere.some(z => z.wort === "TÜMPEL"), "selten, kennt aber jeder");
  gleich([...LIEBLINGE.keys()].filter(w => !hat(GRAPH, w)), []);
});
test("Nachlese", "Nichts zu sagen", () => {
  const e = nachlesen(zugAuf([], "AUTO", wortAuf("AUTO", "H8")));
  gleich([e.andere, e.hoechste, e.wort, e.fremd], [[], 10, "AUTO", []]);
  gleich(nachlesen(zugAuf([], "XXX", [], { art: "gepasst", punkte: 0 })).andere, []);
});
test("Nachlese", "Kein Zug doppelt, nur bekannte Wörter, Zweier mit Merkzettel", () => {
  for (const { bank, gelegt, brett } of BEISPIEL) {
    const e = nachlesen(zugAuf(brett.flatMap((zeile, y) => [...zeile].flatMap((b, x) => b === "." ? [] : [r.feldName(x, y) + b])), bank, gelegt));
    const alle = [gelegt, ...e.andere.map(z => z.gelegt)].map(schluessel);
    gleich(new Set(alle).size, alle.length);
    ja(e.andere.length <= 3 && e.andere.every(z => z.woerter.every(w => HEFT.bekannt(w) || LIEBLINGE.has(w))), "unbekanntes Wort");
    ja(e.andere.every(z => z.woerter.filter(w => UNGEWOHNT.includes(w)).join() === z.merken.join()), "Merkzettel fehlt");
  }
});
test("Nachlese", "Getauscht, gepasst, abgelehnt und Wörter, die nicht im Heft stehen", () => {
  const getauscht = nachlesen(zugAuf([], "IILREÖ_", [], { art: "getauscht", punkte: 0 }));
  gleich([getauscht.wort, getauscht.punkte, getauscht.andere.map(z => z.art)], [null, 0, ["rot", "muschel"]]);
  const abgelehnt = zugAuf([], "FISCHAU", wortAuf("SCHAF", "H8"), { art: "abgelehnt", punkte: 0 }), wissen = vorwissen([abgelehnt], []);
  gleich(wissen.verworfen, ["SCHAF"]);
  gleich(nachlesen(abgelehnt, wissen).andere.filter(z => z.woerter.includes("SCHAF")), []);
  gleich(nachlesen(zugAuf([], "FISCHAU", wortAuf("AUF", "H8")), wissen).andere.map(z => z.wort), ["SCHUF", "HAI"], "auch in anderen Zügen nicht");
  gleich(vorwissen([abgelehnt, { ...abgelehnt, art: "gelegt" }], []).verworfen, [], "später doch angenommen");
  const fremd = nachlesen(zugAuf([], "FISCHAU", wortAuf("CHAU", "H8")));
  gleich([fremd.wort, fremd.fremd], ["CHAU", ["CHAU"]]);
  gleich(nachlesen(zugAuf(["H8E", "H9I", "G10D"], "SUNA___", ["H10A"])).wort, "EIA", "ein Stein, zwei Wörter: Das längere zählt");
});
test("Nachlese", "Die Beispielpartie: sechs Stellen, keine Muschel doppelt", () => {
  const fertig = [];
  for (const zug of BEISPIEL) fertig.push(nachlesen(zug, vorwissen(BEISPIEL, fertig)));
  gleich(stationen(fertig).map(s => s.nr + 1), [2, 7, 15, 17, 22, 24]);
  const muscheln = fertig.flatMap(e => nurArt(e, "muschel").map(([wort]) => wort));
  gleich(new Set(muscheln).size, muscheln.length);
});
test("Nachlese", "Stellen: Ein selbst gelegtes Wort mit Witz zeigt der Otter gern", () => {
  const zug = (nr, wort, andere = []) => ({ nr, wer: nr % 2, art: "gelegt", wort, punkte: 5, hoechste: 30, gewinnAmRest: 0, andere });
  const alle = [zug(0, "HAUS"), zug(1, "GIN"), zug(2, "HAUS", [{ art: "muschel", wort: "FORELLE" }])];
  gleich(stationen(alle).map(s => [s.nr, s.art]), [[1, "muschel"]]);
  gleich(stationen([alle[0], alle[2]]).map(s => s.nr), [2]);
});
test("Nachlese", "Stellen: für beide höchstens drei, nie Tausch, Passen oder Abgelehntes", () => {
  const eintrag = (nr, wer, art, punkte, rot) => ({ nr, wer, art, punkte, hoechste: Math.max(punkte, rot), gewinnAmRest: 0, andere: rot > punkte ? [{ art: "rot", wort: "X", punkte: rot }] : [] });
  const viele = Array.from({ length: 30 }, (_, i) => eintrag(i, i % 2, i % 5 ? "gelegt" : ["getauscht", "gepasst", "abgelehnt"][i % 3], i % 5 ? 10 : 0, 20 + i)), wahl = stationen(viele);
  gleich([0, 1].map(wer => wahl.filter(s => s.wer === wer).length), [3, 3]);
  ja(wahl.every(s => viele[s.nr].art === "gelegt"));
  gleich(stationen([]), []);
  gleich(stationen([eintrag(0, 0, "gelegt", 5, 5), eintrag(1, 1, "gelegt", 14, 14)]), [{ nr: 1, wer: 1, art: "treffer" }]);
});
test("Nachlese", "Stellen: zu dritt und zu viert höchstens zwei je Person, darüber eine, zuerst etwas Gelungenes", () => {
  const eintrag = (nr, wer, punkte, rot) => ({ nr, wer, art: "gelegt", punkte, hoechste: Math.max(punkte, rot), gewinnAmRest: 0, andere: rot > punkte ? [{ art: "rot", wort: "X", punkte: rot }] : [] });
  for (const personen of [3, 4, 5, 6]) {
    const fertig = Array.from({ length: 40 }, (_, i) => eintrag(i, i % personen, i < 2 * personen ? 30 : 10, 20 + i)), wahl = stationen(fertig, personen);
    gleich(Array.from({ length: personen }, (_, wer) => wahl.filter(s => s.wer === wer).map(s => s.art).sort()), Array(personen).fill(personen > 4 ? ["treffer"] : ["rot", "treffer"]));
    gleich(wahl.map(s => s.nr), wahl.map(s => s.nr).sort((a, b) => a - b), "in der Reihenfolge der Partie:");
  }
  gleich(stationen([eintrag(0, 2, 14, 14)], 4), [{ nr: 0, wer: 2, art: "treffer" }], "wer nichts gelegt hat, fehlt einfach:");
});

// Jeder gefundene Zug muss erlaubt sein, aus echten Wörtern bestehen und genau so viel zählen wie in der Partie.
function zuegePruefen(brett, bank, hoechstens = 300) {
  const alle = zugliste(GRAPH, brett, bank), schritt = Math.ceil(alle.length / hoechstens), belegt = brettVon(brett);
  for (let i = 0; i < alle.length; i += schritt) {
    const { punkte, gelegt } = alle[i], e = r.pruefeEntwurf(belegt, entwurfVon(gelegt));
    if (!e.gueltig || e.punkte !== punkte || !e.woerter.every(w => hat(GRAPH, w.wort))) throw new Error(`${gelegt}: ${punkte} statt ${e.punkte}, ${e.grund ?? ""}`);
    rest(bank, gelegt);
  }
  return alle;
}
test("Zuggenerator", "stimmt auf allen Übungsbrettern mit den Regeln überein", () => { for (const m of AUFGABEN) zuegePruefen(m.brett, m.bank, 60); });
test("Zuggenerator", "leeres Brett, auch mit Joker", () => {
  const alle = zuegePruefen(LEERES_BRETT, "ERNST_A");
  ja(alle.every(z => z.gelegt.some(g => g.startsWith("H8"))), "nicht über den Stern");
  ja(alle.some(z => z.gelegt.length === 7 && /[a-zäöü]/.test(z.wort)), "kein Siebener mit Joker");
});
// Probiert jedes Wort bis vier Buchstaben an jeder Stelle. Langsam, aber ohne jeden Trick.
test("Zuggenerator", "findet alles, was eine Vollsuche findet", () => {
  for (const [nr, joker] of [[11, false], [18, false], [5, false], [4, true]]) {
    const m = AUFGABEN[nr - 1], bank = joker ? "_DN" : m.bank.replace("_", "E"), belegt = brettVon(m.brett), soll = new Set();
    for (const w of kurzeWoerter) for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
      if (x + dx * w.length > 15 || y + dy * w.length > 15) continue;
      const vorrat = [...bank], gelegt = [];
      let passt = true;
      for (let i = 0; i < w.length && passt; i++) {
        const feld = r.feldName(x + dx * i, y + dy * i), liegt = belegt[feld]?.buchstabe;
        if (liegt) { passt = liegt === w[i]; continue; }
        const platz = vorrat.includes(w[i]) ? vorrat.indexOf(w[i]) : vorrat.indexOf("_");
        passt = platz >= 0;
        if (passt) gelegt.push(feld + (vorrat.splice(platz, 1)[0] === "_" ? w[i].toLowerCase() : w[i]));
      }
      if (!passt || !gelegt.length) continue;
      const e = r.pruefeEntwurf(belegt, entwurfVon(gelegt));
      if (e.gueltig && e.woerter.every(q => hat(GRAPH, q.wort))) soll.add(schluessel(gelegt));
    }
    const ist = new Set(zugliste(GRAPH, m.brett, bank).map(z => schluessel(z.gelegt)));
    gleich([...soll].filter(s => !ist.has(s)).slice(0, 5), [], `Zug ${nr}`);
    ja(soll.size > 10, `Zug ${nr}: nur ${soll.size} Züge verglichen`);
  }
});

// ---------- Allein üben: Turnierzüge ----------

const jeAufgabe = tun => { for (const m of AUFGABEN) try { tun(m, m.ent.split(",")); } catch (e) { throw new Error(`Zug ${m.nr}: ${e.message}`); } };

test("Übungszüge", "76 Stück, fest nummeriert, jedes Thema bekannt", () => {
  gleich(AUFGABEN.map(m => m.nr), Array.from({ length: 76 }, (_, i) => i + 1));
  jeAufgabe(m => ja(m.th in THEMEN && m.satz && m.brett.length === 15 && m.brett.every(z => z.length === 15), "unvollständig"));
});
test("Übungszüge", "Punkte und Wörter der Lösung stimmen", () => jeAufgabe((m, loesung) => {
  const e = pruefen(m, loesung);
  gleich([e.gueltig, e.punkte, e.woerter.map(w => [w.wort, w.punkte])], [true, m.p, m.woerter]);
  for (const anderer of [m.gier, m.teuer]) if (anderer) gleich(pruefen(m, anderer.ent.split(",")).punkte, anderer.p, anderer.wort);
}));
test("Übungszüge", "kein Stein kommt öfter vor als im Beutel", () => jeAufgabe(m => {
  const zahl = {};
  for (const b of m.brett.join("").replaceAll(".", "") + m.bank + (m.gegner ?? "")) {
    const art = b === b.toUpperCase() ? b : "_";
    zahl[art] = (zahl[art] ?? 0) + 1;
    ja(zahl[art] <= r.STEINE[art][0], `zu viele ${art}`);
  }
  if (m.th === "endspiel") gleich(Object.values(zahl).reduce((a, b) => a + b), r.ANZAHL_STEINE, "Steine im Spiel");
}));
test("Übungszüge", "alle Wörter auf den Brettern stehen im Wörterbuch", () => jeAufgabe(m => {
  const spalten = Array.from({ length: 15 }, (_, x) => m.brett.map(z => z[x]).join(""));
  gleich([...m.brett, ...spalten].flatMap(z => z.toUpperCase().match(/[A-ZÄÖÜ]{2,}/g) ?? []).filter(w => !hat(GRAPH, w)), []);
}));
test("Nachschlagen", "jedes Wort auf den Brettern, in den Lösungen und bei den teuren Dreiern hat eine Bedeutung", () => {
  const noetig = new Set();
  jeAufgabe((m, loesung) => {
    const steine = new Map(Object.entries(brettVon(m.brett)).map(([feld, s]) => [feld, s.buchstabe]));
    for (const feld of steine.keys()) for (const { wort } of woerterDurch(steine, feld)) noetig.add(wort);
    for (const zug of [loesung, m.gier?.ent.split(","), m.teuer?.ent.split(",")]) if (zug) for (const { wort } of pruefen(m, zug).woerter) noetig.add(wort);
    if (m.naheliegend) noetig.add(m.naheliegend[0].toUpperCase());
  });
  for (const w of DREIER) noetig.add(w);
  gleich([...noetig].filter(w => !ZWEIER[w] && !BEDEUTUNGEN[w]?.[0]), [], "ohne Bedeutung");
  gleich(Object.keys(BEDEUTUNGEN).filter(w => !noetig.has(w) || ZWEIER[w]), [], "überflüssig");
});

// ---------- Wortprüfung ----------

// Nachgesehen wird mit werkzeug/woerter-pruefen.js, das braucht Internet. Hier zählt nur, was davon im Prüfbuch steht.
const BUCH = buchLesen(GEPRUEFT), APPWOERTER = woerterDerApp(GRAPH), ERST_PRUEFEN = "Bitte node werkzeug/woerter-pruefen.js ausführen:";
test("Wortprüfung", "alle Wörter der Übungen gelten laut Turnier-Checker", () => {
  gleich([...APPWOERTER].filter(([w]) => BUCH.get(w)?.gilt === "nein").map(([w, wo]) => `${w} (${wo})`), [], "ungültig");
  gleich([...APPWOERTER].filter(([w]) => BUCH.get(w)?.gilt !== "ja").map(([w, wo]) => `${w} (${wo})`), [], ERST_PRUEFEN);
});
test("Wortprüfung", "was die Übungen als falsch zeigen, gilt wirklich nicht", () => {
  gleich(falscheDerApp().filter(w => BUCH.get(w)?.gilt === "ja"), [], "gilt doch");
  gleich(falscheDerApp().filter(w => BUCH.get(w)?.gilt !== "nein"), [], ERST_PRUEFEN);
});
test("Wortprüfung", "jede Bedeutung ist verglichen und seitdem unverändert", () =>
  gleich([...bedeutungenDerApp()].filter(([w, sinn]) => BUCH.get(w)?.sinn !== abdruck(sinn)).map(([w]) => w), [], ERST_PRUEFEN));
test("Wortprüfung", "bei jedem Rätsel ist nachgesehen, ob ein fehlendes Wort besser wäre", () => {
  const buch = lueckenLesen(OHNE_LUECKE);
  gleich(AUFGABEN.filter(m => !buch.has(stellungsAbdruck(m))).map(m => m.nr), [], "Bitte node werkzeug/luecken-suchen.js ausführen:");
});
test("Wortprüfung", "die Suche nach Lücken hätte KRIECHERIN gefunden", () => {
  const da = new Set(["KRIECHER", "KRIECHERS", "KOLLEGE", "KOLLEGEN", "MAUER"]), neu = vermutungen(da, ["Straße", "zu_Hause", "Mauer", "Berlin"], new Set(["BERLIN"]));
  gleich(["KRIECHERIN", "KRIECHERINNEN", "KOLLEGIN", "STRASSE", "BERLIN", "MAUER", "ZU_HAUSE"].map(w => neu.has(w)), [true, true, true, true, false, false, false]);
  const heute = AUFGABEN.find(m => m.nr === 17), damals = { ...heute, ent: "J5N,J7E", wort: "NIE" };
  gleich(gefahren(heute, GRAPH, w => w === "KRIECHERIN").map(z => [z.fehlen, z.punkte])[0], [["KRIECHERIN"], 51]);
  gleich(gefahren(heute, GRAPH, () => false), []);
  gleich(ueberholt(heute, GRAPH), "");
  gleich(stellungsAbdruck(heute) === stellungsAbdruck(damals), false, "andere Lösung, neuer Abdruck:");
  const schwaecher = zugliste(GRAPH, heute.brett, [...heute.bank]).find(z => z.punkte < 40);
  gleich(ueberholt({ ...heute, ent: schwaecher.gelegt.join(), wort: schwaecher.wort, p: schwaecher.punkte }, GRAPH), `KRIECHERIN (51) ist besser als ${schwaecher.wort} (${schwaecher.punkte})`);
});
test("Wortprüfung", "keine Bedeutung erklärt nur einen Namen", () => {
  gleich([...bedeutungenDerApp()].filter(([, [sinn]]) => klingtNachName(sinn)).map(([w, [sinn]]) => `${w}: ${sinn}`), []);
  gleich(["männlicher Vorname", "Automarke aus Ingolstadt", "Hauptstadt von Italien. Auch ein Mann", "Land in Europa. Mehrzahl von Pole"].map(klingtNachName), [true, true, true, true]);
  gleich(["er-Form von kuren: eine Kur machen. Der Vorname zählt nicht", "Auto dieser Marke. Gilt, weil es eine Mehrzahl hat: zwei Audis", "Staat. Oder fester Boden"].map(klingtNachName), [false, false, false]);
});

test("Nachschlagen", "findet beide Wörter durch ein Feld", () => {
  const steine = new Map([..."WON"].map((b, i) => [r.feldName(12 + i, 0), b]));
  steine.set(r.feldName(13, 1), "h");
  const woerter = feld => woerterDurch(steine, feld).map(w => w.wort);
  gleich(woerter(r.feldName(13, 0)), ["WON", "OH"]);
  gleich(woerter(r.feldName(14, 0)), ["WON"]);
  gleich(woerter(r.feldName(13, 1)), ["OH"]);
  gleich(woerter(r.feldName(0, 0)), []);
  gleich(woerterDurch(steine, r.feldName(14, 0))[0], { wort: "WON", x: 12, y: 0, bisX: 14, bisY: 0 });
});
test("Übungszüge", "die Lösung ist der teuerste Zug, außer wo weniger mehr ist", () => jeAufgabe((m, loesung) => {
  const alle = zugliste(GRAPH, m.brett, m.bank);
  ja(alle.some(z => schluessel(z.gelegt) === schluessel(loesung)), "Lösung nicht gefunden");
  gleich([alle.length, alle[0].punkte], [m.zuege, m.max], "Zahl der Züge und teuerster, siehe zuege-suchen.js nachrechnen");
  if (m.werte) {
    gleich(alle.filter(z => endstand(m, z.gelegt) === null).map(z => z.gelegt.join()), [], "ohne Endstand");
    gleich(Math.max(...Object.values(m.werte)), m.werte[schluessel(loesung)], "bester Endstand");
  }
  gleich(m.max === m.p, !m.gier && !m.teuer);
  gleich((m.gier ?? m.teuer ?? m).p, m.max, "Punkte des teuersten Zugs");
}));
test("Übungszüge", "Lösung zählt, teuerster Zug bei „Weniger ist mehr“ und Endspiel nicht", () => jeAufgabe((m, loesung) => {
  gleich(urteil(m, loesung), { art: "genau", genau: true, gut: true, kopf: "Gefunden" });
  if (m.gier ?? m.teuer) gleich(urteil(m, (m.gier ?? m.teuer).ent.split(",")).gut, false);
  if (m.th === "endspiel") ja(endstand(m, loesung) > 0 && endstand(m, m.teuer.ent.split(",")) < 0, "Endstand");
}));
test("Übungszüge", "Joker verschwendet ist nicht dasselbe wie gefunden", () => {
  const kuerze = AUFGABEN[1];
  gleich(urteil(kuerze, ["L8k", "L9Ü", "L11Z", "L12E"]).genau, false);
  gleich(rest("_KEZÄÜG", ["L8k", "L9Ü"]), ["K", "E", "Z", "Ä", "G"]);
});
test("Übungszüge", "ein Zug ohne Rechnung wird nicht schlechtgeredet", () => {
  const m = AUFGABEN[8], e = ["A1C"];
  gleich(endstand(m, e), null);
});

// ---------- Allein üben: Rückmeldung vor der Lösung ----------

const melde = (m, gelegt, platz = 5) => rueckmeldung(m, gelegt, platz);
const WORT_STIMMT = "Das Wort stimmt, die Stelle noch nicht.", STELLE_STIMMT = "Die Stelle stimmt schon.";
// Alle Züge je Aufgabe, einmal gerechnet
const alleJe = new Map();
const alleZuege = m => alleJe.get(m) ?? alleJe.set(m, zugliste(GRAPH, m.brett, m.bank)).get(m);

test("Rückmeldung", "die Lösung ist gefunden, der teuerste Zug nicht das Ende", () => jeAufgabe((m, loesung) => {
  gleich([melde(m, loesung).art, melde(m, loesung).gut], ["genau", true]);
  const teurer = m.gier ?? m.teuer;
  if (!teurer) return;
  const e = melde(m, teurer.ent.split(","), 1);
  gleich(e.gut, false);
  if (m.gier) gleich([e.art, e.kopf], ["teuerster", "Mehr Punkte bringt kein Zug"]);
  else gleich([e.art, e.satz], ["verliert", `${pruefen(m, teurer.ent.split(",")).woerter[0].wort}: ${r.punkteText(teurer.p)}. Damit verlierst du um ${r.punkteText(-endstand(m, teurer.ent.split(",")))}.`]);
}));
// Was unserer Liste fehlt, kann mehr bringen als die Lösung. Rätsel 17 kannte KRIECHERIN erst nicht, deshalb steht es hier noch wie damals.
const FRUEHER = { ...AUFGABEN[16], th: "rest", ent: "O6N,O7I,O8E", wort: "NIE", p: 31, max: 39, gier: { wort: "EINIg", p: 39, ent: "O4E,O5I,O6N,O7I,O8g", rest: "OO" } };
test("Rückmeldung", "besser als die Lösung geht nur mit Wörtern, die unserer Liste fehlen", () => {
  jeAufgabe(m => { for (const { gelegt } of alleZuege(m)) if (urteil(m, gelegt).art === "besser") throw new Error(gelegt.join()); });
  gleich(melde(FRUEHER, ["L1E", "M1r", "N1I", "O1N"], 1), { art: "besser", gut: true, kopf: "Besser als unsere Lösung", satz: "KRIECHERIN: 51 Punkte. Samt dem Rest auf dem Bänkchen ist das mehr als bei uns. Gilt als gelöst." });
  const billiger = { ...AUFGABEN[16], p: 39, max: 39, ent: "O4E,O5I,O6N,O7I,O8g", wort: "EINIg" };
  gleich(melde(billiger, ["L1E", "M1r", "N1I", "O1N"], 1).satz, "KRIECHERIN: 51 Punkte. Das sind 12 mehr als bei uns. Gilt als gelöst.");
});
test("Rückmeldung", "HÖRBAR: Punkte, Platz und Nähe", () => {
  const m = AUFGABEN[33], hoerbar = alleZuege(m).find(z => z.punkte === 36 && pruefen(m, z.gelegt).woerter[0].wort === "HÖRBAR").gelegt;
  gleich(melde(m, hoerbar, platzUnter(alleZuege(m), 36)), { art: "vielMehr", gut: false, kopf: "Da liegt viel mehr", satz: `HÖRBAR: 36 Punkte. 4 Züge bringen mehr. ${STELLE_STIMMT}` });
});
test("Rückmeldung", "sagt, wie nah man ist, und verrät das Lösungswort nie", () => {
  let woerter = 0, stellen = 0;
  jeAufgabe((m, loesung) => {
    const wort = pruefen(m, loesung).woerter[0].wort, felder = new Set(loesung.map(g => g.slice(0, -1)));
    for (const { gelegt } of alleZuege(m).slice(0, 150)) {
      if (schluessel(gelegt) === schluessel(loesung)) continue;
      const { kopf, satz } = melde(m, gelegt), istWort = pruefen(m, gelegt).woerter[0].wort === wort;
      const istStelle = !istWort && gelegt.filter(g => felder.has(g.slice(0, -1))).length >= loesung.length / 2, still = m.th === "endspiel";
      if (satz.includes(WORT_STIMMT) !== (istWort && !still) || satz.includes(STELLE_STIMMT) !== (istStelle && !still)) throw new Error(`${gelegt}: ${satz}`);
      if (!istWort && `${kopf} ${satz}`.toUpperCase().split(/[^A-ZÄÖÜ]+/).includes(wort)) throw new Error(`verrät ${wort}: ${satz}`);
      if (istWort) woerter++;
      if (istStelle) stellen++;
    }
  });
  ja(woerter > 50 && stellen > 400, `nur ${woerter} und ${stellen} Fälle`);
});
test("Rückmeldung", "nur der Joker steckt falsch", () => {
  const r = melde(AUFGABEN[1], ["L8k", "L9Ü", "L11Z", "L12E"]);
  gleich([r.gut, r.satz.endsWith("Wort und Stelle stimmen, nur der Joker nicht.")], [false, true]);
});
test("Rückmeldung", "Endspiel: gewinnen, verlieren, unentschieden, nicht durchgerechnet", () => jeAufgabe((m, loesung) => {
  if (m.th !== "endspiel") return;
  for (const { gelegt } of alleZuege(m)) {
    const ende = endstand(m, gelegt), r = melde(m, gelegt);
    if (schluessel(gelegt) !== schluessel(loesung)) gleich([r.art, r.gut], ende > 0 ? ["gewinnt", true] : [ende ? "verliert" : "remis", false], gelegt.join());
  }
  const andere = alleZuege(m).find(z => schluessel(z.gelegt) !== schluessel(loesung)).gelegt, r = melde({ ...m, werte: {} }, andere);
  gleich([r.art, r.gut, r.satz.endsWith(". Diesen Zug haben wir nicht durchgerechnet.")], ["offen", false, true]);
}));
test("Rückmeldung", "kein Denkanstoß enthält das Lösungswort", () => jeAufgabe((m, loesung) => {
  const anstoss = THEMEN[m.th][2];
  ja(anstoss, "kein Denkanstoß");
  ja(!anstoss.toUpperCase().split(/[^A-ZÄÖÜ]+/).includes(pruefen(m, loesung).woerter[0].wort), anstoss);
}));
test("Rückmeldung", "die Frage unter der Lösung", () => {
  gleich(warumFrage(AUFGABEN[24]), "KUX bringt 6 Punkte mehr. Warum ist PINK trotzdem besser?");
  gleich(warumFrage(AUFGABEN[33]), "Was macht diesen Zug so gut?");
  jeAufgabe(m => gleich(warumFrage(m).startsWith("Was macht"), !m.gier && !m.teuer));
});

test("Übungszüge", "Platz unter allen Zügen", () => {
  const z = (punkte, ...gelegt) => ({ punkte, gelegt });
  gleich(platzUnter([z(9, "A1E"), z(7, "A1e"), z(7, "B1E"), z(5, "C1E")], 5), 3);
});

// ---------- Allein üben: kurze Wörter ----------

test("Kurze Wörter", "78 Zweier mit Bedeutung, ohne Doppelte", () => {
  gleich(Object.keys(ZWEIER).length, 78);
  ja(Object.entries(ZWEIER).every(([w, sinn]) => w.length === 2 && w === w.toUpperCase() && sinn), "unvollständig");
});
test("Kurze Wörter", "keine Fälschung gilt, keine ist doppelt", () => {
  gleich(FALSCHE.filter(w => gilt(w) || hat(GRAPH, w)), []);
  gleich(new Set(FALSCHE).size, FALSCHE.length);
  gleich(GRUPPEN.flatMap(g => g.falsch ?? []).filter(w => gilt(w) || hat(GRAPH, w)), []);
  gleich(UNGEWOHNT.filter(w => !gilt(w)), []);
});
test("Kurze Wörter", "auf der Tafel stehen alle und nur gültige", () => gleich([...new Set(TAFEL.flatMap(g => g.w))].sort(), Object.keys(ZWEIER).sort()));
test("Kurze Wörter", "Darf das so liegen: keins oder genau ein falsches Paar", () => {
  gleich(WOERTER.filter(w => !hat(GRAPH, w)), []);
  for (let i = 0; i < 1000; i++) {
    const a = mauerAufgabe(), falsch = a.paare.filter(p => !gilt(p));
    ja(falsch.length === (a.stimmt ? 0 : 1) && a.paare.length >= 3 && Math.max(a.oben.length, a.ab + a.unten.length) <= 7, JSON.stringify(a));
  }
});
test("Kurze Wörter", "Was fehlt: vier verschiedene Antworten, eine richtige", () => {
  for (const g of GRUPPEN.filter(g => g.w.length > 1)) for (let i = 0; i < 100; i++) {
    const { kette, fehlt, antworten } = luecke(g);
    ja(new Set(antworten).size === 4 && antworten.filter(w => kette.includes(w) || g.w.includes(w)).join() === fehlt, `${g.name}: ${antworten}`);
  }
});
test("Kurze Wörter", "nichts wiederholt sich, bis alles dran war, Falsches kommt zuerst", () => {
  const ziehen = stapel(["A", "B", "C", "D"]);
  gleich([1, 2, 3, 4].map(() => ziehen()).sort(), ["A", "B", "C", "D"]);
  gleich(ziehen(new Set(["C"])), "C");
});

// ---------- Allein üben: teure Steine ----------

test("Teure Steine", "die Liste kennt genau die Dreier mit teurem Stein und alle ab zehn Punkten", () => {
  const soll = kurzeWoerter.filter(w => w.length === 3 && (TEUER.some(b => w.includes(b)) || wert(w) >= 10));
  gleich([...DREIER].sort(), soll.sort());
  gleich([new Set(DREIER).size, wert("BÜX"), wert("QI")], [DREIER.length, 17, 11]);
  gleich(Object.entries(r.STEINE).filter(([b, [, punkte]]) => punkte >= 6 && !TEUER.includes(b)), [], "teuer, aber nicht dabei");
});
test("Teure Steine", "keine Fälschung gilt, keine ist doppelt, Geläufiges steht in der Liste", () => {
  gleich(FALSCHE_DREIER.filter(w => w.length !== 3 || giltKurz(w) || hat(GRAPH, w)), []);
  gleich(new Set(FALSCHE_DREIER).size, FALSCHE_DREIER.length);
  gleich(GELAEUFIG.filter(w => !DREIER.includes(w)), []);
  gleich([auskunftKurz("FÄN"), auskunftKurz("COP"), auskunftKurz("NÜ")], ["FÄN gilt nicht. Nur mit A: FAN.", "COP gilt. Amerikanischer Polizist.", "NÜ gilt nicht. Der griechische Buchstabe schreibt sich NY."]);
});
test("Teure Steine", "auf der Tafel stehen alle, das teuerste zuerst, und die Sätze nennen nur gültige Wörter", () => {
  gleich([...new Set(TAFEL_TEUER.flatMap(g => g.w))].sort(), [...DREIER].sort());
  for (const { name, zuerst, w, satz, stein } of TAFEL_TEUER) {
    ja(w.every((x, i) => !i || wert(x) <= wert(w[i - 1])) && [...zuerst, ...w].every(x => sinn(x)), name);
    if (stein) gleich([...zuerst, ...w].filter(x => !x.includes(stein)), [], name);
    ja(satz, `${name} ohne Satz`);
  }
  // Was die Sätze und Begründungen behaupten
  const genannt = [...TAFEL_TEUER.map(g => g.satz), ...FALSCHE_DREIER.map(w => auskunftKurz(w).replace(new RegExp(`(?<!\\p{L})${w}(?!\\p{L})`, "gu"), ""))].flatMap(s => s.match(/(?<!\p{L})[A-ZÄÖÜ]{2,}(?!\p{L})/gu) ?? []);
  gleich(genannt.filter(w => !["EX"].includes(w) && !hat(GRAPH, w)), []);
  gleich([passt("EX_"), DREIER.filter(w => w[1] === "J"), DREIER.filter(w => w.includes("Q"))], [["E", "T"], ["AJA", "OJE", "TJA"], ["QIS", "QUA"]]);
  gleich(DREIER.filter(w => w.includes("J") && w[0] !== "J"), ["AJA", "OJE", "TJA"]);
  gleich(Object.keys(ZWEIER).filter(w => /[CV]/.test(w)), []);
});
test("Teure Steine", "Weg damit: sieben Steine aus dem Beutel, und der teure geht immer weg", () => {
  const beutel = Object.fromEntries(Object.entries(r.STEINE).map(([b, [anzahl]]) => [b, anzahl]));
  for (const wort of DREIER) for (const b of TEUER.filter(b => wort.includes(b))) {
    const { bank, loesungen } = wegAufgabe(b, wort);
    ja(bank.length === 7 && loesungen.includes(wort) && loesungen.every(w => w.includes(b) && giltKurz(w)), `${wort}: ${bank}`);
    ja(!bank.includes("_") && bank.every(x => bank.filter(y => y === x).length <= beutel[x]), `${wort}: ${bank}`);
    ja(loesungen.every((w, i) => !i || wert(w) <= wert(loesungen[i - 1])), `${wort}: ${loesungen}`);
  }
  gleich(wegMit("Y", [..."YTPMEEN"]), ["TYP", "MY", "YEN", "EY", "NY"]);
});
test("Teure Steine", "Was bringt mehr: vier verschiedene, genau eins bringt am meisten", () => {
  for (const wort of DREIER.filter(w => wert(w) >= 10)) {
    const vier = mehrAufgabe(wort);
    ja(new Set(vier).size === 4 && vier.every(w => w === wort || wert(w) < wert(wort)) && vier.includes(wort), `${wort}: ${vier}`);
  }
});
test("Teure Steine", "Aus zwei mach drei: alle passenden Buchstaben, auch laut Wortgraph", () => {
  ja(MUSTER.length > 50 && MUSTER.length === new Set(MUSTER).size, String(MUSTER.length));
  for (const m of MUSTER) gleich(passt(m), r.JOKER_BUCHSTABEN.filter(b => hat(GRAPH, m.replace("_", b))), m);
  ja(MUSTER.every(m => passt(m).length > 1 && passt(m).length < 12), "zu viele oder zu wenige");
  gleich([zweierIn("BÖ_"), zweierIn("_EX"), zweierIn("LÖ_"), zweierIn("B_X")], ["BÖ", "EX", null, null]);
});
test("Teure Steine", "Falsches kommt zwischendurch wieder, aber nicht zweimal hintereinander", () => {
  const ziehen = stapelMitFalschen(["A", "B", "C", "D"], 1), falsch = new Set(["B"]);
  const zug = Array.from({ length: 40 }, () => ziehen(falsch));
  ja(zug.filter(x => x === "B").length >= 13, zug.join(""));
  gleich([0, 1, 2, 3].map(() => stapelMitFalschen(["A"], 1)(new Set(["X"]))), ["A", "A", "A", "A"]);
});

// ---------- Allein üben: Stand und Zug des Tages ----------

const KURZLISTE = [...Object.keys(ZWEIER), ...DREIER];
test("Stand", "Text hin und zurück, leer und voll", () => {
  const alleZuegeNr = AUFGABEN.map(m => m.nr);
  for (const [geloest, falsch] of [[[], []], [alleZuegeNr, KURZLISTE], [[1, 23, 76], ["AA", "NY", "ZU", "BÜX", "ZÖG"]]]) {
    const text = standText({ geloest: new Set(geloest), falsch: new Set(falsch) }, KURZLISTE), s = standLesen(` ${text}\n`, KURZLISTE);
    ja(/^QW2\.[\w-]{58}$/.test(text), text);
    gleich([[...s.geloest], [...s.falsch].sort()], [geloest, [...falsch].sort()]);
  }
});
test("Stand", "Texte von vor den Dreiern lassen sich weiter lesen", () => {
  const s = standLesen("QW1.AQBAAAAAAAAAGAAAAAAAEAAAAAI", KURZLISTE);
  gleich([[...s.geloest], [...s.falsch]], [[1, 23, 76], ["AA", "NY", "ZU"]]);
});
test("Stand", "Fremdes und Abgeschnittenes wird abgelehnt", () => {
  const text = standText({ geloest: new Set([5]), falsch: new Set() }, KURZLISTE);
  for (const kaputt of [null, undefined, "", "Hallo", "QW1.", "QW1." + text.slice(4), "QW3." + text.slice(4), text.slice(0, -3), text + "AAAA", "QW2.ä€", text.slice(0, -2) + "__", 42, {}]) gleich(standLesen(kaputt, KURZLISTE), null, String(kaputt));
});
test("Zug des Tages", "wechselt genau um Mitternacht, auch bei Zeitumstellung", () => {
  for (const [jahr, monat, tag] of [[2026, 11, 28], [2027, 2, 28], [2027, 9, 31], [2027, 11, 31]]) {
    const nr = zugDesTages(new Date(jahr, monat, tag, 0, 0));
    gleich(zugDesTages(new Date(jahr, monat, tag, 23, 59)), nr);
    gleich(zugDesTages(new Date(jahr, monat, tag + 1, 0, 0)), nr % 76 + 1);
  }
});
test("Zug des Tages", "neue Züge zählen erst ab ihrem Stichtag", () => {
  const staffel = [{ ab: "2026-01-01", anzahl: 76 }, { ab: "2027-06-01", anzahl: 100 }], davor = new Date(2027, 4, 31), danach = new Date(2027, 5, 1);
  gleich(zugDesTages(davor, staffel), zugDesTages(davor));
  gleich(zugDesTages(danach, staffel), Date.UTC(2027, 5, 1) / 864e5 % 100 + 1);
});

test("Zug des Tages", "vor einer Woche: über Jahreswechsel, Zeitumstellung und Stichtag", () => {
  const staffel = [{ ab: "2026-01-01", anzahl: 76 }, { ab: "2027-06-01", anzahl: 100 }];
  for (const [jahr, monat, tag] of [[2027, 0, 3], [2027, 2, 28], [2027, 3, 3], [2027, 9, 31], [2027, 10, 6], [2028, 2, 1], [2027, 5, 1], [2027, 5, 7], [2027, 5, 8]]) {
    const damals = zugDesTages(new Date(jahr, monat, tag - 7, 12), staffel);
    for (const uhr of [[0, 0], [2, 30], [12, 0], [23, 59]]) gleich(zugVorEinerWoche(new Date(jahr, monat, tag, ...uhr), staffel), damals, `${tag}.${monat + 1}.${jahr}`);
  }
  const heute = new Date(2027, 0, 3), vorher = heute.getTime();
  zugVorEinerWoche(heute);
  gleich(heute.getTime(), vorher, "Das Datum bleibt, wie es ist");
});
test("Zug des Tages", "der geteilte Text", () => {
  const tag = new Date(2026, 10, 24);
  gleich(teilText(34, tag, [36, 92]), "Rätsel 34 vom 24. November: erst 36, dann 92 Punkte");
  gleich(teilText(34, tag, [92]), "Rätsel 34 vom 24. November: 92 Punkte");
  gleich(teilText(12, null, [1]), "Rätsel 12: 1 Punkt");
  gleich(teilText(17, null, [39, 51], true), "Rätsel 17: erst 39, dann 51 Punkte mit einem eigenen Wort");
});

test("Zug des Tages", "was auf dem Bild zum Teilen steht", () => {
  const m = { nr: 34, th: "mauer", zuege: 312 }, zug = { punkte: [36, 57], art: "genau", gut: true, platz: 1, versuch: 1, tipps: 0 };
  gleich(bildText(m, new Date(2026, 11, 31), zug), { oben: "Rätsel des Tages, 31. Dezember", kopf: "Auf Anhieb!", zahl: "57", einheit: "Punkte", satz: "Der beste von 312 Zügen, ohne Tipp" });
  gleich(bildText(m, null, { ...zug, versuch: 3, tipps: 1 }).kopf, "Im 3. Anlauf!");
  gleich(bildText(m, null, { ...zug, tipps: 2 }).satz, "Der beste von 312 Zügen, mit 2 Tipps");
  gleich(bildText(m, null, { ...zug, art: "mehr", gut: false, platz: 4, punkte: [1] }), { oben: "Rätsel 34", kopf: "Knapp daneben!", zahl: "1", einheit: "Punkt", satz: "Platz 4 von 312 Zügen" });
  gleich(bildText({ ...m, th: "endspiel" }, null, { ...zug, art: "verliert", gut: false, platz: 1 }).kopf, "Da ging noch was!");
  gleich(bildText(m, null, { ...zug, art: "besser", eigen: true }), { oben: "Rätsel 34", kopf: "Besser als die Lösung!", zahl: "57", einheit: "Punkte", satz: "Platz 1 von 312 Zügen, ohne Tipp, mit eigenem Wort" });
});

// ---------- Rückgängig ----------

const nachNummer = steine => [...steine].sort((a, b) => a - b);
// Alles, was nach dem Zurücknehmen wieder so sein muss wie vor dem Wort. Nur der Beutel ist neu gemischt.
const ohneZurueck = s => ({ ...s, zurueck: null, offen: null, beutel: nachNummer(s.beutel), spieler: s.spieler.map(x => ({ ...x, steine: nachNummer(x.steine) })) });
const wortZug = (s, wuerfel = r.zufallszahl) => { const zug = irgendwas(s, wuerfel); return zug.typ === "wort" ? post.wortLegen(s, s.amZug, zug.steine).stand : null; };

test("Rückgängig", "Danach ist alles wie vor dem Wort: Punkte, Steine, Brett, Zugnummer, Verlauf", () => {
  const s = partie({ steine: ["CISENRT", "ABCDEFG"] }), gelegt = tu(lege(s, "CIS", "G8", "w"), "zugLegen", 0);
  gleich([p.darfZuruecknehmen(gelegt, 0), p.darfZuruecknehmen(gelegt, 1)], [true, false]);
  const da = tu(gelegt, "zuruecknehmen", 0);
  gleich(ohneZurueck(da), ohneZurueck(s));
  gleich([p.pruefeStand(da), da.beutel, da.letzterZug], [null, s.beutel, null]); // auch in derselben Reihenfolge, sonst ließe sich neu ziehen
  gleich([p.zurueckgenommen(da).wer, p.zurueckgenommen(da).woerter, p.wieOftZurueck(da)], [0, ["CIS"], 1]);
  gleich([p.fuerSmartphone(da, 1).zurueckgenommen, p.fuerSmartphone(da, 0).zurueckgenommen], [{ wer: 0, woerter: ["CIS"] }, null]);
  const zwei = tu(tu(tu(lege(da, "CIS", "F8", "w"), "zugLegen", 0), "zuruecknehmen", 0), "passen", 0);
  gleich([p.wieOftZurueck(zwei), p.zurueckgenommen(zwei), zwei.verlauf.length], [2, null, 1]);
});
test("Rückgängig", "Geht nur, bis jemand anderes etwas tut, und nur für ein gelegtes Wort", () => {
  const s = partie({ personen: 3, steine: ["CISENRT", "ABCDEFG", "HIKLMNO"] }), gelegt = tu(lege(s, "CIS", "G8", "w"), "zugLegen", 0);
  gleich(abgelehnt(gelegt, "zuruecknehmen", 1), "Zu spät, es ging schon weiter.");
  for (const [was, t] of Object.entries({
    legt: lege(gelegt, "A", "H9", "w"), passt: tu(gelegt, "passen", 1), tauscht: tu(gelegt, "tauschen", 1, { steine: [gelegt.spieler[1].steine[0]] }),
    zweifelt: tu(gelegt, "anzweifeln", 2), "steigt aus": tu(gelegt, "aussteigen", "ipad", { person: 1 }),
    "gibt auf": tu(gelegt, "aufgeben", 2), urteilt: tu(tu(gelegt, "anzweifeln", 2), "urteil", "ipad", { gueltig: true })
  })) { gleich(p.darfZuruecknehmen(t, 0), false, `${was}:`); abgelehnt(t, "zuruecknehmen", 0); }
  // Nur in die Hand genommen oder doch nicht angezweifelt: Das Wort ist noch offen.
  const inHand = tu(tu(gelegt, "feldTippen", "ipad", { feld: "A1" }), "steinWaehlen", 1, { stein: null }), doch = tu(tu(gelegt, "anzweifeln", 2), "zweifelZurueckziehen", 2);
  for (const t of [inHand, doch]) gleich(ohneZurueck(tu(t, "zuruecknehmen", 0)), ohneZurueck(s));
  for (const typ of ["passen", "tauschen"]) abgelehnt(tu(s, typ, 0, { steine: [s.spieler[0].steine[0]] }), "zuruecknehmen", 0);
});
test("Rückgängig", "Auch das Wort, das die Partie beendet hat, auch nach einem zurückgezogenen Zweifel", () => {
  const s = partie({ steine: ["IS", "ABC"], beutel: 0, brett: [["C", "G8"]] }), ende = tu(lege({ ...s, passenInFolge: 2 }, "IS", "H8", "w"), "zugLegen", 0);
  gleich([ende.phase, ende.passenInFolge], ["ende", 0]);
  for (const t of [ende, tu(tu(ende, "anzweifeln", 1), "zweifelZurueckziehen", 1)]) {
    const da = tu(t, "zuruecknehmen", 0);
    gleich(ohneZurueck(da), ohneZurueck({ ...s, passenInFolge: 2 }));
    gleich([v.aufzuheben(t, da), p.pruefeStand(da)], [null, null], "nicht aufheben:");
  }
  abgelehnt(tu(ende, "annehmen", "ipad"), "zuruecknehmen", 0);
});
test("Rückgängig", "Allein nimmt es das Handy zurück, das beide Seiten hält. Mit Codes und am iPad ohne Internet geht es nicht", () => {
  const s = partie({ steine: ["CISENRT", "ABCDEFG"] }), gelegt = x => tu(lege(x, "CIS", "G8", "w"), "zugLegen", 0);
  const allein = gelegt({ ...s, spieler: s.spieler.map(x => ({ ...x, token: "a" })) }), sitz = p.sitzVon(allein, "a");
  gleich([sitz, p.fuerSmartphone(allein, sitz).zuruecknehmbar, tu(allein, "zuruecknehmen", sitz).amZug], [1, true, 0]);
  gleich(p.darfZuruecknehmen(gelegt({ ...s, offline: { kennung: p.neueKennung(), nr: 1, faellig: false } }), 0), false);
  const code = packen.zugAbschicken({ kennung: p.neueKennung(), nr: 1, von: 0, urteil: null, stand: gelegt(s) }).stand;
  gleich([Boolean(code.offen), p.darfZuruecknehmen(code, 0)], [true, false]);
  const datei = p.ausDatei(p.alsDatei(gelegt(s)).text, { raum: "r", vermittlerToken: "t" }).stand;
  gleich([Boolean(datei.offen), p.darfZuruecknehmen(datei, 0)], [true, false]);
});
test("Rückgängig", "40 Partien zu zweit bis zu viert: Nachlese und Punktezettel wissen nichts davon", () => {
  const w = r.zufallszahl;
  let male = 0;
  for (let i = 0; i < 40; i++) {
    let s = partie({ personen: 2 + i % 3 }), davor = null;
    for (let n = 0; !(s.phase === "ende" && !s.offen); n++) {
      ja(n < 2000, "Partie endet nicht");
      if (s.offen && davor && !w(4)) {
        const wer = s.offen.wer;
        s = tu(s, "zuruecknehmen", wer);
        gleich(ohneZurueck(s), ohneZurueck(davor));
        davor = null; male++;
        continue;
      }
      if (s.phase === "ende") { s = tu(s, "annehmen", "ipad"); continue; }
      if (s.offen && !w(8)) { s = tu(tu(s, "anzweifeln", p.naechste(s, s.offen.wer)), "urteil", "ipad", { gueltig: Boolean(w(2)) }); davor = null; continue; }
      const zug = irgendwas(s), vorher = s;
      s = zug.typ === "wort" ? post.wortLegen(s, s.amZug, zug.steine).stand : tu(s, zug.typ, s.amZug, zug);
      davor = zug.typ === "wort" ? vorher : null;
      gleich(p.pruefeStand(s), null);
    }
    ja(v.partieAus(s), "Nachlese");
    s.spieler.forEach((x, wer) => gleich(p.rechnungVon(s, wer).filter(z => z.art === "summe").at(-1)?.wert ?? 0, x.punkte));
  }
  ja(male, "nie zurückgenommen"); // in einer kurzen Partie kommt es manchmal nicht vor
});
// ---------- Poke-Otter ----------

const pokt = (s, wer, id = `p${wer}`) => tu(s, "poken", wer, { id });
test("Poke-Otter", "Nur, wer wartet, hat ihn, und nicht zweimal hintereinander", () => {
  let s = zuMehrt(3).faecher[0].stand;
  const dran = s.amZug, [b, c] = [p.naechste(s, dran), p.naechste(s, p.naechste(s, dran))], sicht = wer => p.fuerSmartphone(s, wer);
  gleich([dran, b, c].map(wer => sicht(wer).pokbar), [false, true, true]);
  abgelehnt(s, "poken", dran, { id: "x" });
  abgelehnt(s, "poken", b);
  const vorher = s;
  s = pokt(s, b);
  gleich({ ...s, gepokt: [] }, vorher, "ändert sonst nichts:");
  abgelehnt(s, "poken", b, { id: "y" });
  s = pokt(s, c);
  gleich([dran, b, c].map(wer => sicht(wer).gepokt), [[{ id: `p${b}`, name: s.spieler[b].name }, { id: `p${c}`, name: s.spieler[c].name }], [], []]);
  gleich(p.pruefeStand(s), null);
  s = tu(s, "passen", dran);
  gleich([sicht(b).gepokt, sicht(dran).pokbar, sicht(c).pokbar], [[], true, false], "im nächsten Zug:");
  s = tu(s, "neuePartie", "ipad");
  gleich(s.gepokt, [], "Revanche:");
});
test("Poke-Otter", "Ruht zwei Runden, kommt dann mit halber Wahrscheinlichkeit und nach vier sicher wieder", () => {
  const start = zuZweit().a.stand, wer = 1 - start.amZug, zurueck = [0, 0, 0, 0, 0];
  for (let i = 0; i < 400; i++) {
    let s = pokt(start, wer, `otter${i}`), runde = 0;
    while (!p.darfPoken(s, wer)) {
      s = { ...s, zugNr: s.zugNr + 2, verlauf: [...s.verlauf, { zugNr: s.zugNr + 1, wer, art: "gepasst" }, { zugNr: s.zugNr + 2, wer: 1 - wer, art: "gepasst" }] };
      ja(++runde <= 4, "spätestens nach vier Runden");
    }
    zurueck[runde]++;
    s = pokt(s, wer, "nochmal");
    gleich([s.gepokt.map(g => g.id), p.darfPoken(s, wer)], [["nochmal"], false]);
  }
  gleich(zurueck.slice(0, 2), [0, 0]);
  ja(Math.abs(zurueck[2] - 200) < 50 && Math.abs(zurueck[3] - 100) < 40 && zurueck[4] > 60, `etwa jedes zweite Mal: ${zurueck}`);
});
test("Poke-Otter", "Übersteht Datei und ältere Stände, Unsinn fällt auf", () => {
  let s = zuZweit().a.stand;
  const { gepokt, ...alt } = s;
  gleich(p.anheben(alt).gepokt, []);
  s = pokt(s, 1 - s.amZug);
  gleich(p.ausDatei(p.alsDatei(s).text, { raum: "r", vermittlerToken: "t" }).stand.gepokt, s.gepokt);
  for (const falsch of ["x", [1], [{ ...s.gepokt[0], wer: 7 }], [{ ...s.gepokt[0], id: "" }], Array(3).fill(s.gepokt[0])]) ja(p.pruefeStand({ ...s, gepokt: falsch }), "Unsinn");
});
test("Poke-Otter", "Übers Internet stört er keinen Zug, der gleichzeitig unterwegs ist", () => {
  // Der Otter war schneller: Der Zug gilt trotzdem.
  const { s, a, b } = zuZweit(), dran = a.stand.amZug, [vorn, hinten] = dran ? [b, a] : [a, b];
  const poke = werfen(hinten, aktion(hinten, "poken", 1 - dran, { zurueck: 0 })), zug = werfen(vorn, aktion(vorn, "passen", dran, { zurueck: 0 }));
  ja(s.ablegen(poke.offen), "ablegen");
  const e = post.zugestellt(zug, s.holen());
  gleich([e.verworfen, e.fach.offen.stand.letzterZug.art, e.fach.offen.stand.gepokt.length], [false, "gepasst", 1]);
  // Der Zug war schneller: Der Otter bleibt da.
  const n = zuZweit(), wer = n.a.stand.amZug, [vor, hin] = wer ? [n.b, n.a] : [n.a, n.b];
  const zu = werfen(hin, aktion(hin, "poken", 1 - wer, { zurueck: 0 }));
  ja(n.s.ablegen(werfen(vor, aktion(vor, "passen", wer, { zurueck: 0 })).offen), "ablegen");
  const f = post.zugestellt(zu, n.s.holen());
  gleich([f.verworfen, f.fach.stand.gepokt], [true, []]);
});

// Anna hat gerade gelegt, beide wissen es. vorn: wer gelegt hat
function wortLiegt() {
  let { s, a, b } = zuZweit();
  for (;;) {
    const wer = a.stand.amZug, zug = irgendwas(a.stand), fach = wer ? b : a, neu = werfen(fach, aktion(fach, zug.typ, wer, { steine: zug.steine, zurueck: 0 }));
    ja(s.ablegen(neu.offen), "ablegen");
    a = post.zugestellt(a, s.holen()).fach; b = post.zugestellt(b, s.holen()).fach;
    if (a.stand.offen) return { s, wer, vorn: wer ? b : a, hinten: wer ? a : b };
  }
}
test("Rückgängig", "Übers Internet gewinnt, wer schneller war", () => {
  for (const typ of ["passen", "anzweifeln"]) {
    const { s, wer, vorn, hinten } = wortLiegt();
    gleich(post.einwerfen(hinten, aktion(hinten, "zuruecknehmen", 1 - wer)).ok, false, "fremdes Wort:");
    // Die andere Person war schneller
    const zurueck = werfen(vorn, aktion(vorn, "zuruecknehmen", wer, { zurueck: 0 })), zug = werfen(hinten, aktion(hinten, typ, 1 - wer, { zurueck: 0, ...typ === "anzweifeln" ? { gegen: wer } : {} }));
    ja(s.ablegen(zug.offen), "ablegen");
    const e = post.zugestellt(zurueck, s.holen());
    gleich([e.verworfen, e.fach.stand], [true, zug.offen.stand]);
  }
});
test("Rückgängig", "Ein alter Zug trifft kein neues Wort, auch wenn die Zugnummer wieder stimmt. Aufgeben gilt immer", () => {
  for (const typ of ["passen", "anzweifeln", "aufgeben"]) {
    let { s, wer, vorn, hinten } = wortLiegt();
    hinten = werfen(hinten, aktion(hinten, typ, 1 - wer, { zurueck: 0, ...typ === "anzweifeln" ? { gegen: wer } : {} })); // ohne Internet, geht noch nicht raus
    const { zugNr } = vorn.stand;
    vorn = werfen(vorn, aktion(vorn, "zuruecknehmen", wer, { zurueck: 0 }));
    ja(s.ablegen(vorn.offen), "zurücknehmen");
    vorn = post.bestaetigt(vorn, vorn.offen.nr);
    if (typ === "aufgeben") gleich(post.zugestellt(hinten, s.holen()).verworfen, false, "direkt nach dem Zurücknehmen:");
    const zug = irgendwas(vorn.stand);
    if (zug.typ !== "wort") continue;
    vorn = werfen(vorn, aktion(vorn, "wort", wer, { steine: zug.steine, zurueck: 1 }));
    ja(s.ablegen(vorn.offen), "neu legen");
    const e = post.zugestellt(hinten, s.holen());
    gleich([vorn.offen.stand.zugNr, e.verworfen], [zugNr, typ !== "aufgeben"]);
  }
});
test("Rückgängig", "Ein Wort, das noch nicht abgeschickt ist, wird einfach gestrichen. Danach geht das nicht mehr", () => {
  const { s, wer, vorn, hinten } = wortLiegt();
  gleich(post.streichbar(vorn), false);
  let c = werfen(vorn, aktion(vorn, "zuruecknehmen", wer));
  ja(s.ablegen(c.offen), "zurücknehmen");
  c = post.bestaetigt(c, c.offen.nr);
  const zug = irgendwas(c.stand);
  if (zug.typ !== "wort") return;
  const wort = werfen(c, aktion(c, "wort", wer, { steine: zug.steine }));
  gleich([post.streichbar(wort), post.gestrichen(wort)], [true, c]);
  const raus = post.abgeschickt(wort);
  gleich([post.streichbar(raus), post.gestrichen(raus) === raus, post.abgeschickt(raus) === raus, post.aktuell(raus) === post.aktuell(wort)], [false, true, true, true]);
  gleich(post.streichbar({ ...hinten, offen: { ...wort.offen, hier: undefined } }), false, "aus einer älteren Fassung:");
});
test("Rückgängig", "Kaputte Angaben dazu werden abgelehnt, fehlende nicht", () => {
  const { vorn } = wortLiegt(), brief = JSON.parse(JSON.stringify(post.briefSchreiben(vorn))), { offen } = brief.stand;
  const mit = mehr => post.briefLesen({ ...brief, stand: { ...brief.stand, ...mehr } });
  gleich(mit({}).stand, vorn.stand);
  gleich(mit({ zurueck: undefined, offen: { ...offen, davor: undefined } }).fehler, undefined);
  for (const davor of [null, 5, { ...offen.davor, letzterZug: { art: "x" } }]) gleich(mit({ offen: { ...offen, davor } }).fehler, "kaputt");
  for (const zurueck of [5, {}, { anzahl: 1, wer: 7, woerter: [] }, { anzahl: 1, wer: 0, woerter: [{}] }]) gleich(mit({ zurueck }).fehler, "kaputt");
  for (const davor of [{}, { ...offen.davor, gezogen: null }, { ...offen.davor, gezogen: [999] }]) gleich(p.darfZuruecknehmen(mit({ offen: { ...offen, davor } }).stand, offen.wer), false);
  gleich(mit({ zurueck: { anzahl: 2, wer: 0, woerter: ["CIS"], zugNr: 40, laenge: 39 } }).stand.zurueck, null, "aus der Partie davor:");
});
test("Rückgängig", "Dass ein Wort nicht galt, steht noch da, wenn danach jemand gepasst hat", () => {
  const s = partie({ personen: 3, steine: ["CISENRT", "ABCDEFG", "HIKLMNO"] }), zweifel = tu(tu(lege(s, "CIS", "G8", "w"), "zugLegen", 0), "anzweifeln", 1);
  for (const gueltig of [false, true]) {
    const t = tu(zweifel, "urteil", "ipad", { gueltig }), danach = tu(t, "passen", 1), dran = tu(danach, "passen", 2);
    gleich(p.vorigesUrteil(t, 0), null, "steht schon als letzter Zug da:");
    for (const x of [danach, dran, tu(danach, "aussteigen", "ipad", { person: 1 })]) gleich(p.vorigesUrteil(x, 0), { gilt: gueltig, woerter: ["CIS"] });
    gleich([1, 2].map(i => p.vorigesUrteil(dran, i)), [null, null], "geht nur Anna an:");
    gleich(p.fuerSmartphone(dran, 0).vorigesUrteil, { gilt: gueltig, woerter: ["CIS"] });
    gleich(p.vorigesUrteil(tu(dran, "passen", 0), 0), null, "nach dem eigenen Zug:");
  }
  // Mit Codes schreibt jedes Handy seinen Verlauf selbst.
  const kennung = p.neueKennung(), zu2 = partie({ steine: ["CISENRT", "ABCDEFG"] });
  for (const urteil of ["gilt", "giltNicht"]) {
    const hin = packen.zugAbschicken({ kennung, nr: 1, von: 0, urteil: null, stand: tu(lege(zu2, "CIS", "G8", "w"), "zugLegen", 0) });
    const dort = packen.zugAnnehmen(null, packen.zugAuspacken(hin.text)).h.stand;
    const zurueck = packen.zugAbschicken({ kennung, nr: 2, von: 1, urteil, stand: tu(tu(tu(dort, "anzweifeln", 1), "urteil", "ipad", { gueltig: urteil === "gilt" }), "passen", 1) });
    const hier = packen.zugAnnehmen({ kennung, nr: 1, ich: 0, stand: hin.stand }, packen.zugAuspacken(zurueck.text)).h.stand;
    gleich(p.vorigesUrteil(hier, 0), { gilt: urteil === "gilt", woerter: ["CIS"] }, "mit Codes:");
  }
});

// ---------- Handpartie ----------

test("Handpartie", "ein neues Wort ist zu erkennen, auch nach dem Neuladen", () => {
  const s = partie({ steine: ["TORENSE", "NASALEI"] });
  gleich(p.wortKennung(s), null, "am Anfang");
  const eins = tu(lege(s, "TOR", "H8", "w"), "zugLegen", 0), k = p.wortKennung(eins);
  gleich(typeof k, "string");
  gleich(p.wortKennung(JSON.parse(JSON.stringify(eins))), k, "neu geladen");
  const entwurf = lege(eins, "NA", "H9", "w");
  gleich(p.wortKennung(entwurf), k, "Der Entwurf zählt noch nicht");
  gleich(p.wortKennung(tu(entwurf, "zugLegen", 1)) === k, false, "das nächste Wort");
  gleich(p.wortKennung(tu(eins, "passen", 1)), null, "nach dem Passen");
});

// ---------- Punkteblatt ----------

// Der Zettel auf dem Handy: „HA 4“, „gepasst“, „~HA 4“ für abgelehnt. Summen ohne Wort stehen als „=4“ da.
const blatt = (s, wer) => p.rechnungVon(s, wer, true, true).map(z => z.art === "ohne" ? z.was : `${z.weg ? "~" : ""}${z.was ? `${z.was} ` : "="}${z.wert}${z.haken ? "✓" : ""}`);

test("Punkteblatt", "Zu jedem Zug steht dabei, was es war", () => {
  let s = tu(lege(partie({ steine: ["HAUSENT", "TISCHEN"] }), "HA", "H8", "w"), "zugLegen", 0);
  const a = s.spieler[0].punkte;
  s = tu(tu(s, "anzweifeln", 1), "urteil", "ipad", { gueltig: true });
  s = tu(s, "tauschen", 1, { steine: s.spieler[1].steine.slice(0, 3) });
  s = tu(s, "passen", 0);
  gleich(blatt(s, 0), [`HA ${a}✓`, "gepasst"]);
  gleich(blatt(s, 1), ["falsch gezweifelt -5", "3 getauscht"]);
});
test("Punkteblatt", "Ein abgelehntes Wort bleibt lesbar, aber durchgestrichen", () => {
  const s = tu(lege(partie({ steine: ["HAUSENT", "TISCHEN"] }), "HA", "H8", "w"), "zugLegen", 0), a = s.spieler[0].punkte;
  gleich(blatt(tu(tu(s, "anzweifeln", 1), "urteil", "ipad", { gueltig: false }), 0), [`~HA ${a}`, "=0"]);
});
test("Punkteblatt", "Ist der Beutel leer, zählt, wer noch wie viele Steine hat", () => {
  const voll = partie({ steine: ["TORENSE", "NASALEI"] });
  gleich([0, 1].map(i => p.steineImEndspiel(voll, i)), [null, null], "Beutel noch voll:");
  const leeren = s => ({ ...s, beutel: [] }), leer = leeren(voll), gelegt = lege(voll, "TOR", "H8", "w");
  gleich([gelegt.spieler[0].steine.length, ...[0, 1].map(i => p.steineImEndspiel(leeren(gelegt), i))], [4, 7, 7], "der Entwurf zählt mit:");
  gleich([0, 1].map(i => p.steineImEndspiel(leeren(plane(voll, 1, "NA", "H9", "s")), i, 1)), [7, 7], "auch beim Vorausplanen:");
  gleich([0, 1].map(i => p.steineImEndspiel(leeren({ ...gelegt, entwurf: [] }), i)), [4, 7], "danach sind es weniger:");
  gleich(p.steineImEndspiel({ ...leer, phase: "ende" }, 0), null);
  gleich(p.steineImEndspiel({ ...leer, spieler: leer.spieler.map((x, i) => i ? x : { ...x, steine: [], raus: true }) }, 0), null);
});

test("Punkteblatt", "Verrät weder Bänkchen noch getauschte Steine", () => {
  let s = partie({ steine: ["HAUSENT", "QXYCHEN"] });
  s = tu(s, "tauschen", 0, { steine: s.spieler[0].steine.slice(0, 2) });
  s = tu(s, "passen", 1);
  const erlaubt = new Set(["art", "wert", "was", "weg", "haken", "alle"]);
  for (const i of [0, 1]) for (const z of p.rechnungVon(s, i, true, true)) for (const [k, v] of Object.entries(z)) if (!erlaubt.has(k) || typeof v === "object" && v) throw new Error(`verrät ${k}`);
  gleich([blatt(s, 0), blatt(s, 1)], [["2 getauscht"], ["gepasst"]]);
});
test("Punkteblatt", "Ähnliche Namen bleiben auch gekürzt zu unterscheiden", () => {
  gleich(r.kurzeNamen(["Anna-Lena", "Anna-Maria", "Max"]), ["A…Lena", "A…Maria", "Max"]);
  gleich(r.kurzeNamen(["Max", "Maxi", "Mia"]), ["Max", "Maxi", "Mia"]);
  gleich(r.kurzeNamen(["Johanna", "Johannes"]), ["J…a", "J…es"]);
  gleich(r.kurzeNamen(["Team Krebs", "Team Fisch"]), ["Krebs", "Fisch"]);
  gleich(r.kurzeNamen(["Anna", "Anna 2"]), ["Anna", "A… 2"]);
});

// ---------- Entwurf, auch in der Wartezeit ----------

// Legt probeweise für jemanden, auch wenn diese Person nicht dran ist. "_" ist ein Joker als E.
const plane = (s, wer, wort, feld, richtung) => {
  let { x, y } = r.feldPos(feld);
  const probe = aktion => { const e = entwurf.ausprobieren(s, wer, aktion); if (!e.ok) throw new Error(`${aktion.typ}: ${e.fehler}`); s = e.stand; };
  for (const z of wort) {
    probe({ typ: "steinWaehlen", wer, stein: s.spieler[wer].steine.find(n => r.steinInfo(n).buchstabe === z), buchstabe: z === "_" ? "E" : z });
    probe({ typ: "feldTippen", wer: "ipad", feld: r.feldName(x, y) });
    if (richtung === "w") x++; else y++;
  }
  return s;
};
const liegend = s => s.entwurf.map(e => e.feld + e.buchstabe).join(" ");

test("Entwurf", "wer wartet, legt nur die eigenen Steine, und sonst ändert sich nichts", () => {
  const s = partie({ steine: ["TORENSE", "NAS_LEI"] }), t = plane(s, 1, "NA_", "H8", "w");
  gleich(liegend(t), "H8N I8A J8E");
  gleich([t.amZug, t.zugNr, t.phase, t.spieler[0].steine, t.beutel], [0, 1, "legen", s.spieler[0].steine, s.beutel]);
  gleich([t.spieler[1].steine.length, p.bestandStimmt(t), p.pruefeStand(t)], [4, true, null], "auch so gespeichert gilt der Stand:");
  gleich([...entwurf.ohneEntwurf(t, 1).spieler[1].steine].sort(), [...s.spieler[1].steine].sort(), "zurückgeholt:");
  gleich(entwurf.ausprobieren(s, 1, { typ: "steinWaehlen", wer: 1, stein: s.spieler[0].steine[0] }).ok, false, "fremder Stein:");
  const marke = entwurf.ausprobieren(s, 1, { typ: "feldTippen", wer: "ipad", feld: "H8" }).stand;
  gleich(marke.marke, { feld: "H8", richtung: "waagerecht" });
  gleich(entwurf.ohneEntwurf(marke, 1).marke, null);
});
test("Entwurf", "ausprobieren nimmt das Wort davor nicht an", () => {
  const s = tu(lege(partie({ personen: 3, steine: ["TORENSE", "NASALEI", "MUTIGER"] }), "TOR", "H8", "w"), "zugLegen", 0);
  for (const wer of [0, 1, 2]) {
    const t = plane(s, wer, r.steinInfo(s.spieler[wer].steine.find(n => !r.istJoker(n))).buchstabe, "A1", "w");
    gleich(t.offen, s.offen);
    gleich([1, 2].map(i => p.darfZweifeln(t, i)), [true, true]);
    gleich(p.darfZuruecknehmen(entwurf.ohneEntwurf(t, wer), 0), true, `rückgängig, während ${wer} plant:`);
  }
});
test("Entwurf", "bleibt liegen, wenn man drankommt, und lässt sich dann legen", () => {
  const s = partie({ steine: ["TORENSE", "NASALEI"] }), plan = entwurf.entwurfVon(plane(s, 1, "NA", "H9", "s"));
  const neu = tu(lege(s, "TOR", "H8", "w"), "zugLegen", 0), e = entwurf.auslegen(neu, 1, JSON.parse(JSON.stringify(plan)));
  gleich([liegend(e.stand), e.belegt], ["H9N H10A", []]);
  gleich(e.stand.offen, neu.offen, "anzweifeln geht noch:");
  gleich(tu(e.stand, "zugLegen", 1).letzterZug.woerter.map(w => w.wort), ["TNA"]);
  gleich(post.wortLegen(neu, 1, e.stand.entwurf).ok, true, "übers Internet:");
});
test("Entwurf", "liegt dort jetzt ein Wort, kommen nur diese Steine zurück", () => {
  const s = partie({ steine: ["TORENSE", "NAS_LEI"] }), plan = entwurf.entwurfVon(plane(s, 1, "NA_", "H7", "s"));
  const { stand: t, belegt } = entwurf.auslegen(tu(lege(s, "TOR", "H8", "w"), "zugLegen", 0), 1, plan);
  gleich([liegend(t), belegt, t.spieler[1].steine.length], ["H7N H9E", ["A"], 5]);
  gleich(r.pruefeEntwurf(t.brett, t.entwurf).gueltig, true);
  const joker = entwurf.auslegen(tu(lege(s, "TOR", "H9", "s"), "passen", 0), 1, plan); // verworfen, nur gepasst
  gleich([liegend(joker.stand), joker.belegt], ["H7N H8A H9E", []]);
  gleich(entwurf.auslegen(tu(lege(s, "TOR", "H8", "s"), "zugLegen", 0), 1, plan).belegt, ["A", "Joker"]);
});
test("Entwurf", "was nicht mehr auf dem Bänkchen liegt, entfällt still", () => {
  const s = tu(lege(partie({ steine: ["TORENSE", "NASALEI"] }), "TOR", "H8", "w"), "zugLegen", 0);
  const gezogen = s.offen.davor.gezogen.find(n => !r.istJoker(n)), alt = s.spieler[0].steine.find(n => !s.offen.davor.gezogen.includes(n));
  let t = s;
  for (const [stein, feld] of [[gezogen, "A1"], [alt, "A2"]]) for (const a of [{ typ: "steinWaehlen", wer: 0, stein }, { typ: "feldTippen", wer: "ipad", feld }]) t = entwurf.ausprobieren(t, 0, a).stand;
  const plan = entwurf.entwurfVon(t);
  gleich(entwurf.auslegen(tu(s, "zuruecknehmen", 0), 0, plan).stand.entwurf.map(e => e.stein), [alt], "nach „Rückgängig“:");
  const nein = tu(tu(s, "anzweifeln", 1), "urteil", "ipad", { gueltig: false });
  gleich([entwurf.auslegen(nein, 0, plan).stand.entwurf.length, entwurf.auslegen(nein, 0, plan).belegt], [2, []], "nach „gilt nicht“ bleibt das Nachgezogene:");
});
test("Entwurf", "liegt nicht beim Nachschlagen, am Ende und in der nächsten Partie", () => {
  const s = tu(lege(partie({ steine: ["TORENSE", "NASALEI"] }), "TOR", "H8", "w"), "zugLegen", 0), plan = entwurf.entwurfVon(plane(s, 1, "NA", "H9", "s"));
  for (const t of [tu(s, "anzweifeln", 1), tu(s, "beenden", "ipad")]) gleich(entwurf.auslegen(t, 1, plan), { stand: t, belegt: [] });
  const dieselben = { ...s, auslosung: [...s.auslosung].reverse() };
  gleich(liegend(entwurf.auslegen(dieselben, 1, plan).stand), "", "andere Partie, zufällig dieselben Steine:");
  gleich([entwurf.entwurfVon(s), entwurf.auslegen(s, 1, null).stand === s], [null, true]);
  for (const mist of [{}, { steine: 3 }, { steine: [{}, { stein: "x", feld: 7 }], marke: { feld: "Z9" } }, { steine: [], marke: { feld: "H8", richtung: "schräg" } }]) gleich(liegend(entwurf.auslegen(s, 1, { ...plan, marke: null, inHand: null, steine: [], ...mist }).stand), "");
});
test("Entwurf", "Startfeld und Stein in der Hand gehen mit", () => {
  const s = partie({ steine: ["TORENSE", "NASALEI"] }), danach = tu(s, "passen", 0);
  const marke = { ...s, marke: { feld: "H8", richtung: "senkrecht" } }, stein = s.spieler[1].steine[0];
  gleich(entwurf.auslegen(danach, 1, entwurf.entwurfVon(marke)).stand.marke, marke.marke);
  gleich(entwurf.auslegen(danach, 1, entwurf.entwurfVon(entwurf.ausprobieren(s, 1, { typ: "steinWaehlen", wer: 1, stein }).stand)).stand.inHand, stein);
  gleich(entwurf.auslegen(tu(lege(s, "TOR", "H8", "w"), "zugLegen", 0), 1, entwurf.entwurfVon(marke)).stand.marke, null, "Feld belegt:");
});
test("Entwurf", "in zufälligen Partien geht nie ein Stein verloren", () => {
  for (let runde = 0; runde < 12; runde++) {
    let s = partie({ personen: 2 + runde % 3 });
    for (let zug = 0; zug < 25 && s.phase === "legen"; zug++) {
      const wer = p.naechste(s, s.amZug), felder = r.mischen([..."EFGHIJKL"].map(b => `${b}${5 + r.zufallszahl(6)}`)).slice(0, 3);
      let t = s;
      for (const feld of felder) for (const a of [{ typ: "steinWaehlen", wer, stein: t.spieler[wer].steine[0], buchstabe: "X" }, { typ: "feldTippen", wer: "ipad", feld }]) t = entwurf.ausprobieren(t, wer, a).stand;
      gleich([p.bestandStimmt(t), t.amZug], [true, s.amZug]);
      const wurf = irgendwas(s), neu = wurf.typ === "wort" ? post.wortLegen(s, s.amZug, wurf.steine).stand : tu(s, wurf.typ, s.amZug, wurf);
      const e = entwurf.auslegen(neu, wer, entwurf.entwurfVon(t)).stand;
      if (!p.bestandStimmt(e) || (neu.phase === "legen" && p.pruefeStand(e))) throw new Error(p.pruefeStand(e));
      s = entwurf.ohneEntwurf(e, wer);
    }
  }
});

// ---------- Offline-Start ----------

if (typeof document === "undefined") {
  const { dateienAufDerPlatte, dateienInDerListe } = await import("./werkzeug/fassung.js");
  const { readdirSync } = await import("node:fs");
  // Wie eine Partie zwischen Handys endet
  const mitWort = (personen = 2) => { const s = bisZumWort(partie({ personen })); return s.phase === "legen" ? s : mitWort(personen); };
  const senden = (s, typ, wer, mehr = {}) => post.anwenden(s, { typ, wer, zugNr: s.zugNr, zurueck: p.wieOftZurueck(s), ...mehr });
  test("Partieende", "Auszählen geht übers Internet nur im eigenen Zug, und alle erfahren, wer es war", () => {
    for (const personen of [2, 3]) {
      const s = mitWort(personen);
      for (const wer of p.dabei(s)) gleich(senden(s, "beenden", wer).ok, wer === s.amZug, `Platz ${wer} von ${personen}:`);
      const { stand } = senden(s, "beenden", s.amZug);
      gleich([stand.phase, stand.offen, p.ausgezaehlt(stand)], ["ende", null, { wer: s.amZug }]);
      gleich(post.briefLesen(JSON.parse(JSON.stringify(post.briefSchreiben({ stand, ids: [] })))).stand, stand);
      gleich(senden(tu(s, "anzweifeln", p.naechste(s, s.offen.wer)), "beenden", s.amZug).ok, false, "mitten im Zweifel:");
    }
  });
  test("Partieende", "Ein Auszählen, das zu spät kommt, wird verworfen", () => {
    const s = mitWort(), fach = { nr: 5, stand: s, ids: [], offen: null }, meins = werfen(fach, aktion(fach, "beenden", s.amZug, { zurueck: p.wieOftZurueck(s) }));
    for (const stand of [senden(s, "zuruecknehmen", s.offen.wer).stand, senden(s, "anzweifeln", s.amZug, { gegen: s.offen.wer }).stand]) {
      const e = post.zugestellt(meins, { nr: 6, stand, ids: ["x"] });
      gleich([e.verworfen, e.fach.stand.phase === "ende"], [true, false]);
    }
  });
  test("Partieende", "Nur wer wirklich auszählen ließ, wird genannt", () => {
    const s = mitWort(), von = s.amZug;
    let gepasst = s;
    while (gepasst.phase === "legen") gepasst = tu(gepasst, "passen", gepasst.amZug);
    gleich([s, gepasst, tu(s, "aufgeben", von)].map(p.ausgezaehlt), [null, null, null]);
    gleich(p.ausgezaehlt(tu(s, "beenden", "ipad")), { wer: null }, "am iPad weiß es niemand:");
    const revanche = senden(senden(s, "beenden", von).stand, "neuePartie", 0).stand;
    gleich([revanche.ausgezaehlt, p.ausgezaehlt(revanche)], [null, null]);
    // Eine ältere Fassung räumt es beim Start der Revanche nicht weg.
    gleich(post.briefLesen(post.briefSchreiben({ stand: { ...revanche, ausgezaehlt: 1 }, ids: [] })).stand.ausgezaehlt, null);
    gleich(post.briefLesen(post.briefSchreiben({ stand: { ...revanche, ausgezaehlt: 7 }, ids: [] })).fehler, "kaputt");
  });
  test("Partieende", "Mit Codes weiß auch das andere Handy, wer ausgezählt hat", () => {
    for (let i = 0; i < 10; i++) {
      const s = mitWort(), von = s.amZug, { text } = packen.zugAbschicken({ kennung: p.neueKennung(), nr: 3, von, stand: tu(s, "beenden", "ipad", { person: von }) });
      gleich(p.ausgezaehlt(packen.zugAuspacken(text).stand), { wer: von });
      const auf = packen.zugAbschicken({ kennung: p.neueKennung(), nr: 3, von, stand: tu(s, "aufgeben", von) }).text;
      gleich(p.ausgezaehlt(packen.zugAuspacken(auf).stand), null);
    }
  });
  test("Partieende", "Wer das Ende verpasst hat, kann die Partie trotz Revanche nachlesen", () => {
    const s = mitWort(3), ende = senden(s, "beenden", s.amZug).stand, revanche = senden(ende, "neuePartie", 0).stand;
    const brief = JSON.parse(JSON.stringify(post.briefSchreiben({ stand: revanche, ids: [] }))), da = post.briefLesen(brief).stand;
    gleich(da.vorige, JSON.parse(JSON.stringify(v.partieAus(ende))));
    gleich(v.aufzuheben(s, da), da.vorige, "verpasst:");
    gleich(v.aufzuheben(da, spieleZug(da, { typ: "passen" })), null, "schon geholt:");
    gleich(v.aufzuheben(ende, da), null, "schon beim Ende aufgehoben:");
    gleich(v.aufzuheben(null, da), null, "neues Gerät:");
    gleich(post.briefLesen({ ...brief, stand: { ...brief.stand, vorige: { namen: ["x"] } } }).stand.vorige, null, "unlesbar:");
    ja(JSON.stringify(brief).length < 40000, "Der Brief wird zu groß");
  });
  test("Partieende", "Gibt zu dritt jemand auf, steht es bis zum nächsten Zug da", () => {
    const s = mitWort(3), wer = p.dabei(s).find(i => i !== s.amZug), ohne = senden(s, "aufgeben", wer).stand;
    gleich([p.geradeAusgestiegen(s), p.geradeAusgestiegen(ohne), p.fuerSmartphone(ohne, ohne.amZug).ausgestiegen], [[], [wer], [wer]]);
    gleich(p.geradeAusgestiegen(tu(ohne, "passen", ohne.amZug)), []);
  });
  test("Partieende", "Ohne Strafe eingeladen bleibt es dabei, auch in der Revanche", () => {
    let f = werfen(post.neuesFach(), { id: "e", typ: "eroeffnen", name: "Anna", strafe: false });
    f = post.bestaetigt(f, 1);
    let s = bisZumWort(senden(f.stand, "beitreten", 1, { name: "Ben" }).stand);
    gleich(s.einstellungen.strafeAnzweifeln, false);
    if (s.phase === "legen") s = senden(s, "beenden", s.amZug).stand;
    gleich(senden(s, "neuePartie", s.offen ? 1 - s.offen.wer : 0).stand.einstellungen.strafeAnzweifeln, false);
  });

  // Wer zuschaut, rechnet seine Muscheln immer neu aus den eigenen Tipps und dem Verlauf.
  const tribuene = (verlauf = [], mehr = {}) => ({ phase: "legen", auslosung: [3, 9], zugNr: verlauf.length + 1, amZug: verlauf.length % 2, beutel: Array(60).fill(1), passenInFolge: 0, zurueck: null,
    spieler: ["Anna", "Ben"].map((name, i) => ({ name, steine: Array(7).fill(1), punkte: verlauf.reduce((a, z) => a + (z.wer === i ? z.punkte : 0), 0) })), verlauf, ...mehr });
  const gezogen = (zugNr, punkte, wort = "HAUS") => ({ zugNr, wer: (zugNr - 1) % 2, art: punkte ? "gelegt" : "gepasst", punkte, ...punkte ? { woerter: [{ wort, punkte }] } : {} });
  const tippe = (stand, ...tipps) => tipps.reduce((z, [was, einsatz]) => t.tippen(z, stand, was, einsatz), t.leererZettel("Mia", stand));
  test("Tribüne", "Ein Treffer bringt den Einsatz mal Quote, ein Fehlgriff kostet nur den Einsatz", () => {
    const s0 = tribuene(), z = tippe(s0, ["p20", 2]), q = t.quoten(s0).p20;
    gleich(t.rechnen(z, s0).muscheln, t.ANFANG - 2);
    gleich(t.rechnen(z, tribuene([gezogen(1, 24)])).muscheln, t.ANFANG - 2 + Math.ceil(2 * q));
    gleich(t.rechnen(z, tribuene([gezogen(1, 30)])).muscheln, t.ANFANG - 2);
    gleich(t.rechnen(tippe(s0, ["n", 1]), tribuene([gezogen(1, 0)])).treffer, 1);
  });
  test("Tribüne", "Genau das Wort zählt nur für das Wort, nicht für die Punkte", () => {
    const z = tippe(tribuene(), ["w:HAUS", 1]);
    gleich([gezogen(1, 24), gezogen(1, 24, "MAUS"), gezogen(1, 0)].map(x => t.rechnen(z, tribuene([x])).treffer), [1, 0, 0]);
  });
  test("Tribüne", "Je Zug gilt ein Tipp, noch mal derselbe nimmt ihn zurück", () => {
    const s0 = tribuene();
    gleich(tippe(s0, ["p0", 1], ["p10", 5]).tipps.map(x => x.slice(0, 3)), [[1, "p10", 5]]);
    gleich(tippe(s0, ["p0", 1], ["p0", 1]).tipps, []);
    gleich(tippe(s0, ["p7", 1], ["p0", 3]).tipps, []);
  });
  test("Tribüne", "Zug rückgängig: Die Muscheln sind wieder wie davor, und für einen neuen Tipp ist es zu spät", () => {
    const s0 = tribuene(), z = tippe(s0, ["p20", 2]), zurueck = { ...s0, zurueck: { anzahl: 1, wer: 0, woerter: ["HAUS"], zugNr: 1, laenge: 0 } };
    gleich(t.rechnen(z, zurueck), t.rechnen(z, s0));
    gleich(t.darfTippen(zurueck), false);
    gleich(t.tippen(z, zurueck, "p0", 5), z);
    gleich(t.darfTippen(tribuene([gezogen(1, 9)], { zurueck: zurueck.zurueck })), true);
  });
  test("Tribüne", "Ein abgelehntes Wort zählt so, wie es gelegt war", () => {
    const z = tippe(tribuene(), ["p20", 2]), danach = tribuene([gezogen(1, 24), { zugNr: 1, wer: 0, art: "abgelehnt", punkte: 0 }], { zugNr: 2 });
    gleich(t.rechnen(z, danach).treffer, 1);
  });
  test("Tribüne", "Gibt jemand auf, bevor der Zug kam, ist der Einsatz wieder da", () => {
    const z = tippe(tribuene(), ["p20", 5]);
    gleich(t.rechnen(z, tribuene([{ zugNr: 1, wer: 0, art: "ausgestiegen" }], { zugNr: 2 })).muscheln, t.ANFANG);
    gleich(t.rechnen(z, tribuene([], { phase: "ende" })).muscheln, t.ANFANG);
  });
  test("Tribüne", "Wer leer ist, findet nach jedem Zug wieder eine Muschel", () => {
    const s0 = tribuene(), eins = tribuene([gezogen(1, 5)]), leer = t.tippen(tippe(s0, ["p50", 5]), eins, "p50", 5);
    gleich(t.rechnen(leer, eins).muscheln, 0);
    const zwei = tribuene([gezogen(1, 5), gezogen(2, 5)]);
    gleich(t.rechnen(leer, zwei).muscheln, 1);
    gleich(t.tippen(leer, zwei, "p0", 5).tipps.at(-1)[2], 1, "mehr, als da ist, geht nicht");
  });
  test("Tribüne", "Ab drei Treffern hintereinander gibt es etwas dazu", () => {
    let z = null, verlauf = [], stand = tribuene();
    const reich = [];
    for (let i = 1; i <= 4; i++) { z = t.tippen(z ?? t.leererZettel("Mia", stand), stand, "p20", 1); verlauf = [...verlauf, gezogen(i, 22)]; stand = tribuene(verlauf); reich.push(t.rechnen(z, stand).zuege.get(i).plus - Math.ceil(z.tipps.at(-1)[3]) + 1); }
    gleich(reich, [0, 0, 2, 2]);
    gleich(t.rechnen(z, stand).besteSerie, 4);
  });
  test("Tribüne", "Wer gewinnt: im selben Zug frei änderbar, später mit schlechterer Quote, am Ende abgerechnet", () => {
    const s0 = tribuene(), eins = tribuene([gezogen(1, 20)]), leer = t.leererZettel("Mia", s0), q = t.siegQuoten(eins);
    gleich(t.siegTippen(t.siegTippen(leer, s0, 0, 2), s0, 1, 2).sieg, [1, 1, 2, t.siegQuoten(s0)[1], 0]);
    const spaet = t.siegTippen(t.siegTippen(leer, s0, 0, 2), eins, 1, 2);
    ja(spaet.sieg[3] < q[1]); gleich(spaet.sieg[3], t.siegAngebot(t.siegTippen(leer, s0, 0, 2), eins)[1]);
    gleich(t.siegTippen(t.siegTippen(spaet, eins, 0, 2), eins, 1, 2).sieg, spaet.sieg, "hin und her bringt nichts");
    const ende = tribuene([gezogen(1, 20)], { phase: "ende" }), z = t.siegTippen(leer, s0, 0, 2);
    gleich([t.rechnen(z, eins).sieg.trifft, t.rechnen(z, eins).muscheln, t.rechnen(z, ende).sieg.trifft, t.rechnen(z, ende).muscheln], [null, t.ANFANG - 2, true, t.ANFANG - 2 + 2 * z.sieg[3]]);
    gleich(t.siegTippen(leer, tribuene([], { beutel: [] }), 0, 2).sieg, null);
  });
  test("Tribüne", "Nach der Revanche gilt der alte Zettel nicht mehr", () => {
    const alt = tippe(tribuene(), ["p20", 5]), neu = tribuene([], { auslosung: [9, 3] });
    gleich([t.rechnen(alt, neu).muscheln, t.rangliste({ a: alt }, neu).length], [t.ANFANG, 0]);
    gleich(t.tippen(alt, neu, "p0", 1).tipps.length, 1);
  });
  test("Tribüne", "Quoten kommen nur aus dem, was alle sehen", () => {
    const s = tribuene([gezogen(1, 24), gezogen(2, 0), gezogen(3, 31)]), anders = structuredClone(s);
    for (const x of anders.spieler) x.steine = x.steine.map((_, i) => 90 + i);
    gleich(t.quoten(s), t.quoten(anders));
    const nach = punkte => t.quoten(tribuene([gezogen(1, punkte), gezogen(2, 20), gezogen(3, punkte), gezogen(4, 20)]));
    ja(nach(60).p50 < nach(10).p50 && nach(10).p0 < nach(60).p0, "wer viel legt, bekommt für viel eine kleinere Quote");
    for (const n of [2, 3, 6]) { const viele = { ...s, spieler: Array.from({ length: n }, (_, i) => ({ name: `P${i}`, punkte: 10 * i, steine: [1], raus: i === 1, team: ["Ada", "Ben"] })) }; gleich(t.siegQuoten(viele).map(Boolean), viele.spieler.map(x => !x.raus)); }
  });
  test("Tribüne", "Die Rangliste verrät keinen Einsatz, und wer gleich viel hat, teilt sich den Platz", () => {
    const s0 = tribuene(), mia = tippe(s0, ["p20", 5]), tom = { ...tippe(s0, ["p0", 1]), name: "Tom" }, ohne = t.leererZettel("Ole", s0);
    gleich(t.rangliste({ b: tom, a: mia, c: ohne }, s0).map(l => [l.name, l.reich, l.platz]), [["Mia", 10, 1], ["Tom", 10, 1]]);
    gleich(t.rangliste({ b: tom, a: mia }, tribuene([gezogen(1, 5)])).map(l => l.name), ["Tom", "Mia"]);
  });
  test("Tribüne", "Zettel von außen: Nur was es geben kann, kommt herein", () => {
    const s0 = tribuene(), z = t.siegTippen(tippe(s0, ["w:BÄR", 2]), s0, 1, 5);
    gleich(t.zettelPasst(JSON.parse(JSON.stringify(z))), true);
    for (const kaputt of [{ name: "" }, { name: "x".repeat(17) }, { partie: 3 }, { tipps: null }, { tipps: [[1, "w:<b>", 1, 2]] }, { tipps: [[1, "p20", 9, 2]] }, { tipps: [[1, "p20", 1, 99]] }, { tipps: [[0, "p20", 1, 2]] }, { sieg: [1, 7, 1, 2, 0] }, { sieg: undefined }])
      gleich(t.zettelPasst({ ...z, ...kaputt }), false, JSON.stringify(kaputt));
  });
  test("Tribüne", "Ganze Partien: Die Muscheln werden nie weniger als null, und alles bleibt ganz", () => {
    for (let runde = 0; runde < 3; runde++) {
      let s = mitWort(2 + runde), z = t.leererZettel("Mia", s);
      const was = [...t.BEREICHE.map(([b]) => b), "n"];
      for (let i = 0; i < 12 && s.phase === "legen"; i++) {
        z = t.tippen(z, s, was[(i * 7 + runde) % 6], t.EINSAETZE[i % 3]);
        z = t.siegTippen(z, s, i % 2, 1);
        const k = t.rechnen(z, s);
        ja(Number.isInteger(k.muscheln) && k.muscheln >= 0, `${k.muscheln}`);
        ja(t.zettelPasst(z));
        s = senden(s, "passen", s.amZug).stand;
      }
    }
  });
  // ---------- Zurufe ----------
  const haus = () => tu(lege(partie({ steine: ["HAUSENT", "RSTNEIA"] }), "HAUS", "H8", "w"), "zugLegen", 0);
  const ruft = (eintrag, text, jetzt, partie = "3-9") => rufe.rufen(eintrag, { name: "Mia", partie, text, jetzt });
  const reagiert = (eintrag, emoji, wort = "H8 5", partie = "3-9") => rufe.reagieren(eintrag, { name: "Mia", partie, wort, emoji });
  test("Zurufe", "Je Wort eine Reaktion: eine andere ersetzt sie, dieselbe nimmt sie zurück", () => {
    const eins = reagiert(null, "🔥"), zwei = reagiert(eins, "😂");
    gleich([eins.reaktion[1], zwei.reaktion[1], reagiert(zwei, "😂").reaktion], ["🔥", "😂", null]);
  });
  test("Zurufe", "Beim Spielen: je Wort einmal 20 Sekunden, auch nach „Rückgängig“ nicht noch einmal", () => {
    const eins = rufe.fristAb(null, "A", 1000), zwei = rufe.fristAb(eins, "B", 50000);
    gleich([rufe.fristRest(null, "A", 0), rufe.fristRest(eins, "A", 1000), rufe.fristRest(eins, "A", 20000), rufe.fristRest(eins, "A", 21000)], [0, rufe.REAKTION_MS, 1000, 0]);
    gleich([rufe.fristAb(eins, "A", 9000) === eins, rufe.fristRest(eins, "B", 1000), rufe.fristRest(zwei, "B", 50000)], [true, 0, rufe.REAKTION_MS]);
    gleich([rufe.fristAb(zwei, "A", 60000) === zwei, rufe.fristRest(zwei, "A", 60000)], [true, 0]);
    gleich(rufe.fristRest(eins, "A", -99999), rufe.REAKTION_MS, "Uhr zurückgestellt:");
  });
  test("Zurufe", "Emojis: aus jeder Reihe eins, beim Neuladen dieselben, und jedes kommt dran", () => {
    const reihen = Object.values(rufe.REAKTIONEN), alle = reihen.flat();
    gleich(new Set(alle).size, alle.length);
    for (const emoji of alle) ja(rufe.eintragPasst(reagiert(null, emoji)), emoji);
    for (const nr of [1, 2, 3, 50]) gleich(reihen.map(r => rufe.mischung("a", nr).filter(e => r.includes(e)).length), reihen.map(() => 1));
    gleich(rufe.mischung("a", 5), rufe.mischung("a", 5));
    ja(rufe.mischung("a", 5).join() !== rufe.mischung("b", 5).join());
    for (let leute = 1; leute <= 6; leute++) {
      const da = Array.from({ length: 11 }, (_, i) => rufe.mischung("a", 1 + i * leute));
      gleich(new Set(da.flat()).size, alle.length, `zu ${leute}:`);
      for (let i = 1; i < da.length; i++) gleich(da[i].filter(e => da[i - 1].includes(e)), []);
    }
    for (const text of ["Hallo", "<b>", "🔥🔥", "5", ""]) gleich(rufe.eintragPasst({ ...reagiert(null, "🔥"), reaktion: ["H8 5", text] }), false, text);
  });
  test("Zurufe", "Wer mitspielt, lässt es regnen, wer zuschaut nicht", () => {
    const e = rufe.reagieren(null, { name: "Mia", partie: "3-9", wort: "H8 5", emoji: "🔥", spielt: true });
    gleich(rufe.neues({ a: e }, new Set(), "3-9", "H8 5").reaktionen, [{ id: "a", name: "Mia", emoji: "🔥", spielt: true }]);
    gleich([rufe.eintragPasst(e), rufe.eintragPasst({ ...e, spielt: 1 }), "spielt" in reagiert(e, "😂")], [true, false, false]);
  });
  test("Zurufe", "Nur die letzten drei bleiben, und dazwischen wird Luft geholt", () => {
    let e = null;
    for (let i = 0; i < 5; i++) e = ruft(e, `Ruf ${i}`, 10000 * (i + 1));
    gleich(e.rufe.map(r => r[1]), ["Ruf 2", "Ruf 3", "Ruf 4"]);
    gleich([ruft(e, "zu schnell", 50001), ruft(e, "  ", 90000)], [null, null]);
    ja(ruft(e, "Uhr zurückgestellt", 1).rufe.at(-1)[0] > 50000);
    gleich(ruft(e, "Revanche", 90000, "9-3").rufe.length, 1);
  });
  test("Zurufe", "Herein fliegt nur, was hier noch nicht zu sehen war, der älteste zuerst", () => {
    const a = reagiert(ruft(null, "Hallo", 20000), "👏"), b = { ...ruft(null, "Uff", 10000), name: "Tom" }, alle = { a, b };
    const n = rufe.neues(alle, new Set(), "3-9", "H8 5");
    gleich([n.rufe.map(r => r.text), n.reaktionen], [["Uff", "Hallo"], [{ id: "a", name: "Mia", emoji: "👏", spielt: false }]]);
    gleich(rufe.neues({ a: ruft(a, "Noch was", 30000), b }, rufe.kennungen(alle), "3-9", "H8 5"), { reaktionen: [], rufe: [{ id: "a", name: "Mia", text: "Noch was" }], gewinne: [] });
    gleich(rufe.neues(alle, new Set(), "9-3", "H8 5"), { reaktionen: [], rufe: [], gewinne: [] });
  });
  test("Zurufe", "Ein Gewinn kommt bei allen einmal an, der größte zuerst", () => {
    const g = (e, name, plus, jetzt) => rufe.gewonnen(e, { name, partie: "3-9", plus, gross: plus > 9, jetzt }), a = g(ruft(null, "Hallo", 5000), "Mia", 4, 50), alle = { a, b: g(null, "Tom", 5000, 60) };
    gleich(rufe.neues(alle, new Set(), "3-9", null).gewinne, [{ id: "b", name: "Tom", plus: 999, gross: true }, { id: "a", name: "Mia", plus: 4, gross: false }]);
    gleich(rufe.neues(alle, rufe.kennungen(alle), "3-9", null).gewinne, []);
    gleich(rufe.neues({ a: g(a, "Mia", 4, 50) }, rufe.kennungen(alle), "3-9", null).gewinne.length, 1, "zweimal gleich viel:");
    ja(rufe.eintragPasst(JSON.parse(JSON.stringify(alle.b))) && a.rufe.length === 1);
    for (const gewinn of [undefined, [1, 5], [1, 0, 0], [1, 1e6, 0], [1, 5, 2], ["1", 5, 0]]) gleich(rufe.eintragPasst({ ...a, gewinn }), false, JSON.stringify(gewinn));
  });
  test("Zurufe", "Stumm bis nach dem eigenen Zug, gleich wer gerade dran ist", () => {
    const s = haus(), stumm = rufe.stummBis(s), still = (x, ich) => rufe.nochStumm(stumm, x, ich);
    gleich([still(s, 1), still(s, 0), rufe.nochStumm(null, s, 1)], [true, true, false]);
    const nach = tu(s, "passen", 1);
    gleich([still(nach, 1), still(nach, 0), still(tu(nach, "passen", 0), 0)], [false, true, false]);
    const eigen = partie({ steine: ["HAUSENT"] }), ab = rufe.stummBis(eigen), gelegt = tu(lege(eigen, "HAUS", "H8", "w"), "zugLegen", 0);
    gleich([rufe.nochStumm(ab, gelegt, 0), rufe.nochStumm(ab, tu(gelegt, "zuruecknehmen", 0), 0)], [false, true]);
    gleich([still(tu(s, "beenden", "ipad"), 0), still({ ...s, auslosung: [9, 3] }, 1)], [false, false]);
  });
  test("Zurufe", "Einträge von außen: Nur was es geben kann, kommt herein", () => {
    const e = reagiert(ruft(null, "  Was\u202E für\n ein Wort! 🦦 ", 5000), "🔥");
    gleich(e.rufe[0][1], "Was für ein Wort! 🦦");
    gleich([...rufe.saubererRuf("🦦".repeat(99))].length, rufe.RUF_BIS);
    gleich(rufe.eintragPasst(JSON.parse(JSON.stringify(e))), true);
    for (const kaputt of [{ name: "" }, { name: 5 }, { partie: null }, { reaktion: undefined }, { reaktion: ["H8 5", "<b>"] }, { reaktion: [null, "🔥"] }, { rufe: null }, { rufe: [[1, ""]] }, { rufe: [[1, "x".repeat(61)]] }, { rufe: [["1", "x"]] }, { rufe: Array(4).fill([1, "x"]) }])
      gleich(rufe.eintragPasst({ ...e, ...kaputt }), false, JSON.stringify(kaputt));
  });

  // ---------- Überraschung vom Otter ----------
  const geschickt = s => { const e = senden(s, "geschenk", undefined, { name: "Mia" }); ja(e.ok, `geschickt: ${e.fehler}`); return e.stand; };
  const reise = stand => post.briefLesen(JSON.parse(JSON.stringify(post.briefSchreiben({ stand, ids: [] }))));
  test("Überraschung", "Wer zuschaut, schickt den Otter einmal je Partie, und erst, wenn ein Wort liegt", () => {
    gleich(senden(partie(), "geschenk", undefined, { name: "Mia" }).ok, false, "leeres Brett:");
    const s = geschickt(haus());
    ja(!s.brett[s.geschenk.feld] && !r.bonusAuf(s.geschenk.feld) && p.GESCHENKE.includes(s.geschenk.art));
    gleich([s.geschenk.von, s.zugNr, s.offen.wer, p.darfZuruecknehmen(s, 0)], ["Mia", 2, 0, true]);
    gleich(senden(s, "geschenk", undefined, { name: "Tom" }).ok, false);
    gleich(senden(haus(), "geschenk", undefined, { name: " " }).ok, false);
    gleich(tu(tu(s, "beenden", "ipad"), "neuePartie", "ipad").geschenk, null);
  });
  test("Überraschung", "Sie kommt auch an, wenn inzwischen jemand gezogen hat", () => {
    const s = haus(), danach = tu(s, "passen", 1);
    gleich(post.anwenden(danach, { typ: "geschenk", name: "Mia", zugNr: s.zugNr, zurueck: 0 }).ok, true);
  });
  test("Überraschung", "Das Feld lässt sich mit dem nächsten Wort erreichen und hat keinen Bonus", () => {
    const { brett } = haus(), felder = p.geschenkFelder(brett);
    ja(felder.length > 3); ja(felder.every(f => !brett[f] && !r.bonusAuf(f)));
    gleich(p.geschenkFelder({}), []);
  });
  const versteckt = (feld, art = "parade") => ({ ...structuredClone(haus()), geschenk: { feld, art, von: "Mia" } });
  const steGelegt = x => tu(lege(x, "TE", "K9", "s"), "zugLegen", 1);
  test("Überraschung", "Gefunden ist sie, sobald ein Stein darauf liegt. Punkte gibt es keine. Ohne das Wort liegt sie wieder da", () => {
    const s = versteckt("K10"), a = steGelegt(haus()), b = steGelegt(s);
    gleich([b.spieler[1].punkte, b.letzterZug.bonus], [a.spieler[1].punkte, undefined]);
    gleich([p.geschenkFeld(s), p.geschenkGefunden(s), p.geschenkFeld(b), p.geschenkGefunden(b), p.geschenkGefunden(a)], ["K10", false, null, true, false]);
    gleich(reise(b).stand, b);
    gleich(p.geschenkFeld(tu(b, "zuruecknehmen", 1)), "K10");
    gleich(p.geschenkFeld(tu(tu(b, "anzweifeln", 0), "urteil", "ipad", { gueltig: false })), "K10");
  });
  test("Überraschung", "Nach jedem Wort: heiß, warm oder kalt", () => {
    const nah = feld => p.geschenkNaehe(steGelegt(versteckt(feld)));
    gleich(["K12", "L11", "K13", "K15", "A1", "K10"].map(nah), ["heiß", "heiß", "warm", "warm", "kalt", null]);
    gleich([p.geschenkNaehe(haus()), p.geschenkNaehe(tu(versteckt("K12"), "passen", 1))], [null, null]);
  });
  test("Überraschung", "Partien vom ersten Tag: Aus Extrapunkten wird ein Fest, schon gezählte bleiben", () => {
    const s = steGelegt(haus()), plus = z => ({ ...z, punkte: z.punkte + 15, bonus: 15 });
    const alt = { ...s, geschenk: { feld: "K10", wert: 15, von: "Mia" }, verlauf: s.verlauf.with(-1, plus(s.verlauf.at(-1))), letzterZug: plus(s.letzterZug), offen: plus(s.offen), spieler: s.spieler.with(1, { ...s.spieler[1], punkte: s.spieler[1].punkte + 15 }) };
    const neu = post.briefLesen({ v: 5, ids: [], stand: JSON.parse(JSON.stringify(alt)) }).stand;
    gleich(neu.geschenk, { feld: "K10", art: "parade", von: "Mia" });
    gleich(p.rechnungVon(neu, 1, true, true).at(-1).was, "STE, Otter +15");
    gleich(tu(neu, "zuruecknehmen", 1).spieler[1].punkte, 0);
    const zuege = v.partieLesen(v.partieAus(tu(neu, "beenden", "ipad")));
    gleich([zuege[1].punkte, zuege[1].bonus], [s.letzterZug.punkte + 15, 15]);
  });
  test("Überraschung", "Ältere Fassungen laden neu, solange eine da ist. Kaputte fallen im Brief auf", () => {
    const s = geschickt(haus());
    gleich([post.briefSchreiben({ stand: haus(), ids: [] }).v, post.briefSchreiben({ stand: s, ids: [] }).v], [1, 6]);
    gleich(reise(s).stand, s);
    for (const g of [5, {}, { ...s.geschenk, feld: "Z1" }, { ...s.geschenk, art: "punkte" }, { ...s.geschenk, von: "" }, { ...s.geschenk, von: "x".repeat(40) }]) gleich(reise({ ...s, geschenk: g }).fehler, "kaputt", JSON.stringify(g));
    gleich(reise({ ...s, verlauf: [{ ...s.verlauf[0], bonus: 900 }] }).fehler, "kaputt");
  });
  test("Garderobe", "Ab 18 Uhr Schlafanzug, ab 5 Uhr wieder Kaffee", () => {
    const um = (h, m = 0) => garderobe.tageszeit(new Date(2026, 11, 31, h, m));
    gleich([um(0), um(4, 59), um(5), um(12), um(17, 59), um(18), um(23, 59)], ["abend", "abend", "tag", "tag", "tag", "abend", "abend"]);
  });
  test("Garderobe", "Wer mitspielt, behält seinen Otter, egal wer sonst da ist", () => {
    const mittags = new Date(2026, 11, 31, 12);
    gleich(garderobe.mitspielende([0, 1, 2, 3], mittags), ["spieler1-tag", "spieler2-tag", "spieler3-tag", "spieler4-tag"]);
    gleich(garderobe.mitspielende([2], mittags), ["spieler3-tag"]);
  });

  test("Otterfakten", "sind kurz genug, stehen nur einmal da und kommen ohne Gedankenstrich aus", () => {
    const alle = Object.values(FAKTEN).flat();
    gleich([alle.filter(f => f.length > 170), alle.filter((f, i) => alle.indexOf(f) !== i), alle.filter(f => /[–—]/.test(f)), alle.length > 400], [[], [], [], true]);
  });
  test("Otterfakten", "wiederholen sich erst, wenn alle dran waren, und dann kommen die ältesten zuerst", () => {
    const anzahl = Object.values(FAKTEN).flat().length, gehoert = [], themen = [];
    let gekannt = [], thema = null;
    for (let i = 0; i < anzahl + 50; i++) {
      const f = naechsterFakt(gekannt, thema);
      ({ gekannt, thema } = f);
      gehoert.push(f.satz); themen.push(thema);
    }
    gleich(new Set(gehoert.slice(0, anzahl)).size, anzahl);
    for (let i = anzahl; i < gehoert.length; i++) gleich(gehoert.slice(i - Math.floor(anzahl / 2), i).includes(gehoert[i]), false, "schon wieder:");
    gleich(themen.slice(1, 200).some((t, i) => t === themen[i]), false, "zweimal dasselbe Thema:");
    gleich(gekannt.length, anzahl);
  });

  test("Wortprüfung", "kennt jede Datei in daten/", () =>
    gleich(readdirSync(new URL("daten/", import.meta.url)).filter(n => !WORTDATEIEN.includes(n)), [], "Neue Wörter bitte in woerterDerApp() in werkzeug/woerter.js aufnehmen:"));
  test("Garderobe", "Jedes Kleidungsstück hat sein Bild", () => {
    const da = readdirSync(new URL("bilder/otter/", import.meta.url));
    for (const stunde of [12, 20]) {
      const um = new Date(2026, 11, 31, stunde);
      for (const name of [garderobe.erzaehler("erklaert", um), garderobe.erzaehler("sinnt", um), garderobe.schlaefer(um), ...garderobe.mitspielende([0, 1, 2, 3], um)]) gleich(da.includes(`${name}.webp`), true, name);
    }
  });
  test("Fassung", "sw.js kennt jede Datei der App in ihrem jetzigen Stand", () => {
    const da = dateienAufDerPlatte(), liste = dateienInDerListe(), alle = [...new Set([...Object.keys(da), ...Object.keys(liste)])];
    const falsch = alle.filter(n => da[n] !== liste[n]).map(n => !liste[n] ? `${n} fehlt in der Liste` : !da[n] ? `${n} gibt es nicht mehr` : `${n} ist geändert`);
    if (falsch.length) throw new Error(`Bitte node werkzeug/fassung.js ausführen: ${falsch.join(", ")}`);
    for (const name of ["index.html", "lib/jsqr-1.4.0.js", "lib/qrcode-generator-2.0.4.js", "lib/peerjs-1.5.5.min.js", "daten/woerter.bin"]) gleich(name in liste, true, name);
  });
}

// ---------- Alle gleichzeitig ----------

const GROSSE_RUNDE = Array.from({ length: 20 }, (_, i) => `Otter ${i + 1}`);
const mitRunde = (n, mehr = {}) => {
  let s = runde.eroeffnen({ name: GROSSE_RUNDE[0], ...mehr }).stand;
  for (let i = 1; i < n; i++) s = rundenTun(s, { typ: "beitreten", name: GROSSE_RUNDE[i] });
  return s;
};
const rundenTun = (s, a) => { const e = runde.anwenden(s, { zugNr: s.zugNr, jetzt: 1e12, wer: 0, ...a }); if (!e.ok) throw new Error(`${a.typ}: ${e.fehler}`); return e.stand; };
const rundenNein = (s, a) => gleich(runde.anwenden(s, { zugNr: s.zugNr, jetzt: 1e12, wer: 0, ...a }).ok, false, a.typ);
// Irgendein erlaubter Zug aus den gemeinsamen Steinen, ohne auf Wörter zu achten
function rundenzug(s) {
  for (let versuch = 0; versuch < 60; versuch++) {
    const quer = Math.random() < 0.5, x = r.zufallszahl(15), y = r.zufallszahl(15), steine = [], lang = 1 + r.zufallszahl(Math.min(5, s.bank.length)), bank = r.mischen(s.bank);
    for (let i = 0; steine.length < lang && i < 15; i++) {
      const fx = Object.keys(s.brett).length ? x + (quer ? i : 0) : 7 + (quer ? i : 0), fy = Object.keys(s.brett).length ? y + (quer ? 0 : i) : 7 + (quer ? 0 : i);
      if (fx > 14 || fy > 14) break;
      const feld = r.feldName(fx, fy), stein = bank[steine.length];
      if (!s.brett[feld]) steine.push({ stein, feld, buchstabe: r.istJoker(stein) ? "E" : r.steinInfo(stein).buchstabe });
    }
    if (r.pruefeEntwurf(s.brett, steine).gueltig) return steine;
  }
  return [];
}
const rundenbrief = s => post.briefLesen(JSON.parse(JSON.stringify(post.briefSchreiben({ stand: s, ids: [] }))));

test("Alle gleichzeitig", "Zufallspartien: 102 Steine, jeder Brief kommt an, alle bekommen ihre Punkte", () => {
  for (const [n, runden] of [[2, 5], [5, 10], [20, 5], [8, null], [20, null]]) {
    let s = mitRunde(n, { runden });
    ja(rundenbrief(s).stand, "Lobby");
    s = rundenTun(s, { typ: "starten" });
    for (let i = 0; s.phase !== "ende"; i++) {
      if (i > 300) throw new Error("hört nicht auf");
      const davor = s.spieler.map(l => l.punkte), nr = s.runde, abgaben = [];
      for (const wer of r.mischen([...Array(n).keys()])) {
        if (s.phase !== "legen") break;
        if (Math.random() < 0.15) continue;
        const steine = rundenzug(s);
        s = rundenTun(s, { typ: "abgeben", wer, steine });
        abgaben[wer] = (s.ergebnis?.abgaben ?? s.abgaben)[wer].punkte;
      }
      if (s.phase === "legen") { ja(rundenbrief(s).stand, `mitten in Runde ${nr}`); s = rundenTun(s, { typ: "auswerten" }); }
      gleich(s.spieler.map((l, k) => l.punkte - davor[k]), s.spieler.map((_, k) => abgaben[k] ?? 0));
      const bestes = Math.max(-1, ...s.ergebnis.abgaben.filter(a => a?.steine.length).map(a => a.punkte));
      gleich(s.zuletzt?.punkte ?? -1, bestes);
      ja(runde.bestandStimmt(s), "Bestand");
      ja(p.bestandStimmt(runde.alsPartie(s, n - 1)), "Bestand als Partie");
      const brief = JSON.stringify(post.briefSchreiben({ stand: s, ids: [] }));
      ja(brief.length < 30000, `Brief mit ${brief.length} Zeichen`);
      gleich(rundenbrief(s).stand, JSON.parse(JSON.stringify(s)));
      gleich(runde.rundenliste(s).length, n);
      if (s.phase === "zeigen") s = rundenTun(s, { typ: "weiter", wer: r.zufallszahl(n) });
    }
    ja(runden ? s.runde <= runden : !s.beutel.length, "Ende");
    gleich(runde.rangliste(s)[0].punkte, Math.max(...s.spieler.map(l => l.punkte)));
    const neu = rundenTun(s, { typ: "neuePartie", wer: 1 });
    gleich([neu.runde, neu.spieler.every(l => l.punkte === 0), neu.zugNr > s.zugNr, runde.bestandStimmt(neu)], [1, true, true, true]);
  }
});
test("Alle gleichzeitig", "Zwanzig geben im selben Moment ab: Keine Abgabe geht verloren, und niemand schickt zu viel", () => {
  const s = server(), start = rundenTun(mitRunde(20), { typ: "starten" });
  ja(s.ablegen({ nr: 1, stand: start, ids: [] }), "start");
  let leute = GROSSE_RUNDE.map((_, wer) => { const f = { nr: 1, stand: start, ids: [], offen: null }; return { f: werfen(f, aktion(f, "abgeben", wer, { steine: wer % 4 ? rundenzug(start) : [] })), briefe: 0 }; });
  for (let i = 0; leute.some(l => l.f.offen); i++) {
    if (i > 100) throw new Error("kommt nicht durch");
    for (const l of r.mischen(leute.filter(l => l.f.offen)).slice(0, 4)) { // höchstens vier stoßen zusammen
      l.briefe++;
      if (s.ablegen(l.f.offen)) l.f = post.bestaetigt(l.f, l.f.offen.nr);
      else { const e = post.zugestellt(l.f, s.holen()); gleich(e.verworfen, false); l.f = e.fach; }
    }
  }
  const { stand } = s.holen();
  gleich([stand.phase, stand.ergebnis.abgaben.filter(Boolean).length], ["zeigen", 20]);
  ja(Math.max(...leute.map(l => l.briefe)) < 30, "zu viele Briefe");
});
test("Alle gleichzeitig", "Werten zwei gleichzeitig aus oder starten die nächste Runde, geschieht es einmal. Eine verspätete Abgabe zählt noch vor dem Auswerten", () => {
  let st = rundenTun(mitRunde(3), { typ: "starten" });
  const s = server();
  s.ablegen({ nr: 1, stand: st, ids: [] });
  const fach = () => ({ nr: s.holen().nr, stand: s.holen().stand, ids: [], offen: null });
  let a = fach(), b = fach();
  a = werfen(a, aktion(a, "abgeben", 0, { steine: rundenzug(st) })); b = werfen(b, aktion(b, "auswerten", 1));
  ja(s.ablegen(a.offen)); b = post.zugestellt(b, s.holen()).fach; ja(s.ablegen(b.offen));
  ja(s.holen().stand.ergebnis.abgaben[0], "verspätet");
  for (const typ of ["weiter", "auswerten"]) {
    a = fach(); b = fach();
    a = werfen(a, aktion(a, typ, 0, { jetzt: 5 })); b = werfen(b, aktion(b, typ, 1, { jetzt: 6 }));
    ja(s.ablegen(a.offen));
    const e = post.zugestellt(b, s.holen());
    gleich([e.verworfen, e.fach.offen], [true, null], typ);
  }
});
test("Alle gleichzeitig", "Bei Gleichstand liegt das frühere Wort, und wer ändert, reiht sich hinten ein", () => {
  let s = rundenTun(mitRunde(3), { typ: "starten" }), steine = [];
  while (!steine.length) steine = rundenzug(s);
  s = rundenTun(s, { typ: "abgeben", wer: 0, steine });
  s = rundenTun(s, { typ: "abgeben", wer: 1, steine });
  s = rundenTun(s, { typ: "abgeben", wer: 0, steine });
  s = rundenTun(s, { typ: "abgeben", wer: 2, steine: [] });
  gleich([s.phase, s.zuletzt.wer, s.spieler[0].punkte === s.spieler[1].punkte, s.spieler[2].punkte], ["zeigen", 1, true, 0]);
  gleich(runde.rundenliste(s).map(l => l.wer), [1, 0, 2]);
});
test("Alle gleichzeitig", "Dazukommen und aussteigen mitten in der Runde", () => {
  let s = rundenTun(mitRunde(2), { typ: "starten" });
  s = rundenTun(s, { typ: "beitreten", name: "Spät", zugNr: 0 });
  gleich([s.spieler[2].punkte, runde.fehlende(s).length, Boolean(rundenbrief(s).stand)], [0, 3, true]);
  rundenNein(s, { typ: "beitreten", name: "spät" });
  s = rundenTun(s, { typ: "abgeben", wer: 0, steine: [] });
  s = rundenTun(s, { typ: "abgeben", wer: 2, steine: [] });
  s = rundenTun(s, { typ: "aussteigen", wer: 1 }); // auf sie hat die Runde noch gewartet
  gleich([s.phase, s.zuletzt, s.bank.length], ["zeigen", null, 0]);
  ja(rundenbrief(s).stand, "lesbar");
  rundenNein(s, { typ: "weiter", wer: 1 });
  s = rundenTun(s, { typ: "weiter", wer: 2 });
  s = rundenTun(s, { typ: "beitreten", name: GROSSE_RUNDE[1] });
  gleich([s.spieler.length, runde.aktive(s).length], [3, 3]);
  const voll = mitRunde(20);
  rundenNein(voll, { typ: "beitreten", name: "Zu viel" });
  rundenNein(mitRunde(1), { typ: "starten" });
  rundenNein(mitRunde(3), { typ: "starten", wer: 1 });
});
test("Alle gleichzeitig", "Das Bänkchen hat immer zwei Vokale und zwei Konsonanten, solange der Beutel das hergibt", () => {
  for (let i = 0; i < 300; i++) ja(runde.brauchbar(rundenTun(mitRunde(2), { typ: "starten" }).bank), "am Anfang");
  let s = rundenTun(mitRunde(2, { runden: null }), { typ: "starten" });
  for (let i = 0; i < 40 && s.phase === "legen"; i++) {
    ja(runde.brauchbar(s.bank) || !runde.brauchbar([...s.bank, ...s.beutel]), "mittendrin");
    s = rundenTun(rundenTun(s, { typ: "abgeben", wer: 0, steine: rundenzug(s) }), { typ: "auswerten" });
    if (s.phase === "zeigen") s = rundenTun(s, { typ: "weiter" });
  }
});
test("Alle gleichzeitig", "Was nicht stimmt, wird nicht angenommen", () => {
  let s = rundenTun(mitRunde(4), { typ: "starten" }), steine = [];
  while (steine.length < 2) steine = rundenzug(s);
  const fremd = s.beutel[0], e = steine[0];
  for (const roh of [null, "x", [null], [{ ...e, stein: fremd }], [e, e], steine.map(x => ({ ...x, feld: "Z9" })), steine.map(x => ({ ...x, buchstabe: "€" })), steine.map(x => ({ ...x, feld: "A1" })), [{ ...e, feld: "A1" }]]) rundenNein(s, { typ: "abgeben", steine: roh });
  rundenNein(s, { typ: "abgeben", steine, zugNr: s.zugNr - 1 });
  rundenNein(s, { typ: "abgeben", steine, wer: 9 });
  for (const typ of ["weiter", "neuePartie", "starten", "wort", "passen", undefined]) rundenNein(s, { typ });
  s = rundenTun(s, { typ: "abgeben", steine });
  const gezeigt = rundenTun(s, { typ: "auswerten" });
  for (const gut of [s, gezeigt]) {
    ja(rundenbrief(gut).stand);
    const falsch = [
      t => { t.beutel.pop(); }, t => { t.beutel[0] = t.beutel[1]; }, t => { t.spieler = []; }, t => { t.spieler[1].name = "<b>"; t.spieler[1].name += "x".repeat(20); }, t => { t.spieler[1].name = t.spieler[0].name; },
      t => { t.spieler[0].punkte = -1; }, t => { t.phase = "x"; }, t => { t.runden = 7; }, t => { t.dauer = 1; }, t => { t.begonnen = "0"; }, t => { t.bank = null; }, t => { t.version = 9; }, t => { t.brett.Q1 = { stein: 1, buchstabe: "A" }; },
      t => { (t.ergebnis ?? t).abgaben[0].punkte++; }, t => { (t.ergebnis ?? t).abgaben[0].woerter[0].wort = "FALSCH"; }, t => { (t.ergebnis ?? t).abgaben.pop(); }, t => { (t.ergebnis ?? t).abgaben[0] = 3; }
    ];
    for (const kaputt of falsch) { const t = structuredClone(gut); kaputt(t); gleich(rundenbrief(t).fehler, "kaputt", String(kaputt)); }
  }
  const t = structuredClone(gezeigt); t.zuletzt.punkte++; gleich(rundenbrief(t).fehler, "kaputt");
  gleich(post.briefLesen({ v: 99, ids: [], stand: s }).fehler, post.briefLesen({ v: 99, ids: [], stand: null }).fehler);
});
test("Alle gleichzeitig", "Der beste Zug wird vom Brett vor der Runde gerechnet", () => {
  let s = rundenTun(mitRunde(2), { typ: "starten" }), steine = [];
  while (!steine.length) steine = rundenzug(s);
  const bank = s.bank;
  s = rundenTun(rundenTun(s, { typ: "abgeben", steine }), { typ: "auswerten" });
  gleich(runde.stellungDavor(s), { zeilen: Array(15).fill(".".repeat(15)), bank: bank.map(nr => r.steinInfo(nr).buchstabe) });
});

// Die erste erlaubte Abgabe mit mindestens zwei Steinen, dazu ihre Wörter
function fremdesWort(s) {
  let steine = [];
  while (steine.length < 2) steine = rundenzug(s);
  return { steine, fremd: r.pruefeEntwurf(s.brett, steine).woerter.map(w => w.wort) };
}
test("Alle gleichzeitig", "Ein Wort, das die Liste nicht kennt: Die anderen entscheiden, die Mehrheit genügt", () => {
  for (const [stimmen, gilt] of [[[true, true], true], [[false, false], false], [[true, false, true], true], [[true, false, false], false]]) {
    let s = rundenTun(mitRunde(4), { typ: "starten" });
    const w = fremdesWort(s), { zugNr } = s;
    s = rundenTun(s, { typ: "abgeben", ...w });
    for (const wer of [1, 2, 3]) s = rundenTun(s, { typ: "abgeben", wer, steine: [], jetzt: 2e12 });
    gleich([s.phase, s.begonnen, s.zugNr, s.spieler[0].punkte, runde.fragliche(s).map(f => [f.wer, f.darf])], ["pruefen", 2e12, zugNr + 1, 0, [[[0], [1, 2, 3]]]]);
    gleich(rundenbrief(s).stand, JSON.parse(JSON.stringify(s)));
    gleich(post.briefSchreiben({ stand: s, ids: [] }).v, 7);
    rundenNein(s, { typ: "stimmen", wer: 0, wort: w.fremd[0], gueltig: true }); // nicht über das eigene
    rundenNein(s, { typ: "stimmen", wer: 1, wort: "ANDERES", gueltig: true });
    rundenNein(s, { typ: "stimmen", wer: 1, wort: w.fremd[0], gueltig: "ja" });
    for (const kaputt of [t => { t.stimmen = null; }, t => { t.stimmen = {}; }, t => { t.stimmen[w.fremd[0]][9] = true; }, t => { t.abgaben[0].fremd = ["GIBTSNICHT"]; }, t => { t.urteile = { "<b>": true }; }, t => { t.verlauf = [{}]; }]) { const t = structuredClone(s); kaputt(t); gleich(rundenbrief(t).fehler, "kaputt", String(kaputt)); }
    stimmen.forEach((gueltig, i) => { s = rundenTun(s, { typ: "stimmen", wer: i + 1, wort: w.fremd[0], gueltig }); });
    gleich([s.phase, Boolean(s.zuletzt), s.urteile[w.fremd[0]], s.ergebnis.abgaben[0].abgelehnt ?? null], ["zeigen", gilt, gilt, gilt ? null : w.fremd[0]]);
    gleich(s.spieler[0].punkte > 0, gilt);
    gleich(rundenbrief(s).stand, JSON.parse(JSON.stringify(s)));
    gleich(s.verlauf.length, 1);
  }
});
test("Alle gleichzeitig", "Abstimmen: Zeit um, Aussteigen, dasselbe Wort von allen und das Wort davor als Ersatz", () => {
  const los = (n, w, abgaben) => { let s = rundenTun(mitRunde(n), { typ: "starten" }); const x = w(s); for (const [wer, a] of abgaben(x).entries()) s = rundenTun(s, { typ: "abgeben", wer, ...a }); return [s, x]; };
  const einer = x => [x, { steine: [] }, { steine: [] }];
  let [s, w] = los(3, fremdesWort, einer);
  gleich(rundenTun(s, { typ: "auswerten" }).spieler[0].punkte, 0, "ohne eine Stimme gilt es nicht");
  const eine = rundenTun(s, { typ: "stimmen", wer: 1, wort: w.fremd[0], gueltig: true });
  gleich([eine.phase, rundenTun(eine, { typ: "auswerten" }).spieler[0].punkte > 0], ["pruefen", true], "eine Stimme dafür, keine dagegen");
  gleich(rundenTun(eine, { typ: "aussteigen", wer: 2 }).phase, "zeigen", "auf sie wartet niemand mehr");
  const dazu = rundenTun(s, { typ: "beitreten", name: "Spät" });
  gleich([rundenbrief(dazu).stand?.phase, runde.fragliche(dazu)[0].darf], ["pruefen", [1, 2, 3]]);
  [s, w] = los(2, fremdesWort, x => [x, x]);
  gleich([s.phase, s.spieler.every(l => l.punkte > 0)], ["zeigen", true], "alle haben es gelegt");
  // Erst ein sicheres Wort, dann das fragliche: Gilt es nicht, zählt das sichere.
  s = rundenTun(mitRunde(2), { typ: "starten" });
  const sicher = fremdesWort(s).steine;
  let zweites; do zweites = fremdesWort(s); while (r.pruefeEntwurf(s.brett, sicher).woerter[0].wort === zweites.fremd[0]);
  s = rundenTun(s, { typ: "abgeben", steine: sicher });
  for (let i = 0; i < 2; i++) s = rundenTun(s, { typ: "abgeben", ...zweites });
  ja(rundenbrief(s).stand, "mit Ersatz lesbar");
  s = rundenTun(s, { typ: "abgeben", wer: 1, steine: [] });
  s = rundenTun(s, { typ: "stimmen", wer: 1, wort: zweites.fremd[0], gueltig: false });
  gleich([s.phase, s.ergebnis.abgaben[0].steine, s.ergebnis.abgaben[0].abgelehnt], ["zeigen", sicher, zweites.fremd[0]]);
  ja(rundenbrief(s).stand, "danach lesbar");
  s.urteile.ZWORG = true;
  s = { ...s, phase: "ende" };
  gleich(rundenTun(s, { typ: "neuePartie" }).urteile, { ZWORG: true }, "was gilt, gilt auch in der Revanche");
});
test("Alle gleichzeitig", "Eine laufende Partie aus einer älteren Fassung geht weiter, nur ohne Nachlese", () => {
  let s = rundenTun(mitRunde(2, { runden: 5 }), { typ: "starten" });
  for (const feld of ["stimmen", "urteile", "verlauf"]) delete s[feld];
  while (s.phase !== "ende") {
    s = rundenbrief(s).stand;
    s = s.phase === "zeigen" ? rundenTun(s, { typ: "weiter" }) : s.phase === "pruefen" ? rundenTun(s, { typ: "auswerten" }) : rundenTun(rundenTun(s, { typ: "abgeben", ...fremdesWort(s) }), { typ: "auswerten" });
  }
  gleich([lese.rundenpartieAus(s), runde.rundeDavor(s)], [null, []]);
  ja(rundenTun(s, { typ: "neuePartie" }).verlauf, "die nächste hat wieder eine");
});
test("Alle gleichzeitig", "Die Nachlese zeigt dieselben Wörter und Punkte wie die Partie", () => {
  const nachNamen = o => Object.entries(o).sort(([a], [b]) => a < b ? -1 : 1);
  for (const [n, runden] of [[2, 5], [9, 10], [20, null]]) {
    let s = rundenTun(mitRunde(n, { runden }), { typ: "starten" });
    const gesehen = [];
    while (s.phase !== "ende") {
      for (let wer = 0; wer < n && s.phase === "legen"; wer++) if (Math.random() < .8) s = rundenTun(s, { typ: "abgeben", wer, steine: rundenzug(s) });
      if (s.phase === "legen") s = rundenTun(s, { typ: "auswerten" });
      gesehen.push(Object.fromEntries(s.ergebnis.abgaben.flatMap((a, i) => a?.steine.length ? [[s.spieler[i].name, a.punkte]] : [])));
      if (s.phase === "zeigen") {
        s = rundenTun(s, { typ: "weiter" });
        gleich(nachNamen(Object.fromEntries(runde.rundeDavor(s).map(l => [l.name, l.punkte]))), nachNamen(gesehen.at(-1)), "letzte Runde");
      }
    }
    if (!gesehen.some(g => Object.keys(g).length)) continue;
    const ich = n - 1, partie = JSON.parse(JSON.stringify(lese.rundenpartieAus(s, ich))), { zuege, einzeln, punkte } = lese.rundenLesen(partie);
    ja(partie.namen.indexOf(s.spieler[ich].name) < lese.IN_DER_KURVE, "die eigene Linie ist dabei");
    gleich(partie.namen.map((name, i) => [name, punkte[i]]), partie.namen.map(name => [name, s.spieler.find(l => l.name === name).punkte]));
    gleich(zuege.map(z => nachNamen(Object.fromEntries(z.leute.map(l => [partie.namen[l.wer], l.punkte])))), gesehen.map(nachNamen));
    gleich(einzeln.length, zuege.length * Math.min(n, lese.IN_DER_KURVE));
    const staende = punktestaende(einzeln, punkte.slice(0, 6).map(() => 0), partie.raus);
    gleich([staende.runden.length, staende.reihen.map(x => x.werte.at(-1))], [zuege.length, punkte.slice(0, 6)]);
    for (const kaputt of [t => { t.verlauf[0].zuege.pop(); }, t => { t.verlauf = null; }, t => { t.namen = ["a"]; }, t => { t.verlauf.find(z => z.wer !== null).wer = null; }]) { const t = structuredClone(partie); kaputt(t); gleich(lese.rundenLesen(t), null, String(kaputt)); }
  }
});

// ---------- In Teams ----------

const teamPartie = (...leute) => {
  let s = post.anwenden(null, { id: "e", typ: "eroeffnen", name: "Anna", teams: 3 }).stand;
  for (const [team, name, von] of leute) s = post.anwenden(s, { id: name, typ: "insTeam", team, name, von, zugNr: 0 }).stand;
  return s;
};
const teams = s => s.spieler.map(p => `${p.name}: ${p.team}`);
test("Teams", "Aufstellen, wechseln, loslegen: Leere Teams fallen weg, der Brief kommt heil an", () => {
  let s = teamPartie(["Team Krebs", "Ben"], ["Team Fisch", "Ben", "Team Krebs"], ["Team Krebs", "Cem"]);
  gleich(teams(s), ["Team Fisch: Anna,Ben", "Team Krebs: Cem", "Team Muschel: "]);
  gleich(post.briefSchreiben({ stand: s, ids: [] }).v, 4);
  gleich(teams(teamPartie(["Team Krebs", "Ben"], ["Team Muschel", "Ben"])), ["Team Fisch: Anna", "Team Krebs: Ben", "Team Muschel: "], "zwei Bens");
  s = post.anwenden(s, { id: "s", typ: "starten", wer: 1, zugNr: 0 }).stand;
  gleich([s.phase, s.spieler.length, s.spieler.map(p => p.steine.length)], ["legen", 2, [7, 7]]);
  const gelesen = post.briefLesen(JSON.parse(JSON.stringify(post.briefSchreiben({ stand: s, ids: [] }))));
  gleich(teams(gelesen.stand), teams(s));
});
test("Teams", "Allein fängt niemand an, und ohne Team kommt niemand dazu", () => {
  const s = teamPartie(["Team Fisch", "Ben"]);
  gleich(post.anwenden(s, { id: "s", typ: "starten", wer: 0, zugNr: 0 }).fehler, "Es fehlt noch ein zweites Team");
  gleich(post.anwenden(s, { id: "b", typ: "beitreten", wer: 3, name: "Dora", zugNr: 0 }).ok, false);
});
test("Teams", "Mitten in der Partie kann jemand dazu, aber nicht die Seite wechseln", () => {
  let s = teamPartie(["Team Krebs", "Ben"]);
  s = post.anwenden(s, { id: "s", typ: "starten", wer: 0, zugNr: 0 }).stand;
  const e = post.anwenden(s, { id: "c", typ: "insTeam", team: "Team Krebs", name: "Cem", zugNr: 0 });
  gleich(teams(e.stand), ["Team Fisch: Anna", "Team Krebs: Ben,Cem"]);
  gleich(post.anwenden(s, { id: "d", typ: "insTeam", team: "Team Fisch", name: "Ben", zugNr: 1 }).fehler, "Den Namen gibt es hier schon");
  let voll = s;
  for (let i = 1; i < teamregeln.TEAM_BIS; i++) voll = post.anwenden(voll, { id: `v${i}`, typ: "insTeam", team: "Team Krebs", name: `N${i}`, zugNr: 1 }).stand;
  gleich(post.anwenden(voll, { id: "z", typ: "insTeam", team: "Team Krebs", name: "Zoe", zugNr: 1 }).ok, false);
});
test("Teams", "Zwei kommen gleichzeitig dazu, während jemand legt: Alle sind dabei", () => {
  const s = server();
  let stand = post.anwenden(teamPartie(["Team Krebs", "Ben"]), { id: "s", typ: "starten", wer: 0, zugNr: 0 }).stand;
  s.ablegen({ nr: 1, stand, ids: [] });
  const holen = () => post.zugestellt(post.neuesFach(), s.holen()).fach;
  let c = werfen(holen(), { id: "c", typ: "insTeam", team: "Team Fisch", name: "Cem", zugNr: 1 }), d = werfen(holen(), { id: "d", typ: "insTeam", team: "Team Fisch", name: "Dora", zugNr: 1 }), a = werfen(holen(), { id: "p", typ: "passen", wer: stand.amZug, zugNr: 1 });
  ja(s.ablegen(a.offen), "passen");
  for (const fach of [c, d]) { gleich(s.ablegen(fach.offen), false); const e = post.zugestellt(fach, s.holen()); gleich(e.verworfen, false); ja(s.ablegen(e.fach.offen), "nachrücken"); }
  gleich([teams(s.holen().stand)[0], s.holen().stand.zugNr], ["Team Fisch: Anna,Cem,Dora", 2]);
});
test("Teams", "Kaputte Teams fallen im Brief auf", () => {
  const s = teamPartie(["Team Krebs", "Ben"]), mit = team => post.briefLesen({ v: 4, ids: [], stand: { ...s, spieler: s.spieler.map((p, i) => i === 1 ? { ...p, team } : p) } }).fehler;
  for (const team of [["Anna"], [" Ben"], [7], "Ben", undefined, Array(9).fill("x")]) gleich(mit(team), "kaputt", JSON.stringify(team));
  gleich(mit(["Ben"]), undefined);
});
test("Teams", "Ein Vorschlag gilt, solange die Steine noch da sind und das Feld frei ist", () => {
  const { stand, steine } = mitWort(), partie = stand.auslosung.join("-"), e = { name: "Ben", partie, steine, um: 1 }, ich = stand.amZug;
  ja(teamregeln.vorschlagPasst(e), "passt");
  const [v] = teamregeln.vorschlaege(stand, ich, { geraet01: e });
  gleich([v.name, v.woerter[0], v.liegt], ["Ben", steine.map(t => t.buchstabe).join(""), false]);
  const mitEntwurf = { ...stand, entwurf: steine, spieler: stand.spieler.map((p, i) => i === ich ? { ...p, steine: p.steine.filter(nr => !steine.some(t => t.stein === nr)) } : p) };
  gleich(teamregeln.vorschlaege(mitEntwurf, ich, { geraet01: e })[0].liegt, true);
  gleich(teamregeln.vorschlaege(stand, 1 - ich, { geraet01: e }), []);
  gleich(teamregeln.vorschlaege(stand, ich, { geraet01: { ...e, partie: "1-2" } }), []);
  const gelegt = post.wortLegen(stand, ich, steine).stand;
  gleich(teamregeln.vorschlaege(gelegt, ich, { geraet01: e }), []);
  for (const falsch of [{ name: 1 }, { partie: null }, { steine: [{ stein: 500, feld: "H8", buchstabe: "A" }] }, { steine: [{ ...steine[0], feld: "Z9" }] }, { steine: [{ ...steine[0], buchstabe: "ß" }] }]) gleich(teamregeln.vorschlagPasst({ ...e, ...falsch }), false);
});
// Zwei Steine vom Bänkchen nebeneinander über das mittlere Feld. Ob es ein Wort ist, entscheidet hier niemand.
function mitWort() {
  const s = post.anwenden(teamPartie(["Team Krebs", "Ben"]), { id: "s", typ: "starten", wer: 0, zugNr: 0 }).stand;
  return { stand: s, steine: s.spieler[s.amZug].steine.filter(nr => !r.istJoker(nr)).slice(0, 2).map((stein, i) => ({ stein, feld: ["H8", "H9"][i], buchstabe: r.steinInfo(stein).buchstabe })) };
}

// ---------- Ausführen ----------

export function alleTests(gemeint = () => true) {
  return faelle.filter(f => gemeint(f.gruppe)).map(({ gruppe, name, tun }) => {
    try { tun(); return { gruppe, name, ok: true }; }
    catch (e) { return { gruppe, name, ok: false, fehler: e.message }; }
  });
}

if (typeof document === "undefined") {
  const [erstes, ...weitere] = process.argv.slice(2), ohne = erstes === "--ohne", gruppen = ohne ? weitere : erstes ? [erstes, ...weitere] : [];
  const ergebnisse = alleTests(gruppe => !gruppen.length || gruppen.includes(gruppe) !== ohne);
  for (const e of ergebnisse) console.log(`${e.ok ? "ok    " : "FEHLER"} ${e.gruppe}: ${e.name}${e.ok ? "" : ` – ${e.fehler}`}`);
  const rot = ergebnisse.filter(e => !e.ok).length;
  console.log(`\n${ergebnisse.length - rot} von ${ergebnisse.length} grün`);
  if (rot) process.exitCode = 1;
}
