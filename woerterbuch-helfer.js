// Läuft als Web Worker neben der Seite, siehe woerterbuch.js.

import { entpacken, hat, zugliste } from "./zuggenerator.js";
import { wortschatzLesen } from "./wortschatz.js";
import { blickwinkel } from "./rechnen.js";
import { niemals } from "./daten/ausnahmen.js";

async function holen(datei) {
  const antwort = await fetch(new URL(datei, import.meta.url));
  if (!antwort.ok) throw new Error(`Wörterbuch: ${antwort.status}`);
  return entpacken(await antwort.arrayBuffer());
}

let graph = null, wortschatz = null;
// Den Wortschatz braucht nur die Nachlese, also lädt ihn erst die erste Frage danach.
const wortschatzHolen = () => wortschatz ??= holen("daten/bekannt.bin").then(liste => wortschatzLesen(graph, liste))
  .catch(e => { wortschatz = null; throw e; });

const koennen = {
  async laden() { graph = await holen("daten/woerter.bin"); },
  auskunft: wort => hat(graph, wort) ? "gilt" : niemals(wort) ? "niemals" : "fehlt",
  bekannt: async wort => (await wortschatzHolen()).has(wort),
  zuege: (zeilen, bank) => zugliste(graph, zeilen, bank),
  async nachlesen(zug, vorwissen) {
    const wortschatz = await wortschatzHolen();
    return blickwinkel(zug, zugliste(graph, zug.brett, zug.bank), { ...vorwissen, gilt: wort => hat(graph, wort), bekannt: wort => wortschatz.has(wort) });
  }
};

self.onmessage = async ({ data: { nr, was, angaben } }) => {
  try { self.postMessage({ nr, antwort: await koennen[was](...angaben) }); }
  catch (e) { self.postMessage({ nr, fehler: e.message }); }
};
