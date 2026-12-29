// Üben, auf dem Handy oder dem iPad: ohne Verbindung, ohne gespeicherte Daten. Drei Türen: Rätsel des Tages, alle Rätsel, kurze Wörter.
// Ein „Zug“ im Code ist eines der Rätsel.
// Adressen: #ueben, #ueben-zuege, #ueben-woerter, #ueben-tafel und #zug-1 bis #zug-76.

import { AUFGABEN } from "./daten/aufgaben.js";
import { ZWEIER, TAFEL, gilt } from "./daten/zweier.js";
import { THEMEN } from "./aufgabe.js";
import { ARTEN } from "./kurz.js";
import { stapel, eins } from "./kurzaufgaben.js";
import { zug } from "./zug.js";
import { standText, standLesen, zugDesTages, zugVorEinerWoche, teilText } from "./uebstand.js";
import { $, el, istKlein, lesen, schreiben, melden as meldung, fragen, otterBild, TIPPE } from "./hilfen.js";
import { knopf, wort, imDuden, zonenBauen } from "./uebteile.js";
import { warBrett } from "./wege.js";
import { hilfeZeigen } from "./spielhilfe.js";

const PARTIE_GILT_MS = 3 * 3600e3;
const LISTE = Object.keys(ZWEIER);

// Der Stand liegt nur zur Bequemlichkeit auf dem Gerät. Ist er weg, geht es ohne ihn weiter.
const stand = standLesen(lesen("ueben"), LISTE) ?? { geloest: new Set(), falsch: new Set() };
const merken = () => schreiben("ueben", standText(stand, LISTE));

const gesehen = new Set();              // Züge in diesem Besuch
const verraten = new Set();             // Züge, deren Lösung in diesem Besuch zu sehen war. Sie zählen nicht mehr als gelöst.
const zahl = { richtig: 0, gesamt: 0 }; // kurze Wörter in diesem Besuch
let thema = null, art = null;           // null: bunt gemischt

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
  if (location.hash === "#ueben-woerter") return woerterZeigen();
  if (location.hash === "#ueben-tafel") return tafelZeigen();
  seite.className = "";
  tuerenZeigen();
}

const gehe = ziel => { location.hash = ziel; };

// ---------- Drei Türen ----------

function tuerenZeigen() {
  uebersichtGesehen = true;
  const tuer = (name, text, ziel) => knopf(el("span", {}, el("b", {}, name), el("small", {}, text)), () => gehe(ziel), { klasse: "haupt u-tuer" });
  $("#ueben").replaceChildren(el("div", { klasse: "u-kopf" }, zumStart()), el("div", { klasse: "blatt" },
    el("div", { klasse: "u-begruessung" }, el("h1", {}, "Rätsel und Übungen"), otterBild("lupe")),
    el("div", { klasse: "stapel" },
      tuer("Rätsel des Tages", "Findest du den besten Zug?", `#zug-${zugDesTages(new Date())}`),
      tuer("Zufälliges Rätsel", stand.geloest.size ? `${stand.geloest.size} von ${AUFGABEN.length} hast du schon gelöst` : `Eins von ${AUFGABEN.length}, ohne feste Reihenfolge`, "#ueben-zuege"),
      tuer("Kurze Wörter", "Welche mit zwei Buchstaben gibt es?", "#ueben-woerter")),
    el("div", { klasse: "stapel" },
      knopf("Liste der kurzen Wörter", () => gehe("#ueben-tafel")),
      knopf("Fortschritt übertragen", standZeigen, { klasse: "leise" }))));
}

// Zurück geht es dorthin, wo man herkam: zur Übersicht nur, wer sie schon gesehen hat.
let uebersichtGesehen = false;
const zurueck = () => uebersichtGesehen ? knopf("‹ Übersicht", () => gehe("#ueben"), { klasse: "leise" }) : zumStart();
const zumStart = () => !istKlein && warBrett() ? knopf("‹ Brett", () => gehe("#brett"), { klasse: "leise" }) : knopf("‹ Start", () => gehe("#start"), { klasse: "leise" });

// Kopfzeile und drei Zonen. wahl: [Beschriftung, Tätigkeit] für den Knopf rechts. hilfe: was dazwischen kommt
function rahmen(wahl, hilfe = null) {
  const z = zonenBauen(), auswahl = knopf(wahl[0], wahl[1], { klasse: "leise u-wahl" });
  $("#ueben").replaceChildren(el("div", { klasse: "u-kopf" }, zurueck(), hilfe, auswahl), el("div", { klasse: "u-zonen" }, ...z.alles));
  return { z, beschriften: text => { auswahl.firstChild.textContent = text; } };
}

function auswahlDialog(name, ...inhalt) {
  const d = el("dialog", { klasse: "u-auswahl", "aria-label": name }, el("div", { klasse: "u-auswahlkopf" }, el("h2", {}, name), knopf("Schließen", () => d.close())), ...inhalt);
  d.addEventListener("close", () => d.remove());
  d.addEventListener("click", e => { if (e.target === d) d.close(); });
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

const bunt = stapel(Object.keys(ARTEN));

function woerterZeigen() {
  const name = () => art ? ARTEN[art][0] : "Übung wählen";
  const { z, beschriften } = rahmen([name(), waehlen]);
  const mehr = {
    zuerst: stand.falsch,
    zahl: () => zahl.gesamt ? `${zahl.richtig} von ${zahl.gesamt} richtig` : "",
    melden(woerter, richtig, zaehlen = true) {
      if (zaehlen) { zahl.gesamt++; if (richtig) zahl.richtig++; }
      for (const w of woerter) if (gilt(w)) { if (richtig) stand.falsch.delete(w); else stand.falsch.add(w); }
      merken();
    },
    weiter: () => ARTEN[art ?? bunt()][2](z, mehr)
  };
  function waehlen() {
    const zeile = (id, titel, text) => knopf(el("span", {}, el("b", {}, titel), el("small", {}, text)), () => { art = id; d.close(); beschriften(name()); mehr.weiter(); }, { klasse: "u-zeile", "aria-pressed": String(art === id) });
    const d = auswahlDialog("Welche Übung?", el("div", { klasse: "stapel" },
      zeile(null, "Bunt gemischt", "Jede Runde eine andere Frage"),
      ...Object.entries(ARTEN).map(([id, [titel, text]]) => zeile(id, titel, text))));
  }
  mehr.weiter();
}

// ---------- Tafel ----------

function tafelZeigen() {
  const sinn = el("p", { klasse: "u-sinn", "aria-live": "polite" }, `${TIPPE} auf ein Wort, dann steht hier, was es heißt.`);
  const tafel = el("div", { klasse: "u-tafel" }, el("h1", {}, "Alle 78 Wörter aus zwei Buchstaben"),
    ...(stand.falsch.size ? [el("p", {}, "Gestrichelt: zuletzt falsch.")] : []),
    ...TAFEL.map(({ name, w, satz }) => el("section", {}, el("h2", {}, name),
      el("div", { klasse: "u-gruppe" }, ...w.map(x => knopf(wort(x), () => zeigen(x), { "aria-label": x, "data-wort": x, klasse: stand.falsch.has(x) ? "u-zuletztfalsch" : "" }))),
      el("p", {}, satz))),
    el("p", {}, "Mit C, K und V gibt es kein einziges. Dort helfen Dreier wie CUP, SKI oder VIA."));
  const zeigen = x => {
    for (const k of tafel.querySelectorAll("[data-wort]")) k.setAttribute("aria-pressed", String(k.dataset.wort === x));
    sinn.replaceChildren(wort(x), el("span", {}, ZWEIER[x]), imDuden(x));
  };
  $("#ueben").replaceChildren(el("div", { klasse: "u-kopf" }, zurueck(), knopf("Üben", () => gehe("#ueben-woerter"), { klasse: "leise" })), tafel, sinn);
}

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
        if (!neu) { text.textContent = "Das ist nicht der richtige Text. Er beginnt mit QW1."; return; }
        Object.assign(stand, neu);
        merken();
        lage();
      })));
}
