// Der Punktezettel für Partien ohne iPad in der Mitte. Er liegt nicht neben dem Brett, dort fehlt der Platz: Ein Tipp auf die
// Namen oben holt ihn hervor. Er sieht aus wie der auf dem iPad, nur steht an jeder Zahl noch das Wort dazu.
// Darauf steht nur, was alle gesehen haben, siehe rechnungVon().

import { el, schliessKnopf, danebenSchliesst } from "./hilfen.js";
import { kurzeNamen } from "./regeln.js";
import { rechnungVon } from "./partie.js";
import { reihe } from "./zettel.js";

let offen = null; // { blatt, spalten, leer, inhalt }, solange er zu sehen ist

// Beide Fassungen eines Namens. Welche zu sehen ist, entscheidet der Platz, siehe hand.css.
export const nameBauen = (name, kurz) => kurz === name ? [name] : [el("span", { klasse: "lang" }, name), el("span", { klasse: "kurz" }, kurz)];

const zeileBauen = (z, i, platz) => {
  const r = z.art === "ohne" ? el("div", { klasse: "reihe ohne" }) : reihe(z, i, platz);
  if (z.was) r.prepend(el("span", { klasse: "was" }, z.was, z.weg ? el("span", { klasse: "nur-vorlesen" }, " gilt nicht") : z.haken ? el("span", { klasse: "nur-vorlesen" }, " gilt") : null));
  return r;
};

const spalte = (stand, p, i, kurz) => el("section", { klasse: `spalte ${p.raus ? "raus" : stand.phase !== "ende" && stand.amZug === i ? "dran" : ""}`.trim(), "aria-label": `${p.name}: ${p.punkte} Punkte${p.raus ? ", hat aufgegeben" : ""}` },
  el("h3", { klasse: "name" }, ...nameBauen(p.name, kurz)), el("div", { klasse: "reihen" }, ...rechnungVon(stand, i, true, true).map((z, nr) => zeileBauen(z, nr, i))));

// Nach jedem Zug aufrufen: Liegt der Zettel gerade da, schreibt er mit. Eine neue Partie fängt einen neuen an.
export function mitschreiben(stand) {
  if (!offen) return;
  const kurz = kurzeNamen(stand.spieler.map(p => p.name)), spalten = stand.spieler.map((p, i) => spalte(stand, p, i, kurz[i])), leer = !stand.verlauf.length, inhalt = JSON.stringify([stand.spieler.map(p => [p.name, p.punkte, p.raus]), stand.amZug, stand.phase, stand.verlauf.length]);
  if (offen.inhalt === inhalt) return;
  offen.inhalt = inhalt;
  offen.spalten.replaceChildren(...spalten);
  offen.leer.hidden = !leer;
  offen.spalten.scrollTop = offen.spalten.scrollHeight; // das Neueste steht unten
}

export function zettelZeigen(stand) {
  if (offen) return;
  const spalten = el("div", { klasse: "spalten", tabindex: "0" }), leer = el("p", {}, "Hier steht noch nichts."), blatt = el("dialog", { klasse: "punkteblatt", "aria-labelledby": "punkteblatt-titel" },
    el("div", { klasse: "menue-kopf" }, el("h2", { id: "punkteblatt-titel" }, "Punktezettel"), schliessKnopf(() => blatt.close())), spalten, leer);
  blatt.addEventListener("close", () => { blatt.remove(); offen = null; });
  danebenSchliesst(blatt);
  document.body.append(blatt);
  blatt.showModal();
  offen = { blatt, spalten, leer, inhalt: null };
  mitschreiben(stand);
}
