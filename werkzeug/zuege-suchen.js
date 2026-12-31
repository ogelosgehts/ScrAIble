// Sucht neue Turnierzüge für daten/aufgaben.js: Der Rechner spielt mit Alltagswörtern gegen sich selbst
// und meldet Stellungen, in denen der beste Zug eine Aufgabe hergibt. Je Treffer eine Zeile JSON.
//   node werkzeug/zuege-suchen.js zuege <Häufigkeitsliste> <Startwert> <Sekunden> > treffer.jsonl
//   node werkzeug/zuege-suchen.js endspiel <Häufigkeitsliste> <Startwert> <Sekunden> > treffer.jsonl
// Hat sich die Wortliste geändert, prüft es die vorhandenen: Stimmen Zahl der Züge, teuerster Zug, Rest und Endstände noch?
//   node werkzeug/zuege-suchen.js nachrechnen <Häufigkeitsliste> [Nummern …]
// Die Häufigkeitsliste ist content/2018/de/de_50k.txt aus https://github.com/hermitdave/FrequencyWords (CC BY-SA 4.0).
// Sie bestimmt nur, welche Wörter als bekannt gelten, und gehört nicht ins Projekt.
//
// Die Treffer sind Rohmaterial. Auswählen, begründen (satz), eine nr vergeben und bei Endspielen einen rueckstand
// festlegen, bei dem nur gute Züge gewinnen: Das bleibt Handarbeit, denn viele Treffer sind korrekt, aber langweilig.
// Vorher node werkzeug/luecken-suchen.js treffer.jsonl: Es sortiert aus, wo ein Wort besser wäre, das unserer Liste fehlt.

import fs from "node:fs";
import { alleSteine, steinInfo, STEINE, BAENKCHEN, bonusAuf, feldPos, mischen } from "../regeln.js";
import { entpacken, alleWoerter, zugliste } from "../zuggenerator.js";
import { ZWEIER } from "../daten/zweier.js";
import { AUFGABEN } from "../daten/aufgaben.js";
import { pruefen, rest, restwert, schluessel } from "../aufgabe.js";
import { graphBauen } from "./graph-bauen.js";

const [was, liste, startwert, sekunden] = process.argv.slice(2);
if (!["zuege", "endspiel", "nachrechnen"].includes(was) || !liste) {
  console.error("node werkzeug/zuege-suchen.js zuege|endspiel <Häufigkeitsliste> <Startwert> <Sekunden>\nnode werkzeug/zuege-suchen.js nachrechnen <Häufigkeitsliste> [Nummern …]");
  process.exit(1);
}
const nachrechnen = was === "nachrechnen", schluss = nachrechnen ? 0 : Date.now() + (Number(sekunden) || 50) * 1000;

// Derselbe Startwert findet dieselben Stellungen
let zustand = nachrechnen ? 1 : Number(startwert) || 1;
function zufall(n) {
  zustand = zustand + 0x6D2B79F5 | 0;
  let t = Math.imul(zustand ^ zustand >>> 15, 1 | zustand);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return Math.floor(((t ^ t >>> 14) >>> 0) / 2 ** 32 * n);
}

// ---------- Wortschatz ----------

const rang = new Map();
fs.readFileSync(liste, "utf8").split("\n").forEach((zeile, i) => {
  const wort = zeile.split(" ")[0].replace(/ß/g, "ss").toUpperCase();
  if (wort && !rang.has(wort)) rang.set(wort, i + 1);
});
const alle = await entpacken(fs.readFileSync(new URL("../daten/woerter.bin", import.meta.url)));
const selten = w => rang.get(w) ?? Infinity;
const LEICHTE_ZWEIER = Object.keys(ZWEIER).filter(w => !/[QXY]/.test(w));
const alltag = graphBauen(new Set([...LEICHTE_ZWEIER, ...[...alleWoerter(alle)].filter(w => w.length > 2 && selten(w) <= 25000)]));
const bekannt = w => w.length === 2 || selten(w) < 30000;

// ---------- Stellung ----------

const beutelVoll = () => mischen(alleSteine().map(nr => steinInfo(nr).buchstabe), zufall);

function legen(brett, gelegt) {
  const neu = brett.map(zeile => [...zeile]);
  for (const g of gelegt) { const { x, y } = feldPos(g.slice(0, -1)); neu[y][x] = g.at(-1); }
  return neu.map(zeile => zeile.join(""));
}

const wert = steine => steine.reduce((summe, b) => summe + (b === "_" ? 0 : STEINE[b][1]), 0);
const kurz = z => ({ wort: z.wort, p: z.punkte, ent: z.gelegt.join() });
const melden = treffer => console.log(JSON.stringify(treffer));

// Was in jeder Aufgabe steht, egal aus welchem Thema
function grundlage(th, brett, bank, zug, zuege) {
  const { woerter, punkte } = pruefen({ brett }, zug.gelegt);
  if (punkte !== zug.punkte) throw new Error(`Generator ${zug.punkte}, Regeln ${punkte}: ${zug.gelegt}`);
  return { th, brett, bank: bank.join(""), ...kurz(zug), woerter: woerter.map(w => [w.wort, w.punkte]), zuege: zuege.length, max: zuege[0].punkte };
}

// ---------- Züge mit vollem Beutel ----------

// Passt der Zug zu einem Thema aus aufgabe.js? "rest" wird eigens gesucht.
function thema(brett, zug, woerter) {
  if (zug.gelegt.length === BAENKCHEN) return "alle";
  if (woerter.length >= 4) return "mauer";
  const danach = legen(brett, zug.gelegt), liegt = (x, y) => (danach[y]?.[x] ?? ".") !== ".";
  const zweimal = zug.gelegt.some(g => {
    const { x, y } = feldPos(g.slice(0, -1)), b = g.at(-1);
    return b in STEINE && STEINE[b][1] >= 6 && bonusAuf(g.slice(0, -1))
      && (liegt(x - 1, y) || liegt(x + 1, y)) && (liegt(x, y - 1) || liegt(x, y + 1));
  });
  if (zweimal) return "doppelt";
  return zug.wort.length - zug.gelegt.length >= 3 ? "vorn" : null;
}

const punkteUndRest = (bank, z) => z.punkte + restwert(rest(bank, z.gelegt));
const besterNachRest = (zuege, bank) => zuege.reduce((a, b) => !a || punkteUndRest(bank, b) > punkteUndRest(bank, a) ? b : a, null);

// Spielt nach beiden Zügen zwei Halbzüge weiter, mit denselben Ziehungen für beide.
// Ergebnis wie sim in daten/aufgaben.js: Vorteil, Unsicherheit, nächster eigener Zug nach a und nach b.
function simulieren(brett, bank, a, b, mal = 100) {
  const ungesehen = beutelVoll();
  for (const s of [...brett.join("").replaceAll(".", ""), ...bank]) ungesehen.splice(ungesehen.indexOf(s === s.toUpperCase() ? s : "_"), 1);
  const abstand = [], naechster = [0, 0];
  for (let i = 0; i < mal; i++) {
    const beutel = mischen(ungesehen, zufall);
    const [wa, wb] = [a, b].map((zug, k) => {
      const behalten = rest(bank, zug.gelegt), danach = legen(brett, zug.gelegt), drueben = beutel.slice(0, BAENKCHEN);
      const gegenzug = besterNachRest(zugliste(alltag, danach, drueben), drueben);
      const ich = [...behalten, ...beutel.slice(BAENKCHEN, 2 * BAENKCHEN - behalten.length)];
      const weiter = besterNachRest(zugliste(alltag, gegenzug ? legen(danach, gegenzug.gelegt) : danach, ich), ich);
      naechster[k] += (weiter?.punkte ?? 0) / mal;
      return zug.punkte - (gegenzug?.punkte ?? 0) + (weiter ? punkteUndRest(ich, weiter) : 0);
    });
    abstand.push(wa - wb);
  }
  const mittel = abstand.reduce((x, y) => x + y) / mal;
  const streuung = Math.sqrt(abstand.reduce((summe, x) => summe + (x - mittel) ** 2, 0)) / mal;
  return [Number(mittel.toFixed(1)), Number((2 * streuung).toFixed(1)), ...naechster.map(Math.round)];
}

function zuegePruefen(brett, bank, beutel) {
  const zuege = zugliste(alle, brett, bank);
  if (zuege.length <= 20) return;
  const teuerster = zuege[0], bester = besterNachRest(zuege, bank);
  const woerter = z => pruefen({ brett }, z.gelegt).woerter.map(w => w.wort);
  const alleBekannt = z => woerter(z).every(bekannt);
  const naheliegend = zugliste(alltag, brett, bank)[0];
  if (!alleBekannt(bester)) return;

  if (bester !== teuerster) {
    const vorsprung = punkteUndRest(bank, bester) - punkteUndRest(bank, teuerster);
    if (vorsprung < 6 || teuerster.punkte - bester.punkte < 2 || beutel.length <= 25 || !alleBekannt(teuerster)) return;
    const sim = simulieren(brett, bank, bester, teuerster);
    if (sim[0] - sim[1] < 3) return; // hält der Nachrechnung nicht stand
    const uebrig = z => rest(bank, z.gelegt).join("");
    return melden({ ...grundlage("rest", brett, bank, bester, zuege), gier: { ...kurz(teuerster), rest: uebrig(teuerster) }, rest: uebrig(bester), sim });
  }
  const zweiter = zuege.find(z => schluessel(z.gelegt) !== schluessel(bester.gelegt));
  const th = thema(brett, bester, woerter(bester));
  if (th && bester.punkte >= 24 && bester.punkte - zweiter.punkte >= 5) {
    melden({ ...grundlage(th, brett, bank, bester, zuege), naheliegend: naheliegend && kurz(naheliegend), zweiter: kurz(zweiter) });
  }
}

// ---------- Endspiel ----------

// Punkteabstand, der ab hier noch dazukommt, aus Sicht der Person am Zug. Beide spielen perfekt.
// Wer nichts mehr legt, bekommt den Rest gegenüber. Nach zweimal Passen verlieren beide ihren eigenen Rest.
function abstandVon(brett, ich, du, gepasst, unten, oben, budget) {
  if (--budget.knoten < 0) throw budget;
  let best = -Infinity;
  const fertig = z => z.gelegt.length === ich.length ? 2 * wert(du) : 0;
  for (const z of zugliste(alle, brett, ich).sort((a, b) => b.punkte + fertig(b) - a.punkte - fertig(a))) {
    best = Math.max(best, nachZug(brett, ich, du, z, unten, oben, budget));
    unten = Math.max(unten, best);
    if (unten >= oben) return best;
  }
  return Math.max(best, gepasst ? wert(du) - wert(ich) : -abstandVon(brett, du, ich, true, -oben, -unten, budget));
}

function nachZug(brett, ich, du, z, unten, oben, budget) {
  const behalten = rest(ich, z.gelegt);
  if (!behalten.length) return z.punkte + wert(du);
  return z.punkte - abstandVon(legen(brett, z.gelegt), du, behalten, false, z.punkte - oben, z.punkte - unten, budget);
}

const bewerten = (brett, bank, gegner, zuege, knoten) => zuege.map(z => ({ ...z, abstand: nachZug(brett, bank, gegner, z, -Infinity, Infinity, { knoten }) }));
const werteVon = bewertet => Object.fromEntries(bewertet.map(z => [schluessel(z.gelegt), z.abstand]));

function endspielPruefen(brett, bank, gegner) {
  const zuege = zugliste(alle, brett, bank);
  if (zuege.length < 6) return;
  let bewertet;
  try { bewertet = bewerten(brett, bank, gegner, zuege, 2500); } catch (fehler) {
    if ("knoten" in fehler) return; // zu viele Möglichkeiten
    throw fehler;
  }
  const [bester, zweiter] = bewertet.toSorted((a, b) => b.abstand - a.abstand);
  const teuerster = bewertet.toSorted((a, b) => b.punkte - a.punkte || b.abstand - a.abstand)[0];
  if (bester.abstand - zweiter.abstand < 3 || teuerster.punkte <= bester.punkte || bester.abstand - teuerster.abstand < 4) return;
  if (!pruefen({ brett }, bester.gelegt).woerter.every(w => bekannt(w.wort))) return;
  melden({ ...grundlage("endspiel", brett, bank, bester, zuege), gegner: gegner.join(""), teuer: kurz(teuerster), werte: werteVon(bewertet) });
}

// ---------- Vorhandene nachrechnen ----------

const RIVALEN = 4; // so viele Züge mit dem besten Rest treten bei „Weniger ist mehr“ gegen die Lösung an, dazu der teuerste

function nochmalRechnen(m) {
  const bank = [...m.bank], zuege = zugliste(alle, m.brett, bank), selber = z => schluessel(z.gelegt) === schluessel(m.ent.split(","));
  const sagen = text => console.log(`Rätsel ${m.nr} (${m.wort}, ${m.p}): ${text}`), zeigen = z => `${z.wort} ${z.punkte} (${z.gelegt.join()})`;
  if (zuege.length !== m.zuege) sagen(`${zuege.length} Züge statt ${m.zuege}`);
  if (zuege[0].punkte !== m.max) sagen(`der teuerste bringt ${zuege[0].punkte} statt ${m.max}: ${zeigen(zuege[0])}`);
  if (m.th === "rest") {
    const loesung = zuege.find(z => z.gelegt.join() === m.ent), nachRest = zuege.filter(z => !selber(z)).sort((a, b) => punkteUndRest(bank, b) - punkteUndRest(bank, a));
    for (const z of new Set([zuege.find(z => z.gelegt.join() === m.gier.ent), zuege[0], ...nachRest.slice(0, RIVALEN)])) sagen(`Vorteil gegen ${zeigen(z)}: ${simulieren(m.brett, bank, loesung, z).join(", ")}`);
  }
  if (m.th !== "endspiel") return;
  const werte = werteVon(bewerten(m.brett, bank, [...m.gegner], zuege, Infinity)), anders = [...new Set([...Object.keys(werte), ...Object.keys(m.werte)])].filter(k => werte[k] !== m.werte[k]);
  sagen(anders.length ? `andere Endstände: ${anders.map(k => `${k} ${m.werte[k]} → ${werte[k]}`).join("; ")}` : "Endstände stimmen");
}

if (nachrechnen) for (const m of AUFGABEN) if (!startwert || process.argv.slice(4).includes(String(m.nr))) nochmalRechnen(m);

// ---------- Partien ----------

while (Date.now() < schluss) {
  const beutel = beutelVoll(), baenke = [beutel.splice(0, BAENKCHEN), beutel.splice(0, BAENKCHEN)];
  let brett = Array(15).fill(".".repeat(15)), ohneZug = 0;
  for (let nr = 0; ohneZug < 3 && Date.now() < schluss; nr++) {
    const bank = baenke[nr % 2], gegner = baenke[1 - nr % 2];
    if (was === "zuege" && beutel.length <= 8) break;
    if (was === "zuege" && nr >= 2) zuegePruefen(brett, bank, beutel);
    if (was === "endspiel" && !beutel.length && bank.length >= 2 && bank.length <= 5 && gegner.length <= 4) endspielPruefen(brett, bank, gegner);

    const zuege = zugliste(alltag, brett, bank);
    if (!zuege.length) {
      ohneZug++;
      if (beutel.length >= BAENKCHEN) { baenke[nr % 2] = beutel.splice(0, BAENKCHEN); beutel.push(...bank); }
      continue;
    }
    ohneZug = 0;
    const zug = zuege[Math.min(zufall(12), zufall(12), zuege.length - 1)]; // eher gut, aber nicht immer der beste
    brett = legen(brett, zug.gelegt);
    const behalten = rest(bank, zug.gelegt);
    baenke[nr % 2] = [...behalten, ...beutel.splice(0, BAENKCHEN - behalten.length)];
    if (!baenke[nr % 2].length) break;
  }
}
