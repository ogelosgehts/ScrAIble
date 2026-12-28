// Läuft als Web Worker neben der Seite, siehe woerterbuch.js.

import { entpacken, hat, zugliste } from "./zuggenerator.js";

let graph = null;
const koennen = {
  async laden() {
    const antwort = await fetch(new URL("daten/woerter.bin", import.meta.url));
    if (!antwort.ok) throw new Error(`Wörterbuch: ${antwort.status}`);
    graph = await entpacken(await antwort.arrayBuffer());
  },
  gilt: wort => hat(graph, wort),
  zuege: (zeilen, bank) => zugliste(graph, zeilen, bank)
};

self.onmessage = async ({ data: { nr, was, angaben } }) => {
  try { self.postMessage({ nr, antwort: await koennen[was](...angaben) }); }
  catch (e) { self.postMessage({ nr, fehler: e.message }); }
};
