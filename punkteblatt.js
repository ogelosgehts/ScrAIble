// Der Punktezettel für Partien ohne iPad in der Mitte. Er liegt nicht neben dem Brett, dort fehlt der Platz: Ein Tipp auf die
// Namen oben holt ihn hervor. Er sieht aus wie der auf dem iPad, nur steht an jeder Zahl noch das Wort dazu.
// Darauf steht nur, was alle gesehen haben, siehe rechnungVon().

import { el, schliessKnopf, danebenSchliesst, steineText } from "./hilfen.js";
import { kurzeNamen } from "./regeln.js";
import { rechnungVon, steineImEndspiel } from "./partie.js";
import { reihe } from "./zettel.js";

let offen = null; // { blatt, namen, linien, spalten, leer, inhalt }, solange er zu sehen ist

// Beide Fassungen eines Namens. Welche zu sehen ist, entscheidet der Platz, siehe hand.css.
export const nameBauen = (name, kurz) => kurz === name ? [name] : [el("span", { klasse: "lang" }, name), el("span", { klasse: "kurz" }, kurz)];

const zeileBauen = (z, i, platz) => {
  const r = z.art === "ohne" ? el("div", { klasse: "reihe ohne" }) : reihe(z, i, platz);
  if (z.was) r.prepend(el("span", { klasse: "was" }, z.was, z.weg ? el("span", { klasse: "nur-vorlesen" }, " gilt nicht") : z.haken ? el("span", { klasse: "nur-vorlesen" }, " gilt") : null, r.querySelector(".notiz"))); // „alle 7!“ gehört hier zum Wort
  return r;
};

const klasse = (stand, p, i) => `spalte ${p.raus ? "raus" : stand.phase !== "ende" && stand.amZug === i ? "dran" : ""}`.trim();
const namensschild = (stand, p, i, kurz, n) => el("div", { klasse: klasse(stand, p, i) }, el("div", { klasse: "name" }, ...nameBauen(p.name, kurz)), n ? el("small", {}, ...nameBauen(`noch ${steineText(n)}`, `noch ${n}`)) : null);
const spalte = (stand, p, i) => el("section", { klasse: klasse(stand, p, i), "aria-label": `${p.name}: ${p.punkte} Punkte${p.raus ? ", hat aufgegeben" : ""}` },
  el("div", { klasse: "reihen" }, ...rechnungVon(stand, i, true, true).map((z, nr) => zeileBauen(z, nr, i))));

// Nach jedem Zug aufrufen: Liegt der Zettel gerade da, schreibt er mit. Eine neue Partie fängt einen neuen an.
// legt: siehe steineImEndspiel()
export function mitschreiben(stand, legt) {
  if (!offen) return;
  const kurz = kurzeNamen(stand.spieler.map(p => p.name)), personen = stand.spieler.length, leer = !stand.verlauf.length, reste = stand.spieler.map((_, i) => steineImEndspiel(stand, i, legt)), inhalt = JSON.stringify([reste, stand.spieler.map(p => [p.name, p.punkte, p.raus]), stand.amZug, stand.phase, stand.verlauf.length]);
  if (offen.inhalt === inhalt) return;
  offen.inhalt = inhalt;
  offen.namen.replaceChildren(...stand.spieler.map((p, i) => namensschild(stand, p, i, kurz[i], reste[i])));
  offen.spalten.replaceChildren(...stand.spieler.map((p, i) => spalte(stand, p, i)));
  offen.linien.replaceChildren(...stand.spieler.slice(1).map((_, i) => el("i", { klasse: "linie", style: `left:${(i + 1) / personen * 100}%` })));
  offen.leer.hidden = !leer;
  offen.spalten.scrollTop = offen.spalten.scrollHeight; // das Neueste steht unten
}

export function zettelZeigen(stand, legt) {
  if (offen) return;
  // Der Fokus geht auf die Züge. Sonst bekäme ihn das ✕, und das iPhone malt einen dicken Rahmen darum.
  const spalten = el("div", { klasse: "spalten", tabindex: "0", autofocus: true }), namen = el("div", { klasse: "namen", "aria-hidden": "true" }), linien = el("div", { "aria-hidden": "true" }), leer = el("p", {}, "Hier steht noch nichts."), blatt = el("dialog", { klasse: "punkteblatt", "aria-labelledby": "punkteblatt-titel" },
    el("div", { klasse: "menue-kopf" }, el("h2", { id: "punkteblatt-titel" }, "Punktezettel"), schliessKnopf(() => blatt.close())), el("div", { klasse: "rechnungen" }, linien, namen, spalten), leer);
  blatt.addEventListener("close", () => { blatt.remove(); offen = null; });
  danebenSchliesst(blatt);
  document.body.append(blatt);
  blatt.showModal();
  offen = { blatt, namen, linien, spalten, leer, inhalt: null };
  mitschreiben(stand, legt);
}
