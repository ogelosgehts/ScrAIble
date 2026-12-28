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
const AUFSETZEN_MS = 125;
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
  ton.gleiten(0.4, { ort: ort(feld) });
  ton.klack(0.55, { wann: dauer * 0.92 / 1000, ort: ort(feld) });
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
      for (let i = 1; i < (f.bonus === "d" ? 2 : 3); i++) { await l.warten(95); antippen(f.feld, { tiefe: 0.07 }); ton.tupfen(1, { ort: ort(f.feld) }); }
      await l.warten(60);
    } else {
      antippen(f.feld);
      ton.tupfen(nr ? 0.5 : 0.75, { ort: ort(f.feld) });
    }
    await l.warten(schritt);
  }
  for (const f of w.felder) {
    if (f.bonus !== "D" && f.bonus !== "T") continue;
    await l.warten(60);
    anheben(f.feld);
    await l.warten(480);
    for (let i = 0; i < (f.bonus === "D" ? 2 : 3); i++) {
      for (const g of w.felder) antippen(g.feld, { tiefe: 0.045, dauer: 170 });
      ton.tupfen(1.1, { ort: ort(f.feld) });
      ton.klopfen(0.35, { ort: ort(f.feld) });
      await l.warten(170);
    }
  }
}

// aufschreiben läuft genau einmal, sobald gezählt ist, spätestens bei einem Abbruch.
export function wertungZeigen({ woerter, extra, aufschreiben }) {
  let steht = false;
  const notieren = () => { if (!steht) { steht = true; aufschreiben(); } };
  const neue = [...new Set(woerter.flatMap(w => w.felder).filter(f => f.neu).map(f => f.feld))];
  return auffuehren(async l => {
    if (ruhig()) return;
    // Einmal mit der Hand am Wort entlang, dann liegt es ordentlich.
    ton.gleiten(1, { ort: ort(neue[0]) });
    if (lage.geraderuecken(woerter[0].felder.map(f => f.feld), { still: true })) ton.klack(0.4, { wann: 0.1, ort: ort(neue[0]) });
    await l.warten(260);

    for (const [i, w] of woerter.entries()) await zaehlen(l, w, i);

    if (extra) { // alle sieben: Da haut schon mal jemand auf den Tisch
      await l.warten(120);
      for (const staerke of [0.6, 1]) {
        ton.klopfen(1.6 * staerke);
        for (const stein of document.querySelectorAll("#brett .stein")) {
          stein.animate([{ transform: "none" }, { transform: `translateY(-${(5 + Math.random() * 7) * staerke}%) rotate(${(Math.random() - 0.5) * 5}deg)`, easing: "ease-in" }, { transform: "none" }], { duration: 190, easing: "ease-out" });
        }
        lage.stossen(0.7 * staerke);
        beutel.anstossen((Math.random() - 0.5) * 6, 4 * staerke);
        await l.warten(230);
      }
    }
    await l.warten(60);
  }, notieren);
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
    const { x, y } = feldPos(feld);
    const bild = el("div", { klasse: "abbild", style: `left:${(x + 0.5) / 15 * 100}%;top:${(y + 0.5) / 15 * 100}%` }, stein.cloneNode(true));
    buehne().append(bild);
    ton.tupfen(0.5, { ort: ort(feld) });
    bild.animate([{ transform: "none", opacity: 1 }, { transform: `translateY(-16%) scale(1.5) rotate(${(Math.random() - 0.5) * 14}deg)`, opacity: 0 }], { duration: 200, easing: "ease-in", fill: "both" })
      .finished.then(() => bild.remove(), () => bild.remove());
  }
}

// Ebenfalls vor dem Neuzeichnen: Die Steine werden vom Brett genommen und fallen in den Beutel.
// Liefert eine Zusage, die erfüllt ist, wenn der letzte drin ist.
export function einpacken(felder, { takt = 90 } = {}) {
  if (ruhig() || document.hidden) return Promise.resolve();
  const hin = beutel.oeffnung();
  return Promise.all(felder.map((feld, i) => {
    const stein = steinAuf(feld);
    if (!stein) return null;
    const r = stein.getBoundingClientRect(), x = hin.x - r.left - r.width / 2, y = hin.y - r.top - r.height / 2;
    const bild = el("div", { klasse: "fliegt", style: `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;--mass:${r.width / 0.95}px` }, stein.cloneNode(true));
    bild.firstChild.style.translate = "none";
    document.body.append(bild);
    const dreh = (Math.random() - 0.5) * 220, warte = i * takt;
    if (takt > 40 || i % 8 === 0) { ton.tupfen(0.5, { wann: warte / 1000 }); ton.rasseln(0.3, { wann: (warte + 380) / 1000, ort: 0.7 }); }
    return bild.animate([
      { transform: "none", easing: "cubic-bezier(.3, 0, .5, 1)" },
      { transform: `translate(${x * 0.55}px, ${Math.min(y * 0.55, 0) - 46 + Math.max(y, 0) * 0.3}px) rotate(${dreh * 0.5}deg) scale(1.12)`, offset: 0.55, easing: "cubic-bezier(.6, 0, .9, .6)" },
      { transform: `translate(${x}px, ${y}px) rotate(${dreh}deg) scale(.3)`, opacity: 1, offset: 0.97 },
      { transform: `translate(${x}px, ${y}px) rotate(${dreh}deg) scale(.3)`, opacity: 0 }
    ], { duration: 420, delay: warte, fill: "both" }).finished
      .then(beutel.aufnehmen, () => {}).then(() => bild.remove());
  }));
}

// Das angezweifelte Wort gilt: Die Steine nicken. Das Häkchen kommt auf den Zettel.
export function nicken(felder) {
  if (ruhig()) return;
  felder.forEach((feld, i) => {
    antippen(feld, { tiefe: 0.08, dauer: 220, wann: i * 45 });
    ton.tupfen(0.7, { wann: i * 0.045, ort: ort(feld) });
  });
}

// ---------- Auslosung und Ende ----------

// Beide ziehen verdeckt einen Stein. lose: in der Reihenfolge, in der die Namen auf dem Zettel stehen.
export function auslosungZeigen(lose, satz, danach) {
  return auffuehren(async l => {
    const karten = lose.map(({ name, buchstabe, punkte, nr }) => el("div", { klasse: "los" },
      el("div", { klasse: "wendestein" }, el("span", { klasse: "stein rueckseite", style: `--m:${nr}` }), steinBild(buchstabe, punkte, nr)), el("span", {}, name)));
    const text = el("p", {}, satz);
    const tafel = el("div", { klasse: "schleier" }, el("div", { klasse: "lose" }, ...karten), text);
    l.flaeche.append(tafel);
    if (!ruhig()) tafel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
    ton.rasseln(0.6);
    await l.warten(700);
    for (const k of karten) { k.classList.add("offen"); ton.klack(1, { wann: 0.32 }); await l.warten(650); }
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
    const tafel = el("div", { klasse: "schleier" }, zug, el("p", { klasse: "da" }, satz));
    l.flaeche.append(tafel);
    if (!ruhig()) tafel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
    await l.warten(260);
    for (const _ of zeichen) { ton.klack(0.8); await l.warten(90); }
    // Zum Schluss rückt jemand die Reihe gerade.
    await l.warten(700);
    for (const s of zug.querySelectorAll(".stein")) s.style.rotate = "0deg";
    ton.gleiten(1);
    await l.warten(3000);
    if (!ruhig()) tafel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: "forwards" });
    await l.warten(400);
  });
}
