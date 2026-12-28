// Stellt die Aufgaben für kurz.js zusammen. Reine Funktionen, getestet in tests.js.

import { ZWEIER, FALSCHE, gilt } from "./daten/zweier.js";
import { mischen, zufallszahl } from "./regeln.js";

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
