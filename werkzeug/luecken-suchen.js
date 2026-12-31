// Fehlt unserer Wortliste ein gültiges Wort, das ein Rätsel besser löst als wir? Bei jedem neuen Rätsel, vor dem Push:
//   node werkzeug/luecken-suchen.js                         prüft alle Rätsel, die noch nicht im Lückenbuch stehen
//   node werkzeug/luecken-suchen.js treffer.jsonl           prüft Rohmaterial aus zuege-suchen.js, bevor jemand daraus wählt
//   node werkzeug/luecken-suchen.js --alle                  prüft alles neu, etwa einmal im Jahr oder wenn ein neuer Duden erscheint
//   node werkzeug/luecken-suchen.js --gilt-nicht WORT …     diese langen Wörter stehen nicht im Duden, von Hand nachgesehen
// Es sammelt Wörter, die fehlen könnten (siehe luecken.js), und legt sie probeweise mit. Kommt ein Zug der Lösung nahe, schlägt es
// seine fehlenden Wörter im Turnier-Checker nach. Er kennt Wörter bis neun Buchstaben, längere schlägt jemand im Duden nach.
// Das Ergebnis steht in werkzeug/lueckenbuch.js, tests.js verlangt es. Hinter einem Proxy: NODE_USE_ENV_PROXY=1 davor.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { alleWoerter, entpacken } from "../zuggenerator.js";
import { AUFGABEN } from "../daten/aufgaben.js";
import { NAMEN, WEG } from "../daten/ausnahmen.js";
import { graphBauen } from "./graph-bauen.js";
import { giltImTurnier, holen, nebeneinander, LAENGSTES } from "./checker.js";
import { vermutungen, gefahren, ueberholt, stellungsAbdruck, lueckenLesen } from "./luecken.js";
import { GILT_NICHT, OHNE_LUECKE } from "./lueckenbuch.js";

const TITEL = "https://dumps.wikimedia.org/dewiktionary/latest/dewiktionary-latest-all-titles-in-ns0.gz"; // erscheint jeden Monat neu

const [was, ...genannt] = process.argv.slice(2), alle = was === "--alle", nein = was === "--gilt-nicht";
if (was?.startsWith("-") && !alle && !(nein && genannt.length)) {
  console.error("node werkzeug/luecken-suchen.js [treffer.jsonl | --alle | --gilt-nicht WORT …]");
  process.exit(1);
}

// ---------- Buch ----------

const giltNicht = new Set(alle ? [] : GILT_NICHT.trim().split(/\s+/).filter(Boolean)), buch = alle ? new Map() : lueckenLesen(OHNE_LUECKE);
function speichern() {
  const zeilen = [""];
  for (const w of [...giltNicht].sort()) if (zeilen.at(-1).length + w.length > 118) zeilen.push(w); else zeilen[zeilen.length - 1] += `${zeilen.at(-1) && " "}${w}`;
  const raetsel = AUFGABEN.map(m => [stellungsAbdruck(m), m.nr]).filter(([a]) => buch.has(a)).map(([a, nr]) => `${a} ${buch.get(a)} Rätsel ${nr}`);
  fs.writeFileSync(new URL("lueckenbuch.js", import.meta.url), `// Lückenbuch, geschrieben von werkzeug/luecken-suchen.js. Bitte nicht von Hand ändern.

// Nachgeschlagen und ungültig. Diese Wörter fragt das Werkzeug nicht noch einmal.
export const GILT_NICHT = \`\n${zeilen.join("\n")}\n\`;

// Bei diesen Rätseln fehlt unserer Liste kein Wort, das der Lösung nahe kommt: Abdruck der Stellung, geprüft am
export const OHNE_LUECKE = \`\n${raetsel.join("\n")}\n\`;\n`);
}
if (nein) {
  const kurz = genannt.filter(w => !/^[A-ZÄÖÜ]+$/.test(w) || w.length <= LAENGSTES);
  if (kurz.length) { console.error(`Bitte nur Wörter ab ${LAENGSTES + 1} Buchstaben in Großbuchstaben, kürzere schlägt das Werkzeug selbst nach: ${kurz.join(", ")}`); process.exit(1); }
  for (const w of genannt) giltNicht.add(w);
}

// ---------- Suchen ----------

const datei = was && !alle && !nein ? was : null;
const stellungen = datei ? fs.readFileSync(datei, "utf8").trim().split("\n").filter(Boolean).map((z, i) => ({ ...JSON.parse(z), name: `Zeile ${i + 1}` }))
  : AUFGABEN.filter(m => !buch.has(stellungsAbdruck(m))).map(m => ({ ...m, name: `Rätsel ${m.nr}` }));
if (!stellungen.length) {
  speichern();
  console.log(`Alle ${AUFGABEN.length} Rätsel sind geprüft, das älteste am ${[...buch.values()].sort()[0]}.`);
  process.exit();
}

async function titelHolen() {
  const lager = path.join(os.tmpdir(), "wortotter-titel.gz");
  if (!fs.existsSync(lager) || Date.now() - fs.statSync(lager).mtimeMs > 7 * 864e5) fs.writeFileSync(lager, Buffer.from(await (await holen(TITEL)).arrayBuffer()));
  return zlib.gunzipSync(fs.readFileSync(lager)).toString().split("\n");
}

const graph = await entpacken(fs.readFileSync(new URL("../daten/woerter.bin", import.meta.url))), da = new Set(alleWoerter(graph));
const neu = vermutungen(da, await titelHolen(), new Set([...WEG, ...NAMEN, ...giltNicht]));
const groesser = graphBauen(new Set([...da, ...neu])), funde = stellungen.map(m => ({ m, zuege: gefahren(m, groesser, w => !da.has(w)) }));

// Ein Zug zählt nur, wenn alle seine Wörter gelten.
const gilt = new Map(), fraglich = [...new Set(funde.flatMap(f => f.zuege.flatMap(z => z.fehlen)))];
console.log(`${stellungen.length} Stellungen, ${neu.size} Wörter könnten fehlen, ${fraglich.length} davon kämen einer Lösung nahe.`);
try {
  await nebeneinander(fraglich.filter(w => w.length <= LAENGSTES), async w => { gilt.set(w, await giltImTurnier(w)); });
} finally {
  for (const [w, antwort] of gilt) if (antwort === "nein") giltNicht.add(w);
  speichern();
}

// ---------- Ergebnis ----------

const heute = new Date().toISOString().slice(0, 10), fehlt = new Set(), nachsehen = new Set();
let sauber = 0;
for (const { m, zuege } of funde) {
  const bleiben = zuege.filter(z => z.fehlen.every(w => gilt.get(w) !== "nein")), alt = ueberholt(m, graph), gesagt = new Set();
  for (const z of bleiben) {
    for (const w of z.fehlen) (gilt.get(w) === "ja" ? fehlt : nachsehen).add(w);
    const wer = z.fehlen.join(", ");
    if (!gesagt.has(wer)) console.log(`${m.name}: ${wer} fehlt${z.fehlen.every(w => gilt.get(w) === "ja") ? "" : " vielleicht"}, ${z.wort.toUpperCase()} bringt ${z.punkte}, unsere Lösung ${m.wort} ${m.p}`);
    gesagt.add(wer);
  }
  if (alt) console.log(`${m.name}: überholt, ${alt}`);
  if (bleiben.length || alt) continue;
  sauber++;
  buch.set(stellungsAbdruck(m), heute);
}
speichern();
console.log(`${sauber} von ${stellungen.length} ohne Lücke.`);
if (nachsehen.size) console.log(`\nBitte im Duden nachsehen:\n${[...nachsehen].map(w => `  ${w}  https://www.duden.de/suchen/dudenonline/${encodeURIComponent(w.toLowerCase())}`).join("\n")}
Steht ein Wort nicht drin: node werkzeug/luecken-suchen.js --gilt-nicht ${[...nachsehen][0]} …`);
if (fehlt.size || nachsehen.size) console.log(`\nWas gilt, gehört bei DAZU in daten/ausnahmen.js${fehlt.size ? `: ${[...fehlt].join(" ")}` : ""}
Dann node werkzeug/graph-bauen.js und node werkzeug/zuege-suchen.js nachrechnen, die Rätsel berichtigen und hier noch einmal prüfen.`);
if (sauber < stellungen.length) process.exitCode = 1;
