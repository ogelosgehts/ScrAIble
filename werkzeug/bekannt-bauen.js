// Baut daten/bekannt.bin: ein Bit je Wort im Wortgraphen, an heißt „kennt man“. Neu laufen lassen, sobald sich daten/woerter.bin ändert.
//   node werkzeug/bekannt-bauen.js <Häufigkeitsliste>
// Die Häufigkeitsliste ist content/2018/de/de_50k.txt aus https://github.com/hermitdave/FrequencyWords (CC BY-SA 4.0).
// Sie selbst gehört nicht ins Projekt. bekannt.bin ist daraus abgeleitet und steht unter derselben Lizenz, siehe README.

import fs from "node:fs";
import zlib from "node:zlib";
import { entpacken } from "../zuggenerator.js";
import { wortschatzPacken, wortschatzLesen } from "../wortschatz.js";

const HAEUFIGSTE = 30000;

const [pfad] = process.argv.slice(2);
if (!pfad) {
  console.error("node werkzeug/bekannt-bauen.js <Häufigkeitsliste>");
  process.exit(1);
}

const rang = new Map();
fs.readFileSync(pfad, "utf8").split("\n").forEach((zeile, i) => {
  const wort = zeile.split(" ")[0].replace(/ß/g, "ss").toUpperCase();
  if (wort && !rang.has(wort)) rang.set(wort, i + 1);
});

// Alle Zweier zählen dazu, auch SÄ und QI: Sie stehen ständig in den Querwörtern, und genau die lernt man hier.
const graph = await entpacken(fs.readFileSync(new URL("../daten/woerter.bin", import.meta.url)));
const liste = wortschatzPacken(graph, wort => wort.length === 2 || (rang.get(wort) ?? Infinity) <= HAEUFIGSTE);
const datei = new URL("../daten/bekannt.bin", import.meta.url);
fs.writeFileSync(datei, zlib.gzipSync(Buffer.from(liste.buffer), { level: 9 }));
console.log(`${wortschatzLesen(graph, liste).size} von ${liste[0]} Wörtern bekannt, ${Math.round(fs.statSync(datei).size / 1000)} kB`);
