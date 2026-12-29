// Was der Otter in der Nachlese sagt, welche Haltung er dabei hat und was er euch am Ende mitgibt. Reine Funktionen.
// Neue Sätze einfach dazuschreiben. Höchstens zwei kurze, sonst wird es auf dem Handy eng. tests.js prüft auf Wörter,
// die er nie sagt: Er benotet niemanden, er ist nur neugierig.

import { rest } from "./aufgabe.js";
import { LIEBLINGE } from "./daten/lieblinge.js";
import { UNGEWOHNT } from "./daten/zweier.js";
import { punkteText } from "./regeln.js";

// Je Moment eine Haltung und vier bis sechs Sätze. Sie bekommen { w: Wort, p: Punkte, P: "12 Punkte", eigene: Punkte des gelegten Zugs }.
// Liefert ein Satz null, passt er gerade nicht. Der erste ist der, den man beim allerersten Mal liest.
export const MOMENTE = {
  gruss: ["stift", [
    ({ n }) => `Ich hab mitgeschrieben. ${n} fand ich spannend.`,
    ({ n }) => `Da seid ihr ja. ${n} hab ich mir angestrichen.`,
    ({ n }) => `Setzt euch. ${n} will ich euch zeigen.`,
    ({ n }) => `Die Stifte sind gespitzt. ${n} hab ich ausgesucht.`,
    ({ n }) => `Mein Heft ist voll. ${n} hab ich markiert.`]],
  grussOhne: ["stift", [
    () => "Ich hab mitgeschrieben. Tippt auf die Kurve, dann seht ihr jeden Zug.",
    () => "Da ist eure Partie. Tippt auf die Kurve und schaut hinein.",
    () => "Alles steht im Heft. Tippt auf die Kurve, wo ihr hinwollt.",
    () => "Setzt euch. Wo wollt ihr auf der Kurve anfangen?"]],
  eigen: ["gruebelt", [
    ({ w, P }) => `${w}, ${P}. Tipp auf einen Stift, dann mal ich, was auch ging.`,
    ({ w, p }) => `${w} für ${p}. Ich hab da noch was im Heft.`,
    ({ w, P }) => `${w}, ${P}. Ratet mal, was noch drin war.`,
    ({ w, p }) => `${w} für ${p}. Unten liegen meine Stifte.`,
    ({ w, P }) => `${w}, ${P}. Welcher Stift zuerst?`,
    ({ w, p }) => `Hier kam ${w} für ${p}. Was seht ihr noch?`]],
  lecker: ["gruebelt", [
    ({ w, P }) => `${w}, ${P}. Moment, da liegt was auf dem Bänkchen …`,
    ({ w, p }) => `${w} für ${p}. Riecht ihr das auch?`,
    ({ w, P }) => `${w}, ${P}. Tippt mal auf die Muschel.`,
    ({ w, p }) => `${w} für ${p}. Ich schiele auf die anderen Steine.`]],
  spitze: ["staunt", [
    ({ w, p, ruf }) => `${w} für ${p}${ruf} Mehr hab ich mit Wörtern, die ich kenne, nicht gefunden.`,
    ({ w, p, ruf }) => `${w} für ${p}${ruf} Ich hab gesucht und nichts Teureres gefunden.`,
    ({ w, P }) => `${w}, ${P}. Da blieb mein roter Stift liegen.`,
    ({ w, P }) => `${w}, ${P}. Teurer wird es mit meinen Wörtern nicht.`,
    ({ w, p }) => `${w} für ${p}. Weiter komm ich auch nicht.`,
    ({ w, p }) => p >= 30 ? `${w} für ${p}! Da ist mir kurz die Muschel runtergefallen.` : null]],
  rot: ["zeigt", [
    ({ w, P }) => `${w} hätte hier ${P} gebracht.`,
    ({ w, p }) => `Für ${p} ging auch ${w}.`,
    ({ w, p }) => `${w}! Das hab ich für ${p} im Heft.`,
    ({ w, P }) => `${w} macht ${P}. Habt ihr es geraten?`,
    ({ w, p, eigene }) => p - eigene > 1 ? `${w} für ${p}. Das sind ${punkteText(p - eigene)} mehr.` : null,
    ({ w, P }) => `Mein roter Stift sagt ${w}, ${P}.`]],
  sieben: ["zeigt", [
    ({ w, p }) => `${w}! Alle sieben auf einmal, das sind ${p}.`,
    ({ w, p }) => `${w} für ${p}! Danach ist das Bänkchen leer.`,
    ({ w, P }) => `Alle sieben Steine: ${w}. Das gibt ${P}.`,
    ({ w, P }) => `${w}, ${P}. Sieben Steine auf einen Schlag.`]],
  blau: ["zeigt", [
    ({ w, p }) => `${w} bringt ${p}. Schaut, was dafür liegen bleibt.`,
    ({ w, p }) => `${w} für ${p}. Das hilft auch beim nächsten Zug.`,
    ({ w, P }) => `${w}, ${P}. Mit dem Rest kann man was anfangen.`,
    ({ w, p }) => `${w} für ${p}. Auf dem Bänkchen bleibt was Brauchbares.`,
    ({ w, P }) => `${w}, ${P}. Achtet mal auf das Bänkchen.`]],
  joker: ["zeigt", [
    ({ w, p }) => `${w} bringt ${p}. Dafür bleibt der Joker auf dem Bänkchen.`,
    ({ w, p }) => `${w} für ${p}. Den Joker heb ich mir gern auf.`,
    ({ w, P }) => `${w}, ${P}. Und der Joker ist noch da.`,
    ({ w, P }) => `Ganz ohne Joker: ${w}, ${P}.`]],
  gruen: ["kopfstand", [
    ({ w, p, eigene }) => `Dasselbe ${w}, nur woanders: ${p} statt ${eigene}.`,
    ({ w, p, eigene }) => `Einmal umgezogen, und ${w} bringt ${p} statt ${eigene}.`,
    ({ w, p }) => `Gleiches Wort, anderer Platz: ${w} für ${p}.`,
    ({ w, p, eigene }) => `Andersrum geschaut: ${w} für ${p} statt ${eigene}.`]],
  essen: ["muschel", [
    ({ w, P }) => `${w}! ${P}, mir ganz egal. Lecker.`,
    ({ w }) => `${w}! Die Punkte sind nur Beilage.`,
    ({ w, p }) => `${w} für ${p}. Das würd ich nicht teilen.`,
    ({ w }) => `${w}! Davon nehm ich zwei Portionen.`]],
  wasser: ["muschel", [
    ({ w, p }) => `${w} für ${p}. Ich bin dann mal schwimmen.`,
    ({ w }) => `${w}! Klingt nach Zuhause.`,
    ({ w, P }) => `${w}, ${P} und nasse Pfoten.`,
    ({ w }) => `${w}! Mehr brauch ich nicht.`]],
  baden: ["muschel", [
    ({ w }) => `${w}! Genau mein Plan für heute.`,
    ({ w, p }) => `${w} für ${p}. Am liebsten auf dem Rücken.`,
    ({ w }) => `${w}! Dafür lass ich jeden Stift fallen.`,
    ({ w, P }) => `${w}, ${P}. Wer kommt mit?`]],
  faulenzen: ["muschel", [
    ({ w }) => `${w}! Damit kenn ich mich aus.`,
    ({ w, P }) => `${w}, ${P}. Das ist mein Fachgebiet.`,
    ({ w, p }) => `${w} für ${p}. Klingt gemütlich.`,
    ({ w }) => `${w}. Schön warm, so mag ich das.`]],
  treibgut: ["muschel", [
    ({ w }) => `${w}! So was treibt bei uns oft vorbei.`,
    ({ w, p }) => `${w} für ${p}. Das heb ich auf.`,
    ({ w }) => `${w}! Kommt in meine Sammlung.`,
    ({ w, P }) => `${w}, ${P}. Damit spiel ich gern.`]],
  verwandte: ["muschel", [
    ({ w }) => w === "OTTER" ? "OTTER! Das bin ja ich." : null,
    ({ w, p }) => `${w} für ${p}. Kenn ich persönlich.`,
    ({ w }) => `${w}! Endlich jemand aus der Nachbarschaft.`,
    ({ w, P }) => `${w}, ${P}. Schöne Grüße nach Hause.`,
    ({ w }) => `${w}! Den Namen merk ich mir.`]],
  getauscht: ["gruebelt", [
    () => "Neue Steine, neues Glück.",
    () => "Ab in den Beutel damit.",
    () => "Einmal umrühren, bitte.",
    () => "Getauscht. Das mach ich mit Muscheln auch."]],
  gepasst: ["gruebelt", [
    () => "Kurz verschnaufen.",
    () => "Einmal ausgesetzt. Das kann ich auch gut.",
    () => "Hier war Pause.",
    () => "Gepasst. Zeit für einen Happen."]],
  abgelehnt: ["heft", [
    ({ w }) => `${w} habt ihr zurückgenommen.`,
    ({ w }) => `${w} ging zurück aufs Bänkchen.`,
    ({ w }) => `${w} galt bei euch nicht. Ich misch mich da nicht ein.`,
    ({ w }) => `${w} blieb nicht lange liegen.`]],
  fremd: ["heft", [
    () => "Steht nicht in meinem Heft. Ihr habt es gelten lassen, also gilt es.",
    ({ f }) => `${f} ist mir neu. Bei euch gilt es.`,
    ({ f }) => `Zu ${f} hab ich nichts im Heft. Ihr habt entschieden, es gilt.`,
    ({ f }) => `${f} kenn ich nicht. Ihr kennt es, das reicht.`]]
};

// Sucht den Satz, der am längsten nicht dran war. gesagt: Kennungen der bisherigen Sätze, der letzte hinten.
// So kommt keiner zweimal in einer Partie, solange es noch andere gibt, und der nächste Abend fängt mit frischen an.
// Liefert { haltung, satz, kennung }.
export function sagen(moment, werte, gesagt = []) {
  const [haltung, saetze] = MOMENTE[moment];
  return saetze.map((bauen, i) => ({ haltung, satz: bauen(werte), kennung: `${moment}-${i}` })).filter(s => s.satz)
    .reduce((a, s) => gesagt.lastIndexOf(s.kennung) < gesagt.lastIndexOf(a.kennung) ? s : a);
}

// Welcher Moment ist das? zug: aus zuegeAus(), e: sein Ergebnis aus blickwinkel(), art: eigen, rot, blau, gruen oder muschel.
// lecker: Der Otter hat diesen Zug wegen der Muschel ausgesucht. Liefert die ersten beiden Angaben für sagen().
export function momentVon({ bank, gelegt }, e, art, lecker = false) {
  const a = art === "eigen" ? e : e.andere.find(x => x.art === art), werte = { w: a.wort, p: a.punkte, P: punkteText(a.punkte), eigene: e.punkte, f: e.fremd[0] };
  if (art === "eigen") {
    if (e.art !== "gelegt") return [e.art, werte];
    if (e.fremd.length) return ["fremd", werte];
    return [lecker ? "lecker" : e.punkte >= e.hoechste ? "spitze" : "eigen", { ...werte, ruf: e.punkte >= 20 ? "!" : "." }];
  }
  if (art === "muschel") return [LIEBLINGE.get(a.wort), werte];
  if (art === "gruen") return ["gruen", werte];
  if (a.gelegt.length === 7) return ["sieben", werte];
  if (art === "rot") return ["rot", werte];
  const jokerBleibt = rest([...bank], a.gelegt).includes("_") && !rest([...bank], gelegt).includes("_");
  return [jokerBleibt ? "joker" : "blau", werte];
}

// ---------- Letzte Seite ----------

export const schlusssatz = liebling => `Was besser war, entscheidet ihr. ${liebling ? `Ich bin für ${liebling}.` : "Ich hab jetzt Hunger."}`;

// Was kommt auf die Zettel der letzten Seite? Nur, was offen dalag oder ein Stift schon hingeschrieben hat, sonst wäre das Raten verdorben.
// buch: { zuege, fertig, stellen, aufgedeckt, angesehen }, siehe nachlese.js
// Liefert { liebling, zettel }, zettel sind zwei oder drei, bei vielen Personen auch mal mehr: { wort, sieben, teuerster, punkte, wer }.
export function mitnehmen({ zuege, fertig, stellen, aufgedeckt, angesehen }) {
  const gesehen = stellen.map(s => fertig[s.nr]).flatMap(e => [{ ...e, gelegt: zuege[e.nr].gelegt }, ...e.andere.filter(a => aufgedeckt.has(`${e.nr}-${a.art}`)).map(a => ({ ...a, wer: e.wer }))]);
  const liebling = gesehen.filter(z => z.art === "muschel").at(-1)?.wort ?? null, zettel = [];
  const dazu = z => { if (zettel.length < 3 && !zettel.some(l => l.wort === z.wort)) zettel.push(z); };
  const ungewohnt = [...angesehen, ...gesehen.flatMap(z => z.merken)].filter(w => UNGEWOHNT.includes(w));
  const sieben = gesehen.filter(z => z.gelegt.length === 7).sort((a, b) => b.punkte - a.punkte)[0];
  for (const wort of [...new Set(ungewohnt)].slice(0, sieben ? 2 : 3)) dazu({ wort });
  if (sieben) dazu({ wort: sieben.wort, sieben: true, punkte: sieben.punkte, wer: sieben.wer });
  // Eine Partie ohne all das: Dann bekommt jede Person ihren teuersten Zug mit.
  if (zettel.length < 2) for (const wer of [...new Set(fertig.map(e => e.wer))].sort()) {
    const bester = fertig.filter(e => e.wer === wer && e.art === "gelegt").reduce((a, e) => !a || e.punkte > a.punkte ? e : a, null);
    if (bester && !zettel.some(l => l.wort === bester.wort)) zettel.push({ wort: bester.wort, teuerster: true, punkte: bester.punkte, wer });
  }
  return { liebling, zettel };
}
