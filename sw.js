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
  "abgleich.js": "f7e55037e15b24b4",
  "app.js": "295eccbd1e855da5",
  "aufgabe.js": "cc0e1ca4fc04aa49",
  "baenkchen.js": "98a66764ac2499b8",
  "beutel.js": "095c19f3e539e97e",
  "bilder/birke.webp": "54f1e9e086c6e9aa",
  "bilder/graphit.webp": "aaed15797c2b534f",
  "bilder/leinen.webp": "8f20533977060c91",
  "bilder/nachlese/klebeband.webp": "1ef9a1e2a9b1558a",
  "bilder/nachlese/muschel-klein.webp": "ad058d9b68a6de1b",
  "bilder/nachlese/pfote.webp": "89cd38e986b9edd6",
  "bilder/nachlese/schraffur.webp": "8b396a6153f7da0e",
  "bilder/nachlese/spaene.webp": "ce68cb24098e6813",
  "bilder/nachlese/stift-blau.webp": "30bcd43593409fd2",
  "bilder/nachlese/stift-grau.webp": "2f047aa633452b48",
  "bilder/nachlese/stift-gruen.webp": "d78d55e24fd43297",
  "bilder/nachlese/stift-rot.webp": "3f2e287b549b6c57",
  "bilder/nuss.webp": "1d4d716f7c14d995",
  "bilder/otter/astronaut.webp": "6f98bf62b28396ec",
  "bilder/otter/beutel.webp": "74ba0c65263dc1a1",
  "bilder/otter/buero.webp": "1d9b5c5a65a6a4b6",
  "bilder/otter/denker.webp": "1dfe58e2eebd14ca",
  "bilder/otter/detektiv.webp": "3f0695001f7c29c0",
  "bilder/otter/drama.webp": "249608e31531b966",
  "bilder/otter/erklaert-abend.webp": "a857e7f1e5cd7f1d",
  "bilder/otter/erklaert-tag.webp": "2ec07595336ab9b9",
  "bilder/otter/erklaert.webp": "efc9e2b4f0e881a0",
  "bilder/otter/flasche.webp": "a1b7b4736db265db",
  "bilder/otter/friert.webp": "31dfd929ff2f024d",
  "bilder/otter/gaertner.webp": "34f8d45f4c6dac5b",
  "bilder/otter/gespenst.webp": "497cb884bacfb5b3",
  "bilder/otter/gruebelt.webp": "139f3188d10304fd",
  "bilder/otter/heft.webp": "91c111b9f257daaf",
  "bilder/otter/jubelt.webp": "2bc6a64269f148dc",
  "bilder/otter/kaffee.webp": "8ae7b838482c2f8b",
  "bilder/otter/kichert.webp": "5a36911145ab83ba",
  "bilder/otter/klatscht.webp": "c73ae3b665d2f9bd",
  "bilder/otter/koch.webp": "d874e5bb4565d2f9",
  "bilder/otter/koenig.webp": "733ec290ee228f37",
  "bilder/otter/kopfstand.webp": "7954d51fa65f3998",
  "bilder/otter/laptop.webp": "78f2d4968f906f50",
  "bilder/otter/lupe.webp": "5f47dc4c861e0161",
  "bilder/otter/muschel.webp": "cab9a7a35e3eaff2",
  "bilder/otter/paar.webp": "4855d3d6105d5991",
  "bilder/otter/pirat.webp": "598764de979c79b7",
  "bilder/otter/regen.webp": "73d54c6d5f68b052",
  "bilder/otter/reich.webp": "9e8a7436b13325a4",
  "bilder/otter/reicht.webp": "e0d4160ddc74bc03",
  "bilder/otter/roboter.webp": "9593bf95340dc62c",
  "bilder/otter/rocker.webp": "5fe8fc2c2bd9dbdf",
  "bilder/otter/schlaeft.webp": "8b724bb316fb1dd7",
  "bilder/otter/schreck.webp": "2b0abb9ee33d109f",
  "bilder/otter/schwips.webp": "b60a81e2e41c3df4",
  "bilder/otter/sinnt-abend.webp": "7ff9d1abc13319c7",
  "bilder/otter/sinnt-tag.webp": "e63ca67b69faa392",
  "bilder/otter/sinnt.webp": "212cb6952133cbd3",
  "bilder/otter/spieler1-abend.webp": "632e55a22b9dd102",
  "bilder/otter/spieler1-tag.webp": "db3e74d83acae133",
  "bilder/otter/spieler2-abend.webp": "96f863cfc54387c8",
  "bilder/otter/spieler2-tag.webp": "80736f13b18de0d9",
  "bilder/otter/spieler3-abend.webp": "88a409ffd9d4b1f5",
  "bilder/otter/spieler3-tag.webp": "0666d0e7f071028c",
  "bilder/otter/spieler4-abend.webp": "1274085fb7f97280",
  "bilder/otter/spieler4-tag.webp": "cacde2e8ddc01a62",
  "bilder/otter/spieler5-abend.webp": "3914b0aae2f77aec",
  "bilder/otter/spieler5-tag.webp": "f4dc96e8d2bf56a6",
  "bilder/otter/spieler6-abend.webp": "aff42b3ff5428a70",
  "bilder/otter/spieler6-tag.webp": "09cfe730d34ffc7a",
  "bilder/otter/sport.webp": "fe31acb3f014f385",
  "bilder/otter/staunt.webp": "254a99f6332ffd0a",
  "bilder/otter/stein.webp": "d11366b32a6d2c38",
  "bilder/otter/stift.webp": "6ea182c9e82f4952",
  "bilder/otter/stupst.webp": "b4257d9b5ee98016",
  "bilder/otter/tang-abend.webp": "80455410436cc057",
  "bilder/otter/tang.webp": "8d574b8316237244",
  "bilder/otter/tanzt.webp": "2e2b0d54b0b1ff66",
  "bilder/otter/urlaub.webp": "d9250e02a4be62db",
  "bilder/otter/verliebt.webp": "298b7cda294441ab",
  "bilder/otter/welle-hinten.webp": "c7aacad13a87566f",
  "bilder/otter/welle.webp": "fd241fbf5d48bc80",
  "bilder/otter/winkt.webp": "c9b505f88c529260",
  "bilder/otter/zauberer.webp": "45a6ac3058ede21d",
  "bilder/otter/zeigt.webp": "a7da16ba7d4201eb",
  "bilder/papier.webp": "510d4291e53b684a",
  "bilder/pappe.webp": "4b57a5a791885110",
  "bilder/stein.webp": "228cdf712e3d4828",
  "bilder/tisch.webp": "b14a664b06a4ab0d",
  "brett.js": "f0ebc64eef39295e",
  "brettbild.js": "11882d9b7bbd4ee3",
  "briefkasten.js": "a46188cfe1635ac5",
  "buchstaben.js": "c8bb5f7cc73c068d",
  "buehne.js": "2b9ce10b1f954f63",
  "daten/aufgaben.js": "b83d582ca0f91bfc",
  "daten/ausnahmen.js": "98a2471a6104d804",
  "daten/bedeutungen.js": "c6f64787b1073a4d",
  "daten/bekannt.bin": "93f8108674222651",
  "daten/dreier.js": "b6b8767c712dffb6",
  "daten/fakten.js": "01820cac01cdeec8",
  "daten/lieblinge.js": "c4ed16059a4d8c7e",
  "daten/witze.js": "e99ed12188539945",
  "daten/woerter.bin": "cf7d05ce758188b1",
  "daten/zweier.js": "977d24ee1891aa4e",
  "datenschutz.js": "2f878536f2365d5e",
  "ecke.js": "19e311865e8ccdb0",
  "eingabe.js": "d258c7737a9411f0",
  "entwurf.js": "3415a273c9aaa365",
  "fassung.js": "3d4ae2da2c60a17b",
  "garderobe.js": "a0e94c8987c0a6d8",
  "hand.css": "4bb5bd8a9abef854",
  "handpartie.js": "ab76ba68730dc30b",
  "hilfen.js": "d73c673b442e2fd3",
  "icons/apple-touch-icon.png": "806bd31e668c6af3",
  "icons/icon-192.png": "b80d2bfbc717b93f",
  "icons/icon-512.png": "4e17ca86ca807c18",
  "icons/icon-maskable-512.png": "56fd595d4c2249a9",
  "index.html": "9546add2a6b829ef",
  "klaenge/klaenge.mp3": "9a0b1c3da720fced",
  "klaenge/liste.js": "bb40d1a521ffe4a7",
  "kleinbrett.js": "08c1df21c3507b35",
  "kurz.js": "e477fd0ff04eb331",
  "kurzaufgaben.js": "dfe716bab5b6c5d7",
  "lage.js": "a6198aa106619acc",
  "lib/LICENSE-caveat.txt": "1f9d81d094273d82",
  "lib/LICENSE-jsqr.txt": "c6596eb7be8581c1",
  "lib/LICENSE-peerjs.txt": "aa173f9352be170e",
  "lib/LICENSE-qrcode-generator.txt": "deb402a5231a5c42",
  "lib/caveat-700.woff2": "436d53c57838569e",
  "lib/jsqr-1.4.0.js": "bc40c8a15196236b",
  "lib/peerjs-1.5.5.min.js": "7604d8c31bec4f13",
  "lib/qrcode-generator-2.0.4.js": "79ec86f82856005b",
  "manifest.webmanifest": "5b33749e75436dbd",
  "nachlese.css": "b681e8981af0c913",
  "nachlese.js": "240f50c354dce915",
  "nachlesekurve.js": "e69a88a948c5295d",
  "nachleseschluss.js": "d83ef8b440c6cb4f",
  "nachleseteile.js": "5816e0e5a3bf662c",
  "nachlesezug.js": "e979c21b4dc944bb",
  "nebenraum.js": "59378e9be3e93f8c",
  "neigung.js": "c0901ce62376a919",
  "neuigkeiten.js": "98395a89b8bd0ed3",
  "offline.js": "38a552939ee67a82",
  "offlinebank.js": "e73b64e1240d3aea",
  "otterbot.js": "3720b8d4095581b9",
  "packen.js": "bf261e9ec26f6d71",
  "partie.js": "37807f924a03e0a3",
  "physik.js": "7a2e51ad9e440e70",
  "plausch.js": "fbd72b3fb1a89a2b",
  "pokeotter.js": "28881673a661be12",
  "post.js": "442ff9bac840f8ed",
  "punkteblatt.js": "68bd29e2b1ca61f4",
  "qrbild.js": "c4ae6bbbd85713dd",
  "rechnen.js": "a9b35a4ff92220f6",
  "regeln.js": "3c4e072b85dabeac",
  "rufe.js": "46760ddbb789e548",
  "runde.js": "d6e5234557b724c3",
  "rundenbild.js": "67ed2794f10f1bcc",
  "rundenlese.js": "27c514d2daa7c1b4",
  "scanner.js": "146823db169077be",
  "schieben.js": "b75f3bc4b9397785",
  "spielhilfe.js": "895a306e4ad79f00",
  "start.js": "8d24f2f71139e476",
  "stil.css": "d951f21f490f4c53",
  "teams.js": "3153d4450feb35df",
  "teamseiten.js": "5cbcf4fee05aab7d",
  "teilbild.js": "de3ea12d5d0d6f98",
  "teuer.js": "20fec93ebcae745b",
  "tipps.js": "4e5036804119f47a",
  "tisch.js": "b791c632a1e43ae6",
  "tischphysik.js": "c57574f04fc1dadc",
  "ton.js": "b7ad99f6aac8bb22",
  "tribuene.js": "e4b73e007bd6fe26",
  "ueben.css": "4d25d1ed3c55da05",
  "ueben.js": "2bc3dd55b7251b4f",
  "ueber.js": "d2a41f496bc65d63",
  "uebstand.js": "938c2c16b9782543",
  "uebteile.js": "b8f74051e989978a",
  "umweg.js": "b79ef9f865b627eb",
  "verbindung.js": "420590356c6998ca",
  "verlauf.js": "807a70e5bd56ab5c",
  "wege.js": "50246d543b497556",
  "woerterbuch-helfer.js": "efdbecbe37145420",
  "woerterbuch.js": "dcd720b2fa289757",
  "wortschatz.js": "3733e81c6fca4499",
  "zettel.js": "19ed060ae786e59c",
  "zug.js": "96ccd99f4b203dd0",
  "zuggenerator.js": "2531defb543007c6",
  "zurecht.js": "b9700651ae2cc0f1",
  "zurufe.js": "8b454ca59edbe9a3",
  "zuschauer.js": "41a694f00e84d743"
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
