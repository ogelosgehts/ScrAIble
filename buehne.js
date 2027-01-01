// Alles, was sich auf dem Brett bewegt: hinlegen, zählen, zurück in den Beutel, Auslosung, Ende.
// Reine Anzeige. Der Spielstand ist schon geändert, wenn hier etwas läuft, und kein Finger muss darauf warten.
//
// Vorbild ist immer, was man am Tisch täte: Das Wort wird zurechtgerückt, ein Finger tippt beim Zählen jeden Stein an,
// und liegt einer auf einem Bonusfeld, hebt man ihn kurz an und schaut nach. Die Zahlen kommen auf den Zettel.
// Steine wechseln das Gerät immer senkrecht: Sie heben ab und landen auf dem anderen aus derselben Achse.

import { feldPos } from "./regeln.js";
import { $, el, ruhig, steinBild } from "./hilfen.js";
import * as beutel from "./beutel.js";
import * as lage from "./lage.js";
import * as ton from "./ton.js";

const SANFT = "cubic-bezier(.4, 0, .2, 1)";
const AUFSETZEN_MS = 125, LANDETAKT_MS = 170, SCHILD_MS = 1900;
let lauf = null;

const buehne = () => $("#buehne");
const zelleVon = feld => $(`[data-feld="${feld}"]`);
const steinAuf = feld => $(`[data-feld="${feld}"] .stein`);
const ort = feld => (feldPos(feld).x - 7) / 7;

// ---------- Abläufe ----------

// Ein Lauf ersetzt den vorigen. Wer `warten` benutzt, hört beim Ersetzen von selbst auf.
function beginnen() {
  lauf?.abbrechen();
  const flaeche = el("div", { klasse: "flaeche" }), wecker = new Set();
  let weg = false;
  const neu = {
    flaeche,
    warten: ms => new Promise((ja, nein) => {
      if (weg) return nein(neu);
      const wecken = () => nein(neu);
      wecker.add(wecken);
      setTimeout(() => { wecker.delete(wecken); ja(); }, ms);
    }),
    abbrechen() {
      weg = true;
      if (lauf === neu) lauf = null;
      for (const wecken of wecker) wecken();
      flaeche.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: "forwards" }).finished.then(() => flaeche.remove(), () => flaeche.remove());
    }
  };
  buehne().append(flaeche);
  return lauf = neu;
}

// Führt einen Ablauf aus und räumt danach auf. `amEnde` läuft genau einmal, auch bei Abbruch.
async function auffuehren(ablauf, amEnde) {
  const l = beginnen();
  try {
    await ablauf(l);
    l.flaeche.remove();
    if (lauf === l) lauf = null;
  } catch (e) { if (e !== l) { console.error(e); l.abbrechen(); } }
  amEnde?.();
}

// Blendet alles aus, zum Beispiel weil schon weitergespielt wird.
export const abbrechen = () => lauf?.abbrechen();

// Ein Tipp irgendwohin überspringt, was gerade läuft. Liegt eine Tafel über dem Brett, schließt erst der Klick darauf sie,
// damit derselbe Tipp nichts darunter trifft. Liefert true, wenn es etwas zu überspringen gab.
export function ueberspringen(e) {
  const fliegt = [...document.querySelectorAll(".fliegt")];
  for (const bild of fliegt) for (const a of bild.getAnimations()) a.finish();
  if (!lauf || lauf.flaeche.firstChild?.contains(e.target)) return fliegt.length > 0;
  abbrechen();
  return true;
}
const tafelBauen = (l, ...inhalt) => el("div", { klasse: "schleier", onclick: () => l.abbrechen() }, ...inhalt, el("small", { klasse: "weitertippen" }, "Antippen: weiter"));

// ---------- Zählen ----------

// Ein Finger tippt den Stein an, er gibt kurz nach.
function antippen(feld, { tiefe = 0.05, dauer = 150, wann = 0 } = {}) {
  steinAuf(feld)?.animate([{ transform: "none" }, { transform: `scale(${1 - tiefe})`, offset: 0.35 }, { transform: "none" }], { duration: dauer, delay: wann, easing: SANFT });
}

// Den Stein an der unteren Kante anheben, bis das Bonusfeld darunter zu sehen ist, und wieder fallen lassen.
function anheben(feld, dauer = 460) {
  const zelle = zelleVon(feld), stein = steinAuf(feld);
  if (!stein) return;
  const auf = { transform: "perspective(5em) rotateX(68deg)", transformOrigin: "50% 0" }, zu = { transform: "perspective(5em) rotateX(0deg)", transformOrigin: "50% 0" };
  zelle.classList.add("gelupft");
  stein.animate([{ ...zu, easing: "cubic-bezier(.3, 0, .2, 1)" }, { ...auf, offset: 0.32 }, { ...auf, offset: 0.72, easing: "cubic-bezier(.6, 0, 1, .7)" }, { ...zu, offset: 0.94 }, zu], { duration: dauer })
    .finished.catch(() => {}).then(() => zelle.classList.remove("gelupft"));
}

// Beim Bonus wird so oft geklopft, wie er vervielfacht: ein Buchstabenbonus auf den Stein, ein Wortbonus auf das ganze Wort.
async function zaehlen(l, w, nr) {
  const schritt = nr ? 60 : 85;
  for (const f of w.felder) {
    if (f.bonus === "d" || f.bonus === "t") {
      anheben(f.feld);
      await l.warten(430);
      for (let i = 1; i < (f.bonus === "d" ? 2 : 3); i++) { await l.warten(95); antippen(f.feld, { tiefe: 0.07 }); }
      await l.warten(60);
    } else antippen(f.feld);
    await l.warten(schritt);
  }
  for (const f of w.felder) {
    if (f.bonus !== "D" && f.bonus !== "T") continue;
    await l.warten(60);
    anheben(f.feld);
    await l.warten(480);
    for (let i = 0; i < (f.bonus === "D" ? 2 : 3); i++) {
      for (const g of w.felder) antippen(g.feld, { tiefe: 0.045, dauer: 170 });
      await l.warten(170);
    }
  }
}

// aufschreiben läuft genau einmal, sobald gezählt ist, spätestens bei einem Abbruch.
// kommt: Felder der Steine, die jemand anderes gelegt hat. Sie landen erst noch, einer nach dem anderen in Leserichtung.
// schild: So steht das Ergebnis kurz neben dem Wort, für Partien ohne iPad. Dort liegt kein Zettel neben dem Brett.
// bonus: { feld, wert }, die Überraschung vom Otter unter einem der Steine, oder null
export function wertungZeigen({ woerter, extra, aufschreiben, kommt = [], schild = null, bonus = null }) {
  let steht = false;
  const notieren = () => { if (!steht) { steht = true; aufschreiben(); } };
  return auffuehren(async l => {
    if (ruhig()) return kommt.length ? ton.klack() : undefined;
    if (kommt.length) await ankommen(l, kommt);
    // Einmal mit der Hand am Wort entlang, dann liegt es ordentlich.
    lage.geraderuecken(woerter[0].felder.map(f => f.feld), { still: true });
    await l.warten(260);

    for (const [i, w] of woerter.entries()) await zaehlen(l, w, i);

    if (extra) { // alle sieben: Da haut schon mal jemand auf den Tisch
      await l.warten(120);
      ton.klopfen(1.4);
      for (const stein of document.querySelectorAll("#brett .stein, .k-brett .stein")) {
        stein.animate([{ transform: "none" }, { transform: `translateY(-${5 + Math.random() * 7}%) rotate(${(Math.random() - 0.5) * 5}deg)`, easing: "ease-in" }, { transform: "none" }], { duration: 190, easing: "ease-out" });
      }
      lage.stossen(0.7);
      beutel.anstossen((Math.random() - 0.5) * 6, 4);
      await l.warten(230);
    }
    if (bonus) {
      await l.warten(120);
      anheben(bonus.feld, 700);
      await l.warten(240);
      ton.klopfen(0.8);
      const fund = schildBauen(bonus.feld, `🎁 +${bonus.wert}`);
      fund.classList.add("fund");
      l.flaeche.append(fund);
      await l.warten(1300);
      fund.remove();
    }
    await l.warten(60);
    if (!schild) return;
    notieren();
    l.flaeche.append(schildBauen(woerter[0].felder.at(-1).feld, schild));
    await l.warten(SCHILD_MS);
  }, notieren);
}

// Alle Steine liegen schon da und sind nur noch nicht zu sehen. Bricht es ab, ist deshalb sofort alles, wie es sein soll.
async function ankommen(l, felder) {
  const wartet = new Map(felder.map(feld => [feld, steinAuf(feld)?.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 60000 })]));
  const leer = (feld, ja) => { const { classList } = zelleVon(feld); classList.toggle("gelupft", ja); classList.toggle("belegt", !ja && Boolean(steinAuf(feld))); };
  const freigeben = feld => { wartet.get(feld)?.cancel(); wartet.delete(feld); leer(feld, false); };
  for (const feld of felder) leer(feld, true);
  try {
    await l.warten(320);
    for (const feld of felder) {
      freigeben(feld);
      landen(feld);
      await l.warten(LANDETAKT_MS);
    }
  } finally { for (const feld of [...wartet.keys()]) freigeben(feld); }
}

// Ein Pappschildchen am letzten Stein. Am Rand rückt es nach innen.
function schildBauen(feld, text) {
  const { x, y } = feldPos(feld), links = x > 11, unten = y < 1;
  return el("b", { klasse: "punktschild", "aria-hidden": "true", style: `left:${(links ? x + 0.2 : x + 0.88) / 15 * 100}%;top:${(unten ? y + 0.9 : y + 0.1) / 15 * 100}%;translate:${links ? "-100%" : "0"} ${unten ? "0" : "-70%"}` }, text);
}

// ---------- Steine kommen und gehen ----------

export function landen(feld) {
  ton.klack(1, { wann: ruhig() ? 0 : AUFSETZEN_MS / 1000, ort: ort(feld) });
  if (ruhig()) return;
  const dreh = (Math.random() - 0.5) * 16;
  lage.hinlegen(feld, AUFSETZEN_MS);
  steinAuf(feld)?.animate([
    { transform: `translateY(-16%) scale(1.5) rotate(${dreh}deg)`, opacity: 0, easing: "cubic-bezier(.5, 0, .9, .6)" },
    { opacity: 1, offset: 0.25 },
    { transform: `scale(1) rotate(${dreh * -0.12}deg)`, opacity: 1, offset: 0.56, easing: "ease-out" },
    { transform: "scale(1.025)", offset: 0.76, easing: "ease-in" },
    { transform: "none" }
  ], { duration: AUFSETZEN_MS / 0.56 });
}

// Vor dem Neuzeichnen aufrufen: legt Abbilder der Steine auf das Brett, die dann abheben.
export function abnehmen(felder) {
  if (ruhig()) return;
  for (const feld of felder) {
    const stein = steinAuf(feld);
    if (!stein) continue;
    abhebenLassen(feld, stein.cloneNode(true));
  }
}

function abhebenLassen(feld, stein) {
  const { x, y } = feldPos(feld), bild = el("div", { klasse: "abbild", style: `left:${(x + 0.5) / 15 * 100}%;top:${(y + 0.5) / 15 * 100}%` }, stein);
  buehne().append(bild);
  bild.animate([{ transform: "none", opacity: 1 }, { transform: `translateY(-16%) scale(1.5) rotate(${(Math.random() - 0.5) * 14}deg)`, opacity: 0 }], { duration: 200, easing: "ease-in", fill: "both" })
    .finished.then(() => bild.remove(), () => bild.remove());
}

// Ebenfalls vor dem Neuzeichnen: Die Steine werden vom Brett genommen und fallen in den Beutel.
// Liefert eine Zusage, die erfüllt ist, wenn der letzte drin ist.
export function einpacken(felder, { takt = 90 } = {}) {
  if (ruhig() || document.hidden) return Promise.resolve();
  const hin = beutel.oeffnung();
  return Promise.all(felder.map((feld, i) => {
    const stein = steinAuf(feld);
    if (!stein) return null;
    return fliegen(stein.cloneNode(true), stein.getBoundingClientRect(), hin, i * takt);
  }));
}

function fliegen(stein, r, hin, warte) {
  const x = hin.x - r.left - r.width / 2, y = hin.y - r.top - r.height / 2;
  const bild = el("div", { klasse: "fliegt", style: `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;--mass:${r.width / 0.95}px` }, stein);
  stein.style.translate = "none";
  document.body.append(bild);
  const dreh = (Math.random() - 0.5) * 220;
  return bild.animate([
    { transform: "none", easing: "cubic-bezier(.3, 0, .5, 1)" },
    { transform: `translate(${x * 0.55}px, ${Math.min(y * 0.55, 0) - 46 + Math.max(y, 0) * 0.3}px) rotate(${dreh * 0.5}deg) scale(1.12)`, offset: 0.55, easing: "cubic-bezier(.6, 0, .9, .6)" },
    { transform: `translate(${x}px, ${y}px) rotate(${dreh}deg) scale(.3)`, opacity: 1, offset: 0.97 },
    { transform: `translate(${x}px, ${y}px) rotate(${dreh}deg) scale(.3)`, opacity: 0 }
  ], { duration: 420, delay: warte, fill: "both" }).finished
    .then(beutel.aufnehmen, () => {}).then(() => bild.remove());
}

// Nach dem Neuzeichnen, für Partien ohne iPad: Dort entscheidet ihr über ein Wort, ohne das Brett zu sehen. Die Steine liegen
// deshalb noch kurz da, wo sie waren, und gehen dann. steine: [{ feld, buchstabe, punkte, nr }]
// inBeutel: sonst heben sie nur ab. Liefert eine Zusage wie einpacken().
export function wegnehmen(steine, { inBeutel }) {
  if (ruhig() || document.hidden) return Promise.resolve();
  const hin = inBeutel && beutel.oeffnung();
  return Promise.all(steine.map(({ feld, buchstabe, punkte, nr }, i) => {
    const stein = steinBild(buchstabe, punkte, nr);
    if (hin) {
      const r = zelleVon(feld).getBoundingClientRect(), rand = r.width * 0.025;
      return fliegen(stein, { left: r.left + rand, top: r.top + rand, width: r.width - 2 * rand, height: r.height - 2 * rand }, hin, 550 + i * 130);
    }
    abhebenLassen(feld, stein);
  }));
}

// Das angezweifelte Wort gilt: Die Steine nicken. Das Häkchen kommt auf den Zettel.
export function nicken(felder) {
  if (ruhig()) return;
  felder.forEach((feld, i) => antippen(feld, { tiefe: 0.08, dauer: 220, wann: i * 45 }));
}

// ---------- Auslosung und Ende ----------

// Alle ziehen verdeckt einen Stein. lose: in der Reihenfolge, in der die Namen auf dem Zettel stehen.
export function auslosungZeigen(lose, satz, danach) {
  return auffuehren(async l => {
    const karten = lose.map(({ name, buchstabe, punkte, nr }) => el("div", { klasse: "los" },
      el("div", { klasse: "wendestein" }, el("span", { klasse: "stein rueckseite", style: `--m:${nr}` }), steinBild(buchstabe, punkte, nr)), el("span", {}, name)));
    const text = el("p", {}, satz);
    const tafel = tafelBauen(l, el("div", { klasse: "lose" }, ...karten), text);
    l.flaeche.append(tafel);
    if (!ruhig()) tafel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
    await l.warten(700);
    for (const k of karten) { k.classList.add("offen"); ton.klack(0.6, { wann: 0.32 }); await l.warten(650); }
    for (const [i, k] of karten.entries()) k.classList.add(lose[i].beginnt ? "beginnt" : "wartet");
    text.classList.add("da");
    await l.warten(2000);
    if (!ruhig()) tafel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: "forwards" });
    await l.warten(250);
  }, danach);
}

// Der Name legt sich Stein für Stein über das Brett. Danach ist das Brett wieder frei.
export function siegZeigen(name, satz) {
  return auffuehren(async l => {
    const zeichen = [...name.toUpperCase()].map((z, i) => {
      const s = steinBild(z, 1, i * 5 + 2);
      s.lastChild.remove();
      s.style.setProperty("--nr", i);
      s.style.rotate = `${((Math.random() - 0.5) * 6).toFixed(1)}deg`;
      return z === " " ? el("span", { klasse: "luft" }) : s;
    });
    const zug = el("div", { klasse: "namenszug", style: `--anzahl:${zeichen.length}` }, ...zeichen);
    const tafel = tafelBauen(l, zug, el("p", { klasse: "da" }, satz));
    l.flaeche.append(tafel);
    if (!ruhig()) tafel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
    await l.warten(260);
    await l.warten(zeichen.length * 90);
    ton.klopfen(0.9);
    // Zum Schluss rückt jemand die Reihe gerade.
    await l.warten(700);
    for (const s of zug.querySelectorAll(".stein")) s.style.rotate = "0deg";
    await l.warten(3000);
    if (!ruhig()) tafel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: "forwards" });
    await l.warten(400);
  });
}
