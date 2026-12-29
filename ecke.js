// Der Weg in die Nachlese: ein Eselsohr am Punktezettel, dahinter lugt der Otter hervor.
// Auf dem iPad liegt der große Zettel, siehe brett.js. Handys zeigen ein kleines Stück Karopapier mit beiden Endständen.
// Die Nachlese selbst lädt erst, wenn jemand hineinschaut.

import { el, fragen, melden, otterBild, punkteText, aufzaehlen } from "./hilfen.js";
import { handschrift } from "./zettel.js";
import { partieAus } from "./verlauf.js";

const SVG = "http://www.w3.org/2000/svg";

function pfeil() {
  const svg = document.createElementNS(SVG, "svg"), pfad = document.createElementNS(SVG, "path");
  svg.setAttribute("viewBox", "0 0 46 30");
  pfad.setAttribute("d", "M3 8C16 4 30 8 38 22M38 22L29 19M38 22L41 12");
  svg.append(pfad);
  return svg;
}

export const eselsohr = () => el("span", { klasse: "eselsohr", "aria-hidden": "true" }, el("span", {}, el("b", {}, "Nachlese"), "mit dem Otterbot"), pfeil());
export const lugt = () => otterBild("stift", "lugt");
export const vorlesen = (namen, punkte) => `Punktezettel: ${namen.map((n, i) => `${n} ${punkteText(punkte[i])}`).join(", ")}. Antippen: Nachlese mit dem Otterbot`;

// Das kleine Stück Karopapier. Der Otter kommt einmal hoch und bleibt dann sitzen, deshalb nur bei neuen Punkten neu bauen.
export function papierZeigen(ziel, partie, tun) {
  const inhalt = partie && JSON.stringify([partie.namen, partie.punkte]);
  ziel.hidden = !partie;
  if (!partie || ziel.dataset.inhalt === inhalt) return;
  ziel.dataset.inhalt = inhalt;
  const { namen, punkte } = partie, vorn = Math.max(...punkte);
  ziel.replaceChildren(lugt(), el("button", { type: "button", klasse: "karopapier", "aria-label": vorlesen(namen, punkte), onclick: tun },
    ...namen.map((n, i) => el("span", { klasse: `endstand ${punkte[i] === vorn ? "vorn" : ""}` }, el("b", {}, n), handschrift(String(punkte[i]), punkte[i] + i))), eselsohr()));
}

// Lässt sich zu diesem Stand etwas nachlesen? Liefert { namen, punkte, verlauf, abrechnung } oder null, etwa bei alten Spielständen.
let zuletzt = {};
export function nachzulesen(stand) {
  if (zuletzt.stand !== stand) {
    const partie = partieAus(stand);
    zuletzt = { stand, partie: partie && { ...partie, punkte: stand.spieler.map(p => p.punkte) } };
  }
  return zuletzt.partie;
}

// Solange das letzte Wort noch angezweifelt werden kann, bleibt die Nachlese zu, sie würde verraten, ob es gilt.
// ich: die Person an diesem Gerät, null heißt ihr beide. wer: hat das Wort gelegt. Liefert true, wenn es angenommen ist.
export async function wortAnnehmen({ offen, spieler }, { ich = null, fern = false, abbruch } = {}) {
  const woerter = [...new Set(offen.woerter.map(w => w.wort))], eins = woerter.length === 1, andere = spieler[1 - offen.wer].name;
  if (fern && offen.wer === ich) { melden(`Erst schaut ${andere} noch auf dein letztes Wort.`); return false; }
  const frage = offen.wer === ich ? `Hat ${andere} dein letztes Wort gelten lassen?`
    : `${eins ? "Gilt" : "Gelten"} ${aufzaehlen(woerter)} für ${ich === null ? "euch" : "dich"}?`;
  return await fragen(frage, "", [["ja", "Ja, weiter", "haupt"], ["nein", "Noch nicht"]], abbruch) === "ja";
}

let laedt = null;
// partie: aus nachzulesen() oder letztePartie(). mehr: siehe nachlese.js
export async function nachleseOeffnen(partie, mehr) {
  try { return (await (laedt ??= import("./nachlese.js"))).oeffnen(partie, mehr); }
  catch (e) { laedt = null; console.error(e); melden("Die Nachlese wurde nicht vollständig geladen. Lade die Seite neu."); }
}
