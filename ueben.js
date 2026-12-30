// Üben, auf dem Handy oder dem iPad: ohne Verbindung, ohne gespeicherte Daten. Vier Türen: Rätsel des Tages, alle Rätsel, kurze Wörter, teure Steine.
// Ein „Zug“ im Code ist eines der Rätsel.
// Adressen: #ueben, #ueben-zuege, #ueben-woerter, #ueben-tafel, #ueben-teuer, #ueben-tafel-teuer und #zug-1 bis #zug-76.

import { AUFGABEN } from "./daten/aufgaben.js";
import { ZWEIER, TAFEL } from "./daten/zweier.js";
import { DREIER, TAFEL_TEUER, gilt, sinn, wert } from "./daten/dreier.js";
import { THEMEN } from "./aufgabe.js";
import { ARTEN } from "./kurz.js";
import { TEURE_ARTEN } from "./teuer.js";
import { stapel, eins } from "./kurzaufgaben.js";
import { zug } from "./zug.js";
import { standText, standLesen, zugDesTages, zugVorEinerWoche, teilText } from "./uebstand.js";
import { $, el, istKlein, lesen, schreiben, melden as meldung, fragen, otterBild, TIPPE, zurueckKnopf, zumStart as geheZumStart, schliessKnopf, danebenSchliesst, punkteText } from "./hilfen.js";
import { knopf, wort, imDuden, zonenBauen } from "./uebteile.js";
import { brettOffen } from "./wege.js";
import { hilfeZeigen } from "./spielhilfe.js";

const PARTIE_GILT_MS = 3 * 3600e3;
const LISTE = [...Object.keys(ZWEIER), ...DREIER];

// Der Stand liegt nur zur Bequemlichkeit auf dem Gerät. Ist er weg, geht es ohne ihn weiter.
const stand = standLesen(lesen("ueben"), LISTE) ?? { geloest: new Set(), falsch: new Set() };
const merken = () => schreiben("ueben", standText(stand, LISTE));

const gesehen = new Set();              // Züge in diesem Besuch
const verraten = new Set();             // Züge, deren Lösung in diesem Besuch zu sehen war. Sie zählen nicht mehr als gelöst.
let thema = null;                       // null: bunt gemischt

// Die beiden Sammlungen kurzer Wörter. art: gewählte Übung, null: bunt gemischt. zahl: in diesem Besuch
const sammlung = (arten, tafel) => ({ arten, tafel, bunt: stapel(Object.keys(arten)), art: null, zahl: { richtig: 0, gesamt: 0 } });
const KURZE = sammlung(ARTEN, "#ueben-tafel"), TEURE = sammlung(TEURE_ARTEN, "#ueben-tafel-teuer");

export async function uebenStarten() {
  await stilLaden();
  if (!await partieFrei()) { location.hash = ""; return; } // app.js lädt neu und verbindet sich wieder mit der Partie
  window.addEventListener("hashchange", oeffnen);
  oeffnen();
}

const stilLaden = () => new Promise(fertig => {
  document.head.append(el("link", { rel: "stylesheet", href: "ueben.css", onload: fertig, onerror: fertig }));
});

// Während einer Partie wäre das Üben ein Spickzettel. baenkchen.js merkt sich, wann zuletzt gespielt wurde.
async function partieFrei() {
  const partie = lesen("bankpartie");
  if (!partie?.laeuft || !(Date.now() - partie.zeit < PARTIE_GILT_MS)) return true;
  return await fragen("Eure Partie läuft noch", "Üben wäre jetzt ein Spickzettel.", [["zurueck", "Zurück zur Partie", "haupt"], ["ueben", "Trotzdem üben"]]) === "ueben";
}

function oeffnen() {
  for (const d of document.querySelectorAll("dialog[open]")) d.close();
  const seite = $("#ueben"), nr = Number(/^#zug-(\d+)$/.exec(location.hash)?.[1]);
  seite.hidden = false;
  seite.className = "u-hell";
  if (nr >= 1 && nr <= AUFGABEN.length) return zugZeigen(nr);
  if (location.hash === "#ueben-zuege") return zugZeigen(zufallsZug());
  if (location.hash === "#ueben-woerter") return woerterZeigen(KURZE);
  if (location.hash === "#ueben-teuer") return woerterZeigen(TEURE);
  if (location.hash === "#ueben-tafel") return zweierTafel();
  if (location.hash === "#ueben-tafel-teuer") return teureTafel();
  seite.className = "";
  tuerenZeigen();
}

const gehe = ziel => { location.hash = ziel; };

// ---------- Vier Türen ----------

function tuerenZeigen() {
  uebersichtGesehen = true;
  const tuer = (name, text, ziel) => knopf(el("span", {}, el("b", {}, name), el("small", {}, text)), () => gehe(ziel), { klasse: "haupt u-tuer" });
  $("#ueben").replaceChildren(el("div", { klasse: "u-kopf leiste" }, zumStart()), el("div", { klasse: "blatt" },
    el("div", { klasse: "u-begruessung" }, el("h1", {}, "Üben"), otterBild("lupe")),
    el("div", { klasse: "stapel" },
      tuer("Rätsel des Tages", "Findest du den besten Zug?", `#zug-${zugDesTages(new Date())}`),
      tuer("Zufälliges Rätsel", stand.geloest.size ? `${stand.geloest.size} von ${AUFGABEN.length} hast du schon gelöst` : `Eins von ${AUFGABEN.length}, ohne feste Reihenfolge`, "#ueben-zuege"),
      tuer("Kurze Wörter", "Welche mit zwei Buchstaben gibt es?", "#ueben-woerter"),
      tuer("Teure Steine", "Umlaute, X und Y mit drei Buchstaben loswerden", "#ueben-teuer")),
    el("div", { klasse: "stapel" },
      knopf("Liste der kurzen Wörter", () => gehe("#ueben-tafel")),
      knopf("Liste der teuren Wörter", () => gehe("#ueben-tafel-teuer")),
      knopf("Fortschritt übertragen", standZeigen, { klasse: "leise" }))));
}

// Zurück geht es dorthin, wo man herkam: zur Übersicht nur, wer sie schon gesehen hat.
let uebersichtGesehen = false;
const zurueck = () => uebersichtGesehen ? zurueckKnopf("Üben", () => gehe("#ueben")) : zumStart();
const zumStart = () => brettOffen() ? zurueckKnopf("Brett", () => gehe("#brett")) : zurueckKnopf("Start", geheZumStart);

// Kopfzeile und drei Zonen. wahl: [Beschriftung, Tätigkeit] für den Knopf rechts. hilfe: was dazwischen kommt
function rahmen(wahl, hilfe = null) {
  const z = zonenBauen(), auswahl = knopf(wahl[0], wahl[1], { klasse: "leise u-wahl" });
  $("#ueben").replaceChildren(el("div", { klasse: "u-kopf leiste" }, zurueck(), hilfe, auswahl), el("div", { klasse: "u-zonen" }, ...z.alles));
  return { z, beschriften: text => { auswahl.firstChild.textContent = text; } };
}

function auswahlDialog(name, ...inhalt) {
  const d = el("dialog", { klasse: "u-auswahl", "aria-label": name }, el("div", { klasse: "u-auswahlkopf" }, el("h2", {}, name), schliessKnopf(() => d.close())), ...inhalt);
  d.addEventListener("close", () => d.remove());
  danebenSchliesst(d);
  document.body.append(d);
  d.showModal();
  return d;
}

// ---------- Züge ----------

const passende = (th = thema) => AUFGABEN.filter(m => !th || m.th === th);

// Erst was in diesem Besuch noch nicht dran war und noch nicht gelöst ist.
function zufallsZug(ausser = null) {
  const alle = passende().map(m => m.nr).filter(nr => nr !== ausser);
  const frisch = alle.filter(nr => !gesehen.has(nr)), offen = frisch.filter(nr => !stand.geloest.has(nr));
  if (!frisch.length) alle.forEach(nr => gesehen.delete(nr));
  return eins(offen.length ? offen : frisch.length ? frisch : alle);
}

function zugZeigen(nr) {
  // Ersetzt nur die Adresse: „Zurück“ im Browser führt zu den Türen und nicht durch jeden Zug.
  if (location.hash !== `#zug-${nr}`) history.replaceState(null, "", `#zug-${nr}`);
  gesehen.add(nr);
  // Der Tag gilt vom Öffnen an, auch wenn es beim Suchen Mitternacht wird.
  const heute = new Date(), tag = nr === zugDesTages(heute) ? heute : null;
  const { z } = rahmen([tag ? "Rätsel des Tages" : `Rätsel ${nr}`, () => zuegeWaehlen(nr)], knopf("Hilfe", () => hilfeZeigen({ raetsel: true }), { klasse: "leise" }));
  zug(z, AUFGABEN[nr - 1], {
    geloest(n) { if (!verraten.has(n)) { stand.geloest.add(n); merken(); } },
    aufgeloest: n => verraten.add(n),
    weiter: () => zugZeigen(zufallsZug(nr)),
    teilen: punkte => zugTeilen(nr, tag, punkte),
    vorEinerWoche: tag && (() => zugZeigen(zugVorEinerWoche(tag)))
  });
}

function zuegeWaehlen(jetzt) {
  const themen = el("div", { klasse: "u-themen", role: "group", "aria-label": "Art der Rätsel" }), text = el("p", {}), nummern = el("div", { klasse: "u-nummern", role: "group", "aria-label": "Rätsel nach Nummer" });
  const zeichnen = () => {
    themen.replaceChildren(...[[null, "Alle"], ...Object.entries(THEMEN).map(([th, [name]]) => [th, name])].map(([th, name]) =>
      knopf(`${name} (${passende(th).length})`, () => { thema = th; zeichnen(); }, { "aria-pressed": String(thema === th) })));
    text.textContent = thema ? THEMEN[thema][1] : "Bunt gemischt. Worum es geht, zeigt erst die Lösung.";
    nummern.replaceChildren(...passende().map(({ nr }) => {
      const fertig = stand.geloest.has(nr);
      return knopf(String(nr), () => { d.close(); zugZeigen(nr); }, { klasse: fertig ? "u-fertig" : "", "aria-label": `Rätsel ${nr}${fertig ? ", gelöst" : ""}`, "aria-pressed": String(nr === jetzt) });
    }));
  };
  zeichnen();
  const d = auswahlDialog("Welches Rätsel?", themen, text,
    knopf("Zufälliges Rätsel", () => { d.close(); zugZeigen(zufallsZug(jetzt)); }, { klasse: "haupt" }), nummern);
}

async function zugTeilen(nr, tag, punkte) {
  const text = teilText(nr, tag, punkte), url = `${location.origin}${location.pathname}#zug-${nr}`;
  try {
    if (navigator.share) await navigator.share({ text, url });
    else { await navigator.clipboard.writeText(`${text}\n${url}`); meldung("Kopiert"); }
  } catch (e) { if (e.name !== "AbortError") meldung("Teilen hat nicht geklappt"); }
}

// ---------- Kurze Wörter ----------

function woerterZeigen(s) {
  const { arten, zahl } = s, name = () => s.art ? arten[s.art][0] : "Übung wählen";
  const { z, beschriften } = rahmen([name(), waehlen]);
  const mehr = {
    zuerst: stand.falsch,
    zahl: () => zahl.gesamt ? `${zahl.richtig} von ${zahl.gesamt} richtig` : "",
    melden(woerter, richtig, zaehlen = true) {
      if (zaehlen) { zahl.gesamt++; if (richtig) zahl.richtig++; }
      for (const w of woerter) if (gilt(w)) { if (richtig) stand.falsch.delete(w); else stand.falsch.add(w); }
      merken();
    },
    weiter: () => arten[s.art ?? s.bunt()][2](z, mehr)
  };
  function waehlen() {
    const zeile = (id, titel, text) => knopf(el("span", {}, el("b", {}, titel), el("small", {}, text)), () => { s.art = id; d.close(); beschriften(name()); mehr.weiter(); }, { klasse: "u-zeile", "aria-pressed": String(s.art === id) });
    const d = auswahlDialog("Welche Übung?", el("div", { klasse: "stapel" },
      zeile(null, "Bunt gemischt", "Jede Runde eine andere Frage"),
      ...Object.entries(arten).map(([id, [titel, text]]) => zeile(id, titel, text))),
      knopf("Alle Wörter ansehen", () => { d.close(); gehe(s.tafel); }, { klasse: "leise" }));
  }
  mehr.weiter();
}

// ---------- Tafel ----------

// dicht: kleinere Steine, damit drei Dreier nebeneinander passen. gruppen: je { name, reihen: Listen von Wörtern, satz }. beschriftung(wort): was unter dem Wort steht, oder nichts. ueben: Adresse der Übungen dazu
function tafelZeigen({ name, davor = [], gruppen, danach = [], beschriftung = () => null, dicht = false, ueben }) {
  const zeile = el("p", { klasse: "u-sinn", "aria-live": "polite" }, `${TIPPE} auf ein Wort, dann steht hier, was es heißt.`);
  const taste = w => knopf(el("span", {}, wort(w), beschriftung(w)), () => zeigen(w), { "aria-label": w, "data-wort": w, klasse: stand.falsch.has(w) ? "u-zuletztfalsch" : "" });
  const tafel = el("div", { klasse: `u-tafel ${dicht ? "u-dicht" : ""}` }, el("h1", {}, name), ...davor.map(s => el("p", {}, s)),
    ...(gruppen.some(g => g.reihen.flat().some(w => stand.falsch.has(w))) ? [el("p", {}, "Gestrichelt: zuletzt falsch.")] : []),
    ...gruppen.map(g => el("section", {}, el("h2", {}, g.name), ...g.reihen.filter(r => r.length).map(r => el("div", { klasse: "u-gruppe" }, ...r.map(taste))), el("p", {}, g.satz))),
    ...danach);
  const zeigen = w => {
    for (const k of tafel.querySelectorAll("[data-wort]")) k.setAttribute("aria-pressed", String(k.dataset.wort === w));
    zeile.replaceChildren(wort(w), el("span", {}, sinn(w)), imDuden(w));
  };
  $("#ueben").replaceChildren(el("div", { klasse: "u-kopf leiste" }, zurueck(), knopf("Üben", () => gehe(ueben), { klasse: "leise" })), tafel, zeile);
}

const zweierTafel = () => tafelZeigen({
  name: "Alle 78 Wörter aus zwei Buchstaben", ueben: "#ueben-woerter",
  gruppen: TAFEL.map(({ name, w, satz }) => ({ name, reihen: [w], satz })),
  danach: [el("p", {}, "Mit C, K und V gibt es kein einziges. Dort helfen Dreier wie CUP, SKI oder VIA."), knopf("Liste der teuren Wörter", () => gehe("#ueben-tafel-teuer"))]
});

const teureTafel = () => tafelZeigen({
  name: "Teure Steine loswerden", ueben: "#ueben-teuer", dicht: true,
  davor: ["In jeder Gruppe zuerst die Wörter mit zwei Buchstaben, dann die mit drei. Darunter stehen die Punkte ohne bunte Felder.",
    "Leg den teuren Stein auf ein buntes Feld. Gehört er zu zwei Wörtern, zählt er in beiden."],
  gruppen: TAFEL_TEUER.map(({ name, zuerst, w, satz }) => ({ name, reihen: [zuerst, w], satz })),
  beschriftung: w => el("small", { "aria-label": punkteText(wert(w)) }, String(wert(w)))
});

// ---------- Stand mitnehmen ----------

function standZeigen() {
  const feld = el("input", { type: "text", autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false", "aria-label": "Dein Fortschritt als Text" }), text = el("p", { role: "status" });
  const lage = () => { text.textContent = `${stand.geloest.size} von ${AUFGABEN.length} Rätseln gelöst, ${stand.falsch.size} kurze Wörter zuletzt falsch.`; };
  feld.value = standText(stand, LISTE);
  lage();
  auswahlDialog("Fortschritt übertragen",
    el("p", {}, "Was du gelöst hast, merkt sich nur dieses Gerät. In diesem kurzen Text steckt dein Fortschritt: Kopiere ihn und füge ihn auf einem anderen Gerät hier ein. Er taugt auch als Sicherung, denn Safari vergisst manchmal etwas."),
    feld, text,
    el("div", { klasse: "u-zwei" },
      knopf("Kopieren", async () => {
        feld.value = standText(stand, LISTE);
        try { await navigator.clipboard.writeText(feld.value); text.textContent = "Kopiert"; }
        catch { feld.select(); text.textContent = "Markiert, bitte selbst kopieren"; }
      }, { klasse: "haupt" }),
      knopf("Übernehmen", () => {
        const neu = standLesen(feld.value, LISTE);
        if (!neu) { text.textContent = "Das ist nicht der richtige Text. Er beginnt mit QW."; return; }
        Object.assign(stand, neu);
        merken();
        lage();
      })));
}
