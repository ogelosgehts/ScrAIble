// Was alle Seiten der Nachlese brauchen: Zeichnen mit Bleistift, Bilder, Knöpfe auf Papier, der Otter mit seinem Satz.

import { el, otterBild, schief, steinBild } from "./hilfen.js";
import { STEINE } from "./regeln.js";

const SVG = "http://www.w3.org/2000/svg";
export function teil(art, eigenschaften = {}, ...kinder) {
  const t = document.createElementNS(SVG, art);
  for (const [name, wert] of Object.entries(eigenschaften)) t.setAttribute(name, wert);
  t.append(...kinder);
  return t;
}

// Bleistift und Schraffur als Muster. Jede Zeichnung bringt sie selbst mit.
export const muster = () => teil("defs", {},
  teil("pattern", { id: "n-graphit", width: 64, height: 64, patternUnits: "userSpaceOnUse", patternTransform: "rotate(28)" }, teil("image", { href: "bilder/graphit.webp", width: 64, height: 64 })),
  teil("pattern", { id: "n-schraffur", width: 170, height: 170, patternUnits: "userSpaceOnUse" }, teil("image", { href: "bilder/nachlese/schraffur.webp", width: 170, height: 170 })));

export const bild = (name, klasse = "") => el("img", { klasse, src: `bilder/nachlese/${name}.webp`, alt: "", draggable: "false" });
export const knopf = (text, tun, klasse = "", mehr = {}) => el("button", { type: "button", klasse: `n-knopf ${klasse}`, onclick: tun, ...mehr }, text);

// Ein echter Stein, ein wenig schief. Ein Kleinbuchstabe ist ein Joker.
export function stein(b, nr) {
  const s = steinBild(b.toUpperCase(), b === b.toUpperCase() ? STEINE[b][1] : 0, nr);
  s.style.rotate = `${schief(nr, 1.2, 3)}deg`;
  return s;
}

// Der Otter mit dem, was er sagt. haltung: Name des Bildes. klein: Zeile darüber
export function rede(haltung, klein, text, klasse = "") {
  const kopf = el("header", { klasse: `n-rede ${klasse}` }), spricht = el("p", { klasse: "n-spricht", "aria-live": "polite" });
  kopf.append(otterBild(haltung), spricht);
  spricht.append(...klein ? [el("small", {}, ...[klein].flat())] : [], text);
  return kopf;
}

// Macht die Schrift so weit kleiner, dass der Satz in den Kopf passt und kein Wort bricht. platz: Element mit fester Höhe
export function satzEinpassen(platz) {
  const spricht = platz.querySelector(".n-spricht");
  spricht.style.fontSize = "";
  const voll = parseFloat(getComputedStyle(spricht).fontSize);
  for (let anteil = .95; anteil > .5 && (spricht.offsetHeight > platz.clientHeight || spricht.scrollWidth > spricht.clientWidth); anteil -= .05) spricht.style.fontSize = `${voll * anteil}px`;
}

// Meldet jede neue Größe, die erste nicht. Liefert die Funktion zum Aufhören.
export function beiGroesse(ziel, tun) {
  let erste = true;
  const waechter = new ResizeObserver(() => { if (erste) erste = false; else tun(); });
  waechter.observe(ziel);
  return () => waechter.disconnect();
}
