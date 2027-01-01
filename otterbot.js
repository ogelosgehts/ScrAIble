// Was der Otter in der Nachlese sagt, welche Haltung er dabei hat und was er euch am Ende mitgibt. Reine Funktionen.
// Neue Sätze einfach dazuschreiben. Höchstens zwei kurze, sonst wird es auf dem Handy eng. tests.js prüft auf Wörter,
// die er nie sagt: Er benotet niemanden, er ist nur neugierig.

import { rest } from "./aufgabe.js";
import { LIEBLINGE } from "./daten/lieblinge.js";
import { WITZE } from "./daten/witze.js";
import { UNGEWOHNT } from "./daten/zweier.js";
import { punkteText } from "./regeln.js";

// Je Moment eine Haltung und vier bis sechs Sätze. Sie bekommen { w: Wort, p: Punkte, P: "12 Punkte", eigene: Punkte des gelegten Zugs }.
// Ab „essen“ sind es die Themen aus daten/lieblinge.js, dort verkleidet sich der Otter. Liefert ein Satz null, passt er gerade nicht. Der erste ist der, den man beim allerersten Mal liest.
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
  faulenzen: ["schlaeft", [
    ({ w }) => `${w}. Nur noch fünf Minuten.`,
    ({ w }) => `${w}! Damit kenn ich mich aus.`,
    ({ w, P }) => `${w}, ${P}. Das ist mein Fachgebiet.`,
    ({ w, p }) => `${w} für ${p}. Klingt gemütlich.`,
    ({ w }) => `${w}. Schön warm, so mag ich das.`]],
  treibgut: ["flasche", [
    ({ w }) => `${w}! So was treibt bei uns oft vorbei.`,
    ({ w, p }) => `${w} für ${p}. Das heb ich auf.`,
    ({ w }) => `${w}! Kommt in meine Sammlung.`,
    ({ w, P }) => `${w}, ${P}. Damit spiel ich gern.`]],
  verwandte: ["winkt", [
    ({ w, p }) => `${w} für ${p}. Kenn ich persönlich.`,
    ({ w }) => `${w}! Endlich jemand aus der Nachbarschaft.`,
    ({ w, P }) => `${w}, ${P}. Schöne Grüße nach Hause.`,
    ({ w }) => `${w}! Den Namen merk ich mir.`]],
  schwips: ["schwips", [
    ({ w }) => `${w}! Hicks. Das war nur Apfelsaft.`,
    ({ w, p }) => `${w} für ${p}. Warum dreht sich das Brett?`,
    ({ w, p }) => p > 1 ? `${w}, ${p} Punkte. Oder ${2 * p}? Ich seh alles doppelt.` : null,
    ({ w }) => `${w}! Ich hab nur am Korken geschnuppert.`,
    ({ w }) => `${w}. Psst, nicht so laut legen.`]],
  gespenst: ["gespenst", [
    ({ w, p }) => `Buh! ${w} für ${p}.`,
    ({ w }) => `${w}! Keine Angst, ich bin’s nur.`,
    ({ w, P }) => `${w}, ${P}. Heute Nacht bleibt das Licht an.`,
    ({ w }) => `${w}! Wer hat da gerade geheult?`,
    ({ w, p }) => `${w} für ${p}. Das Laken brauch ich nachher noch.`]],
  koenig: ["koenig", [
    ({ w, P }) => `${w}, ${P}. Ab jetzt bitte Majestät.`,
    ({ w }) => `${w}! Verbeugen reicht, knien muss nicht sein.`,
    ({ w, p }) => `${w} für ${p}. Das Volk darf jetzt klatschen.`,
    ({ w }) => `Wir, der Otter, finden ${w} angemessen.`,
    ({ w }) => `${w}! Endlich ein Wort mit Stil.`]],
  detektiv: ["detektiv", [
    ({ w, p }) => `${w} für ${p}. Niemand verlässt das Bänkchen.`,
    ({ w }) => `${w}! Der Fall ist gelöst. Welcher Fall?`,
    ({ w, P }) => `${w}, ${P}. Wo wart ihr, als das Q verschwand?`,
    ({ w }) => `${w}. Ich hätte da noch eine Frage.`,
    ({ w }) => `${w}! Die Spur riecht nach Fisch.`]],
  pirat: ["pirat", [
    ({ w, p }) => `Arrr! ${w} für ${p}.`,
    ({ w }) => `${w}! Alle Muscheln an Deck!`,
    ({ w, P }) => `${w}, ${P}. Den Rest versenken wir.`,
    ({ w }) => `${w}! Das Brett ist ab jetzt mein Schiff.`,
    ({ w, p }) => `${w} für ${p}. Die Klappe trag ich nur fürs Foto.`]],
  rocker: ["rocker", [
    ({ w }) => `${w}! Ich hör euch nicht!`,
    ({ w, p }) => `${w} für ${p}. Zugabe!`,
    ({ w, P }) => `${w}, ${P}. Das kommt auf mein erstes Album.`,
    ({ w }) => `${w}! Die Nachbarn klopfen schon.`,
    ({ w }) => `${w}. Den Takt schlag ich mit der Muschel.`]],
  kaffee: ["kaffee", [
    ({ w, p }) => `${w} für ${p}. Das ist erst meine elfte Tasse.`,
    ({ w }) => `${w}! Ich bin wach. Seid ihr auch wach?`,
    ({ w }) => `${w}! Ich hab die Partie schon dreimal gelesen.`,
    ({ w, P }) => `${w}, ${P}. Meine Pfoten zittern gar nicht.`,
    ({ w }) => `${w}. Schlafen kann ich im Winter.`]],
  kueche: ["koch", [
    ({ w, p }) => `${w} für ${p}. Eine Prise Muschel fehlt noch.`,
    ({ w }) => `${w}! Ich hab nur probiert. Dreimal.`,
    ({ w, P }) => `${w}, ${P}. Den Löffel leck ich ab.`,
    ({ w }) => `${w}! Wer das legt, muss auch kochen.`,
    ({ w }) => `${w}. Und was gibt es dazu?`]],
  friert: ["friert", [
    ({ w }) => `${w}! B-b-brrr.`,
    ({ w, p }) => `${w} für ${p}. Wer hat das Fenster aufgelassen?`,
    ({ w, P }) => `${w}, ${P}. Mein Schnurrbart ist eingefroren.`,
    ({ w }) => `${w}! Rückt mal alle ein bisschen zusammen.`,
    ({ w }) => `${w}. Und dabei hab ich schon Fell an.`]],
  urlaub: ["urlaub", [
    ({ w }) => `${w}! Ich bin dann mal weg.`,
    ({ w, p }) => `${w} für ${p}. Kann mir jemand den Rücken eincremen?`,
    ({ w, P }) => `${w}, ${P}. Den Rest les ich nach dem Nickerchen.`,
    ({ w }) => `${w}! Die Liege ist besetzt. Von mir.`,
    ({ w }) => `${w}. Ansichtskarte folgt.`]],
  astronaut: ["astronaut", [
    ({ w, P }) => `${w}, ${P}. Bodenstation, bitte kommen.`,
    ({ w }) => `${w}! Ein kleiner Zug für euch, ein großer für die Otterheit.`,
    ({ w, p }) => `${w} für ${p}. Hier oben gibt es keine Muscheln.`,
    ({ w }) => `${w}! Drei, zwei, eins, platsch.`,
    ({ w }) => `${w}. Von hier oben ist das Brett winzig.`]],
  sport: ["sport", [
    ({ w }) => `${w}! Und eins, und zwei, und Pause.`,
    ({ w, p }) => `${w} für ${p}. Morgen hab ich Muskelkater.`,
    ({ w, P }) => `${w}, ${P}. Das zählt für heute als Sport.`,
    ({ w }) => `${w}! Ich feuer euch lieber vom Rand an.`,
    ({ w }) => `${w}. Zehn Stück davon. Oder eins.`]],
  reich: ["reich", [
    ({ w, p }) => `${w} für ${p}. Wechselt mir das jemand in Muscheln?`,
    ({ w }) => `${w}! Die nächste Runde Fisch geht auf mich.`,
    ({ w, P }) => `${w}, ${P}. Den Rest legt mein Butler.`,
    ({ w }) => `${w}! Ich hab reingebissen. Ist echt.`,
    ({ w }) => `${w}. Das kommt unters Kopfkissen.`]],
  buero: ["buero", [
    ({ w, p }) => `${w} für ${p}. Bitte in dreifacher Ausfertigung.`,
    ({ w }) => `${w}! Dafür bin ich nicht zuständig.`,
    ({ w, P }) => `${w}, ${P}. Ziehen Sie bitte eine Nummer.`,
    ({ w }) => `${w}. Ab zwölf ist Fischpause.`,
    ({ w }) => `${w}! Stempel drauf, fertig.`]],
  zauberer: ["zauberer", [
    ({ w, p }) => `Simsalabim: ${w} für ${p}.`,
    ({ w }) => `${w}! Eben war das noch nicht da.`,
    ({ w, P }) => `${w}, ${P}. Wie das geht, verrat ich nicht.`,
    ({ w }) => `${w}! Und gleich verschwindet euer Q.`,
    ({ w }) => `${w}. Zieht einen Stein, irgendeinen.`]],
  kichert: ["kichert", [
    ({ w }) => `${w}! Hihi.`,
    ({ w, p }) => `${w} für ${p}. Ich war das nicht.`,
    ({ w, P }) => `${w}, ${P}. Kann mal jemand das Fenster aufmachen?`,
    ({ w }) => `${w}! Und meine Mutter liest hier mit.`,
    ({ w }) => `${w}. Wie alt sind wir eigentlich?`]],
  schreck: ["schreck", [
    ({ w }) => `${w}! Wo? Wo?`,
    ({ w, p }) => `${w} für ${p}. Sagt mir, wenn es weg ist.`,
    ({ w, P }) => `${w}, ${P}. Ich bin gar nicht da.`,
    ({ w }) => `${w}! Ich bleib lieber hinter dem Stein.`,
    ({ w }) => `${w}. Habt ihr das auch gehört?`]],
  drama: ["drama", [
    ({ w }) => `${w}! Und der Vorhang fällt.`,
    ({ w, p }) => `${w} für ${p}. Reicht mir ein Taschentuch.`,
    ({ w, P }) => `Ach, ${w}! Ach, ${P}!`,
    ({ w }) => `${w}. Das spiel ich euch gern dreimal vor.`,
    ({ w, P }) => `${w}, ${P}. Niemand leidet so schön wie ich.`]],
  roboter: ["roboter", [
    ({ w, P }) => `Piep. ${w}, ${P}. Piep.`,
    ({ w }) => `${w}! Otterbot kann das. Otterbot kann alles.`,
    ({ w, p }) => `${w} für ${p}. Bitte nicht nass machen.`,
    ({ w }) => `${w}. Habt ihr mich schon aus- und wieder eingeschaltet?`,
    ({ w, P }) => `${w}, ${P}. Das ist keine Pappe, das ist Technik.`]],
  verliebt: ["verliebt", [
    ({ w }) => `${w}! Hach.`,
    ({ w, p }) => `${w} für ${p}. Mir ist ganz warm ums Fell.`,
    ({ w, P }) => `${w}, ${P}. Das schreib ich in mein Tagebuch.`,
    ({ w }) => `${w}! Ich schau kurz weg.`,
    ({ w }) => `${w}. Meint ihr etwa mich?`]],
  regen: ["regen", [
    ({ w }) => `${w}! Endlich schönes Wetter.`,
    ({ w, p }) => `${w} für ${p}. Den Schirm halt ich lieber andersrum.`,
    ({ w, P }) => `${w}, ${P}. Trocken wird es noch früh genug.`,
    ({ w }) => `${w}! Wer zuerst in der Pfütze ist.`,
    ({ w }) => `${w}. Und ihr sitzt drinnen?`]],
  tanzt: ["tanzt", [
    ({ w }) => `${w}! Macht mal Platz da.`,
    ({ w, p }) => `${w} für ${p}. Und Hüfte!`,
    ({ w, P }) => `${w}, ${P}. Ich tanz auch ohne Musik.`,
    ({ w }) => `${w}! Wer führt?`,
    ({ w }) => `${w}. Die Kugel hab ich selbst aufgehängt.`]],
  gaertner: ["gaertner", [
    ({ w }) => `${w}! Nicht bewegen. Da sitzt was auf meiner Nase.`,
    ({ w, p }) => `${w} für ${p}. Das gieß ich gleich mal.`,
    ({ w, P }) => `${w}, ${P}. Riecht fast so gut wie Fisch.`,
    ({ w }) => `${w}! So was wächst auch zwischen meinen Zehen.`,
    ({ w }) => `${w}. Hübsch, aber satt macht das nicht.`]],
  auch: ["zeigt", [
    ({ n, w, p }) => `${n} hatte ${w} für ${p}.`,
    ({ n, w, P }) => `${w} von ${n}, das waren ${P}.`,
    ({ n, w, p }) => `Und ${n} fand ${w} für ${p}.`,
    ({ n, w, P }) => `Mit denselben Steinen legt ${n} ${w}. ${P}.`]],
  nichts: ["gruebelt", [
    () => "Hier fiel niemandem etwas ein. Schwierige Steine.",
    () => "Stille am Tisch. Ich hab in Ruhe gegessen.",
    () => "Zwei Minuten, und alle haben geguckt wie Fische.",
    () => "Nichts gefunden. Passiert mir mit Muscheln auch."]],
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
// Hat das Wort einen eigenen Witz, kommt der zuerst dran. Liefert { haltung, satz, kennung }.
export function sagen(moment, werte, gesagt = []) {
  const [haltung, saetze] = MOMENTE[moment], witz = LIEBLINGE.get(werte.w) === moment && WITZE.get(werte.w);
  return [...witz ? [{ haltung, satz: witz.satz, kennung: `witz-${witz.stamm}` }] : [], ...saetze.map((bauen, i) => ({ haltung, satz: bauen(werte), kennung: `${moment}-${i}` }))].filter(s => s.satz)
    .reduce((a, s) => gesagt.lastIndexOf(s.kennung) < gesagt.lastIndexOf(a.kennung) ? s : a);
}

// Welcher Moment ist das? zug: aus zuegeAus(), e: sein Ergebnis aus blickwinkel(), art: eigen, rot, blau, gruen oder muschel.
// lecker: Der Otter hat diesen Zug wegen der Muschel ausgesucht. Liefert die ersten beiden Angaben für sagen().
export function momentVon({ bank, gelegt }, e, art, lecker = false) {
  const a = art === "eigen" ? e : e.andere.find(x => x.art === art), werte = { w: a.wort, p: a.punkte, P: punkteText(a.punkte), eigene: e.punkte, f: e.fremd[0] };
  // Zu manchen Wörtern hat der Otter einen Witz. Der geht vor, auch wenn ihr das Wort selbst gelegt habt. Sonst verkleidet er sich nur,
  // wo er nichts Wichtigeres zu sagen hat: nicht bei Blau, denn das muss er erklären, und nicht, wenn der Zug kaum teurer ging.
  const thema = LIEBLINGE.get(a.wort), witz = WITZE.has(a.wort);
  if (art === "eigen") {
    if (e.art !== "gelegt") return [e.art, werte];
    if (e.fremd.length) return ["fremd", werte];
    return [witz ? thema : lecker ? "lecker" : e.punkte >= e.hoechste ? "spitze" : thema ?? "eigen", { ...werte, ruf: e.punkte >= 20 ? "!" : "." }];
  }
  if (art === "gruen") return ["gruen", werte];
  if (witz || art === "muschel") return [thema, werte];
  if (a.gelegt.length === 7) return ["sieben", werte];
  if (art === "rot") return [thema ?? "rot", werte];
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
