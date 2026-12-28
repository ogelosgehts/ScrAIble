// iPad und zwei Handys ohne Verbindung: Das Handy scannt den Beutel einmal und rechnet dann selbst mit.
// Person 1 zieht hinten, Person 2 vorn, siehe ziehen() in regeln.js. Reine Funktionen, getestet in tests.js.

import { BAENKCHEN, ziehen, steinInfo } from "./regeln.js";

// Was das Handy sich merkt: { kennung, nr, namen, ich, steine, beutel, leer, vorher }
// beutel: wie beim letzten Scan, ohne die selbst gezogenen. Was die andere Person zieht, weiß das Handy nicht.
// vorher: der Stand vor dem letzten „Gelegt“, zum Rückgängigmachen

const uebernehmen = ({ kennung, nr, namen, baenke, beutel }, ich) =>
  ({ kennung, nr, namen, ich, steine: baenke[ich], beutel, leer: !beutel.length, vorher: null });

// h: bisheriger Stand oder null. ich: wer hier spielt, falls schon gewählt.
// Liefert { h }, { fehler }, { wer: Namen zur Auswahl } oder { frage: true }, wenn die Partie älter aussieht als die eigene.
// Das kann ein altes Foto sein oder ein anderes iPad, dessen Uhr nachgeht. sicher: Die Frage ist schon beantwortet.
export function codeAnnehmen(h, code, ich = null, sicher = false) {
  if (h && code.kennung === h.kennung && code.nr < h.nr) return { fehler: "Das ist ein alter Code. Scanne den, der gerade auf dem iPad steht." };
  if (h && code.kennung < h.kennung && !sicher) return { frage: true };
  const gleicheLeute = h && h.namen.join("\n") === code.namen.join("\n");
  const wer = ich ?? (gleicheLeute ? h.ich : null);
  return wer === null ? { wer: code.namen } : { h: uebernehmen(code, wer) };
}

// Sind nur noch wenige Steine im Beutel, könnten beide denselben ziehen. Dann hilft nur der Code vom iPad.
export const brauchtCode = h => !h.leer && h.beutel.length < BAENKCHEN;

// Die gelegten Steine sind weg, neue kommen nach. null, wenn das Handy dafür den Code braucht.
export function gelegt(h, weg) {
  if (!weg.length || !weg.every(nr => h.steine.includes(nr)) || brauchtCode(h)) return null;
  const steine = h.steine.filter(nr => !weg.includes(nr));
  const { gezogen, rest } = ziehen(h.beutel, BAENKCHEN - steine.length, h.ich === 1);
  return { ...h, steine: [...steine, ...gezogen], beutel: rest, vorher: { steine: h.steine, beutel: h.beutel } };
}

export const zurueck = h => h.vorher ? { ...h, ...h.vorher, vorher: null } : h;

// Beim Tauschen tippt man am iPad nur Nummern an. Die Reihenfolge hängt an der Partie und ist nicht alphabetisch.
// Sie darf nur von den Buchstaben abhängen: Liegen zwei E auf dem Bänkchen, legt das Handy womöglich ein anderes
// aufs Brett als das iPad. Welches von beiden, ist fürs Spiel egal, für die Nummern muss es das auch sein.
export function tauschNummern(steine, kennung) {
  const wert = text => {
    let h = 2166136261;
    for (const z of text) h = Math.imul(h ^ z.codePointAt(0), 16777619);
    h = Math.imul(h ^ h >>> 15, 2246822507);
    return (h ^ h >>> 13) >>> 0;
  };
  const gesehen = {};
  return [...steine].sort((a, b) => a - b).map(nr => {
    const { buchstabe } = steinInfo(nr), wievielter = gesehen[buchstabe] = (gesehen[buchstabe] ?? 0) + 1;
    return { nr, wert: wert(`${kennung}:${buchstabe}${wievielter}:${kennung}`) };
  }).sort((a, b) => a.wert - b.wert || a.nr - b.nr).map(x => x.nr);
}

// Welcher Stein gehört zu dem Buchstaben, den jemand am iPad tippt? Der Joker kommt nie von allein. null: keiner
export const steinFuer = (steine, buchstabe) => steine.find(nr => steinInfo(nr).buchstabe === buchstabe) ?? null;
