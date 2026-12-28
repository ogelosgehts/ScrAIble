// Damit Wortotter auch ohne Internet startet: Beim ersten Öffnen kommen alle Dateien in den Speicher des Geräts, danach
// immer von dort. Jede Datei hat hier ihren Fingerabdruck. Eine neue Fassung gilt erst, wenn alle Dateien da sind und
// stimmen. Halb alt, halb neu gibt es nicht.
//
// Welche Fassung gilt, steht in einem Zeiger im Speicher, und daran hält sich jeder Dienst, ob alt oder neu. Denn wann ein Browser
// den alten Dienst gegen den neuen tauscht, ist nicht verlässlich. Wann der Zeiger umspringt, entscheidet die Seite, siehe fassung.js.
//
// Die Liste schreibt werkzeug/fassung.js. Nach jeder Änderung an der App: node werkzeug/fassung.js

/* Liste */
const DATEIEN = {
  "app.js": "3a87984ea1cc2241",
  "aufgabe.js": "05a8603e9cda11fe",
  "baenkchen.js": "12adfd3a3b77a9ed",
  "beutel.js": "e0e44d0f3c209094",
  "bilder/birke.webp": "54f1e9e086c6e9aa",
  "bilder/graphit.webp": "aaed15797c2b534f",
  "bilder/leinen.webp": "8f20533977060c91",
  "bilder/nuss.webp": "1d4d716f7c14d995",
  "bilder/otter/beutel.webp": "74ba0c65263dc1a1",
  "bilder/otter/flasche.webp": "a1b7b4736db265db",
  "bilder/otter/jubelt.webp": "2bc6a64269f148dc",
  "bilder/otter/klatscht.webp": "c73ae3b665d2f9bd",
  "bilder/otter/lupe.webp": "5f47dc4c861e0161",
  "bilder/otter/paar.webp": "4855d3d6105d5991",
  "bilder/otter/reicht.webp": "e0d4160ddc74bc03",
  "bilder/otter/stein.webp": "d11366b32a6d2c38",
  "bilder/otter/tang.webp": "8d574b8316237244",
  "bilder/otter/welle-hinten.webp": "c7aacad13a87566f",
  "bilder/otter/welle.webp": "fd241fbf5d48bc80",
  "bilder/otter/winkt.webp": "c9b505f88c529260",
  "bilder/papier.webp": "510d4291e53b684a",
  "bilder/pappe.webp": "4b57a5a791885110",
  "bilder/stein.webp": "228cdf712e3d4828",
  "bilder/tisch.webp": "b14a664b06a4ab0d",
  "brett.js": "a4c793679dbe618c",
  "briefkasten.js": "03c11412ac7df118",
  "buehne.js": "2fb94dd3c104782b",
  "daten/aufgaben.js": "30568bccb03f3550",
  "daten/ausnahmen.js": "3b7a4525eed50b9b",
  "daten/bedeutungen.js": "aafe17850469d64a",
  "daten/woerter.bin": "2b8e65fa7c60eaf8",
  "daten/zweier.js": "f6f08c607ccaa99e",
  "eingabe.js": "ab0de90d23040a88",
  "fassung.js": "2e564a6a343032cb",
  "hand.css": "3e22f4f24b3abc59",
  "handpartie.js": "b1fbd1a42757daaa",
  "hilfen.js": "d3e2e7a4ee30f4e9",
  "icons/apple-touch-icon.png": "806bd31e668c6af3",
  "icons/icon-192.png": "b80d2bfbc717b93f",
  "icons/icon-512.png": "4e17ca86ca807c18",
  "icons/icon-maskable-512.png": "56fd595d4c2249a9",
  "index.html": "a663232856456bf5",
  "klaenge/klaenge.mp3": "0689982224098fc9",
  "klaenge/liste.js": "60de237e62220ffe",
  "kleinbrett.js": "83bc1ef670075858",
  "kurz.js": "c6498e6d26f18499",
  "kurzaufgaben.js": "c3e874494ff1fea9",
  "lage.js": "eed1939c3db75eef",
  "lib/caveat-700.woff2": "436d53c57838569e",
  "lib/jsqr-1.4.0.js": "bc40c8a15196236b",
  "lib/peerjs-1.5.5.min.js": "7604d8c31bec4f13",
  "lib/qrcode-generator-2.0.4.js": "79ec86f82856005b",
  "manifest.webmanifest": "3173d60acb6d9aab",
  "neigung.js": "c0901ce62376a919",
  "offline.js": "38a552939ee67a82",
  "offlinebank.js": "ca869b5c0bc61084",
  "packen.js": "a82be361ee074f8c",
  "partie.js": "f929a40df710a0fa",
  "physik.js": "7a2e51ad9e440e70",
  "post.js": "9a0960e87add9cc2",
  "qrbild.js": "c4ae6bbbd85713dd",
  "regeln.js": "a965d99e337aed26",
  "scanner.js": "65aa1aa4c2d3659f",
  "start.js": "59218e0e89667596",
  "stil.css": "db66ef1803b2879e",
  "ton.js": "14842cd476f25ab5",
  "ueben.css": "af0b1cce1dc08cad",
  "ueben.js": "955767006648f835",
  "uebstand.js": "5b79accb0f479194",
  "uebteile.js": "5c57ecc92b17c7ea",
  "verbindung.js": "9e1467112047c5cc",
  "wege.js": "985c8143c288fd1b",
  "woerterbuch-helfer.js": "5ce2989aef42256d",
  "woerterbuch.js": "4ba6bcaa6dd5bbd3",
  "zettel.js": "132938ced8ff9e0c",
  "zug.js": "17ba37d78c6f1258",
  "zuggenerator.js": "2531defb543007c6"
};
/* Ende der Liste */

const VORSATZ = "wortotter-";
// Diese Fassung. Der Name des Lagers folgt aus den Fingerabdrücken.
const EIGENE = { lager: VORSATZ + kurz(JSON.stringify(DATEIEN)), dateien: DATEIEN };
const wurzel = new URL("./", self.location).href, adresse = name => wurzel + name;

function kurz(text) {
  let a = 5381, b = 52711;
  for (const z of text) { a = Math.imul(a, 33) ^ z.charCodeAt(0); b = Math.imul(b, 31) ^ z.charCodeAt(0); }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
const fingerabdruck = async daten => [...new Uint8Array(await crypto.subtle.digest("SHA-256", daten))].slice(0, 8).map(b => b.toString(16).padStart(2, "0")).join("");

// ---------- Zeiger ----------

const zeigerLager = () => caches.open("wortotter");
const geltende = async () => (await (await zeigerLager()).match(adresse("zeiger")))?.json() ?? null; // { lager, dateien }
const zeigen = async fassung => (await zeigerLager()).put(adresse("zeiger"), new Response(JSON.stringify(fassung)));

// ---------- Lager ----------

// Holt eine Datei, möglichst aus einem anderen Lager. Passt sie nicht zum Fingerabdruck, schlägt alles fehl:
// Dann ist GitHub gerade erst beim Veröffentlichen, und es klappt beim nächsten Mal.
async function holen(name, abdruck, andere = []) {
  for (const lager of andere) {
    const da = await lager.match(adresse(name));
    if (da && await fingerabdruck(await da.clone().arrayBuffer()) === abdruck) return da;
  }
  const antwort = await fetch(`${adresse(name)}?v=${abdruck}`, { cache: "no-cache" });
  if (!antwort.ok) throw new Error(`${name}: ${antwort.status}`);
  const daten = await antwort.arrayBuffer();
  if (await fingerabdruck(daten) !== abdruck) throw new Error(`${name} gehört zu einer anderen Fassung`);
  return new Response(daten, { headers: { "Content-Type": antwort.headers.get("Content-Type") ?? "application/octet-stream" } });
}

const alleLager = async () => (await caches.keys()).filter(n => n.startsWith(VORSATZ));

// Ergänzt, was im Lager fehlt. Danach ist die Fassung vollständig, sonst gibt es einen Fehler.
async function fuellen({ lager: n, dateien }) {
  const lager = await caches.open(n), da = new Set((await lager.keys()).map(a => a.url));
  const fehlt = Object.keys(dateien).filter(name => !da.has(adresse(name)));
  if (!fehlt.length) return;
  const andere = await Promise.all((await alleLager()).filter(a => a !== n).map(a => caches.open(a)));
  // Ein paar gleichzeitig, damit schlechtes Netz nicht an siebzig Leitungen auf einmal scheitert
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let name; (name = fehlt.pop()) !== undefined;) await lager.put(adresse(name), await holen(name, dateien[name], andere));
  }));
}

// Löscht, was vor der geltenden Fassung kam. Spätere Lager bleiben: Dort lädt vielleicht gerade die nächste.
async function aufraeumen(gilt) {
  const lager = await alleLager();
  await Promise.all(lager.slice(0, Math.max(0, lager.indexOf(gilt.lager))).map(n => caches.delete(n)));
}

// ---------- Ablauf ----------

self.addEventListener("install", e => e.waitUntil((async () => {
  await fuellen(EIGENE);
  if (!await geltende()) await zeigen(EIGENE);
})()));

// Hierher kommt es erst, wenn keine Seite mehr offen ist. Dann darf diese Fassung sofort gelten.
self.addEventListener("activate", e => e.waitUntil((async () => {
  await zeigen(EIGENE);
  await aufraeumen(EIGENE);
  // Beim allerersten Mal gleich übernehmen: Wer danach ohne Neuladen in den Zug steigt, hat trotzdem alles.
  await self.clients.claim();
})()));

const AUFTRAEGE = {
  // true: Ab jetzt gilt diese Fassung, die Seite soll neu laden. false: Sie gilt schon.
  async wechseln() {
    if ((await geltende())?.lager === EIGENE.lager) return false;
    await fuellen(EIGENE);
    await zeigen(EIGENE);
    return true; // Kein skipWaiting(): Der alte Dienst liefert ab jetzt diese Fassung, und getauscht wird, wenn keine Seite mehr offen ist.
  },
  // true: Alle Dateien der geltenden Fassung liegen im Gerät.
  async bereit() {
    const gilt = await geltende() ?? EIGENE;
    await fuellen(gilt);
    await aufraeumen(gilt);
    return true;
  }
};
self.addEventListener("message", e => {
  if (Object.hasOwn(AUFTRAEGE, e.data)) e.waitUntil(AUFTRAEGE[e.data]().catch(() => false).then(antwort => e.ports[0].postMessage(antwort)));
});

self.addEventListener("fetch", e => {
  const { request: anfrage } = e, url = new URL(anfrage.url);
  if (anfrage.method !== "GET" || !url.href.startsWith(wurzel)) return;
  e.respondWith(antworten(anfrage, decodeURIComponent((url.origin + url.pathname).slice(wurzel.length)) || "index.html"));
});
async function antworten(anfrage, name) {
  const gilt = await geltende().catch(() => null);
  if (!gilt || !Object.hasOwn(gilt.dateien, name)) return fetch(anfrage); // zum Beispiel tests.html
  const da = await (await caches.open(gilt.lager)).match(adresse(name));
  return da ?? holen(name, gilt.dateien[name]).catch(() => fetch(anfrage));
}
