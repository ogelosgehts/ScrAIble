// Rechnet die Nachlese aus: Was ging bei einem Zug noch, und welche Züge zeigt der Otter von sich aus?
// Reine Funktionen, getestet in tests.js. Gerechnet wird im Worker, siehe woerterbuch.js.
// Ein Zug ist hier ein Eintrag aus zuegeAus() in verlauf.js.

import { pruefen, rest, restwert, schluessel } from "./aufgabe.js";
import { UNGEWOHNT } from "./daten/zweier.js";
import { LIEBLINGE } from "./daten/lieblinge.js";
import { WITZE, stammVon } from "./daten/witze.js";
import { hauptwort, endstandVon, rundenVon } from "./verlauf.js";

const MEHR_AB = 5;        // so viel muss ein Zug samt Rest bringen, damit Blau etwas zu sagen hat. Eine Faustregel.
const HOECHSTENS = 3;     // so viele andere Züge stehen neben dem eigenen
const STATIONEN = { 2: 3, 3: 2, 4: 2, 5: 1, 6: 1 }; // so viele Züge zeigt der Otter je Person: zusammen nie mehr als acht

const woerterVon = (brett, gelegt) => pruefen({ brett }, gelegt).woerter.map(w => w.wort);

// liste: aus zugliste(), der teuerste zuerst. gilt(wort): Steht es im Wortgraphen? bekannt(wort): Kennt man es?
// gehabt und verworfen: siehe vorwissen(). neulich: Lieblingswörter aus den letzten Partien. Die kommen nur, wenn sonst keins passt.
// Liefert { nr, wer, art, punkte, wort, woerter, merken, fremd, andere, hoechste, gewinnAmRest }.
// andere sind höchstens drei Züge { art, wort, punkte, gelegt, woerter, merken }, art ist rot, blau, gruen oder muschel.
// merken: Wörter mit Merkzettel. fremd: eigene Wörter, die nicht im Wortgraphen stehen.
export function blickwinkel(zug, liste, { gilt, bekannt, gehabt = [], verworfen = [], neulich = [] }) {
  const { nr, wer, art, brett, bank, gelegt, beutel } = zug, punkte = zug.punkte - (zug.bonus ?? 0), liegt = art === "gelegt";
  const eigene = gelegt.length ? woerterVon(brett, gelegt) : [], wort = hauptwort(zug).toUpperCase() || null;
  const eigener = schluessel(gelegt), merken = woerter => woerter.filter(w => UNGEWOHNT.includes(w));
  const kennt = w => bekannt(w) || LIEBLINGE.has(w); // TÜMPEL ist selten, aber jeder kennt ihn
  const gelaeufig = liste.filter(z => woerterVon(brett, z.gelegt).every(w => kennt(w) && !verworfen.includes(w)));
  const andere = gelaeufig.filter(z => schluessel(z.gelegt) !== eigener);
  const samtRest = z => z.punkte + restwert(rest([...bank], z.gelegt)), eigenerRest = samtRest({ punkte, gelegt });
  const hoechster = (zuege, wert) => zuege.reduce((a, z) => !a || wert(z) > wert(a) ? z : a, null);

  const selbesWort = z => z.wort.toUpperCase() === wort, mehr = andere.filter(z => z.punkte > punkte);
  const rot = mehr.find(z => !selbesWort(z)) ?? null;
  // Ist der Beutel leer, zählt der Rest nichts mehr. Und wer getauscht hat, hat genau dafür schon etwas getan.
  const blau = liegt && beutel ? hoechster(andere, samtRest) : null;
  const gruen = liegt ? mehr.find(selbesWort) ?? null : null;
  const schon = new Set(gehabt.map(stammVon)), letztens = new Set(neulich.map(stammVon));
  const liebling = z => LIEBLINGE.has(z.wort.toUpperCase()) && !schon.has(stammVon(z.wort.toUpperCase()));
  // Erst etwas Neues, dann etwas mit einem eigenen Witz, dabei lieber HAI als HAIS, dann das längste
  const reiz = z => { const w = z.wort.toUpperCase(); return (letztens.has(stammVon(w)) ? 0 : 1e6) + (WITZE.has(w) ? stammVon(w) === w ? 2e5 : 1e5 : 0) + w.length * 1000 + z.punkte; };
  const muschel = hoechster(andere.filter(liebling), reiz);

  const gezeigt = [], dazu = (art, z) => {
    if (!z || gezeigt.some(l => schluessel(l.gelegt) === schluessel(z.gelegt))) return;
    const woerter = woerterVon(brett, z.gelegt);
    gezeigt.push({ art, wort: z.wort.toUpperCase(), punkte: z.punkte, gelegt: z.gelegt, woerter, merken: merken(woerter) });
  };
  dazu("rot", rot);
  if (blau && blau.punkte < (rot?.punkte ?? punkte + 1) && samtRest(blau) >= eigenerRest + MEHR_AB) dazu("blau", blau);
  dazu("gruen", gruen);
  dazu("muschel", muschel);
  return {
    nr, wer, art, punkte, wort, woerter: eigene, merken: merken(eigene), fremd: eigene.filter(w => !gilt(w)),
    andere: gezeigt.slice(0, HOECHSTENS), hoechste: gelaeufig[0]?.punkte ?? 0, gewinnAmRest: blau ? samtRest(blau) - eigenerRest : 0
  };
}

// Was der Otter schon weiß, bevor er den nächsten Zug ansieht. fertig: die Ergebnisse davor.
// gehabt: Lieblingswörter, die er schon gezeigt hat. Jedes kommt nur einmal je Partie.
// verworfen: Wörter, die ihr abgelehnt habt. Die schlägt er nicht vor, auch wenn sie im Wortgraphen stehen.
export function vorwissen(zuege, fertig) {
  const woerter = art => zuege.filter(z => z.art === art).flatMap(z => woerterVon(z.brett, z.gelegt)), angenommen = woerter("gelegt");
  return {
    gehabt: fertig.flatMap(e => e.andere.filter(z => z.art === "muschel").map(z => z.wort)),
    verworfen: woerter("abgelehnt").filter(w => !angenommen.includes(w))
  };
}

// Welche Züge zeigt der Otter von sich aus? Jede Person gleich oft, in der Reihenfolge der Partie: [{ nr, wer, art }]
// Tauschen, Passen und abgelehnte Wörter sind nie dabei. ergebnisse: aus blickwinkel()
export function stationen(ergebnisse, personen = 2) {
  const alle = ergebnisse.filter(e => e.art === "gelegt"), nach = (e, art) => e.andere.find(z => z.art === art);
  const WERT = {
    treffer: e => e.punkte >= e.hoechste && e.punkte >= 12 ? e.punkte : 0,
    rot: e => (nach(e, "rot")?.punkte ?? 0) - e.punkte,
    // Etwas zum Lachen: am liebsten ein Wort mit eigenem Witz, das ihr selbst gelegt habt
    muschel: e => WITZE.has(e.wort) ? 200 : WITZE.has(nach(e, "muschel")?.wort) ? 100 + nach(e, "muschel").wort.length : nach(e, "muschel")?.wort.length ?? 0,
    gruen: e => (nach(e, "gruen")?.punkte ?? 0) - e.punkte,
    blau: e => nach(e, "blau") ? e.gewinnAmRest : 0
  };
  const gewaehlt = [], zahl = wer => gewaehlt.filter(g => g.wer === wer).length;
  const suchen = (art, wer = null) => {
    const frei = alle.filter(e => !gewaehlt.some(g => g.nr === e.nr) && zahl(e.wer) < STATIONEN[personen] && (wer === null || e.wer === wer) && WERT[art](e) > 0);
    const beste = frei.sort((a, b) => WERT[art](b) - WERT[art](a) || a.nr - b.nr)[0];
    if (beste) gewaehlt.push({ nr: beste.nr, wer: beste.wer, art });
    return Boolean(beste);
  };
  for (let wer = 0; wer < personen; wer++) suchen("treffer", wer); // für jede Person zuerst etwas, das ihr selbst gelungen ist
  for (const art of ["rot", "muschel", "gruen", "blau"]) suchen(art);
  while (suchen("rot"));
  return gewaehlt.sort((a, b) => a.nr - b.nr);
}

// ---------- Kurve ----------

// Wie viele Punkte hat jede Person nach jeder Runde? werte: [0, 22, 38, …], der letzte Wert kommt nach der Abrechnung, dann steht
// da dasselbe wie auf dem Zettel. raus: aus ausgestiegen(). Wer aussteigt, hat danach keine Werte mehr.
// Liefert { runden, reihen: [{ wer, raus, werte }] }.
export function punktestaende(zuege, abrechnung, raus = []) {
  const runden = rundenVon(zuege), staende = [abrechnung.map(() => 0), ...runden.map(r => r.at(-1).stand), endstandVon(zuege, abrechnung)];
  const bis = abrechnung.map((_, wer) => raus.includes(wer) ? runden.findLastIndex(r => r.some(z => z.wer === wer)) + 1 : staende.length - 1);
  return { runden, reihen: bis.map((letzte, wer) => ({ wer, raus: raus.includes(wer), werte: staende.slice(0, letzte + 1).map(stand => stand[wer]) })) };
}

// Dasselbe als Abstand zur Spitze, für rennenSatz(): [0, -12, 0, …], 0 heißt vorn. Zu zweit gibt es dafür vorsprung() in verlauf.js.
// Wer aussteigt, zählt danach auch nicht mehr als Spitze.
export function rueckstaende(zuege, abrechnung, raus = []) {
  const { runden, reihen } = punktestaende(zuege, abrechnung, raus), spitze = i => Math.max(...reihen.map(r => r.werte[i] ?? -Infinity));
  return { runden, reihen: reihen.map(r => ({ ...r, werte: r.werte.map((p, i) => p - spitze(i)) })) };
}

// Dieselbe Kurve in Worten, zum Vorlesen. Liegen mehrere gleichauf an der Spitze, führt niemand.
export function rennenSatz(namen, { reihen }) {
  const bisEnde = reihen.filter(r => !r.raus), letzte = bisEnde[0].werte.length - 1, punkte = n => `${n} ${n === 1 ? "Punkt" : "Punkten"}`;
  const und = wen => wen.map(r => namen[r.wer]).join(", ").replace(/, ([^,]*)$/, " und $1");
  const fuehrt = i => { const vorn = reihen.filter(r => r.werte[i] === 0); return vorn.length === 1 ? vorn[0].wer : null; };
  const fuehrung = bisEnde[0].werte.map((_, runde) => ({ wer: fuehrt(runde), runde })).filter(f => f.wer !== null);
  const wechsel = fuehrung.filter((f, i) => i && f.wer !== fuehrung[i - 1].wer).length;
  const sieger = bisEnde.filter(r => !r.werte[letzte]), abstand = Math.max(...bisEnde.filter(r => !sieger.includes(r)).map(r => r.werte[letzte]));
  const vor = sieger.length === 1 ? `mit ${punkte(-abstand)} vor ${und(bisEnde.filter(r => r.werte[letzte] === abstand))}` : "", gleichauf = `liegen ${und(sieger)} gleichauf`;
  const aufgehoert = reihen.filter(r => r.raus).map(r => ` ${namen[r.wer]} hat ${r.werte.length > 1 ? `nach Runde ${r.werte.length - 1}` : "gleich am Anfang"} aufgehört.`).join("");
  const satz = () => {
    if (!fuehrung.length) return "Ihr wart die ganze Partie gleichauf.";
    if (wechsel > 1) return `Die Führung hat ${wechsel}-mal gewechselt, am Ende ${vor ? `liegt ${und(sieger)} ${vor}` : gleichauf}.`;
    if (vor && !wechsel) return `${und(sieger)} lag die ganze Partie vorn, am Ende ${vor}.`;
    const davor = vor ? fuehrung.filter(f => f.wer !== sieger[0].wer).at(-1) : fuehrung.at(-1);
    return `${namen[davor.wer]} lag ${davor.runde === letzte - 1 ? "bis zur Abrechnung" : `bis Runde ${davor.runde}`} vorn, am Ende ${vor ? `${und(sieger)} ${vor}` : gleichauf}.`;
  };
  return satz() + aufgehoert;
}
