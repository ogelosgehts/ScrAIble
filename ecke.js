// Der Weg in die Nachlese: ein Eselsohr am Punktezettel, dahinter lugt der Otter hervor.
// Auf dem iPad liegt der große Zettel, siehe brett.js. Handys zeigen ein kleines Stück Karopapier mit allen Endständen.
// Die Nachlese selbst lädt erst, wenn jemand hineinschaut.

import { el, fragen, melden, otterBild, punkteText, aufzaehlen, ruhig, ticken } from "./hilfen.js";
import { handschrift } from "./zettel.js";
import { partieAus, ausgestiegen } from "./verlauf.js";
import { sieger } from "./regeln.js";
import * as ton from "./ton.js";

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
// partie: { namen, punkte } und dazu, wer ausgestiegen ist: raus als Liste je Platz oder der ganze verlauf. aufgegeben: der Platz oder -1
// nochZu: warum es hier noch nichts zu lesen gibt, siehe nochZu(). Fällt das weg, knickt die Ecke um, und es klopft.
// frage: aus wortFrage(), wenn hier jemand über das letzte Wort entscheidet. Dann stehen die beiden Knöpfe dazu gleich auf dem Zettel.
export function papierZeigen(ziel, partie, tun, nochZu = null, frage = null) {
  const inhalt = partie && JSON.stringify([partie.namen, partie.punkte, nochZu, frage]), gehtAuf = Boolean(partie) && !nochZu && !frage && ziel.classList.contains("noch-zu");
  ziel.hidden = !partie;
  ziel.classList.toggle("noch-zu", Boolean(partie && (nochZu || frage)));
  if (!partie || ziel.dataset.inhalt === inhalt) return;
  ziel.dataset.inhalt = inhalt;
  ziel.classList.toggle("geht-auf", gehtAuf);
  if (gehtAuf) { ton.klopfen(0.8, { wann: 0.25 }); ticken(40); }
  const { namen, punkte, verlauf = [], raus = namen.map((_, i) => ausgestiegen(verlauf).includes(i)), aufgegeben = -1 } = partie, vorn = sieger(punkte.map((n, i) => ({ punkte: n, raus: raus[i], aufgegeben: i === aufgegeben })));
  const staende = namen.map((n, i) => el("span", { klasse: `endstand ${vorn.includes(i) ? "vorn" : raus[i] ? "raus" : ""}` }, el("b", {}, n), handschrift(String(punkte[i]), punkte[i] + i)));
  if (frage) return ziel.replaceChildren(lugt(), el("div", { klasse: "karopapier" }, ...staende,
    el("div", { klasse: "wartezeile wortfrage", role: "group", "aria-label": frage }, el("span", {}, frage),
      el("button", { type: "button", klasse: "haupt", "data-tun": "annehmen" }, "Ja, gilt"), el("button", { type: "button", "data-tun": "anzweifeln" }, "Anzweifeln")), eselsohr()));
  ziel.replaceChildren(lugt(), el("button", { type: "button", klasse: "karopapier", "aria-label": nochZu ? `${vorlesen(namen, punkte)}. ${nochZu}` : vorlesen(namen, punkte), onclick: () => nochZu ? zupfen(ziel, nochZu) : tun() },
    ...staende, nochZu ? el("span", { klasse: "wartezeile" }, nochZu) : null, eselsohr()));
}
function zupfen(ziel, text) {
  if (ruhig()) return melden(text);
  ziel.querySelector(".wartezeile").animate([{ translate: "0" }, { translate: "-5px" }, { translate: "5px" }, { translate: "-3px" }, { translate: "0" }], { duration: 320, easing: "ease-in-out" });
}

// Wer das letzte Wort nicht anzweifeln darf, wartet, bis es jemand gelten lässt. Liefert, was dann auf dem Zettel steht, oder null.
export function nochZu({ offen, spieler }, ich) {
  if (!offen || ich === null || (offen.wer !== ich && !spieler[ich].raus)) return null;
  const andere = spieler.filter((p, i) => i !== offen.wer && !p.raus);
  const woerter = verschieden(offen), was = woerter.length === 1 ? woerter[0] : spieler[ich].raus ? "der letzte Zug" : "dein letzter Zug";
  return `${andere.length === 1 ? `${andere[0].name} entscheidet` : "Die anderen entscheiden"} noch, ob ${was} gilt.`;
}
const verschieden = offen => [...new Set((offen.woerter ?? []).map(w => w.wort))];
// Was auf dem Zettel steht, wo jemand das letzte Wort gelten lassen oder anzweifeln kann. Die anderen warten darauf.
export const wortFrage = ({ offen, spieler }) => `${spieler[offen.wer].name} hat zuletzt ${aufzaehlen(verschieden(offen))} gelegt. Gilt das?`;
// Solange hier die Frage nach dem letzten Wort offen stand, hat jemand anderes sie beantwortet. name: wer es war, falls das klar ist
export const schonGeklaert = (woerter, name = null) => melden(`${name ?? "Jemand"} hat ${aufzaehlen([...new Set(woerter.map(w => w.wort))])} schon gelten lassen.`, 6000);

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
// ich: die Person an diesem Gerät, null heißt ihr alle. wer: hat das Wort gelegt. Sind es mehrere andere, entscheidet eine Person für alle. Liefert true, wenn es angenommen ist.
export async function wortAnnehmen({ offen, spieler }, { ich = null, fern = false, abbruch } = {}) {
  const woerter = verschieden(offen), eins = woerter.length === 1;
  const andere = spieler.filter((p, i) => i !== offen.wer && !p.raus).map(p => p.name), einer = andere.length === 1;
  if (fern && offen.wer === ich) { melden(nochZu({ offen, spieler }, ich)); return false; }
  const frage = offen.wer === ich ? `${einer ? `Hat ${andere[0]}` : "Haben die anderen"} dein letztes Wort gelten lassen?`
    : `${eins ? "Gilt" : "Gelten"} ${aufzaehlen(woerter)} für ${ich === null || !einer ? "euch" : "dich"}?`;
  return await fragen(frage, "", [["ja", "Ja, weiter", "haupt"], ["nein", "Noch nicht"]], abbruch) === "ja";
}

let laedt = null;
// partie: aus nachzulesen() oder letztePartie(). mehr: siehe nachlese.js
export async function nachleseOeffnen(partie, mehr) {
  try { return (await (laedt ??= import("./nachlese.js"))).oeffnen(partie, mehr); }
  catch (e) { laedt = null; console.error(e); melden("Die Nachlese wurde nicht vollständig geladen. Lade die Seite neu."); }
}
