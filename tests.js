// Testfälle aus dem PID. Im Browser: tests.html öffnen. Auf der Kommandozeile: node tests.js

import * as r from "./regeln.js";
import * as p from "./partie.js";
import { steinwelt, neuerStein } from "./physik.js";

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
function partie({ steine = [null, null], beutel = null, amZug = 0, brett } = {}) {
  let s = p.neuerStand({ raum: "test", vermittlerToken: "test" });
  for (const [geraet, name] of [["a", "Anna"], ["b", "Ben"]]) {
    s = p.ausfuehren(s, { typ: "beitreten", wer: "ipad", geraet, name }).stand;
  }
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

test("Ablauf", "Dritte Person, doppelter und leerer Name werden abgelehnt", () => {
  let s = p.neuerStand({ raum: "r", vermittlerToken: "t" });
  s = tu(s, "beitreten", "ipad", { geraet: "a", name: "  Anna  " });
  gleich(s.spieler[0].name, "Anna");
  abgelehnt(s, "beitreten", "ipad", { geraet: "b", name: "anna" });
  abgelehnt(s, "beitreten", "ipad", { geraet: "b", name: "   " });
  abgelehnt(s, "starten", "ipad");
  s = tu(s, "beitreten", "ipad", { geraet: "b", name: "Ben" });
  abgelehnt(s, "beitreten", "ipad", { geraet: "c", name: "Cleo" });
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
      gleich(Object.keys(sicht.andere).sort(), ["anzahlSteine", "name", "verbunden"]);
      if (s.amZug !== ich) gleich([sicht.entwurf, sicht.imEntwurf], [null, []], "Entwurf:");
      const text = JSON.stringify(sicht);
      for (const geheim of ["raum", "vermittlerToken", "token", "verlauf", "offen", "gezogen"]) gleich(text.includes(`"${geheim}"`), false, geheim);
    }
  }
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

// ---------- Ausführen ----------

export function alleTests() {
  return faelle.map(({ gruppe, name, tun }) => {
    try { tun(); return { gruppe, name, ok: true }; }
    catch (e) { return { gruppe, name, ok: false, fehler: e.message }; }
  });
}

if (typeof document === "undefined") {
  const ergebnisse = alleTests();
  for (const e of ergebnisse) console.log(`${e.ok ? "ok    " : "FEHLER"} ${e.gruppe}: ${e.name}${e.ok ? "" : ` – ${e.fehler}`}`);
  const rot = ergebnisse.filter(e => !e.ok).length;
  console.log(`\n${ergebnisse.length - rot} von ${ergebnisse.length} grün`);
  if (rot) process.exitCode = 1;
}
