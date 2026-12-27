// Alles, was sich über dem Brett bewegt: Wertung, Urteil, Auslosung, Ende.
// Reine Anzeige. Der Spielstand ist schon geändert, wenn hier etwas läuft, und kein Finger muss darauf warten.
//
// Punkte und Steine wechseln das Gerät immer senkrecht: Sie heben ab (größer, blasser, weg) und landen auf
// dem anderen aus derselben Achse. So stimmt das Bild, egal wie iPad und Handys zueinander liegen.
//
// Buchstabenbonus bewegt den Stein, Wortbonus das ganze Wort, und die Zahl der Schritte ist der Faktor.

import { feldPos } from "./regeln.js";
import { $, el, ruhig, steinBild } from "./hilfen.js";
import * as ton from "./ton.js";

const FEDER = "cubic-bezier(.3, 1.6, .5, 1)";
const SANFT = "cubic-bezier(.4, 0, .2, 1)";
const SVG = "http://www.w3.org/2000/svg";
let lauf = null;

const buehne = () => $("#buehne");
const anteil = felder => `${felder / 15 * 100}%`;
const begrenzt = (n, rand) => Math.max(rand, Math.min(15 - rand, n));
const steinAuf = feld => $(`[data-feld="${feld}"] .stein`);
const mitte = feld => { const { x, y } = feldPos(feld); return { x: x + 0.5, y: y + 0.5 }; };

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

function ding(l, x, y, klasse, ...kinder) {
  const d = el("div", { klasse, style: `left:${anteil(x)};top:${anteil(y)}` }, ...kinder);
  l.flaeche.append(d);
  return d;
}

function ring(l, x, y, farbe, groesse, dauer, wann = 0) {
  const r = ding(l, x, y, "ring");
  r.style.setProperty("--farbe", `var(${farbe})`);
  r.animate([{ transform: "scale(.6)", opacity: 0 }, { opacity: 1, offset: 0.12 }, { transform: `scale(${groesse})`, opacity: 0 }],
    { duration: dauer, delay: wann, easing: "ease-out", fill: "both" }).finished.then(() => r.remove(), () => {});
}

function huepfen(feld, staerke = 1.13, dauer = 250, wann = 0) {
  steinAuf(feld)?.animate([{ transform: "scale(1)" }, { transform: `scale(${staerke})` }, { transform: "scale(1)" }],
    { duration: dauer, delay: wann, easing: SANFT });
}

// Die Farbe des verdeckten Bonusfelds scheint kurz durch den Stein, mit dem Faktor darauf.
function durchscheinen(l, feld, art, dauer) {
  const { x, y } = mitte(feld);
  const f = ding(l, x, y, `farbe bonus-${art}`, art === "d" || art === "D" ? "×2" : "×3");
  f.animate([{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1.12)", offset: 0.25 }, { opacity: 1, transform: "scale(1)", offset: 0.75 }, { opacity: 0, transform: "scale(1)" }],
    { duration: dauer, easing: SANFT, fill: "both" }).finished.then(() => f.remove(), () => {});
}

// ---------- Umriss um ein Wort ----------

function lageVon(w) {
  const a = feldPos(w.felder[0].feld), b = feldPos(w.felder.at(-1).feld);
  return { x: a.x, y: a.y, breite: b.x - a.x + 1, hoehe: b.y - a.y + 1, quer: b.x > a.x };
}

// Hier sitzt die Marke mit den Punkten: außen an einer Ecke des Worts, damit die Buchstaben lesbar bleiben.
// Hängt das Wort mit einem neuen Stein am Hauptwort, dann am anderen Ende.
export function eckeVon(w) {
  const { x, y, breite, hoehe, quer } = lageVon(w);
  const vorn = w.felder.at(-1).neu && !w.felder[0].neu;
  if (quer) return { x: begrenzt(vorn ? x : x + breite, 0.42), y: y > 0 ? y - 0.14 : y + 1.14 };
  return { x: x < 14 ? x + 1.1 : x - 0.1, y: begrenzt(vorn ? y + 0.1 : y + hoehe - 0.1, 0.3) };
}

// Zwei Linien übereinander: dunkel für den Kontrast zum hellen Brett, darin die helle Farbe.
function umriss(l, w, klasse, rand = 0) {
  const { x, y, breite, hoehe } = lageVon(w);
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 15 15");
  svg.setAttribute("class", `umriss ${klasse}`);
  const linien = ["unten", "oben"].map(lage => {
    const r = document.createElementNS(SVG, "rect");
    for (const [name, wert] of Object.entries({
      class: lage, x: x - rand, y: y - rand, width: breite + 2 * rand, height: hoehe + 2 * rand, rx: 0.12 + rand, pathLength: 1
    })) r.setAttribute(name, wert);
    return r;
  });
  svg.append(...linien);
  l.flaeche.append(svg);
  return { svg, linien };
}

// ---------- Bonusfelder, jedes mit eigenem Charakter ----------

const BONUS = {
  // Tropfen: Der Stein federt zweimal, zwei Kreise laufen wie auf Wasser auseinander.
  d(l, feld) {
    const { x, y } = mitte(feld);
    durchscheinen(l, feld, "d", 440);
    steinAuf(feld)?.animate([1, 1.2, 1, 1.15, 1].map(s => ({ transform: `scale(${s})` })), { duration: 380, easing: SANFT });
    for (const i of [0, 1]) ring(l, x, y, "--b2b-tief", 2.3, 440, i * 150);
    return 240;
  },
  // Kreisel: Der Stein dreht sich einmal um sich selbst und wirft drei Kreise ab.
  t(l, feld) {
    const { x, y } = mitte(feld);
    durchscheinen(l, feld, "t", 560);
    for (const ziel of [steinAuf(feld), l.flaeche.lastChild]) {
      ziel?.animate([{ rotate: "0deg", scale: "1" }, { rotate: "210deg", scale: "1.28" }, { rotate: "360deg", scale: "1" }], { duration: 480, easing: SANFT });
    }
    for (const i of [0, 1, 2]) ring(l, x, y, "--b3b", 2.7, 460, i * 100);
    return 310;
  },
  // Welle: läuft vom Bonusfeld durch das ganze Wort und wieder zurück.
  D(l, feld, w) {
    const von = w.felder.findIndex(f => f.feld === feld);
    const weit = Math.max(von, w.felder.length - 1 - von) * 34;
    durchscheinen(l, feld, "D", 560);
    w.felder.forEach((f, i) => {
      const schritt = Math.abs(i - von) * 34;
      huepfen(f.feld, 1.17, 220, schritt);
      huepfen(f.feld, 1.12, 220, 2 * weit - schritt + 130);
    });
    echos(l, w, "rosa", 2, 190);
    return 380;
  },
  // Beben: Drei Stöße. Der erste läuft vom Bonusfeld über das ganze Brett, jeder Stein hebt kurz ab.
  T(l, feld, w) {
    const { x, y } = mitte(feld);
    durchscheinen(l, feld, "T", 700);
    ring(l, x, y, "--b3w", 11, 760);
    for (const zelle of document.querySelectorAll("#brett .feld")) {
      if (!zelle.querySelector(".stein")) continue;
      const m = mitte(zelle.dataset.feld), weit = Math.hypot(m.x - x, m.y - y);
      huepfen(zelle.dataset.feld, 1 + 0.2 / (1 + weit * 0.35), 280, weit * 40);
    }
    for (const i of [0, 1, 2]) for (const f of w.felder) huepfen(f.feld, 1.12 + i * 0.04, 170, i * 170);
    echos(l, w, "rot", 3, 170);
    return 540;
  }
};

// Der Umriss löst sich vom Wort und verklingt, so oft wie der Faktor.
function echos(l, w, klasse, anzahl, abstand) {
  for (let i = 0; i < anzahl; i++) {
    for (const r of umriss(l, w, klasse, 0.06).linien) {
      r.animate([{ opacity: 0, scale: "1" }, { opacity: 1, scale: "1", offset: 0.2 }, { opacity: 0, scale: w.felder.length > 1 ? "1.12" : "1.4" }],
        { duration: 440, delay: i * abstand, easing: "ease-out", fill: "both" });
    }
  }
}

// ---------- Wertung ----------

const wachsen = (marke, von = 1.35, dauer = 200) => marke.animate([{ transform: `scale(${von})` }, { transform: "scale(1)" }], { duration: dauer, easing: SANFT });

// Zählt ein Wort Stein für Stein vor. Liefert die Marke mit seinen Punkten, sie bleibt vorerst liegen.
async function vorzaehlen(l, w, nr) {
  await l.warten(nr * 230);
  const schritt = nr ? 50 : 70;
  for (const r of umriss(l, w, "gold").linien) {
    r.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 200 + w.felder.length * schritt, easing: SANFT, fill: "both" });
  }
  const { x, y } = eckeVon(w), marke = ding(l, x, y, "punktmarke");
  marke.animate([{ transform: "scale(0)" }, { transform: "scale(1)" }], { duration: 200, easing: FEDER });
  let summe = 0, stufe = 0;
  for (const f of w.felder) {
    summe += f.punkte;
    marke.textContent = summe;
    if (f.bonus === "d" || f.bonus === "t") {
      ton.bonus[f.bonus]();
      wachsen(marke);
      await l.warten(BONUS[f.bonus](l, f.feld));
    } else {
      ton.zaehlen(stufe);
      huepfen(f.feld);
    }
    stufe++;
    await l.warten(schritt);
  }
  for (const f of w.felder) {
    if (f.bonus !== "D" && f.bonus !== "T") continue;
    const faktor = f.bonus === "D" ? 2 : 3, abstand = f.bonus === "D" ? 190 : 170, einfach = summe;
    await l.warten(70);
    ton.bonus[f.bonus]();
    const dauer = BONUS[f.bonus](l, f.feld, w);
    for (let i = 1; i <= faktor; i++) {
      marke.textContent = summe = einfach * i;
      wachsen(marke, 1.2 + i * 0.25, abstand);
      if (i < faktor) await l.warten(abstand);
    }
    await l.warten(Math.max(0, dauer - abstand * (faktor - 1)));
  }
  return marke;
}

// `abgehoben` läuft, sobald die Punkte das iPad verlassen, spätestens am Ende.
export function wertungZeigen({ woerter, extra, punkte, abgehoben }) {
  let schonWeg = false;
  const weg = () => { if (!schonWeg) { schonWeg = true; abgehoben(); } };
  return auffuehren(async l => {
    const haupt = lageVon(woerter[0]);
    const ziel = { x: begrenzt(haupt.x + haupt.breite / 2, 1.8), y: begrenzt(haupt.y + haupt.hoehe / 2, 1) };
    if (ruhig()) {
      for (const w of woerter) umriss(l, w, "gold");
      ding(l, ziel.x, ziel.y, "summe", `+${punkte}`);
      weg();
      return l.warten(1600);
    }

    ton.klack();
    woerter[0].felder.forEach((f, i) => huepfen(f.feld, 0.92, 150, i * 22));
    await l.warten(170);

    const marken = await Promise.all(woerter.map((w, i) => vorzaehlen(l, w, i)));

    if (extra) {
      ton.alleSteine();
      l.flaeche.append(el("div", { klasse: "glanz" }));
      woerter[0].felder.forEach((f, i) => huepfen(f.feld, 1.25, 300, i * 50));
      const alle = ding(l, ziel.x, ziel.y < 7.5 ? ziel.y + 1.4 : ziel.y - 1.4, "punktmarke gross", `Alle 7 Steine +${extra}`);
      alle.animate([{ transform: "scale(0)" }, { transform: "scale(1)" }], { duration: 280, easing: FEDER });
      marken.push(alle);
      await l.warten(850);
    }

    await l.warten(130);
    for (const m of marken) {
      m.animate([{}, { left: anteil(ziel.x), top: anteil(ziel.y), opacity: 0.2, transform: "scale(.8)" }], { duration: 210, easing: "ease-in", fill: "forwards" });
    }
    await l.warten(180);
    for (const m of marken) m.remove();
    const summe = ding(l, ziel.x, ziel.y, "summe", `+${punkte}`);
    summe.animate([{ transform: "scale(.4)" }, { transform: "scale(1)" }], { duration: 230, easing: FEDER });
    await l.warten(420);

    ton.abheben();
    for (const u of l.flaeche.querySelectorAll(".umriss")) u.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: "forwards" });
    ring(l, ziel.x, ziel.y, "--gold", 7, 560);
    summe.animate([{ transform: "scale(1)", opacity: 1, filter: "blur(0)" }, { transform: "scale(3)", opacity: 0, filter: "blur(6px)" }],
      { duration: 380, easing: "cubic-bezier(.5, 0, .9, .6)", fill: "forwards" });
    await l.warten(400); // kurz sind die Punkte in der Luft
    weg();
    await l.warten(180);
  }, weg);
}

// ---------- Steine kommen und gehen ----------

export function landen(feld) {
  ton.klack();
  if (!ruhig()) steinAuf(feld)?.animate([{ transform: "scale(1.5)", opacity: 0 }, { transform: "scale(.96)", opacity: 1, offset: 0.7 }, { transform: "scale(1)" }],
    { duration: 210, easing: "ease-in" });
}

// Vor dem Neuzeichnen aufrufen: legt Abbilder der Steine auf das Brett, die dann abheben.
export function abnehmen(felder, { zittern = false } = {}) {
  if (ruhig()) return;
  for (const feld of felder) {
    const stein = steinAuf(feld);
    if (!stein) continue;
    const { x, y } = mitte(feld);
    const bild = el("div", { klasse: "abbild", style: `left:${anteil(x)};top:${anteil(y)}` }, stein.cloneNode(true));
    buehne().append(bild);
    if (zittern) bild.animate([0, -7, 6, -5, 4, 0].map(n => ({ rotate: `${n}deg` })), { duration: 420, delay: 260 });
    bild.animate([{ transform: "scale(1)", opacity: 1 }, { transform: "scale(1.55)", opacity: 0 }],
      { duration: zittern ? 340 : 190, delay: zittern ? 1000 : 0, easing: "ease-in", fill: "both" }).finished.then(() => bild.remove(), () => bild.remove());
  }
}

// ---------- Urteil ----------

export function urteilZeigen(felder, gilt, danach) {
  return auffuehren(async l => {
    const orte = felder.map(mitte), schnitt = art => orte.reduce((s, o) => s + o[art], 0) / orte.length;
    const s = ding(l, begrenzt(schnitt("x"), 2.6), begrenzt(schnitt("y"), 1), `stempel ${gilt ? "gilt" : "gilt-nicht"}`, gilt ? "Gilt" : "Gilt nicht");
    ton.stempel();
    if (!ruhig()) s.animate([{ transform: "scale(2.2) rotate(-14deg)", opacity: 0 }, { transform: "scale(1) rotate(-6deg)", opacity: 1 }], { duration: 170, easing: "ease-in" });
    await l.warten(1000);
    if (!ruhig()) s.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: "forwards" });
    await l.warten(220);
  }, danach);
}

// ---------- Auslosung und Ende ----------

// Beide ziehen verdeckt einen Stein. lose: in der Reihenfolge, in der die Personen am iPad sitzen.
export function auslosungZeigen(lose, satz, danach) {
  return auffuehren(async l => {
    const karten = lose.map(({ name, buchstabe, punkte }) => el("div", { klasse: "los" },
      el("div", { klasse: "wendestein" }, el("span", { klasse: "stein rueckseite" }), steinBild(buchstabe, punkte)), el("span", {}, name)));
    const text = el("p", {}, satz);
    const tafel = el("div", { klasse: "schleier" }, el("div", { klasse: "lose" }, ...karten), text);
    l.flaeche.append(tafel);
    if (!ruhig()) tafel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
    await l.warten(700);
    for (const k of karten) { k.classList.add("offen"); ton.klack(); await l.warten(650); }
    for (const [i, k] of karten.entries()) k.classList.add(lose[i].beginnt ? "beginnt" : "wartet");
    text.classList.add("da");
    ton.bonus.D();
    await l.warten(2000);
    if (!ruhig()) tafel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: "forwards" });
    await l.warten(250);
  }, danach);
}

// Der Name legt sich Stein für Stein über das Brett. Danach ist das Brett wieder frei.
export function siegZeigen(name, satz) {
  return auffuehren(async l => {
    const zeichen = [...name.toUpperCase()].map((z, i) => {
      const s = steinBild(z, 1);
      s.lastChild.remove();
      s.style.setProperty("--nr", i);
      return z === " " ? el("span", { klasse: "luft" }) : s;
    });
    const zug = el("div", { klasse: "namenszug", style: `--anzahl:${zeichen.length}` }, ...zeichen);
    const tafel = el("div", { klasse: "schleier" }, zug, el("p", { klasse: "da" }, satz));
    l.flaeche.append(tafel);
    if (!ruhig()) tafel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
    for (const _ of zeichen) { await l.warten(90); ton.klack(0.7); }
    await l.warten(250);
    ton.alleSteine();
    await l.warten(3600);
    if (!ruhig()) tafel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: "forwards" });
    await l.warten(400);
  });
}
