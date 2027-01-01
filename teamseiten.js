// Was nur Partien in Teams brauchen: die Wahl des Teams und die Vorschläge, siehe teams.js. Der Ablauf steht in handpartie.js.

import { el, aufzaehlen, punkteText } from "./hilfen.js";
import { TEAM_BIS } from "./teams.js";

// Ein Knopf je Team, darauf, wer schon dabei ist. meins: der Platz vom eigenen Team oder -1
export const teamwahl = (stand, meins = -1) => el("div", { klasse: "teamwahl" }, ...stand.spieler.flatMap((p, i) => p.raus ? [] : [
  el("button", { type: "button", "data-tun": `team:${p.name}`, klasse: `team${i} ${i === meins ? "gewaehlt" : ""}`.trim(), "aria-pressed": String(i === meins), disabled: i !== meins && p.team.length >= TEAM_BIS },
    el("b", {}, p.name), el("small", {}, p.team.length ? aufzaehlen(p.team) : "Noch niemand"))]));

export const teamListe = stand => stand.spieler.map(p => `${p.name}: ${aufzaehlen(p.team)}.`).join(" ");

// Die Vorschläge als kleine Zettel, neben dem, was der eigene Entwurf bringt. Antippen legt die Steine hin.
// geraet: das eigene, dort steht „Du“
export const ratzeile = (zeile, liste, geraet) => el("div", { klasse: "vorschau k-rat" }, zeile, ...liste.filter(v => !v.liegt).map(v =>
  el("button", { type: "button", "data-tun": `vorschlag:${v.geraet}`, "aria-label": `Vorschlag von ${v.geraet === geraet ? "dir" : v.name}: ${aufzaehlen(v.woerter)}, ${punkteText(v.punkte)}. Hinlegen` },
    `${v.geraet === geraet ? "Du" : v.name}: `, el("b", {}, v.woerter[0]), ` ${v.punkte}`)));
