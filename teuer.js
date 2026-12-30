// Vier Übungen, um teure Steine schnell loszuwerden: Umlaute, X, Y, Q, J, V und C, mit Dreiern und Zweiern.
// Gebaut wie die Übungen in kurz.js. Punkte sind immer ohne bunte Felder.

import { DREIER, FALSCHE_DREIER, GELAEUFIG, TEUER, gilt, wert, sinn, auskunft, dreierMit } from "./daten/dreier.js";
import { alsSatz } from "./daten/zweier.js";
import { el, tastfeld, ticken, TIPPE, punkteText } from "./hilfen.js";
import { knopf, stein, wort, titel } from "./uebteile.js";
import { MUSTER, passt, zweierIn, wegAufgabe, mehrAufgabe, stapel, stapelMitFalschen } from "./kurzaufgaben.js";
import { jaNein, ankreuzen } from "./kurz.js";
import * as ton from "./ton.js";

const erklaert = w => el("span", {}, el("b", {}, punkteText(wert(w))), ` ${alsSatz(sinn(w))}`);
// hier: dieses Wort hat man selbst gelegt
const liste = (woerter, hier = null) => el("ul", { klasse: "u-liste" }, ...woerter.map(w => el("li", { klasse: w === hier ? "u-hier" : "" }, wort(w, "klein"), erklaert(w))));

// ---------- Weg damit! ----------

const LAENGE = 3, ZEIGEN = 6; // so viele Wörter stehen höchstens in der Auflösung
// Umlaute, X und Y bleiben am häufigsten liegen, deshalb kommen sie öfter.
const steine = stapel([...TEUER, ..."ÄÖÜXY"]), woerterMit = new Map(TEUER.map(b => [b, stapelMitFalschen(dreierMit(b))]));

export function wegDamit(z, { melden, weiter, zahl, zuerst }) {
  const b = steine(), ziel = woerterMit.get(b)(zuerst), { bank, loesungen } = wegAufgabe(b, ziel);
  let gelegt = []; // Plätze auf dem Bänkchen, in der Reihenfolge des Legens

  // Wie beim Rätsel bleibt das Bänkchen stehen und ändert nur seinen Zustand, sonst geht beim schnellen Tippen ein Stein verloren.
  const legen = i => {
    if (gelegt.length === LAENGE || gelegt.includes(i)) return;
    ticken();
    ton.klack(0.6);
    gelegt.push(i);
    zeichnen();
  };
  const plaetze = bank.map((x, i) => el("button", { type: "button", klasse: `u-platz ${x === b ? "u-teuer" : ""}`, "aria-label": x, onclick: () => legen(i) }, stein(x, i * 7 + x.codePointAt(0)), tastfeld()));
  const zurueck = knopf("Zurückholen", () => { gelegt = []; zeichnen(); });
  const pruefen = knopf("Prüfen", () => {
    const w = gelegt.map(i => bank[i]).join("");
    if (!w.includes(b)) return z.zeigen({ oben: titel(`Das ${b} liegt noch da`, "Es muss mit ins Wort.") });
    if (!gilt(w)) { melden([ziel], false); return aufloesen("Falsch", auskunft(w)); }
    melden([w], true);
    const beste = loesungen[0], mehr = wert(beste) > wert(w);
    aufloesen(mehr ? `Das ${b} ist weg` : "Mehr geht nicht", `${w}: ${punkteText(wert(w))}.${mehr ? ` ${beste} bringt sogar ${wert(beste)}.` : ""}`, w);
  }, { klasse: "haupt" });

  const zeichnen = () => {
    plaetze.forEach((p, i) => { p.disabled = gelegt.includes(i); p.classList.toggle("weg", p.disabled); });
    zurueck.disabled = !gelegt.length;
    pruefen.disabled = gelegt.length < 2;
    z.zeigen({
      oben: titel(`Wie wirst du das ${b} los?`, ["Leg ein Wort mit zwei oder drei Buchstaben.", zahl()].filter(Boolean).join(" ")),
      mitte: [el("div", { klasse: "wort u-gross", style: `--anzahl:${LAENGE}` }, ...Array.from({ length: LAENGE }, (_, stelle) => {
        const i = gelegt[stelle];
        return i === undefined ? el("span", { klasse: "u-leer" })
          : el("button", { type: "button", klasse: "u-zurueck", "aria-label": `${bank[i]} zurückholen`, onclick: () => { ticken(); gelegt.splice(stelle, 1); zeichnen(); } }, stein(bank[i], i * 7 + bank[i].codePointAt(0)), tastfeld());
      }))]
    });
  };

  function aufloesen(kopf, satz, meins = null) {
    const erste = loesungen.slice(0, ZEIGEN);
    if (meins && !erste.includes(meins)) erste.splice(-1, 1, meins);
    const uebrig = loesungen.length - erste.length;
    z.zeigen({ oben: titel(kopf, satz), mitte: [liste(erste, meins), uebrig ? el("p", {}, `Und ${uebrig} ${uebrig > 1 ? "weitere" : "weiteres"}.`) : ""], unten: [knopf("Weiter", weiter, { klasse: "haupt" })] });
  }

  z.zeigen({ unten: [
    el("div", { klasse: "u-bank", role: "group", "aria-label": "Dein Bänkchen" }, ...plaetze),
    el("div", { klasse: "u-knoepfe" }, zurueck, knopf("Zeig’s mir", () => { melden([ziel], false); aufloesen("Das geht", `So wirst du das ${b} los:`); }), pruefen)
  ] });
  zeichnen();
}

// ---------- Was bringt mehr? ----------

const vielePunkte = stapelMitFalschen(DREIER.filter(w => wert(w) >= 10));

// Auf den Knöpfen steht nur das Wort. Was die Buchstaben zählen, zeigt erst die Auflösung.
export function wasBringtMehr(z, { melden, weiter, zahl, zuerst }) {
  const beste = vielePunkte(zuerst), woerter = mehrAufgabe(beste);
  z.zeigen({
    oben: titel("Welches bringt am meisten?", zahl()),
    mitte: [el("p", { klasse: "u-frage" }, "Alle vier gelten.")],
    unten: [el("div", { klasse: "u-zwei" }, ...woerter.map(w => knopf(w, () => {
      melden([beste], w === beste);
      z.zeigen({
        oben: titel(w === beste ? "Stimmt" : "Falsch", `${beste} bringt ${punkteText(wert(beste))}${w === beste ? "" : `, ${w} nur ${wert(w)}`}.`),
        mitte: [liste([...woerter].sort((p, q) => wert(q) - wert(p)), w)],
        unten: [knopf("Weiter", weiter, { klasse: "haupt" })]
      });
    }, { klasse: "haupt" })))]
  });
}

// ---------- Gibt’s das? ----------

const echte = stapelMitFalschen(DREIER.filter(w => !GELAEUFIG.includes(w))), falsche = stapel(FALSCHE_DREIER);

export function gibtsDreier(z, mehr) {
  const w = Math.random() < 0.5 ? echte(mehr.zuerst) : falsche();
  jaNein(z, mehr, {
    frage: "Gibt’s das?", ja: "Gibt’s", nein: "Gibt’s nicht",
    stimmt: gilt(w), satz: gilt(w) ? `${auskunft(w)} ${punkteText(wert(w))}.` : auskunft(w), woerter: [w],
    bild: auf => el("div", { klasse: auf && !gilt(w) ? "u-ungueltig" : "" }, wort(w, "u-gross"))
  });
}

// ---------- Aus zwei mach drei ----------

// Einen Zweier zu verlängern bringt am Brett am meisten, deshalb kommt das doppelt so oft.
const muster = stapel([...MUSTER, ...MUSTER.filter(zweierIn)]);

export function ausZweiMachDrei(z, mehr) {
  const m = muster(), zweier = zweierIn(m), tippe = `${TIPPE} auf alle, die passen.`;
  ankreuzen(z, mehr, {
    frage: zweier ? `Was passt ${m[0] === "_" ? "vor" : "hinter"} ${zweier}?` : "Welcher Buchstabe fehlt?",
    dazu: zweier ? `${zweier} gilt schon. ${tippe}` : tippe,
    muster: m, richtig: passt(m), zeile: erklaert
  });
}

export const TEURE_ARTEN = {
  weg: ["Weg damit!", "Ein teurer Stein auf dem Bänkchen: Welches kurze Wort geht?", wegDamit],
  mehr: ["Was bringt mehr?", "Vier Wörter, eins bringt am meisten Punkte", wasBringtMehr],
  gibts: ["Gibt’s das?", "Echte Wörter und welche, die nur so aussehen", gibtsDreier],
  dreimachen: ["Aus zwei mach drei", "Aus BÖ wird BÖE, BÖG, BÖS oder BÖT", ausZweiMachDrei]
};
