// Welche Wörter kennt man? Der Wortgraph weiß nur, dass es ein Wort gibt, nicht, wie geläufig es ist.
// daten/bekannt.bin hat dafür ein Bit je Wort, in der Reihenfolge von alleWoerter(). Gebaut von werkzeug/bekannt-bauen.js.
// Reine Funktionen, laufen im Browser und in Node. Ausgepackt wird die Datei wie der Wortgraph mit entpacken().

import { alleWoerter } from "./zuggenerator.js";

const KOPF = 2; // Zahl der Wörter und Quersumme des Wortgraphen, zu dem die Datei gehört

function quersumme(graph) {
  let h = 0x811c9dc5;
  for (const kante of graph) h = Math.imul(h ^ kante, 0x01000193);
  return h >>> 0;
}

// kennt(wort): Gilt das Wort als bekannt?
export function wortschatzPacken(graph, kennt) {
  const an = [];
  let anzahl = 0;
  for (const wort of alleWoerter(graph)) { if (kennt(wort)) an.push(anzahl); anzahl++; }
  const liste = new Uint32Array(KOPF + Math.ceil(anzahl / 32));
  liste[0] = anzahl;
  liste[1] = quersumme(graph);
  for (const nr of an) liste[KOPF + (nr >>> 5)] |= 1 << (nr & 31);
  return liste;
}

// Liefert alle bekannten Wörter. Gehört die Datei zu einem anderen Wortgraphen, lieber abbrechen als falsche Wörter zeigen.
export function wortschatzLesen(graph, liste) {
  const passtNicht = () => { throw new Error("bekannt.bin passt nicht zum Wortgraphen, bitte werkzeug/bekannt-bauen.js laufen lassen"); };
  if (liste[1] !== quersumme(graph)) passtNicht();
  const bekannt = new Set();
  let nr = 0;
  for (const wort of alleWoerter(graph)) {
    if (liste[KOPF + (nr >>> 5)] >>> (nr & 31) & 1) bekannt.add(wort);
    nr++;
  }
  if (nr !== liste[0]) passtNicht();
  return bekannt;
}
