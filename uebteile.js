// Kleine Bausteine, die sich alle Übungen teilen.

import { STEINE } from "./regeln.js";
import { ZWEIER, alsSatz } from "./daten/zweier.js";
import { BEDEUTUNGEN } from "./daten/bedeutungen.js";
import { el, steinBild, schief, tastfeld, ticken, dudenAdresse, lesen, schreiben } from "./hilfen.js";

export const knopf = (text, tun, { klasse = "", aus = false, ...mehr } = {}) =>
  el("button", { type: "button", klasse, disabled: aus, onclick: () => { ticken(); tun(); }, ...mehr }, text, tastfeld());

// Kleinbuchstabe oder "_" ist ein Joker
export const stein = (b, nr) => {
  const gross = b.toUpperCase();
  return steinBild(gross, b === gross && b !== "_" ? STEINE[b][1] : 0, nr);
};

export const wort = (w, klasse = "") => el("span", { klasse: `wort ${klasse}`, role: "img", "aria-label": w, style: `--anzahl:${w.length}` },
  ...[...w].map((b, i) => {
    const s = stein(b);
    s.style.rotate = `${schief(i + b.codePointAt(0), 1.6)}deg`;
    return s;
  }));

// ---------- Eigene Wörter ----------

// Keine freie Liste ist vollständig. Was darin fehlt, lässt man wie in der Partie selbst gelten, und das Gerät merkt es sich.
const eigene = new Set([lesen("eigenewoerter") ?? []].flat());
export const istEigen = w => eigene.has(w);
export function eigenesWort(w, gilt) {
  if (gilt) eigene.add(w); else eigene.delete(w);
  schreiben("eigenewoerter", [...eigene]);
}

// ---------- Nachschlagen ----------

export const imDuden = w => el("a", { klasse: "u-duden", target: "_blank", rel: "noopener noreferrer", href: dudenAdresse(BEDEUTUNGEN[w]?.[1] ?? w), "aria-label": `${w} im Duden nachschlagen` }, "Im Duden");

// Ein Wort mitten im Text, das sich antippen lässt
export const wortImText = (w, tun) => el("button", { type: "button", klasse: "u-wort", "aria-label": `${w} nachschlagen`, onclick: () => { ticken(); tun([w]); } }, w);

const eintrag = w => {
  const sinn = ZWEIER[w] ?? BEDEUTUNGEN[w]?.[0];
  const text = el("p", {}, sinn ? alsSatz(sinn) : istEigen(w) ? "Fehlt in unserer Liste. Es gilt, weil du es so entschieden hast." : "Dazu steht hier nichts. Schau im Duden nach.");
  return el("div", { klasse: "u-eintrag" }, el("b", {}, w), imDuden(w), text,
    istEigen(w) ? knopf("Gilt doch nicht", () => { eigenesWort(w, false); text.nextSibling.remove(); text.textContent = "Gilt nicht mehr. Beim nächsten Prüfen fragen wir dich wieder."; }) : null);
};

// ---------- Zonen ----------

// Drei feste Zonen wie im Spiel: oben die Lage, in der Mitte Wort oder Brett, unten Steine und Knöpfe.
const SPERRE_MS = 350;
export function zonenBauen() {
  const oben = el("div", { klasse: "u-oben", "aria-live": "polite" }), mitte = el("div", { klasse: "u-mitte" }), unten = el("div", { klasse: "u-unten" });
  let gewechselt = 0, lauf = 0, zettel = null;
  // Der Zettel geht auch mit Esc und mit einem Tipp daneben wieder weg.
  const daneben = e => { if (e.type === "keydown" ? e.key === "Escape" : !zettel.bild.contains(e.target)) zuklappen(); };
  const lauschen = an => { for (const art of ["pointerdown", "keydown"]) document[an ? "addEventListener" : "removeEventListener"](art, daneben); };
  // Wer zweimal schnell tippt, soll nicht gleich die nächste Aufgabe wegtippen. Steine sind davon ausgenommen.
  unten.addEventListener("click", e => {
    if (e.timeStamp - gewechselt >= SPERRE_MS || e.target.closest(".u-bank")) return;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  // Legt einen Zettel über die Knöpfe: was die Wörter heißen, mit Weg in den Duden. Ein neuer ersetzt den alten.
  // danach(): Der Zettel ist wieder weg.
  function nachschlagen(woerter, danach = () => {}) {
    zuklappen();
    const bild = el("div", { klasse: "u-zettel", role: "status" }, ...woerter.map(eintrag), knopf("×", zuklappen, { klasse: "u-zu", "aria-label": "Zettel schließen" }));
    zettel = { bild, danach };
    unten.append(bild);
    lauschen(true);
  }
  function zuklappen() {
    const alt = zettel;
    zettel = null;
    lauschen(false);
    alt?.bild.remove();
    alt?.danach();
  }
  return {
    alles: [oben, mitte, unten],
    // Setzt nur die genannten Zonen neu. Wer mit der Tastatur übt, landet danach auf dem wichtigsten Knopf.
    zeigen(neu) {
      const tastatur = unten.contains(document.activeElement);
      if (neu.oben) oben.replaceChildren(...neu.oben);
      if (neu.mitte) mitte.replaceChildren(...neu.mitte);
      if (!neu.unten) return;
      zuklappen();
      unten.replaceChildren(...neu.unten);
      gewechselt = performance.now();
      if (tastatur) (unten.querySelector(".haupt:not(:disabled)") ?? unten.querySelector("button:not(:disabled)"))?.focus({ preventScroll: true });
    },
    nachschlagen, zuklappen,
    // Neue Aufgabe. Die Antwort sagt später, ob sie noch zu sehen ist.
    beginnen() { const meiner = ++lauf; return () => meiner === lauf; }
  };
}

// Ein Satz ist Text oder eine Liste aus Text und Elementen.
export const titel = (text, ...saetze) => [el("h1", {}, text), ...saetze.filter(Boolean).map(s => el("p", {}, ...[s].flat()))];
