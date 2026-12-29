// Vorlage für die Auswertung der Nachlese: Was ging bei einem Zug noch, und welche Züge zeigt der Otter?
// Die Funktionen sind rein und lassen sich übernehmen. Der untere Teil rechnet nur die Beispielpartie durch:
//   node entwuerfe/nachlese/rechnen.js <Häufigkeitsliste> <partie.json> > entwuerfe/nachlese/beispiel.js
// Die Häufigkeitsliste ist dieselbe wie in werkzeug/zuege-suchen.js. Sie bestimmt nur, welche Wörter als bekannt gelten.
//
// Ein Zug heißt hier { wer, art, punkte, bank, gelegt }. bank ist das Bänkchen davor, "_" ist der Joker.
// gelegt wie in daten/aufgaben.js: ["H8L", "I8ö"], ein Kleinbuchstabe ist ein Joker.

import { feldPos } from "../../regeln.js";
import { pruefen, rest, restwert, schluessel } from "../../aufgabe.js";
import { UNGEWOHNT } from "../../daten/zweier.js";
import { LIEBLINGE } from "./lieblinge.js";

const MEHR_AB = 5;        // so viel muss ein Zug samt Rest bringen, damit Blau etwas zu sagen hat. Eine Faustregel.
const HOECHSTENS = 3;     // so viele andere Züge stehen neben dem eigenen
export const STATIONEN = 6;

export const LEER = Array(15).fill(".".repeat(15));

export function brettDanach(zeilen, gelegt) {
  const neu = zeilen.map(zeile => [...zeile]);
  for (const g of gelegt) { const { x, y } = feldPos(g.slice(0, -1)); neu[y][x] = g.at(-1); }
  return neu.map(zeile => zeile.join(""));
}

// zuege: Liste aus zugliste(), der teuerste zuerst. bekannt(wort): Kennt man das? beutelLeer: Der Rest zählt dann nicht mehr.
// gehabt: Lieblingswörter, die der Otter in dieser Partie schon gezeigt hat. Jedes kommt nur einmal.
// Liefert höchstens drei andere Züge: { art, wort, punkte, gelegt, woerter, merken }
export function blickwinkel({ brett, bank, gelegt, punkte }, zuege, { bekannt, beutelLeer, gehabt = new Set() }) {
  const eigener = schluessel(gelegt), woerterVon = z => pruefen({ brett }, z.gelegt).woerter.map(w => w.wort);
  const gelaeufig = zuege.filter(z => woerterVon(z).every(bekannt)), andere = gelaeufig.filter(z => schluessel(z.gelegt) !== eigener);
  const samtRest = z => z.punkte + restwert(rest([...bank], z.gelegt)), hoechster = (liste, wert) => liste.reduce((a, z) => !a || wert(z) > wert(a) ? z : a, null);
  const meinWort = pruefen({ brett }, gelegt).woerter[0].wort;

  const selbesWort = z => z.wort.toUpperCase() === meinWort, mehr = andere.filter(z => z.punkte > punkte);
  const rot = mehr.find(z => !selbesWort(z)) ?? null;
  const blau = beutelLeer ? null : hoechster(andere, samtRest);
  const gruen = mehr.find(selbesWort) ?? null;
  const muschel = hoechster(andere.filter(z => LIEBLINGE.has(z.wort.toUpperCase()) && !gehabt.has(z.wort.toUpperCase())), z => z.wort.length * 100 + z.punkte);

  const liste = [], dazu = (art, z) => {
    if (!z || liste.some(l => schluessel(l.gelegt) === schluessel(z.gelegt))) return;
    const woerter = woerterVon(z);
    liste.push({ art, wort: z.wort.toUpperCase(), punkte: z.punkte, gelegt: z.gelegt, woerter, merken: woerter.filter(w => UNGEWOHNT.includes(w)) });
  };
  dazu("rot", rot);
  if (blau && blau.punkte < (rot?.punkte ?? punkte + 1) && samtRest(blau) >= samtRest({ punkte, gelegt }) + MEHR_AB) dazu("blau", blau);
  dazu("gruen", gruen);
  dazu("muschel", muschel);
  return { andere: liste.slice(0, HOECHSTENS), hoechste: gelaeufig[0]?.punkte ?? punkte, gewinnAmRest: blau ? samtRest(blau) - samtRest({ punkte, gelegt }) : 0 };
}

// Welche Züge zeigt der Otter von sich aus? Jede Art einmal, beide Personen gleich oft, in der Reihenfolge der Partie.
// analyse: je Zug { nr, wer, punkte, andere, hoechste, gewinnAmRest } oder null beim Tauschen und Passen
export function stationen(analyse) {
  const alle = analyse.filter(Boolean), nach = (a, art) => a.andere.find(z => z.art === art);
  const WERT = {
    treffer: a => a.punkte >= a.hoechste && a.punkte >= 12 ? a.punkte : 0,
    muschel: a => nach(a, "muschel") ? nach(a, "muschel").wort.length : 0,
    gruen: a => Math.max(0, (nach(a, "gruen")?.punkte ?? 0) - a.punkte),
    blau: a => nach(a, "blau") ? a.gewinnAmRest : 0,
    rot: a => (nach(a, "rot")?.punkte ?? 0) - a.punkte
  };
  const gewaehlt = [], zahl = wer => gewaehlt.filter(g => g.wer === wer).length;
  const suchen = (art, wer = null) => {
    const frei = alle.filter(a => !gewaehlt.some(g => g.nr === a.nr) && (wer === null ? zahl(a.wer) < STATIONEN / 2 : a.wer === wer) && WERT[art](a) > 0);
    const beste = frei.sort((a, b) => WERT[art](b) - WERT[art](a) || a.nr - b.nr)[0];
    if (beste) gewaehlt.push({ nr: beste.nr, wer: beste.wer, art });
  };
  suchen("treffer", 0); suchen("treffer", 1); // für beide zuerst etwas, das ihnen selbst gelungen ist
  for (const art of ["rot", "muschel", "gruen", "blau"]) suchen(art);
  while (gewaehlt.length < STATIONEN) { const vorher = gewaehlt.length; suchen("rot"); if (gewaehlt.length === vorher) break; }
  return gewaehlt.sort((a, b) => a.nr - b.nr);
}

// ---------- Beispielpartie ----------

if (typeof process !== "undefined" && process.argv[1]?.endsWith("nachlese/rechnen.js")) {
  const fs = await import("node:fs"), { entpacken, zugliste, hat } = await import("../../zuggenerator.js");
  const graph = await entpacken(fs.readFileSync(new URL("../../daten/woerter.bin", import.meta.url)));
  for (const w of LIEBLINGE) if (!hat(graph, w)) throw new Error(`${w} steht nicht im Wortgraphen`);
  const rang = new Map();
  fs.readFileSync(process.argv[2], "utf8").split("\n").forEach((zeile, i) => { const w = zeile.split(" ")[0].replace(/ß/g, "ss").toUpperCase(); if (w && !rang.has(w)) rang.set(w, i + 1); });
  const bekannt = w => w.length === 2 || (rang.get(w) ?? Infinity) < 30000;
  const partie = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
  let brett = LEER, imBeutel = 102 - 14;
  const gehabt = new Set();
  const beginn = performance.now();
  const zuege = partie.map((z, nr) => {
    const e = { nr, ...z, ...blickwinkel({ brett, ...z }, zugliste(graph, brett, z.bank), { bekannt, beutelLeer: !imBeutel, gehabt }) };
    for (const a of e.andere) if (a.art === "muschel") gehabt.add(a.wort);
    brett = brettDanach(brett, z.gelegt);
    imBeutel = Math.max(0, imBeutel - z.gelegt.length);
    return e;
  });
  console.error(`${Math.round(performance.now() - beginn)} ms für ${zuege.length} Züge`);
  const wahl = stationen(zuege);
  console.error(wahl.map(s => `${s.nr}:${s.wer}:${s.art}`).join(" "));
  console.log(`// Eine erfundene Partie, gerechnet mit rechnen.js. Nicht von Hand ändern.\nexport const NAMEN = ["Ada", "Ben"];\nexport const ZUEGE = [\n${zuege.map(({ gewinnAmRest, ...z }) => `  ${JSON.stringify(z)}`).join(",\n")}\n];\nexport const STATIONEN = ${JSON.stringify(wahl)};`);
}
