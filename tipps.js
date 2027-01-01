// Die Tribüne: Wer bei einer Partie übers Internet zuschaut, setzt Muscheln darauf, was als Nächstes passiert. Reine Funktionen, getestet in tests.js.
// Gerechnet wird immer neu, aus den eigenen Tipps und dem Verlauf der Partie. Nimmt jemand ein Wort zurück oder kommt ein Gerät
// später dazu, stimmt deshalb alles von selbst. Die Oberfläche steht in tribuene.js.
//
// zettel: { name, partie, tipps, sieg }, so liegt er auch im Nebenraum, einer je Gerät
//   partie: welche Partie es ist, siehe partieVon(). Nach der Revanche gilt er nicht mehr
//   tipps:  [[Zugnummer, was, Einsatz, Quote]], was: "p0" bis "p50" für die Punkte, "n" für „legt kein Wort“, "w:HAUS" für genau das Wort
//   sieg:   [Zugnummer, Platz, Einsatz, Quote, 1 wenn später geändert, sonst 0] oder null

import { saubererName, zurueckgenommen } from "./partie.js";
import { sieger } from "./regeln.js";

export const ANFANG = 10;
export const EINSAETZE = [1, 2, 5];
const WORT_QUOTE = 10;     // Wer zuschaut, kann die Steine sehen. Genau das Wort zu treffen bleibt trotzdem schwer.
export const SERIE_AB = 3; // so viele Treffer hintereinander, dann gibt es jedes Mal etwas dazu
const SERIE_MUSCHELN = 2;
const ZUEGE_BIS = 150;     // mehr Tipps hat kein Zettel

// [Kennung, Text, von, bis]
export const BEREICHE = [["p0", "Bis 9", 0, 9], ["p10", "10 bis 19", 10, 19], ["p20", "20 bis 29", 20, 29], ["p30", "30 bis 49", 30, 49], ["p50", "Ab 50", 50, Infinity]];

export const partieVon = stand => stand.auslosung?.join("-") ?? "";
export const leererZettel = (name, stand) => ({ name, partie: partieVon(stand), tipps: [], sieg: null });
export const wasText = was => was === "n" ? "Kein Wort" : was.startsWith("w:") ? was.slice(2) : BEREICHE.find(([b]) => b === was)[1];
export const quoteText = q => `×${String(q).replace(".", ",")}`;

// ---------- Quoten ----------

// Was selten vorkommt, bringt viel. Ein wenig behält der Otter für sich.
const STUFEN = [1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 15, 20];
const quote = wahrscheinlich => STUFEN.reduce((a, b) => Math.abs(b - 0.93 / wahrscheinlich) < Math.abs(a - 0.93 / wahrscheinlich) ? b : a);
const schlechter = q => STUFEN[Math.max(0, STUFEN.indexOf(q) - 1)];
// Anteil bis x bei einer Normalverteilung, auf drei Stellen genau
function anteil(x) {
  const t = 1 / (1 + 0.33267 * Math.abs(x)), rest = Math.exp(-x * x / 2) / 2.50663 * t * (0.43618 + t * (-0.12017 + t * 0.93730));
  return x < 0 ? rest : 1 - rest;
}

// Alle Züge, auf die man tippen konnte
const GEZOGEN = ["gelegt", "getauscht", "gepasst"];
export const gezogene = stand => stand.verlauf.filter(z => GEZOGEN.includes(z.art));

// Quoten für den nächsten Zug: { p0, p10, …, n, w }. Sie kommen nur aus dem, was alle sehen: bisherige Züge, Beutel und wie viele
// Steine noch da sind. Aus den Steinen selbst nie, sonst verriete eine Quote, was auf dem Bänkchen geht.
export function quoten(stand) {
  const wer = stand.amZug, zuege = gezogene(stand);
  const mittel = (gewicht, filter) => zuege.reduce(([summe, teile], z) => { const g = filter(z) * gewicht; return [summe + g * z.punkte, teile + g]; }, [0, 0]);
  const [eigen, n] = mittel(1, z => z.art === "gelegt" && z.wer === wer), [fremd, m] = mittel(0.3, z => z.art === "gelegt" && z.wer !== wer);
  const voll = stand.beutel.length ? 1 : Math.max(0.35, stand.spieler[wer].steine.length / 7 * 0.85); // am Ende wird es eng
  const schnitt = Math.max(5, (4 * 18 + eigen + fremd) / (4 + n + m) * voll);
  const streut = 0.55, mitte = Math.log(schnitt) - streut * streut / 2, bis = p => p === Infinity ? 1 : anteil((Math.log(p + 0.5) - mitte) / streut);
  const ohne = zuege.filter(z => z.wer === wer && z.art !== "gelegt").length, eigene = zuege.filter(z => z.wer === wer).length;
  const nichts = Math.min(0.6, (0.5 + ohne) / (8 + eigene) + (stand.beutel.length ? 0 : 0.14) + 0.12 * stand.passenInFolge);
  const q = { n: quote(nichts), w: WORT_QUOTE };
  for (const [was, , von, hoechstens] of BEREICHE) q[was] = quote(Math.max(0.01, (bis(hoechstens) - (von ? bis(von - 1) : 0)) * (1 - nichts)));
  return q;
}

// Wer gewinnt? Je Platz eine Quote, null für alle, die aufgegeben haben. Je leerer der Beutel, desto mehr zählt der Vorsprung.
export function siegQuoten(stand) {
  const ruhe = 12 + 1.1 * stand.beutel.length, vorn = Math.max(...stand.spieler.map(p => p.raus ? -Infinity : p.punkte));
  const gewicht = stand.spieler.map(p => p.raus ? 0 : Math.exp((p.punkte - vorn) / ruhe)), alle = gewicht.reduce((a, b) => a + b, 0);
  return gewicht.map(g => g ? quote(g / alle) : null);
}

// ---------- Tippen ----------

// Getippt wird vor dem Zug. Hat jemand das Wort schon gesehen und es wurde nur zurückgenommen, ist es dafür zu spät.
export const darfTippen = stand => stand.phase === "legen" && !zurueckgenommen(stand);
export const darfSiegTippen = stand => stand.phase === "legen" && stand.beutel.length > 0;

const gueltigerZettel = (zettel, stand) => zettel?.partie === partieVon(stand) ? zettel : { ...zettel, ...leererZettel(zettel?.name ?? null, stand) };
export const tippFuer = (zettel, zugNr) => zettel?.tipps.find(t => t[0] === zugNr) ?? null;

// Liefert den neuen Zettel. Derselbe Tipp noch einmal nimmt ihn zurück. Geht es nicht, bleibt der Zettel, wie er ist.
export function tippen(zettel, stand, was, einsatz) {
  const z = gueltigerZettel(zettel, stand), { zugNr } = stand;
  if (!darfTippen(stand) || !EINSAETZE.includes(einsatz)) return z;
  const alt = tippFuer(z, zugNr), ohne = z.tipps.filter(t => t !== alt), q = quoten(stand)[was.startsWith("w:") ? "w" : was];
  if (!q || alt?.[1] === was && alt[2] === einsatz) return { ...z, tipps: ohne };
  const frei = rechnen({ ...z, tipps: ohne }, stand).muscheln;
  return frei < 1 ? z : { ...z, tipps: [...ohne, [zugNr, was, Math.min(einsatz, frei), q]].slice(-ZUEGE_BIS) };
}
// Den Siegertipp gibt es einmal. Ein Versehen darf man im selben Zug richtigstellen, wer sich später umentscheidet, bekommt eine Stufe weniger.
export const siegAngebot = (zettel, stand) => siegQuoten(stand).map(q => q && zettel?.partie === partieVon(stand) && zettel.sieg && (zettel.sieg[0] !== stand.zugNr || zettel.sieg[4]) ? schlechter(q) : q);
export function siegTippen(zettel, stand, wer, einsatz) {
  const z = gueltigerZettel(zettel, stand), q = siegQuoten(stand)[wer];
  if (!darfSiegTippen(stand) || !EINSAETZE.includes(einsatz) || !q) return z;
  const alt = z.sieg, spaeter = Number(Boolean(alt) && (alt[0] !== stand.zugNr || alt[4] === 1)), frei = rechnen({ ...z, sieg: null }, stand).muscheln;
  if (frei < 1 || alt?.[1] === wer && alt[2] === einsatz) return z;
  return { ...z, sieg: [stand.zugNr, wer, Math.min(einsatz, frei), spaeter ? schlechter(q) : q, spaeter] };
}

// ---------- Abrechnen ----------

const gewinn = (einsatz, q) => Math.ceil(einsatz * q);

// Was ein Tipp wert ist, wenn dieser Zug kam
export function trifft(was, zug) {
  if (was === "n") return zug.art !== "gelegt";
  if (zug.art !== "gelegt") return false;
  if (was.startsWith("w:")) return zug.woerter?.[0]?.wort === was.slice(2);
  const [, , von, bis] = BEREICHE.find(([b]) => b === was);
  return Math.max(0, zug.punkte) >= von && zug.punkte <= bis;
}

// Rechnet einen Zettel durch. Es zählt, was gelegt wurde, auch wenn es später nicht galt. Kam der Zug nie, ist der Einsatz wieder da.
// Liefert { muscheln, serie, besteSerie, treffer, getippt, fang, offen, zuege, sieg }
//   muscheln: was gerade nicht gesetzt ist. Wer leer ist, findet nach jedem Zug wieder eine
//   zuege:    Zugnummer → { was, einsatz, trifft, plus }, plus: um so viel reicher oder ärmer
//   fang:     der größte Gewinn { was, plus, wort } oder null, sieg: { wer, einsatz, trifft: true, false oder null, plus } oder null
export function rechnen(zettel, stand) {
  const e = { muscheln: ANFANG, serie: 0, besteSerie: 0, treffer: 0, getippt: 0, fang: null, offen: null, zuege: new Map(), sieg: null };
  if (!zettel || zettel.partie !== partieVon(stand)) return e;
  const gezogen = new Map(gezogene(stand).map(z => [z.zugNr, z])), vorbei = stand.phase === "ende";
  const tipps = new Map(zettel.tipps.map(t => [t[0], t])), nummern = [...new Set([...tipps.keys(), ...gezogen.keys(), ...zettel.sieg ? [zettel.sieg[0]] : []])].sort((a, b) => a - b);
  for (const nr of nummern) {
    if (zettel.sieg?.[0] === nr) {
      const [, wer, soll, q] = zettel.sieg, einsatz = Math.min(soll, e.muscheln);
      if (einsatz) { e.sieg = { wer, einsatz, q, trifft: null, plus: 0 }; e.muscheln -= einsatz; }
    }
    const tipp = tipps.get(nr), zug = gezogen.get(nr);
    if (tipp && e.muscheln) {
      const [, was, soll, q] = tipp, einsatz = Math.min(soll, e.muscheln);
      if (!zug) { if (!vorbei && nr === stand.zugNr) { e.offen = { was, einsatz, q }; e.muscheln -= einsatz; } }
      else {
        const ja = trifft(was, zug), dazu = ja && e.serie + 1 >= SERIE_AB ? SERIE_MUSCHELN : 0, plus = ja ? gewinn(einsatz, q) - einsatz + dazu : -einsatz;
        e.muscheln += plus;
        e.getippt++;
        e.serie = ja ? e.serie + 1 : 0;
        e.besteSerie = Math.max(e.besteSerie, e.serie);
        if (ja) { e.treffer++; if (plus > (e.fang?.plus ?? 0)) e.fang = { was, plus, wort: zug.woerter?.[0]?.wort ?? null }; }
        e.zuege.set(nr, { was, einsatz, trifft: ja, plus });
      }
    }
    if (zug && !e.muscheln) e.muscheln = 1;
  }
  if (e.sieg && vorbei) {
    const ja = sieger(stand.spieler).includes(e.sieg.wer), { einsatz, q } = e.sieg;
    e.sieg = { ...e.sieg, trifft: ja, plus: ja ? gewinn(einsatz, q) - einsatz : -einsatz };
    if (ja) e.muscheln += gewinn(einsatz, q);
  }
  return e;
}

// Alle auf der Tribüne, die in dieser Partie schon getippt haben, die reichsten zuerst: [{ id, name, platz, reich, ...rechnen() }].
// reich: samt allem, was gerade gesetzt ist. So verrät die Liste keinen Einsatz. Gleich viele Muscheln, gleicher Platz
export function rangliste(zettel, stand) {
  const liste = Object.entries(zettel).filter(([, z]) => z.partie === partieVon(stand) && (z.tipps.length || z.sieg)).map(([id, z]) => { const r = rechnen(z, stand); return { id, name: z.name, ...r, reich: r.muscheln + (r.offen?.einsatz ?? 0) + (r.sieg?.trifft === null ? r.sieg.einsatz : 0) }; })
    .sort((a, b) => b.reich - a.reich || b.treffer - a.treffer || a.name.localeCompare(b.name, "de") || (a.id < b.id ? -1 : 1));
  return liste.map(l => ({ ...l, platz: liste.findIndex(x => x.reich === l.reich) + 1 }));
}

// Was man am Ende noch erzählen kann, höchstens drei: [[Titel, Name, was dazu]]
export function ehrungen(liste) {
  const beste = wert => liste.reduce((a, b) => wert(b) > wert(a) ? b : a, liste[0]), e = [];
  if (!liste.length) return e;
  const auge = beste(l => l.treffer), fang = beste(l => l.fang?.plus ?? 0), serie = beste(l => l.besteSerie);
  if (auge.treffer > 1) e.push(["Gutes Auge", auge.name, `${auge.treffer} Treffer`]);
  if (fang.fang?.plus > 3) e.push(["Dickster Fang", fang.name, `+${fang.fang.plus}${fang.fang.wort ? ` bei ${fang.fang.wort}` : ""}`]);
  if (serie.besteSerie >= SERIE_AB) e.push(["Längste Serie", serie.name, `${serie.besteSerie} hintereinander`]);
  return e;
}

// ---------- Von außen ----------

const ganz = (n, von, bis) => Number.isInteger(n) && n >= von && n <= bis;
const quotePasst = q => STUFEN.includes(q);
const wasPasst = was => typeof was === "string" && (was === "n" || BEREICHE.some(([b]) => b === was) || /^w:[A-ZÄÖÜ]{2,15}$/.test(was));
export const zettelPasst = z => typeof z.name === "string" && z.name.length > 0 && z.name === saubererName(z.name) && typeof z.partie === "string" && z.partie.length <= 40
  && Array.isArray(z.tipps) && z.tipps.length <= ZUEGE_BIS && z.tipps.every(t => Array.isArray(t) && ganz(t[0], 1, 9999) && wasPasst(t[1]) && ganz(t[2], 1, 5) && quotePasst(t[3]))
  && (z.sieg === null || Array.isArray(z.sieg) && ganz(z.sieg[0], 1, 9999) && ganz(z.sieg[1], 0, 5) && ganz(z.sieg[2], 1, 5) && quotePasst(z.sieg[3]) && ganz(z.sieg[4], 0, 1));
