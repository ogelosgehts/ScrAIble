// Baut aus der freien Wortliste den Wortgraphen daten/woerter.bin für zuggenerator.js.
//   git clone https://github.com/enz/german-wordlist
//   node werkzeug/graph-bauen.js german-wordlist/words
// Kamen nur Wörter in daten/ausnahmen.js dazu, geht es auch ohne die Liste: Dann beginnt es mit dem bisherigen Graphen und
// nimmt die bekannten Wörter in daten/bekannt.bin gleich mit. Wer in DAZU etwas streicht, braucht die Liste wieder.
//   node werkzeug/graph-bauen.js
// Danach die Zahl der Wörter in tests.js anpassen, sie steht am Ende der Ausgabe, und werkzeug/bekannt-bauen.js laufen lassen.

import fs from "node:fs";
import zlib from "node:zlib";
import { pathToFileURL } from "node:url";
import { NUMMER, WURZEL, alleWoerter, entpacken } from "../zuggenerator.js";
import { wortschatzPacken, wortschatzLesen } from "../wortschatz.js";
import { DAZU, NAMEN, WEG } from "../daten/ausnahmen.js";

const LAENGSTES = 15; // länger passt nicht aufs Brett

export function woerterLesen(pfad) {
  const woerter = new Set();
  for (const zeile of fs.readFileSync(pfad, "utf8").split("\n")) {
    const wort = zeile.trim().replace(/ß/g, "ss").toUpperCase();
    if (wort.length >= 2 && wort.length <= LAENGSTES && [...wort].every(b => b in NUMMER)) woerter.add(wort);
  }
  return woerter;
}

const vergleichen = (a, b) => {
  for (let i = 0; i < a.length && i < b.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return a.length - b.length;
};

// Kleinster Graph zu einer sortierten Liste (Daciuk): Gleiche Wortenden teilen sich ihre Knoten.
export function graphBauen(woerter) {
  const liste = [...woerter].map(w => [...w].map(b => NUMMER[b])).sort(vergleichen);
  let nummer = 0;
  const knoten = () => ({ nummer: nummer++, ende: false, kanten: [] });
  const wurzel = knoten(), bekannt = new Map(), offen = [];
  const muster = k => (k.ende ? "1" : "0") + k.kanten.map(([b, ziel]) => `${b}:${ziel.nummer}`).join();
  const abschliessen = bis => {
    while (offen.length > bis) {
      const { eltern, kind } = offen.pop(), m = muster(kind);
      if (bekannt.has(m)) eltern.kanten.at(-1)[1] = bekannt.get(m); else bekannt.set(m, kind);
    }
  };
  let vorher = [];
  for (const wort of liste) {
    let gleich = 0;
    while (gleich < wort.length && gleich < vorher.length && wort[gleich] === vorher[gleich]) gleich++;
    abschliessen(gleich);
    let k = offen.length ? offen.at(-1).kind : wurzel;
    for (const b of wort.slice(gleich)) {
      const kind = knoten();
      k.kanten.push([b, kind]);
      offen.push({ eltern: k, kind });
      k = kind;
    }
    k.ende = true;
    vorher = wort;
  }
  abschliessen(0);

  const ort = new Map([[wurzel, WURZEL]]), reihenfolge = [wurzel];
  let platz = WURZEL + wurzel.kanten.length;
  for (const k of reihenfolge) for (const [, ziel] of k.kanten) {
    if (ort.has(ziel)) continue;
    ort.set(ziel, ziel.kanten.length ? platz : 0);
    platz += ziel.kanten.length;
    if (ziel.kanten.length) reihenfolge.push(ziel);
  }
  const graph = new Uint32Array(platz);
  for (const k of reihenfolge) k.kanten.forEach(([b, ziel], i) => {
    graph[ort.get(k) + i] = ort.get(ziel) << 7 | (ziel.ende ? 64 : 0) | (i === k.kanten.length - 1 ? 32 : 0) | b;
  });
  return graph;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [quelle] = process.argv.slice(2), datei = new URL("../daten/woerter.bin", import.meta.url), bekanntDatei = new URL("../daten/bekannt.bin", import.meta.url);
  const lesen = ort => entpacken(fs.readFileSync(ort)), schreiben = (ort, liste) => fs.writeFileSync(ort, zlib.gzipSync(Buffer.from(liste.buffer), { level: 9 }));
  const bisher = quelle ? null : await lesen(datei), bekannt = bisher && wortschatzLesen(bisher, await lesen(bekanntDatei));
  const woerter = quelle ? woerterLesen(quelle) : new Set(alleWoerter(bisher)), vorher = woerter.size;
  for (const w of [...WEG, ...NAMEN]) if (!woerter.delete(w) && quelle) console.log(`${w} steht gar nicht mehr in der Liste`);
  for (const w of DAZU) { if (quelle && woerter.has(w)) console.log(`${w} steht jetzt schon in der Liste`); woerter.add(w); }
  const graph = graphBauen(woerter);
  schreiben(datei, graph);
  if (bekannt) schreiben(bekanntDatei, wortschatzPacken(graph, w => bekannt.has(w)));
  console.log(`${woerter.size} Wörter${quelle ? "" : `, vorher ${vorher}`}, ${graph.length} Kanten, ${Math.round(fs.statSync(datei).size / 1000)} kB`);
}
