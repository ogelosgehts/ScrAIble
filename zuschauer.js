// Wer übers Internet nur zuschaut, hat kein eigenes Bänkchen. Dort stehen die aller anderen, klein und erst einmal verdeckt.
// So sieht man auch ohne zu spicken, wer wie viele Steine hat. Angetippt drehen sie sich um.

import { el, steinBild, ruhig, schief } from "./hilfen.js";
import { steinInfo } from "./regeln.js";

const VERSATZ_MS = 35; // So viel später dreht sich der nächste Stein.

const steinZumUmdrehen = (nr, i) => {
  const { buchstabe, punkte } = steinInfo(nr);
  return el("span", { klasse: "wendestein", "data-stein": nr, style: `--i:${i};rotate:${schief(nr, 1.4)}deg` }, el("span", { klasse: "stein rueckseite", style: `--m:${nr}` }), steinBild(buchstabe, punkte, nr));
};

function baenkchen(person) {
  const b = el("button", { type: "button", klasse: "kleinbank", "data-tun": `baenkchen${person}` }, el("b", {}), el("span", { klasse: "kleinreihe", "aria-hidden": "true" }), el("span", { klasse: "nur-vorlesen" }));
  b.dataset.person = person;
  return b;
}

// leute: [{ person, name, steine, offen, dran }], nur wer noch mitspielt. Die Elemente bleiben dieselben, sonst drehte sich nichts.
export function baenkeZeigen(ziel, leute) {
  const wer = leute.map(l => l.person).join();
  if (ziel.dataset.wer !== wer) { ziel.replaceChildren(...leute.map(l => baenkchen(l.person))); ziel.dataset.wer = wer; }
  ziel.dataset.anzahl = leute.length;
  ziel.style.setProperty("--leute", leute.length);
  ziel.style.setProperty("--versatz", `${VERSATZ_MS}ms`);
  leute.forEach((l, n) => bankFuellen(ziel.children[n], l));
}

function bankFuellen(b, { name, steine, offen, dran }) {
  const [schild, reihe, vorlesen] = b.children;
  if (schild.textContent !== name) schild.textContent = name;
  b.classList.toggle("dran", dran);
  b.classList.toggle("offen", offen);
  b.setAttribute("aria-pressed", String(offen));
  vorlesen.textContent = offen ? steine.map(nr => { const { buchstabe } = steinInfo(nr); return buchstabe === "_" ? "Joker" : buchstabe; }).join(" ") || "keine Steine" : `${steine.length === 1 ? "ein Stein" : `${steine.length} Steine`}, verdeckt`;
  // Gelegte Steine gehen, neue rücken hinten nach.
  const erste = !reihe.childElementCount, da = new Map([...reihe.children].map(s => [Number(s.dataset.stein), s]));
  for (const [nr, s] of da) if (!steine.includes(nr)) { s.remove(); da.delete(nr); }
  const reihenfolge = [...da.keys(), ...steine.filter(nr => !da.has(nr))];
  reihenfolge.forEach((nr, i) => {
    const alt = da.get(nr), s = alt ?? steinZumUmdrehen(nr, i);
    s.style.setProperty("--i", i);
    if (alt) return;
    reihe.append(s);
    if (!erste && !ruhig()) s.animate([{ translate: "0 -14px", opacity: 0 }, { translate: "0 0", opacity: 1 }], { duration: 220, delay: 500 + i * 60, easing: "ease-in", fill: "backwards" });
  });
}
