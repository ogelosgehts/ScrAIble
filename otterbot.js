// Was der Otter in der Nachlese sagt und welche Haltung er dabei hat. Reine Funktionen.

import { rest } from "./aufgabe.js";
import { punkteText } from "./regeln.js";

// e: Ergebnis aus blickwinkel(). art: eigen, rot, blau, gruen oder muschel. Liefert [Bild, Satz].
export function satzVon({ bank, gelegt }, e, art) {
  const a = e.andere.find(x => x.art === art), uebrig = a && rest([...bank], a.gelegt);
  if (art === "eigen") {
    if (e.art === "getauscht") return ["gruebelt", "Neue Steine, neues Glück."];
    if (e.art === "gepasst") return ["gruebelt", "Kurz verschnaufen."];
    if (e.art === "abgelehnt") return ["heft", `${e.wort} habt ihr zurückgenommen.`];
    if (e.fremd.length) return ["heft", "Steht nicht in meinem Heft. Ihr habt es gelten lassen, also gilt es."];
    if (e.punkte >= e.hoechste) return ["staunt", `${e.wort} für ${e.punkte}! Mehr hab ich mit Wörtern, die ich kenne, nicht gefunden.`];
    return ["gruebelt", `${e.wort}, ${punkteText(e.punkte)}. Tipp auf einen Stift, dann mal ich, was auch ging.`];
  }
  if (art === "rot") return ["zeigt", a.gelegt.length === 7 ? `${a.wort}! Alle sieben auf einmal, das sind ${a.punkte}.` : `${a.wort} hätte hier ${punkteText(a.punkte)} gebracht.`];
  if (art === "blau") return ["zeigt", uebrig.includes("_") && !rest([...bank], gelegt).includes("_") ? `${a.wort} bringt ${a.punkte}. Dafür bleibt der Joker auf dem Bänkchen.` : `${a.wort} bringt ${a.punkte}. Schau, was dafür liegen bleibt.`];
  if (art === "gruen") return ["kopfstand", `Dasselbe ${a.wort}, nur woanders: ${a.punkte} statt ${e.punkte}.`];
  return ["muschel", `${a.wort}! ${punkteText(a.punkte)}, mir ganz egal. Lecker.`];
}
