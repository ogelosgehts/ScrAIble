// Rechnet die Nachlese aus: Was ging bei einem Zug noch, und welche Züge zeigt der Otter von sich aus?
// Reine Funktionen, getestet in tests.js. Gerechnet wird im Worker, siehe woerterbuch.js.
// Ein Zug ist hier ein Eintrag aus zuegeAus() in verlauf.js.

import { pruefen, rest, restwert, schluessel } from "./aufgabe.js";
import { UNGEWOHNT } from "./daten/zweier.js";
import { LIEBLINGE } from "./daten/lieblinge.js";

const MEHR_AB = 5;        // so viel muss ein Zug samt Rest bringen, damit Blau etwas zu sagen hat. Eine Faustregel.
const HOECHSTENS = 3;     // so viele andere Züge stehen neben dem eigenen
const STATIONEN = 6;      // so viele Züge zeigt der Otter, für beide gleich viele

const woerterVon = (brett, gelegt) => pruefen({ brett }, gelegt).woerter.map(w => w.wort);

// Das Wort, um das es ging. Ein einzelner Stein gehört oft zu zwei Wörtern, dann zählt wie in zugliste() das längere.
const hauptwort = (woerter, gelegt) => gelegt.length > 1 ? woerter[0] : woerter.reduce((a, w) => w.length > a.length ? w : a);

// liste: aus zugliste(), der teuerste zuerst. gilt(wort): Steht es im Wortgraphen? bekannt(wort): Kennt man es?
// gehabt und verworfen: siehe vorwissen().
// Liefert { nr, wer, art, punkte, wort, woerter, merken, fremd, andere, hoechste, gewinnAmRest }.
// andere sind höchstens drei Züge { art, wort, punkte, gelegt, woerter, merken }, art ist rot, blau, gruen oder muschel.
// merken: Wörter mit Merkzettel. fremd: eigene Wörter, die nicht im Wortgraphen stehen.
export function blickwinkel(zug, liste, { gilt, bekannt, gehabt = [], verworfen = [] }) {
  const { nr, wer, art, brett, bank, gelegt, punkte, beutel } = zug, liegt = art === "gelegt";
  const eigene = gelegt.length ? woerterVon(brett, gelegt) : [], wort = eigene.length ? hauptwort(eigene, gelegt) : null;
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
  const liebling = z => LIEBLINGE.has(z.wort.toUpperCase()) && !gehabt.includes(z.wort.toUpperCase());
  const muschel = hoechster(andere.filter(liebling), z => z.wort.length * 1000 + z.punkte);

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

// Welche Züge zeigt der Otter von sich aus? Beide Personen gleich oft, in der Reihenfolge der Partie: [{ nr, wer, art }]
// Tauschen, Passen und abgelehnte Wörter sind nie dabei. ergebnisse: aus blickwinkel()
export function stationen(ergebnisse) {
  const alle = ergebnisse.filter(e => e.art === "gelegt"), nach = (e, art) => e.andere.find(z => z.art === art);
  const WERT = {
    treffer: e => e.punkte >= e.hoechste && e.punkte >= 12 ? e.punkte : 0,
    rot: e => (nach(e, "rot")?.punkte ?? 0) - e.punkte,
    muschel: e => nach(e, "muschel")?.wort.length ?? 0,
    gruen: e => (nach(e, "gruen")?.punkte ?? 0) - e.punkte,
    blau: e => nach(e, "blau") ? e.gewinnAmRest : 0
  };
  const gewaehlt = [], zahl = wer => gewaehlt.filter(g => g.wer === wer).length;
  const suchen = (art, wer = null) => {
    const frei = alle.filter(e => !gewaehlt.some(g => g.nr === e.nr) && zahl(e.wer) < STATIONEN / 2 && (wer === null || e.wer === wer) && WERT[art](e) > 0);
    const beste = frei.sort((a, b) => WERT[art](b) - WERT[art](a) || a.nr - b.nr)[0];
    if (beste) gewaehlt.push({ nr: beste.nr, wer: beste.wer, art });
    return Boolean(beste);
  };
  suchen("treffer", 0); suchen("treffer", 1); // für beide zuerst etwas, das ihnen selbst gelungen ist
  for (const art of ["rot", "muschel", "gruen", "blau"]) suchen(art);
  while (suchen("rot"));
  return gewaehlt.sort((a, b) => a.nr - b.nr);
}
