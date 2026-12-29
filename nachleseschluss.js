// Merkzettel in der Nachlese: der kleine zu „Was heißt SÄ?“ und die letzte Seite, auf der ein paar davon zum Mitnehmen kleben.

import { el, dudenAdresse, punkteText, wessen } from "./hilfen.js";
import { bild, knopf, rede } from "./nachleseteile.js";
import { mitnehmen, schlusssatz } from "./otterbot.js";
import { ZWEIER, GRUPPEN, alsSatz } from "./daten/zweier.js";
import { BEDEUTUNGEN } from "./daten/bedeutungen.js";

// Ein Zettel mit Klebeband: Wort, was es heißt und der Weg zum Duden. davor: ein Satz, der zuerst dasteht.
export function notiz(wort, davor = "") {
  const sinn = ZWEIER[wort] ?? BEDEUTUNGEN[wort]?.[0], gruppe = GRUPPEN.find(g => g.w.includes(wort) && g.w.length < 6);
  const dazu = gruppe && !gruppe.satz.toLowerCase().includes((sinn ?? "").toLowerCase().split(/[,:.]/)[0]) && gruppe.satz; // nicht zweimal „Faultier“
  const saetze = [davor, sinn && alsSatz(sinn), dazu].filter(Boolean).join(" ");
  return el("div", { klasse: "n-notiz" }, el("b", {}, wort), saetze, " ",
    el("a", { href: dudenAdresse(BEDEUTUNGEN[wort]?.[1] ?? wort), target: "_blank", rel: "noopener noreferrer", "aria-label": `${wort} im Duden nachschlagen` }, "Im Duden"));
}

export function schluss({ buch, gehe, schliessen, zurueck, revanche }) {
  const { liebling, zettel } = mitnehmen(buch), { namen, stellen } = buch;
  const davor = z => z.sieben ? `Alle sieben Steine, ${punkteText(z.punkte)}.` : z.teuerster ? `${wessen(namen[z.wer])} teuerster Zug, ${punkteText(z.punkte)}.` : "";
  return {
    blatt: el("section", { klasse: "n-blatt n-ernte kommt" }, rede("muschel", null, schlusssatz(liebling), "weit"),
      el("div", { klasse: `n-notizen${zettel.length > 3 ? " viele" : ""}` }, ...zettel.map(z => notiz(z.wort, davor(z)))),
      el("div", { klasse: "n-unten" }, knopf("‹", () => gehe(stellen.length ? { nr: stellen.at(-1).nr } : { kurve: true }), "", { "aria-label": "Zurück" }),
        knopf(zurueck, schliessen, revanche ? "" : "haupt"), revanche && knopf("Revanche", revanche, "haupt")),
      bild("spaene", "spaene"))
  };
}
