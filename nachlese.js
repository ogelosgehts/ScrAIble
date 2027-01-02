// Die Nachlese mit dem Otterbot: Nach der Partie blättert ihr durch die Züge und seht, was auch gegangen wäre.
// Hier ist die Klammer darum: Auf- und Zumachen, Rechnen nebenan, von Seite zu Seite. Die Seiten stehen in eigenen Dateien.
// Was gezeigt wird, kommt aus verlauf.js und rechnen.js. Geladen wird das alles erst, wenn jemand die Ecke antippt.

import { el, lesen, schreiben, ticken, schliessKnopf, revancheFragen, revancheFrageZu } from "./hilfen.js";
import { knopf } from "./nachleseteile.js";
import { zuegeAus, endstandVon, ausgestiegen } from "./verlauf.js";
import { vorwissen, stationen } from "./rechnen.js";
import { istRundenpartie, rundenLesen, rundenstationen } from "./rundenlese.js";
import { nachlesen } from "./woerterbuch.js";
import { kurve } from "./nachlesekurve.js";
import { zug } from "./nachlesezug.js";
import { schluss } from "./nachleseschluss.js";
import { sagen } from "./otterbot.js";

let aussehen = null, offen = null;
const aussehenLaden = () => aussehen ??= new Promise((ja, nein) => {
  const blatt = el("link", { rel: "stylesheet", href: "nachlese.css", onload: ja, onerror: () => { blatt.remove(); aussehen = null; nein(new Error("nachlese.css fehlt")); } });
  document.head.append(blatt);
});

// ---------- Rechnen ----------

// Alles zu einer Partie. Bleibt liegen, solange es dieselbe ist: Beim zweiten Öffnen ist alles schon ausgerechnet und aufgedeckt.
let buch = null;
function buchVon(partie) {
  const kennung = JSON.stringify([partie.namen, partie.verlauf, partie.abrechnung]);
  if (buch?.kennung === kennung) return buch;
  // „Alle gleichzeitig“: Ein Zug ist dort eine Runde. einzeln: dieselben Runden je Person, für die Kurve, siehe rundenlese.js
  const runden = istRundenpartie(partie) ? rundenLesen(partie) : null, zuege = runden?.zuege ?? zuegeAus(partie.verlauf, partie.namen.length);
  const was = runden ? { einzeln: runden.einzeln, abrechnung: partie.namen.map(() => 0), raus: partie.raus, ende: runden.punkte } : { einzeln: null, abrechnung: partie.abrechnung, raus: ausgestiegen(partie.verlauf), ende: endstandVon(zuege, partie.abrechnung) };
  return buch = {
    kennung, namen: partie.namen, zuege, ...was,
    fertig: [],          // je Zug, was auch ging, siehe blickwinkel() in rechnen.js. Wächst von vorn
    stellen: null,       // die Züge, die der Otter von sich aus zeigt, sobald alles gerechnet ist
    fehler: false, rechnet: false,
    zuletzt: {},         // { tipps, alle }: welcher Zug unter „Otters Tipps“ und unter „Alle Züge“ zuletzt aufgeschlagen war
    aufgedeckt: new Set(), // "7-rot": Dieses Wort hat der Stift schon hingeschrieben
    angesehen: new Set(),  // Wörter, deren Merkzettel jemand aufgeklappt hat
    spruch: gemerkt(), ...muschelheft(`${zuege.map(z => z.punkte)}`)
  };
}

// Welche Lieblingswörter hat der Otter auf diesem Gerät zuletzt hingeschrieben? Die kommen erst wieder, wenn ihm nichts Neues einfällt.
// Was zu dieser Partie gehört, zählt nicht mit, sonst stünde beim nächsten Öffnen etwas anderes da.
const NEULICH = 150;
function muschelheft(partie) {
  const heft = () => lesen("muscheln") ?? []; // [[Wort, Partie], ...], das neueste hinten
  return {
    neulich: heft().filter(([, p]) => p !== partie).map(([w]) => w),
    muschelMerken: wort => schreiben("muscheln", [...heft().filter(([w]) => w !== wort), [wort, partie]].slice(-NEULICH))
  };
}

// Merkt sich, was der Otter wozu gesagt hat, damit beim Zurückblättern dasselbe dasteht. Über die Partien hinweg merkt es sich
// das Gerät, damit an drei Abenden hintereinander nicht dreimal derselbe Satz kommt. wozu: "7-rot"
function gemerkt() {
  const schon = new Map();
  return (wozu, moment, werte) => {
    if (!schon.has(wozu)) {
      const gesagt = lesen("otterbot") ?? [], satz = sagen(moment, werte, gesagt);
      schon.set(wozu, satz);
      schreiben("otterbot", [...gesagt.filter(k => k !== satz.kennung), satz.kennung]);
    }
    return schon.get(wozu);
  };
}

// Einen Zug nach dem anderen, damit die Kurve gleich da ist und nichts ruckelt. Hört auf, wenn niemand mehr zusieht.
async function rechnen(b, neues) {
  if (b.rechnet || b.stellen) return;
  b.rechnet = true;
  b.fehler = false;
  try {
    const { verworfen } = vorwissen(b.zuege, []);
    while (b.fertig.length < b.zuege.length && offen?.buch === b) {
      b.fertig.push(await nachlesen(b.zuege[b.fertig.length], { verworfen, neulich: b.neulich, gehabt: vorwissen([], b.fertig).gehabt }));
      neues();
    }
    if (b.fertig.length === b.zuege.length) b.stellen = b.einzeln ? rundenstationen(b.fertig) : stationen(b.fertig, b.namen.length);
  } catch (e) { console.error(e); b.fehler = true; }
  b.rechnet = false;
  neues();
}

// ---------- Auf und zu ----------

// revanche: startet die nächste Partie, gefragt wird hier. null, wenn das niemand darf. zu: Die Nachlese ist geschlossen.
// zurueck: steht auf dem Knopf, der die Nachlese am Ende schließt. Das ✕ oben rechts geht auf jeder Seite. Liefert { schliessen, revancheLaeuft }.
export async function oeffnen(partie, { revanche = null, zurueck = "Zettel", zu = () => {} } = {}) {
  await aussehenLaden();
  offen?.schliessen();
  const b = buchVon(partie), haupt = el("main", { id: "nachlese", tabindex: "-1", "aria-label": "Nachlese mit dem Otterbot" });
  const dahinter = [...document.body.children].filter(e => ["MAIN", "SECTION"].includes(e.tagName) && !e.inert);
  let seite = null;

  const meine = offen = { buch: b, schliessen: () => weg(true), revancheLaeuft };
  function weg(zurueck) {
    if (offen !== meine) return;
    offen = null;
    revancheFrageZu();
    removeEventListener("popstate", vonZurueck);
    seite?.abbauen?.();
    haupt.remove();
    for (const e of dahinter) e.inert = false;
    if (zurueck && history.state?.nachlese) history.back(); // der eigene Eintrag für „Zurück“ verschwindet wieder
    zu();
  }
  // Jemand anderes oder das iPad hat schon die nächste Partie gestartet. Niemand fliegt mitten im Satz heraus,
  // aber ab jetzt steht oben, dass es weitergeht. duBist: am Zug
  let band = null;
  function revancheLaeuft(duBist) {
    const text = duBist ? "Die Revanche läuft, du bist dran." : "Die Revanche läuft.";
    if (!band) {
      band = el("div", { klasse: "n-band" }, el("span", { role: "status" }), knopf("Zum Spiel", meine.schliessen));
      haupt.prepend(band);
      revancheFrageZu();
      ticken(40);
    }
    band.firstChild.textContent = text;
  }
  // „Zurück“ am Handy schließt die Nachlese und nicht die App. Die Adresse bleibt gleich, sonst lädt app.js die Seite neu.
  const vonZurueck = () => weg(false);

  // Die Reiter am Heft stehen auf jeder Seite: der Verlauf, was der Otter ausgesucht hat, und jeder Zug der Reihe nach.
  // Wer zwischen den letzten beiden wechselt, bleibt beim selben Zug, wenn es geht. Sonst geht es dort weiter, wo man zuletzt war.
  const register = el("nav", { klasse: "n-register", "aria-label": "Nachlese" });
  let offenerZug = null;
  function registerBauen() {
    const nummern = b.stellen?.map(s => s.nr) ?? [], ohneTipps = b.fehler || b.stellen && !nummern.length;
    const reiter = (name, text, ziel, mehr = {}) => el("button", { type: "button", ...name === hier ? { "aria-current": "page" } : {}, onclick: () => { if (name !== hier || offenerZug === null && name !== "verlauf") gehe(ziel()); }, ...mehr }, text);
    register.replaceChildren(reiter("verlauf", "Verlauf", () => ({ kurve: true })),
      ...ohneTipps ? [] : [reiter("tipps", "Otters Tipps", () => ({ nr: nummern.includes(offenerZug) ? offenerZug : hier === "tipps" ? nummern[0] : b.zuletzt.tipps ?? nummern[0] }), { disabled: !nummern.length })],
      reiter("alle", b.einzeln ? "Alle Runden" : "Alle Züge", () => ({ nr: offenerZug ?? b.zuletzt.alle ?? 0, frei: true })));
  }

  // ziel: { kurve: true }, { schluss: true } oder { nr, frei, person }. person: bei „Alle gleichzeitig“, wessen Wort daliegt. frei: Zug für Zug durch die ganze Partie statt von Stelle zu Stelle
  let hier = null;
  const gehe = ziel => {
    seite?.abbauen?.();
    const istTipp = b.stellen?.some(s => s.nr === ziel.nr) ?? false;
    hier = ziel.kurve ? "verlauf" : ziel.schluss || istTipp && !ziel.frei ? "tipps" : "alle";
    offenerZug = ziel.nr ?? null;
    if (offenerZug !== null) b.zuletzt[hier] = offenerZug;
    registerBauen();
    const mittel = { buch: b, gehe, schliessen: meine.schliessen, zurueck, revanche: revanche && (() => revancheFragen(() => { meine.schliessen(); revanche(); })) };
    seite = ziel.kurve ? kurve(mittel) : ziel.schluss ? schluss(mittel) : zug(mittel, ziel);
    const zuKnopf = schliessKnopf(meine.schliessen);
    zuKnopf.setAttribute("aria-label", "Nachlese schließen");
    seite.blatt.append(zuKnopf);
    haupt.replaceChildren(...band ? [band] : [], register, seite.blatt);
    seite.eingehaengt?.();
    haupt.focus({ preventScroll: true });
  };

  // Alles andere bleibt im Dokument liegen, denn zettel.js schreibt vielleicht noch. Antippen und vorlesen lässt es sich so lange nicht.
  for (const e of dahinter) e.inert = true;
  document.body.append(haupt);
  history.pushState({ nachlese: true }, "");
  addEventListener("popstate", vonZurueck);
  gehe({ kurve: true });
  rechnen(b, () => { if (offen !== meine) return; if (b.stellen || b.fehler) registerBauen(); seite?.neues?.(); });
  return meine;
}
