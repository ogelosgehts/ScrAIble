// Stellt die Aufgaben für kurz.js und teuer.js zusammen. Reine Funktionen, getestet in tests.js.

import { ZWEIER, FALSCHE, gilt } from "./daten/zweier.js";
import { DREIER, TEUER, gilt as giltKurz, wert } from "./daten/dreier.js";
import { BAENKCHEN, JOKER_BUCHSTABEN as ABC, STEINE, mischen, zufallszahl } from "./regeln.js";

const ALLE = Object.keys(ZWEIER);
export const eins = liste => liste[zufallszahl(liste.length)];

// Zieht ohne Wiederholung, bis alles einmal dran war. Was zuletzt falsch war, kommt in jeder Runde zuerst.
export function stapel(liste) {
  let rest = [];
  return (zuerst = new Set()) => {
    if (!rest.length) rest = mischen(liste).sort((a, b) => zuerst.has(a) - zuerst.has(b));
    return rest.pop();
  };
}

// Für lange Listen: Was zuletzt falsch war, kommt schon zwischendurch wieder dran, nur nicht zweimal hintereinander.
export function stapelMitFalschen(liste, anteil = 1 / 3) {
  const ziehen = stapel(liste);
  let letztes = null;
  return (zuerst = new Set()) => {
    const nochmal = liste.filter(w => zuerst.has(w) && w !== letztes);
    return letztes = nochmal.length && Math.random() < anteil ? eins(nochmal) : ziehen();
  };
}

// ---------- Darf das so liegen? ----------

export const WOERTER = ("ABEND ACHT AFFE ALLEIN AMSEL ANFANG APFEL ARMUT AUGE AUTO BADEN BAUM BEIN BERG BESEN BIRNE BLATT BODEN BOHNE BROT BUCH "
  + "DACH DAME DAUMEN DOSE DRAHT EBENE ECKE EILE EIMER EISEN ENTE ERBSE ERDE ESEL EULE FADEN FARBE FEDER FELD FENSTER FEUER FISCH FLUSS FUCHS "
  + "GABEL GANS GARTEN GEIGE GLAS GOLD GRAS HAFEN HAHN HAMMER HAUS HEMD HERBST HIMMEL HONIG HOSE HUHN HUND IDEE IGEL INSEL JACKE JAHR KAMM KANNE "
  + "KATZE KERZE KINO KOFFER LAMPE LAUB LEITER LICHT LINIE LÖFFEL LÖWE MANTEL MAUER MEER MESSER MILCH MOND MORGEN NADEL NAGEL NASE NEBEL NEST NUDEL "
  + "OFEN OHR OMA OPA ORT PINSEL RABE REGEN REIS RIESE RING ROSE SALZ SAND SCHNEE SEIFE SEIL SOMMER SONNE STEIN SUPPE TAFEL TASSE TEICH TIGER TISCH "
  + "TOMATE TRAUM TÜR UFER UHR VASE VOGEL WAGEN WALD WASSER WEIN WIESE WIND WOLKE WURST ZAHN ZANGE ZAUN ZEBRA ZIEGE ZUCKER ZWEI ÖFEN ÄSTE ÜBEN").split(" ");
const BREIT = 7, PAARE = 3;

// Zwei Wörter versetzt untereinander, mindestens drei Paare. Entweder gelten alle oder genau eins nicht, sonst sieht man es sofort.
export function mauerAufgabe(stimmt = Math.random() < 0.5) {
  for (;;) {
    const oben = eins(WOERTER), unten = eins(WOERTER), ab = Math.floor(Math.random() * oben.length);
    if (oben === unten || oben.length > BREIT || ab + unten.length > BREIT) continue;
    const paare = [...oben.slice(ab)].slice(0, unten.length).map((b, i) => b + unten[i]);
    const ungueltig = paare.filter(p => !gilt(p));
    if (paare.length >= PAARE && ungueltig.length === (stimmt ? 0 : 1)) return { oben, unten, ab, paare, stimmt, ungueltig: ungueltig[0] ?? null };
  }
}

// ---------- Was fehlt? ----------

// gruppe: Eintrag aus GRUPPEN in daten/zweier.js
export function luecke(gruppe) {
  const kette = gruppe.kette ?? gruppe.w, fehlt = eins(kette.filter(gilt));
  // Falsche Antworten teilen einen Buchstaben mit der richtigen.
  const andere = gruppe.falsch ?? [...FALSCHE, ...ALLE].filter(w => !gruppe.w.includes(w) && !gruppe.nicht?.includes(w) && [...w].some(b => fehlt.includes(b)));
  return { kette, fehlt, antworten: mischen([fehlt, ...mischen(andere).slice(0, 3)]) };
}

// ---------- Teure Steine ----------

const SACK = Object.entries(STEINE).flatMap(([b, [anzahl]]) => b === "_" ? [] : Array(anzahl).fill(b));
const ohne = (steine, weg) => {
  const rest = [...steine];
  for (const b of weg) { const i = rest.indexOf(b); if (i < 0) return null; rest.splice(i, 1); }
  return rest;
};

// Welche Zweier und Dreier wird man mit diesen Steinen und dem teuren Stein b los? Das teuerste Wort zuerst.
export const wegMit = (b, bank) => [...ALLE, ...DREIER].filter(w => w.includes(b) && ohne(bank, w)).sort((p, q) => wert(q) - wert(p));

// Ein Bänkchen, auf dem wort liegt, der Rest kommt aus dem Beutel.
export function wegAufgabe(b, wort) {
  const bank = mischen([...wort, ...mischen(ohne(SACK, wort)).slice(0, BAENKCHEN - wort.length)]);
  return { bank, loesungen: wegMit(b, bank) };
}

// Ein Dreier ab zehn Punkten und drei, die etwas weniger bringen
const ABSTAND = 5;
export function mehrAufgabe(beste) {
  const andere = DREIER.filter(w => wert(w) < wert(beste) && wert(w) >= wert(beste) - ABSTAND);
  return mischen([beste, ...mischen(andere).slice(0, 3)]);
}

// Zwei Buchstaben mit einem teuren Stein, und einer fehlt: "BÖ_", "_EX" oder "T_P". Nur wo mehrere passen.
export const passt = muster => ABC.filter(c => giltKurz(muster.replace("_", c)));
export const MUSTER = [...new Set(DREIER.flatMap(w => [0, 1, 2].map(i => `${w.slice(0, i)}_${w.slice(i + 1)}`)))]
  .filter(m => TEUER.some(b => m.includes(b)) && passt(m).length > 1);
// Der Zweier, der schon daliegt, sonst null
export const zweierIn = muster => { const w = muster.replace("_", ""); return muster[1] !== "_" && gilt(w) ? w : null; };
