// Wortgraph lesen und zu einer Stellung alle erlaubten Züge finden. Reine Funktionen, läuft im Browser und in Node.
// Verfahren von Appel und Jacobson: Jeder Zug braucht ein Feld neben einem liegenden Stein (Anker),
// und an jedem Feld ist vorab bekannt, welche Buchstaben quer dazu gültig sind (Kreuzprüfung).

import { BRETT, STEINE, BAENKCHEN, BONUS_ALLE_STEINE, feldName } from "./regeln.js";

export const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ";
export const NUMMER = Object.fromEntries([...ALPHABET].map((b, i) => [b, i]));
const JOKER = ALPHABET.length;
const WERT = [...ALPHABET].map(b => STEINE[b][1]);
const ALLE = 2 ** ALPHABET.length - 1; // je Buchstabe ein Bit

// ---------- Wortgraph ----------

// Eine Liste von Kanten, gebaut von werkzeug/graph-bauen.js. Je Kante: Ziel << 7 | Wortende << 6 | letzte im Knoten << 5 | Buchstabe.
// Ein Knoten ist die Nummer seiner ersten Kante, 0 heißt: Hier geht es nicht weiter.
export const WURZEL = 1;
const ENDE = 64, LETZTE = 32, BUCHSTABE = 31;

export async function entpacken(gepackt) {
  const strom = new Blob([gepackt]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint32Array(await new Response(strom).arrayBuffer());
}

function kante(graph, knoten, buchstabe) {
  if (!knoten) return 0;
  for (let i = knoten; ; i++) {
    if ((graph[i] & BUCHSTABE) === buchstabe) return graph[i];
    if (graph[i] & LETZTE) return 0;
  }
}

export function hat(graph, wort) {
  let knoten = WURZEL, k = 0;
  for (const b of wort) {
    k = kante(graph, knoten, NUMMER[b]);
    if (!k) return false;
    knoten = k >>> 7;
  }
  return Boolean(k & ENDE);
}

export function* alleWoerter(graph, knoten = WURZEL, anfang = "") {
  for (let i = knoten; ; i++) {
    const wort = anfang + ALPHABET[graph[i] & BUCHSTABE];
    if (graph[i] & ENDE) yield wort;
    if (graph[i] >>> 7) yield* alleWoerter(graph, graph[i] >>> 7, wort);
    if (graph[i] & LETZTE) return;
  }
}

// ---------- Stellung ----------

// zeilen: 15 Texte, "." ist leer, ein Kleinbuchstabe ist ein Joker.
// buchstabe: je Feld die Nummer im Alphabet, -1 ist leer. joker: 1, wo ein Joker liegt.
export function stellung(zeilen) {
  const buchstabe = new Int8Array(225).fill(-1), joker = new Uint8Array(225);
  zeilen.forEach((zeile, y) => [...zeile].forEach((b, x) => {
    if (b === ".") return;
    buchstabe[y * 15 + x] = NUMMER[b.toUpperCase()];
    joker[y * 15 + x] = b === b.toUpperCase() ? 0 : 1;
  }));
  return { buchstabe, joker };
}

// Zählt die Steine je Buchstabe, "_" ist der Joker.
export function vorrat(bank) {
  const zahl = new Array(JOKER + 1).fill(0);
  for (const b of bank) zahl[b === "_" ? JOKER : NUMMER[b]]++;
  return zahl;
}

// ---------- Züge ----------

// Ruft melden(punkte, x, y, senkrecht, buchstaben, joker) für jeden Zug auf, x und y sind das Startfeld des Hauptworts.
// Beide Listen gehören dem Generator und ändern sich danach wieder.
// Ein einzelner Stein kann zweimal kommen, einmal je Richtung. Siehe zugliste().
export function alleZuege(graph, { buchstabe: brett, joker }, zahl, melden) {
  const leer = brett.every(b => b < 0);
  for (const senkrecht of [0, 1]) {
    // Ab hier zählt nur noch die Richtung des Worts: r ist die Reihe, s die Stelle darin.
    const feld = senkrecht ? (r, s) => s * 15 + r : (r, s) => r * 15 + s;
    const { erlaubt, quer } = kreuzpruefung(graph, brett, joker, feld);
    for (let r = 0; r < 15; r++) reiheDurchsuchen(r, feld, senkrecht, erlaubt, quer);
  }

  function reiheDurchsuchen(r, feld, senkrecht, erlaubt, quer) {
    const liegt = s => s >= 0 && s < 15 && brett[feld(r, s)] >= 0;
    const anker = new Set();
    for (let s = 0; s < 15; s++) {
      if (liegt(s)) continue;
      if (leer ? r === 7 && s === 7 : quer[r * 15 + s] >= 0 || liegt(s - 1) || liegt(s + 1)) anker.add(s);
    }
    const wort = [], istJoker = [];

    function ausgeben(start) {
      let summe = 0, faktor = 1, querSumme = 0, neue = 0;
      for (let i = 0; i < wort.length; i++) {
        const s = start + i, p = feld(r, s);
        if (brett[p] >= 0) { summe += joker[p] ? 0 : WERT[brett[p]]; continue; }
        neue++;
        const bonus = BRETT[p / 15 | 0][p % 15], mal = bonus === "D" ? 2 : bonus === "T" ? 3 : 1;
        const wert = (istJoker[i] ? 0 : WERT[wort[i]]) * (bonus === "d" ? 2 : bonus === "t" ? 3 : 1);
        summe += wert;
        faktor *= mal;
        if (quer[r * 15 + s] >= 0) querSumme += (quer[r * 15 + s] + wert) * mal;
      }
      const punkte = summe * faktor + querSumme + (neue === BAENKCHEN ? BONUS_ALLE_STEINE : 0);
      melden(punkte, senkrecht ? r : start, senkrecht ? start : r, senkrecht, wort, istJoker);
    }

    // Probiert an einer Stelle jeden Stein, der im Graphen weiterführt. dann(kante) macht mit dem gelegten Stein weiter.
    function probieren(knoten, maske, dann) {
      if (!knoten) return;
      for (let i = knoten; ; i++) {
        const k = graph[i], b = k & BUCHSTABE;
        if (maske >>> b & 1) for (const art of [b, JOKER]) {
          if (!zahl[art]) continue;
          zahl[art]--; wort.push(b); istJoker.push(art === JOKER ? 1 : 0);
          dann(k);
          zahl[art]++; wort.pop(); istJoker.pop();
        }
        if (k & LETZTE) return;
      }
    }

    function nachRechts(s, knoten, start, gelegt) {
      if (s > 14) return;
      const p = feld(r, s);
      if (brett[p] < 0) return probieren(knoten, erlaubt[r * 15 + s], k => {
        if (k & ENDE && !liegt(s + 1)) ausgeben(start);
        nachRechts(s + 1, k >>> 7, start, true);
      });
      const k = kante(graph, knoten, brett[p]);
      if (!k) return;
      wort.push(brett[p]); istJoker.push(joker[p]);
      if (k & ENDE && gelegt && !liegt(s + 1)) ausgeben(start);
      nachRechts(s + 1, k >>> 7, start, gelegt);
      wort.pop(); istJoker.pop();
    }

    for (const a of anker) {
      if (liegt(a - 1)) { // Links liegt schon etwas, das Wort beginnt damit.
        let start = a - 1;
        while (liegt(start - 1)) start--;
        let knoten = WURZEL;
        for (let s = start; s < a && knoten; s++) {
          knoten = kante(graph, knoten, brett[feld(r, s)]) >>> 7;
          wort.push(brett[feld(r, s)]); istJoker.push(joker[feld(r, s)]);
        }
        if (knoten) nachRechts(a, knoten, start, false);
        wort.length = istJoker.length = 0;
        continue;
      }
      // Sonst dürfen links vom Anker eigene Steine liegen, bis zum nächsten Anker. Dort war derselbe Zug schon dran.
      let platz = 0;
      while (platz < BAENKCHEN - 1 && a - platz > 0 && !liegt(a - platz - 1) && !anker.has(a - platz - 1)) platz++;
      const nachLinks = (rest, knoten, n) => {
        nachRechts(a, knoten, a - n, n > 0);
        if (rest) probieren(knoten, ALLE, k => nachLinks(rest - 1, k >>> 7, n + 1));
      };
      nachLinks(platz, WURZEL, 0);
    }
  }
}

// Je freiem Feld: welche Buchstaben quer zur Schreibrichtung ein gültiges Wort ergeben (als Bits)
// und was die Steine dort schon zählen. -1 heißt: Quer liegt nichts daneben.
function kreuzpruefung(graph, brett, joker, feld) {
  const erlaubt = new Uint32Array(225).fill(ALLE), quer = new Int16Array(225).fill(-1);
  for (let r = 0; r < 15; r++) for (let s = 0; s < 15; s++) {
    if (brett[feld(r, s)] >= 0) continue;
    let oben = r, unten = r;
    while (oben > 0 && brett[feld(oben - 1, s)] >= 0) oben--;
    while (unten < 14 && brett[feld(unten + 1, s)] >= 0) unten++;
    if (oben === unten) continue;

    let summe = 0, knoten = WURZEL, maske = 0;
    for (let q = oben; q <= unten; q++) {
      const p = feld(q, s);
      if (q !== r) summe += joker[p] ? 0 : WERT[brett[p]];
      if (q < r) knoten = kante(graph, knoten, brett[p]) >>> 7;
    }
    if (knoten) for (let i = knoten; ; i++) {
      let k = graph[i];
      for (let q = r + 1; q <= unten && k; q++) k = kante(graph, k >>> 7, brett[feld(q, s)]);
      if (k & ENDE) maske |= 1 << (graph[i] & BUCHSTABE);
      if (graph[i] & LETZTE) break;
    }
    erlaubt[r * 15 + s] = maske;
    quer[r * 15 + s] = summe;
  }
  return { erlaubt, quer };
}

// Dieselben Züge als Liste, jeder genau einmal, der teuerste zuerst: { punkte, wort, gelegt }.
// gelegt: Feld und Buchstabe je neuem Stein, zum Beispiel ["H1D", "H3b"]. Kleinbuchstaben sind Joker.
export function zugliste(graph, zeilen, bank) {
  const lage = stellung(zeilen), zuege = new Map();
  alleZuege(graph, lage, vorrat(bank), (punkte, x, y, senkrecht, wort, joker) => {
    const zeichen = wort.map((b, i) => joker[i] ? ALPHABET[b].toLowerCase() : ALPHABET[b]), gelegt = [];
    zeichen.forEach((b, i) => {
      const fx = senkrecht ? x : x + i, fy = senkrecht ? y + i : y;
      if (lage.buchstabe[fy * 15 + fx] < 0) gelegt.push(feldName(fx, fy) + b);
    });
    const schluessel = gelegt.join(), alt = zuege.get(schluessel);
    if (!alt || alt.wort.length < zeichen.length) zuege.set(schluessel, { punkte, wort: zeichen.join(""), gelegt });
  });
  return [...zuege.values()].sort((a, b) => b.punkte - a.punkte);
}
