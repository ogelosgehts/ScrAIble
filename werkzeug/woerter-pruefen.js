// Prüft alle Wörter aus Übungen und Rätseln: Gelten sie, und stimmt die Bedeutung? Nach neuen Wörtern oder Bedeutungen, vor dem Push:
//   node werkzeug/woerter-pruefen.js                    prüft alles, was noch nicht im Prüfbuch steht
//   node werkzeug/woerter-pruefen.js --stimmt FAN WUST  diese Bedeutungen sind von Hand verglichen und richtig
// Ob ein Wort gilt, sagt der Turnier-Checker von Scrabble Deutschland. Er kennt Wörter bis neun Buchstaben.
// Beugungen wie „er-Form von kuren“ vergleicht das Programm selbst mit dem Wiktionary. Alles andere stellt es nebeneinander,
// denn ob eine Erklärung den Sinn trifft, muss jemand lesen. Das Ergebnis steht in werkzeug/geprueft.js, tests.js verlangt es.
// Hinter einem Proxy: NODE_USE_ENV_PROXY=1 davor.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { entpacken } from "../zuggenerator.js";
import { GEPRUEFT } from "./geprueft.js";
import { woerterDerApp, falscheDerApp, bedeutungenDerApp, abdruck, buchLesen, buchText, klingtNachName } from "./woerter.js";

const CHECKER = "https://scrabble-info.de/scripts/checker29/checker9.php", LAENGSTES = 9;
const WIKTIONARY = "https://de.wiktionary.org/w/api.php";
const KENNUNG = { "User-Agent": "wortpruefung/1.0" };

const graph = await entpacken(fs.readFileSync(new URL("../daten/woerter.bin", import.meta.url)));
const orte = woerterDerApp(graph), falsche = falscheDerApp(), sinne = bedeutungenDerApp();
const buch = new Map([...buchLesen(GEPRUEFT)].filter(([w]) => orte.has(w) || falsche.includes(w)));
const eintrag = w => { if (!buch.has(w)) buch.set(w, { gilt: "?", sinn: "" }); return buch.get(w); };
const speichern = () => fs.writeFileSync(new URL("geprueft.js", import.meta.url),
  `// Prüfbuch, geschrieben von werkzeug/woerter-pruefen.js. Bitte nicht von Hand ändern.\nexport const GEPRUEFT = \`\n${buchText(buch)}\n\`;\n`);

const warten = sekunden => new Promise(weiter => setTimeout(weiter, sekunden * 1000));

async function holen(adresse, angaben, versuche = 5) {
  const antwort = await fetch(adresse, { ...angaben, headers: KENNUNG, signal: AbortSignal.timeout(20000) });
  if (antwort.status === 429 && versuche > 1) { // zu schnell gefragt
    await warten(Math.min(Number(antwort.headers.get("retry-after")) || 5, 30));
    return holen(adresse, angaben, versuche - 1);
  }
  if (!antwort.ok) throw new Error(`${new URL(adresse).host} antwortet mit ${antwort.status}`);
  return antwort;
}

// Höchstens vier Anfragen zugleich, der Checker gehört einem Verein.
async function nebeneinander(liste, tun) {
  const rest = [...liste];
  await Promise.all(Array.from({ length: 4 }, async () => { while (rest.length) await tun(rest.shift()); }));
}

// ---------- Gilt es? ----------

async function nachsehen(wort) {
  const seite = await (await holen(CHECKER, { method: "POST", body: new URLSearchParams({ Testwort: wort }) })).text();
  const gilt = seite.includes('class="no-valid"') ? "nein" : seite.includes('class="valid"') ? "ja" : null;
  if (!gilt) throw new Error(`Der Turnier-Checker antwortet anders als erwartet (${wort})`);
  eintrag(wort).gilt = gilt;
}

// ---------- Stimmt die Bedeutung? ----------

// Titel → deutscher Abschnitt oder null. Einen Tag lang gemerkt, weil man nach einer Korrektur meist gleich noch einmal prüft.
const ZWISCHENLAGER = path.join(os.tmpdir(), "wortotter-wiktionary.json");
const frisch = fs.existsSync(ZWISCHENLAGER) && Date.now() - fs.statSync(ZWISCHENLAGER).mtimeMs < 864e5;
const seiten = new Map(frisch ? JSON.parse(fs.readFileSync(ZWISCHENLAGER, "utf8")) : []);
async function wiktionary(titel) {
  const offen = [...new Set(titel)].filter(t => !seiten.has(t));
  for (let i = 0; i < offen.length; i += 50) {
    const teil = offen.slice(i, i + 50);
    const frage = new URLSearchParams({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", format: "json", formatversion: "2", titles: teil.join("|") });
    const { query } = await (await holen(`${WIKTIONARY}?${frage}`)).json();
    for (const t of teil) seiten.set(t, null);
    for (const p of query.pages) {
      const text = p.revisions?.[0].slots.main.content ?? "";
      seiten.set(p.title, text.split(/^(?=== )/m).filter(t => t.startsWith("== ") && /Sprache\|(Deutsch|Umschrift)\}/.test(t)).join("\n") || null);
    }
    fs.writeFileSync(ZWISCHENLAGER, JSON.stringify([...seiten]));
    if (i + 50 < offen.length) await warten(1);
  }
}

// So kann ein Wort im Wiktionary heißen: klein, groß, mit ß
const schreibungen = wort => {
  const klein = wort.toLowerCase();
  return [klein, klein.replace("ss", "ß")].flatMap(w => [w, w[0].toUpperCase() + w.slice(1)]).filter((w, i, alle) => alle.indexOf(w) === i);
};
const lesbar = text => text.replace(/<ref[^>]*>.*?<\/ref>|<[^>]+>/g, "").replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
  .replace(/\{\{K\|([^}]*)\}\}/g, (_, k) => `(${k.split("|").filter(t => !t.includes("=")).join(", ")})`).replace(/\{\{([^}|]*)[^}]*\}\}/g, "$1").replace(/'{2,}/g, "").trim();
const abschnitt = (seite, name) => [...seite.matchAll(new RegExp(`\\{\\{${name}\\}\\}[^\\n]*\\n((?:[:*].*\\n?)+)`, "g"))].flatMap(t => t[1].trim().split("\n"));

// Was in unserer Erklärung steht → was dann im Wiktionary stehen muss
const FORMEN = [
  [/\ber-Form/, /3\. Person Singular/], [/\bdu-Form/, /2\. Person Singular/], [/\bihr-Form|: ihr /, /2\. Person Plural/], [/\bich-Form/, /1\. Person Singular/],
  [/Befehlsform/, /Imperativ/], [/Möglichkeitsform/, /Konjunktiv/], [/Vergangenheit/, /Präteritum|Imperfekt|Partizip Perfekt|Partizip II/],
  [/Mehrzahl/, /Plural/], [/dritter Fall|im dritten Fall/, /Dativ/], [/im zweiten Fall/, /Genitiv/], [/Steigerung/, /Komparativ|Superlativ/]
];

// Leer, wenn das Wiktionary dieselbe Grundform und dieselbe Form nennt. Sonst, was nicht passt.
function beugungPruefen(wort, [sinn, stichwort]) {
  const texte = schreibungen(wort).map(t => seiten.get(t)).filter(Boolean), grund = stichwort.toLowerCase();
  const bloecke = texte.flatMap(t => t.split(/^(?==== )/m)).filter(t => [...t.matchAll(/Grundformverweis[^|}]*\|([^}]*)/g)].some(v => v[1].split("|").some(z => z.split("#")[0].toLowerCase() === grund)));
  const lemma = schreibungen(stichwort.toUpperCase()).map(t => seiten.get(t)).filter(Boolean).join("\n");
  // Gebeugte Adjektive haben dort oft keine eigene Seite, sind aber immer gleich gebaut.
  if (/^gebeugte Form/.test(sinn) && /Wortart\|Adjektiv/.test(lemma) && new RegExp(`^${grund.replace(/e$/, "")}e[nmrs]?$`).test(wort.toLowerCase())) return "";
  // Zeilen aus der Tabelle beim Grundwort, etwa „Präsens_er, sie, es=kurt“
  const tabelle = [...lemma.matchAll(/^\|([^=\n]+)=([^\n]*)$/gm)].filter(t => schreibungen(wort).includes(lesbar(t[2]).replace("!", ""))).map(t => t[1]
    .replace(/Präsens_er.*/, "3. Person Singular").replace("Präsens_du", "2. Person Singular").replace("Präsens_ich", "1. Person Singular").replace("_ich", ""));
  const angaben = [...bloecke.flatMap(t => abschnitt(t, "Grammatische Merkmale")).map(lesbar), ...tabelle];
  if (!angaben.length) return `keine Beugung von „${stichwort}“ gefunden`;
  const fehlt = FORMEN.filter(([unser, dort]) => unser.test(sinn) && !angaben.some(a => dort.test(a)));
  return fehlt.length ? `dort steht: ${[...new Set(angaben)].join("; ")}` : "";
}

const erklaerungen = wort => schreibungen(wort).flatMap(t => {
  const seite = seiten.get(t);
  if (!seite) return [];
  const zeilen = [...abschnitt(seite, "Bedeutungen"), ...abschnitt(seite, "Grammatische Merkmale")].map(z => lesbar(z.replace(/^[:*]+/, ""))).filter(Boolean);
  return zeilen.length ? [`${t}: ${zeilen.slice(0, 5).map(z => z.slice(0, 130)).join(" / ")}`] : [];
});

// ---------- Ablauf ----------

const [schalter, ...genannt] = process.argv.slice(2);
if (schalter && schalter !== "--stimmt") { console.error("node werkzeug/woerter-pruefen.js [--stimmt WORT …]"); process.exit(1); }
const unbekannt = genannt.filter(w => !sinne.has(w) && !(w.length > LAENGSTES && orte.has(w)));
if (unbekannt.length) { console.error(`Ohne Bedeutung in der App: ${unbekannt.join(", ")}`); process.exit(1); }
for (const w of genannt) {
  if (sinne.has(w)) eintrag(w).sinn = abdruck(sinne.get(w));
  if (w.length > LAENGSTES) eintrag(w).gilt = "ja"; // zu lang für den Checker, von Hand nachgesehen
}

const neu = [...orte.keys(), ...falsche].filter(w => !/^(ja|nein)$/.test(buch.get(w)?.gilt));
try { await nebeneinander(neu.filter(w => w.length <= LAENGSTES), nachsehen); } finally { speichern(); }

const zuPruefen = [...sinne].filter(([w, sinn]) => buch.get(w)?.sinn !== abdruck(sinn));
await wiktionary(zuPruefen.flatMap(([w, [, stichwort]]) => [...schreibungen(w), ...schreibungen(stichwort.toUpperCase())]));
const lesen = [];
let vonSelbst = 0;
for (const [w, sinn] of zuPruefen) {
  const gebeugt = sinn[1] !== w, einwand = gebeugt ? beugungPruefen(w, sinn) : "";
  // Nur die reine Beugung ist damit bewiesen. Steht mehr da, liest es jemand.
  if (gebeugt && !einwand && /^[^:.]+ von \S+$/.test(sinn[0])) { eintrag(w).sinn = abdruck(sinn); vonSelbst++; }
  else lesen.push({ w, sinn, einwand });
}
speichern();

const ungueltig = [...orte].filter(([w]) => buch.get(w)?.gilt === "nein"), dochGueltig = falsche.filter(w => buch.get(w).gilt === "ja");
const zuLang = [...orte].filter(([w]) => buch.get(w)?.gilt === "?" || !buch.has(w));
const namen = [...sinne].filter(([, [sinn]]) => klingtNachName(sinn));
console.log(`${orte.size} Wörter, ${neu.length} davon neu nachgesehen. ${vonSelbst} Beugungen stimmen mit dem Wiktionary überein.`);
for (const [w, wo] of ungueltig) console.log(`UNGÜLTIG  ${w} (${wo})`);
for (const w of dochGueltig) console.log(`GILT DOCH  ${w} steht in den Übungen als falsch`);
for (const [w, wo] of zuLang) console.log(`ZU LANG  ${w} (${wo}): bitte im Duden nachsehen, dann --stimmt ${w}`);
for (const [w, [sinn]] of namen) console.log(`NAME  ${w}: ${sinn}`);
if (lesen.length) console.log(`\n${lesen.length} Bedeutungen bitte vergleichen:`);
for (const { w, sinn, einwand } of lesen) {
  console.log(`\n${w}\n  wir: ${sinn[0]}${sinn[1] === w ? "" : ` (${sinn[1]})`}${einwand ? `\n  !!   ${einwand}` : ""}`);
  for (const zeile of erklaerungen(w).length ? erklaerungen(w) : ["(nichts gefunden, bitte im Duden nachsehen)"]) console.log(`  dort ${zeile}`);
}
if (lesen.length) console.log(`\nStimmt eine Bedeutung: node werkzeug/woerter-pruefen.js --stimmt ${lesen.slice(0, 3).map(l => l.w).join(" ")} …\nSonst erst in daten/ ändern.`);
if (ungueltig.length || dochGueltig.length || zuLang.length || namen.length || lesen.length) process.exitCode = 1;
