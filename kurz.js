// Fünf Arten, die 78 Zweier zu üben. Die Dreier stehen in teuer.js. Jede Übung ist eine Funktion (zonen, { melden, weiter, zahl, zuerst }) und stellt eine Aufgabe.
// melden(woerter, richtig, zaehlen = true): welche Zweier gefragt waren und ob das Ergebnis in den Zähler geht.
// zahl(): "7 von 9 richtig". zuerst: Set der zuletzt falschen Zweier.

import { ZWEIER, UNGEWOHNT, GRUPPEN, FALSCHE, gilt, auskunft } from "./daten/zweier.js";
import { JOKER_BUCHSTABEN as ABC, mischen } from "./regeln.js";
import { el, TIPPE } from "./hilfen.js";
import { knopf, stein, wort, wortImText, titel } from "./uebteile.js";
import { stapel, mauerAufgabe, luecke } from "./kurzaufgaben.js";

const ALLE = Object.keys(ZWEIER);

// ---------- Zwei Knöpfe ----------

// aufgabe: { frage, dazu: Satz darunter oder nichts, stimmt, satz, ja, nein, bild(aufgeloest), woerter }
export function jaNein(z, { melden, weiter, zahl }, aufgabe) {
  const { frage, dazu, stimmt, satz, ja, nein, bild, woerter } = aufgabe;
  const waehlen = antwort => {
    const richtig = antwort === stimmt;
    melden(woerter, richtig);
    z.zeigen({ oben: titel(richtig ? "Stimmt" : "Falsch", satz), mitte: [bild(true)], unten: [knopf("Weiter", weiter, { klasse: "haupt" })] });
  };
  z.zeigen({
    oben: titel(frage, [dazu, zahl()].filter(Boolean).join(" ")),
    mitte: [bild(false)],
    unten: [el("div", { klasse: "u-zwei" }, knopf(nein, () => waehlen(false), { klasse: "haupt" }), knopf(ja, () => waehlen(true), { klasse: "haupt" }))]
  });
}

const echte = stapel(UNGEWOHNT), falsche = stapel(FALSCHE);
let senkrecht = false;
export function gibts(z, mehr) {
  const w = Math.random() < 0.5 ? echte(mehr.zuerst) : falsche(), hoch = senkrecht = !senkrecht;
  jaNein(z, mehr, {
    frage: "Gibt’s das?", ja: "Gibt’s", nein: "Gibt’s nicht",
    stimmt: gilt(w), satz: auskunft(w), woerter: [w],
    bild: auf => el("div", { klasse: auf && !gilt(w) ? "u-ungueltig" : "" }, wort(w, `u-gross ${hoch ? "u-hoch" : ""}`))
  });
}

const drehbare = stapel(ALLE.filter(w => w[0] !== w[1]));
export function umgedreht(z, mehr) {
  const w = drehbare(), d = w[1] + w[0];
  jaNein(z, mehr, {
    frage: `${w} gibt es. Umgedreht auch?`, ja: "Gibt’s auch", nein: "Gibt’s nicht",
    stimmt: gilt(d), satz: auskunft(d), woerter: [d],
    bild: auf => el("div", { klasse: "u-dreh" }, wort(w), el("span", { "aria-hidden": "true" }, "↻"),
      el("div", { klasse: auf && !gilt(d) ? "u-ungueltig" : "" }, wort(d, "u-gross")))
  });
}

// ---------- Darf das so liegen? ----------

export function mauer(z, mehr) {
  const { oben, unten, ab, paare, stimmt, ungueltig } = mauerAufgabe(), breit = Math.max(oben.length, ab + unten.length);
  const reihe = (w, von) => Array.from({ length: breit }, (_, i) => w[i - von] ? stein(w[i - von]) : el("span", { klasse: "u-frei" }));
  jaNein(z, mehr, {
    frage: "Darf das so liegen?", dazu: "Auch von oben nach unten müssen Wörter stehen.", ja: "Passt", nein: "Passt nicht",
    stimmt, satz: stimmt ? `${paare.join(", ")}: alles gültig. ${TIPPE} auf eins, dann steht da, was es heißt.` : auskunft(ungueltig),
    woerter: stimmt ? paare.filter(p => UNGEWOHNT.includes(p)) : [],
    bild: auf => el("div", { klasse: "u-mauer", style: `--anzahl:${breit}` }, ...reihe(oben, 0), ...reihe(unten, ab),
      ...Array.from({ length: breit }, (_, i) => {
        const p = auf ? paare[i - ab] : null;
        return el("b", { klasse: p && !gilt(p) ? "u-nein" : "" }, p && gilt(p) ? wortImText(p, z.nachschlagen) : p ?? "");
      }))
  });
}

// ---------- Was geht mit …? ----------

const TASTEN = 12, VOKALE = "AEIOUÄÖÜ";

// Alle Buchstaben finden, die in die Lücke passen. muster: "Ä_" oder "BÖ_", richtig: diese passen, zeile(wort): was daneben steht
export function ankreuzen(z, { melden, weiter }, { frage, dazu, muster, richtig, zeile }) {
  const mit = c => muster.replace("_", c);
  // Vokale zuerst, denn die wirken am ehesten echt.
  const andere = mischen(ABC.filter(c => !richtig.includes(c) && !muster.includes(c))).sort((p, q) => VOKALE.includes(q) - VOKALE.includes(p)).slice(0, TASTEN - richtig.length);
  const an = new Set();
  const taste = c => {
    const k = knopf(c, () => {
      if (!an.delete(c)) an.add(c);
      k.setAttribute("aria-pressed", String(an.has(c)));
    }, { "aria-pressed": "false" });
    return k;
  };
  const pruefen = () => {
    const fehlt = richtig.filter(c => !an.has(c)).map(mit), zuViel = [...an].filter(c => !richtig.includes(c)).map(mit);
    for (const c of richtig) melden([mit(c)], an.has(c), false);
    melden([], !fehlt.length && !zuViel.length);
    const ungueltig = zuViel.length ? `${zuViel.join(", ")} ${zuViel.length > 1 ? "gelten" : "gilt"} nicht` : "";
    z.zeigen({
      oben: fehlt.length ? titel(`Es ${fehlt.length > 1 ? "fehlten" : "fehlte"} ${fehlt.join(", ")}`, ungueltig && `Und ${ungueltig}.`) : titel(ungueltig || "Alle gefunden"),
      mitte: [el("ul", { klasse: "u-liste" }, ...richtig.map(c => el("li", {}, wort(mit(c), "klein"), el("span", {}, zeile(mit(c))))))],
      unten: [knopf("Weiter", weiter, { klasse: "haupt" })]
    });
  };
  z.zeigen({
    oben: titel(frage, dazu),
    mitte: [el("div", { klasse: "wort u-gross", style: `--anzahl:${muster.length}` }, ...[...muster].map(b => b === "_" ? el("span", { klasse: "u-leer" }) : stein(b)))],
    unten: [el("div", { klasse: "u-tasten" }, ...ABC.filter(c => richtig.includes(c) || andere.includes(c)).map(taste)), knopf("Prüfen", pruefen, { klasse: "haupt" })]
  });
}

const partner = muster => ABC.filter(c => gilt(muster.replace("_", c)));
const anfaenge = stapel(ABC.flatMap(b => [`${b}_`, `_${b}`]).filter(m => partner(m).length >= 2));

export function wasGeht(z, mehr) {
  const muster = anfaenge(), vorn = muster[1] === "_";
  ankreuzen(z, mehr, { frage: `Was geht mit ${muster.replace("_", "")} ${vorn ? "vorn" : "hinten"}?`, dazu: `${TIPPE} auf alle, die passen.`, muster, richtig: partner(muster), zeile: w => ZWEIER[w] });
}

// ---------- Was fehlt? ----------

// Feste Folgen haben mehrere gute Lücken und kommen deshalb öfter.
const reihen = GRUPPEN.filter(g => g.w.length > 1), gruppen = stapel([...reihen, ...reihen.filter(g => g.kette), ...reihen.filter(g => g.kette)]);

export function wasFehlt(z, { melden, weiter }) {
  const gruppe = gruppen(), { kette, fehlt, antworten } = luecke(gruppe);
  const bild = auf => el("div", { klasse: "u-kette" }, ...kette.map(w =>
    w === fehlt && !auf ? el("span", { klasse: "u-luecke" }, "?") : gilt(w) ? wort(w, w === fehlt ? "u-neu" : "") : el("span", { klasse: "u-lang" }, w)));
  z.zeigen({
    oben: titel("Welches Wort fehlt?", gruppe.name),
    mitte: [bild(false)],
    unten: [el("div", { klasse: "u-zwei" }, ...antworten.map(w => knopf(w, () => {
      melden([fehlt], w === fehlt);
      z.zeigen({
        oben: titel(w === fehlt ? `${fehlt} stimmt` : `${fehlt} fehlte`, gruppe.satz),
        mitte: [bild(true), el("p", {}, auskunft(fehlt))],
        unten: [knopf("Weiter", weiter, { klasse: "haupt" })]
      });
    }, { klasse: "haupt" })))]
  });
}

export const ARTEN = {
  gibts: ["Gibt’s das?", "Echte Wörter und welche, die nur so aussehen", gibts],
  mauer: ["Darf das so liegen?", "Zwei Wörter untereinander: Gelten alle Paare?", mauer],
  wasgeht: ["Was geht mit …?", "Ein Buchstabe, zwölf Partner", wasGeht],
  umgedreht: ["Umgedreht auch?", "UZ und ZU gelten beide, NU und UN nicht", umgedreht],
  wasfehlt: ["Was fehlt?", "Eine Gruppe mit Lücke", wasFehlt]
};
