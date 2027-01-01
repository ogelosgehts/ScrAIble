// Aus einer beendeten Partie „Alle gleichzeitig“ wird, was die Nachlese braucht. Reine Funktionen, getestet in tests.js.
// verlauf: je Runde { bank, wer, zuege }, siehe runde.js. bank: das Bänkchen für alle, wer: hatte das beste Wort oder null,
// zuege: je Platz "12 H8H H9U", Punkte und gelegte Steine wie in verlauf.js, oder "" für nichts

import { feldPos } from "./regeln.js";
import { LEER, brettDanach, hauptwort, reichtAus } from "./verlauf.js";
import { ART, rangliste } from "./runde.js";

export const IN_DER_KURVE = 6; // mehr Linien hält niemand auseinander, und mehr Stifte hat der Otter nicht
const STELLEN = 6;             // so viele Runden zeigt der Otter von sich aus

export const istRundenpartie = partie => partie?.art === ART;

// Was von einer Partie bleibt. Wer vorn lag, steht vorn. ich: Dieser Platz soll auch zu zwanzigst in der Kurve sein.
export function rundenpartieAus(s, ich = null) {
  if (s.phase !== "ende" || !s.verlauf) return null;
  const reihe = rangliste(s).map(l => l.wer), meins = reihe.indexOf(ich);
  if (meins >= IN_DER_KURVE) reihe.splice(IN_DER_KURVE - 1, 0, ...reihe.splice(meins, 1));
  const partie = {
    art: ART, namen: reihe.map(i => s.spieler[i].name), raus: reihe.flatMap((i, platz) => s.spieler[i].raus ? [platz] : []),
    verlauf: s.verlauf.map(r => ({ bank: r.bank, wer: r.wer === null ? null : reihe.indexOf(r.wer), zuege: reihe.map(i => r.zuege[i] ?? "") }))
  };
  const punkte = rundenLesen(partie)?.punkte;
  return punkte && reihe.every((i, platz) => s.spieler[i].punkte === punkte[platz]) ? partie : null;
}

// Liefert { zuege, einzeln, punkte } oder null, wenn etwas nicht stimmt oder niemand je etwas gelegt hat.
// zuege: je Runde ein Zug wie aus zuegeAus(), der beste, dazu leute: was alle hatten, das beste zuerst, als [{ wer, punkte, gelegt, wort }]
// einzeln: je Person und Runde ein Zug, nur für die Kurve. nr ist auch dort die Runde.
export function rundenLesen(partie) {
  const { namen, raus = [], verlauf } = partie ?? {}, gut = liste => Array.isArray(liste);
  if (!istRundenpartie(partie) || !gut(namen) || namen.length < 2 || !namen.every(n => typeof n === "string" && n) || !gut(raus) || !gut(verlauf)) return null;
  const zuege = [], einzeln = [];
  let brett = LEER, stand = namen.map(() => 0);
  const bis = namen.map((_, wer) => raus.includes(wer) ? verlauf.findLastIndex(r => r.zuege?.[wer]) : verlauf.length - 1); // wer ausgestiegen ist, hat danach keine Linie mehr
  for (const [nr, r] of verlauf.entries()) {
    if (typeof r?.bank !== "string" || !gut(r.zuege) || r.zuege.length !== namen.length) return null;
    const leute = r.zuege.flatMap((text, wer) => {
      if (!text) return [];
      const [punkte, ...gelegt] = text.split(" ");
      return [{ wer, punkte: Number(punkte), gelegt }];
    });
    const passt = l => Number.isInteger(l.punkte) && l.gelegt.length > 0 && reichtAus(r.bank, l.gelegt) && l.gelegt.every(g => { const { x, y } = feldPos(g.slice(0, -1)) ?? {}; return brett[y]?.[x] === "."; });
    if (!leute.every(passt) || Boolean(leute.length) !== (r.wer !== null)) return null;
    for (const l of leute) l.wort = hauptwort({ brett, gelegt: l.gelegt }).toUpperCase();
    leute.sort((a, b) => (b.wer === r.wer) - (a.wer === r.wer) || b.punkte - a.punkte || a.wer - b.wer);
    const beste = leute[0];
    if (beste && beste.wer !== r.wer) return null;
    stand = stand.map((p, wer) => p + (leute.find(l => l.wer === wer)?.punkte ?? 0));
    const immer = { nr, zugNr: nr + 1, bank: r.bank, brett, beutel: 0, stand }; // beutel 0: Was übrig bleibt, gehört hier niemandem, also rät der Otter nicht dazu
    const nichts = { art: "nichts", punkte: 0, gelegt: [] };
    zuege.push({ ...immer, ...beste ? { ...beste, art: "gelegt" } : { wer: 0, ...nichts }, leute });
    for (let wer = 0; wer < Math.min(namen.length, IN_DER_KURVE); wer++) if (nr <= bis[wer]) einzeln.push({ ...immer, wer, ...nichts, ...leute.some(l => l.wer === wer) ? { ...leute.find(l => l.wer === wer), art: "gelegt" } : {} });
    if (beste) brett = brettDanach(brett, beste.gelegt);
  }
  return zuege.some(z => z.leute.length) ? { zuege, einzeln, punkte: stand } : null;
}

// Welche Runden zeigt der Otter von sich aus? Wo viel mehr ging, wo schon alles da war und wo ein Fundstück liegt.
// ergebnisse: je Runde aus blickwinkel() in rechnen.js. Dieselbe Form wie stationen() dort
export function rundenstationen(ergebnisse) {
  const nach = (e, art) => e.andere.find(a => a.art === art), rot = e => nach(e, "rot")?.punkte;
  const wert = e => (rot(e) === undefined ? e.punkte : rot(e) - e.punkte) + (nach(e, "muschel") ? 8 : 0);
  return [...ergebnisse].sort((a, b) => wert(b) - wert(a) || a.nr - b.nr).slice(0, STELLEN).sort((a, b) => a.nr - b.nr)
    .map(e => ({ nr: e.nr, wer: e.wer < IN_DER_KURVE ? e.wer : 0, art: "rot" }));
}
