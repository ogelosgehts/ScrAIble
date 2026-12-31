// Welche Wörter könnten unserer Liste fehlen, und welche davon brächten ein Rätsel in Gefahr? Reine Funktionen, für tests.js und
// werkzeug/luecken-suchen.js. Anlass war Rätsel 17: Die Lösung hieß NIE, aber KRIECHERIN gilt, brachte mehr und fehlte in der Liste.

import { pruefen, urteil } from "../aufgabe.js";
import { zugliste } from "../zuggenerator.js";

// ---------- Was fehlen könnte ----------

const PERSON = /(ER|IST|ENT|ANT|OR|EUR|LOGE|GRAPH|ARCH|ÄR|AT|E)$/;
const ENDEN = ["", ..."E EN ER ES EM S N ST T TE TEN TET TEST TES TER TEM END ENDE ENDEN ENDER ENDES ENDEM IN INNEN NEN ERE EREN STE STEN ESTE ESTEN SE SEN SES ET EST ETE ETEN ELN ELE".split(" ")];

// Vermutungen, keine gültigen Wörter: Titel aus dem Wiktionary (da stehen auch Namen und fremde Sprachen), Formen auf -IN und
// Beugungen, die bei ähnlichen Wörtern üblich sind. da: unsere Wörter. nie: Wörter, die sicher nicht gelten
export function vermutungen(da, titel, nie = new Set()) {
  const neu = new Set(), dazu = w => { if (/^[A-ZÄÖÜ]{4,15}$/.test(w) && !da.has(w) && !nie.has(w)) neu.add(w); };
  for (const t of titel) dazu(t.replace(/ß/g, "ss").toUpperCase());

  for (const w of da) if (w.length > 4 && PERSON.test(w)) {
    const stamm = w.replace(/E$/, "");
    if (w.endsWith("ER") || da.has(`${stamm}EN`)) { dazu(`${stamm}IN`); dazu(`${stamm}INNEN`); }
  }

  // Stamm → welche Endungen er bei uns hat, als Bits. Haben die meisten Stämme mit demselben Muster noch eine mehr, fehlt sie hier vielleicht.
  const staemme = new Map(), haeufig = new Map(), art = (stamm, bits) => stamm.slice(-2) + bits;
  for (const w of da) ENDEN.forEach((ende, i) => {
    const stamm = w.slice(0, w.length - ende.length);
    if (w.endsWith(ende) && stamm.length >= 3) staemme.set(stamm, (staemme.get(stamm) ?? 0n) | 1n << BigInt(i));
  });
  for (const [stamm, bits] of staemme) haeufig.set(art(stamm, bits), (haeufig.get(art(stamm, bits)) ?? 0) + 1);
  for (const [stamm, bits] of staemme) ENDEN.forEach((ende, i) => {
    const mehr = bits | 1n << BigInt(i), so = haeufig.get(art(stamm, mehr)) ?? 0;
    if (mehr !== bits && so >= 4 && so > 2 * haeufig.get(art(stamm, bits))) dazu(stamm + ende);
  });
  return neu;
}

// ---------- Was davon ein Rätsel trifft ----------

// Züge mit mindestens einem Wort, das uns fehlt, und nahe genug an der Lösung: Sie zählten als gelöst oder brächten mehr als der
// teuerste. Im Endspiel ändert jeder weitere Zug die Endstände, auch einer der anderen Person. Dort kommt alles in Frage, was auf
// dem Brett der Aufgabe geht. Was erst nach dem ersten Zug möglich wird, sieht diese Suche nicht.
// graph enthält unsere Wörter und die Vermutungen, fehlt(wort) sagt, was eine ist. Liefert [{ fehlen, wort, punkte }], die besten zuerst
export function gefahren(m, graph, fehlt) {
  const endspiel = m.th === "endspiel";
  return [m.bank, ...m.gegner ? [m.gegner] : []].flatMap(bank => zugliste(graph, m.brett, [...bank]).flatMap(zug => {
    const fehlen = [...new Set(pruefen(m, zug.gelegt).woerter.map(w => w.wort).filter(fehlt))];
    return fehlen.length && (endspiel || zug.punkte > m.max || urteil(m, zug.gelegt).gut) ? [{ fehlen, wort: zug.wort, punkte: zug.punkte }] : [];
  })).sort((a, b) => b.punkte - a.punkte);
}

// Hält die Lösung noch, wenn unsere Liste gewachsen ist? Liefert, was nicht stimmt, oder "". Endstände rechnet zuege-suchen.js nach.
export function ueberholt(m, graph) {
  const zuege = zugliste(graph, m.brett, [...m.bank]), besser = m.th === "endspiel" ? null : zuege.find(z => urteil(m, z.gelegt).art === "besser");
  if (besser) return `${besser.wort.toUpperCase()} (${besser.punkte}) ist besser als ${m.wort} (${m.p})`;
  if (zuege[0]?.punkte !== m.max) return `der teuerste Zug bringt ${zuege[0]?.punkte} statt ${m.max}`;
  return zuege.length === m.zuege ? "" : `${zuege.length} Züge statt ${m.zuege}`;
}

// ---------- Das Buch ----------

// Fingerabdruck einer Stellung samt Lösung. Ändert sich etwas daran, muss sie neu geprüft werden.
export function stellungsAbdruck(m) {
  let h = 0x811c9dc5;
  for (const zeichen of [...m.brett, m.bank, m.gegner ?? "", m.ent].join("|")) h = Math.imul(h ^ zeichen.codePointAt(0), 0x01000193);
  return (h >>> 0).toString(36);
}

// Je Zeile Abdruck, Datum und die Nummer des Rätsels, die nur zum Lesen dasteht
export const lueckenLesen = text => new Map(text.trim().split("\n").filter(Boolean).map(zeile => zeile.split(" ")).map(([abdruck, datum]) => [abdruck, datum]));
