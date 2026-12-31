// Welche Wörter zeigt die App in Übungen und Rätseln, und was sagt sie dazu? Reine Funktionen, für tests.js und werkzeug/woerter-pruefen.js.
// Neue Rätsel, Übungen oder Wortlisten gehören hier in woerterDerApp(). Dann prüft der Test sie von selbst mit.

import { AUFGABEN } from "../daten/aufgaben.js";
import { BEDEUTUNGEN } from "../daten/bedeutungen.js";
import { ZWEIER, FALSCHE, GRUPPEN } from "../daten/zweier.js";
import { DREIER, FALSCHE_DREIER } from "../daten/dreier.js";
import { LIEBLINGE } from "../daten/lieblinge.js";
import { WITZE } from "../daten/witze.js";
import { FAKTEN } from "../daten/fakten.js";
import { WOERTER } from "../kurzaufgaben.js";
import { brettVon, woerterDurch, pruefen, urteil } from "../aufgabe.js";
import { zugliste } from "../zuggenerator.js";

// Jede Datei in daten/, die Wörter enthält. Kommt eine dazu, meldet sich tests.js, bis sie hier steht und unten mitgeprüft wird.
export const WORTDATEIEN = ["aufgaben.js", "ausnahmen.js", "bedeutungen.js", "bekannt.bin", "dreier.js", "fakten.js", "lieblinge.js", "witze.js", "woerter.bin", "zweier.js"];

// Wort → wo es vorkommt. Alle müssen gelten.
export function woerterDerApp(graph) {
  const orte = new Map(), dazu = (woerter, wo) => { for (const w of woerter) if (!orte.has(w)) orte.set(w, wo); };
  for (const m of AUFGABEN) {
    const wo = `Zug ${m.nr}`, steine = new Map(Object.entries(brettVon(m.brett)).map(([feld, s]) => [feld, s.buchstabe]));
    const woerter = gelegt => pruefen(m, gelegt).woerter.map(w => w.wort);
    for (const feld of steine.keys()) dazu(woerterDurch(steine, feld).map(w => w.wort), wo);
    for (const zug of [m, m.gier, m.teuer]) if (zug) dazu(woerter(zug.ent.split(",")), wo);
    if (m.naheliegend) dazu([m.naheliegend[0].toUpperCase()], wo);
    // „Mit UN davor“ nennt eine Vorsilbe, kein Wort
    dazu(m.satz.replace(/Mit \p{Lu}+ davor/gu, "").match(/(?<![\p{L}])[A-ZÄÖÜ]{2,}(?![\p{L}])/gu) ?? [], `${wo}, Begründung`);
    for (const { gelegt } of zugliste(graph, m.brett, [...m.bank])) if (urteil(m, gelegt).gut) dazu(woerter(gelegt), `${wo}, zählt als gelöst`);
  }
  dazu(Object.keys(ZWEIER), "daten/zweier.js");
  dazu(DREIER, "daten/dreier.js");
  dazu(WOERTER, "kurzaufgaben.js");
  dazu(LIEBLINGE.keys(), "daten/lieblinge.js");
  dazu(WITZE.keys(), "daten/witze.js");
  dazu(Object.values(FAKTEN).flat().join(" ").match(/(?<!\p{L})\p{Lu}{2,}(?!\p{L})/gu), "daten/fakten.js");
  dazu(Object.keys(BEDEUTUNGEN), "daten/bedeutungen.js");
  return orte;
}

// Diese zeigen die Übungen als falsch. Keins darf gelten.
export const falscheDerApp = () => [...new Set([...FALSCHE, ...GRUPPEN.flatMap(g => g.falsch ?? []), ...FALSCHE_DREIER])];

// Wort → [Bedeutung, Stichwort]
export const bedeutungenDerApp = () => new Map([...Object.entries(ZWEIER).map(([w, sinn]) => [w, [sinn, w]]), ...Object.entries(BEDEUTUNGEN)]);

// Fingerabdruck einer Bedeutung. Ändert sie sich, muss sie neu geprüft werden.
export function abdruck([sinn, stichwort]) {
  let h = 0x811c9dc5;
  for (const zeichen of `${sinn}|${stichwort}`) h = Math.imul(h ^ zeichen.codePointAt(0), 0x01000193);
  return (h >>> 0).toString(36);
}

// Prüfbuch lesen und schreiben: je Zeile Wort, ja oder nein vom Turnier-Checker, Abdruck der geprüften Bedeutung
export const buchLesen = text => new Map(text.trim().split("\n").filter(Boolean).map(zeile => {
  const [wort, gilt, sinn = ""] = zeile.split(" ");
  return [wort, { gilt, sinn }];
}));
export const buchText = buch => [...buch].sort(([a], [b]) => a < b ? -1 : 1).map(([w, { gilt, sinn }]) => `${w} ${gilt} ${sinn}`.trim()).join("\n");

// Erklärt die Bedeutung nur einen Namen? Dann stimmt etwas nicht: Entweder gilt das Wort nicht, oder die eigentliche Bedeutung fehlt.
const NAME = /(Vor|Nach|Familien|Marken|Orts)name|[Mm]arke\b|\b(Haupts|S)tadt (in|von|an|am)\b|\bLand (in|an)\b|\bFluss (in|durch)\b|\bPlanet\b|\bGott der\b/;
export const klingtNachName = sinn => NAME.test(sinn.replace(/\. (Der|Die|Das) \p{L}+ zählt nicht/u, "").replace(/.*\. Gilt, weil .*/, ""));
