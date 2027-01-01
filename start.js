// Startseite: vier Bilder für vier Wege, darüber, was noch läuft. Die Steine vom Schriftzug liegen lose, siehe schieben.js.
// Dahinter „Wie spielt ihr?“ und die Kamera für Einladungen.
// Ein Scanner für alles, was ein QR-Code sein kann: das iPad mit Verbindung, das iPad ohne, der Zug vom anderen Handy
// und die Einladung übers Internet.

import { $, el, istApp, istIOS, istKlein, mitMaus, melden, fragen, lesen, otterBild, ruhig, schriftzug, schliessKnopf, danebenSchliesst } from "./hilfen.js";
import { einladungLesen } from "./verbindung.js";
import { codeArt, beutelAuspacken, zugAuspacken } from "./packen.js";
import { netzEinladungLesen, erreichbar } from "./briefkasten.js";
import { bankStarten } from "./baenkchen.js";
import { scannen } from "./scanner.js";
import { laufende, entfernen, entfernenFragen, letztePartie, partieVergessen, nichtsOffen } from "./wege.js";
import { nachleseOeffnen } from "./ecke.js";
import { zugDesTages } from "./uebstand.js";
import { hilfeZeigen } from "./spielhilfe.js";
import { ueberZeigen } from "./ueber.js";
import { neuigkeitenZeigen, ungelesen } from "./neuigkeiten.js";
import { SZENEN } from "./brettbild.js";
import { schiebbar } from "./schieben.js";
import { netzAbgleichen } from "./abgleich.js";
import * as ton from "./ton.js";

// Diese Seiten gehören zusammen und wechseln ohne Neuladen, siehe app.js.
const SEITEN = ["#start", "#zusammen", "#grosse-runde", "#einladung", "#einladung-ipad", "#scannen"];
export const istStart = adresse => SEITEN.some(s => adresse.endsWith(s));

let scanner = null; // schließt die offene Kamera
let lose = null;    // die Steine vom Schriftzug, siehe schieben.js
let abgleich = null; // holt nebenbei, was in den Partien übers Internet passiert ist

export function startseite() {
  if (!istStart(location.hash)) history.replaceState(null, "", "#start");
  aufbauen();
  // Hat jemand an diesem Gerät die Töne ausgeschaltet, klackt auch hier nichts.
  ton.toeneSchalten((lesen("toene") ?? true) && lesen("partie")?.einstellungen?.toene !== false);
  window.addEventListener("hashchange", () => { if (istStart(location.hash)) seiteZeigen(); });
  seiteZeigen();
  abgleich = netzAbgleichen(nachgucken);
}

const zurueck = () => { if (history.state?.vonStart) history.back(); else { history.replaceState(null, "", location.hash === "#grosse-runde" ? "#zusammen" : "#start"); seiteZeigen(); } };
const oeffnen = hash => { history.pushState({ vonStart: true }, "", hash); seiteZeigen(); };

function seiteZeigen() {
  const { hash } = location, wie = hash === "#zusammen", gross = hash === "#grosse-runde", kamera = !wie && !gross && hash !== "#start";
  nichtsOffen();
  for (const d of document.querySelectorAll("dialog[open]")) d.close();
  scanner?.abort();
  scanner = null;
  $("#start").hidden = kamera;
  $("#start-haupt").hidden = wie || gross;
  $("#start-wie").hidden = !wie;
  $("#start-gross").hidden = !gross;
  $("#start").scrollTop = 0;
  if (kamera) return einladungAnnehmen(hash === "#einladung-ipad");
  if (!wie && !gross) uebersichtZeichnen();
}

const los = ziel => { if (ziel.weg !== "brett") history.pushState(null, "", `#${ziel.weg === "raum" ? "ipad" : ziel.weg}${ziel.raum ? `-${ziel.raum}` : ""}`); return hingehen(ziel); };

// ---------- Die vier Karten ----------

function aufbauen() {
  const bild = (id, ...inhalt) => $(`#start-${id} .bild`).replaceChildren(...inhalt);
  bild("zusammen", otterBild("paar"));
  bild("einladung", otterBild("flasche"));
  bild("ueben", otterBild("heft"));
  bild("raetsel", otterBild("denker"));

  $("#start-raetsel").onclick = () => { location.hash = `#zug-${zugDesTages(new Date())}`; };
  $("#start-ueben").onclick = () => { location.hash = "#ueben"; };
  $("#start-zusammen").onclick = () => oeffnen("#zusammen");
  // Niemand hält ein Handy vor die Kamera am Computer.
  $("#start-einladung").onclick = () => mitMaus ? linkOeffnen() : oeffnen("#einladung");
  $("#start-hilfe").onclick = () => hilfeZeigen();
  const neues = $("#start-neu"), punkt = () => neues.classList.toggle("ungelesen", ungelesen());
  neues.onclick = () => { neuigkeitenZeigen(); punkt(); };
  punkt();
  $("#start-ueber").onclick = () => ueberZeigen();
  $("#start-installieren").hidden = istApp || !istIOS;
  $("#start-installieren").onclick = () => fragen("Als App nutzen", "Tippe in Safari auf „Teilen“ und dann auf „Zum Home-Bildschirm“. Läuft gerade eine Partie, scanne den Code dort noch einmal.", []);
  for (const k of document.querySelectorAll("#start [data-zurueck]")) k.onclick = zurueck;
  wieZeichnen();
}

// Übers Internet ist etwas passiert. Nur die Karten wechseln, sonst sprängen die losen Steine zurück.
function nachgucken() {
  if ($("#start").hidden || $("#start-haupt").hidden) return;
  const offen = laufende();
  if (Boolean(offen.length) === $("#start-weiter").hidden) return uebersichtZeichnen();
  $("#start-weiter").replaceChildren(...offen.map(partieKarte));
}

function uebersichtZeichnen() {
  const offen = laufende();
  // Der Otter mit dem großen Schriftzug braucht Platz. Läuft eine Partie, geht die vor.
  const gross = !offen.length && innerHeight >= (innerWidth < 700 ? 600 : 700), ziel = $("#start-schriftzug");
  lose?.aufraeumen(true);
  if (ziel.dataset.gross !== String(gross)) {
    ziel.dataset.gross = gross;
    ziel.classList.toggle("gerade", !gross);
    ziel.classList.toggle("ruht", schonGesehen()); // legt sich nur beim ersten Mal hin
    const otter = gross ? otterBild("stein", "lehnt") : null;
    const wackeln = (weit = 1) => { if (otter && !ruhig()) otter.animate([0, -7, 6, -4, 2, 0].map(grad => ({ rotate: `${grad * weit}deg` })), { duration: 620, easing: "ease-in-out" }); };
    schriftzug(ziel, { dazu: otter, gerade: !gross });
    // Karten und Otter liegen fest, dagegen prallen die Steine. Der Otter wackelt dann, und angetippt räumt er auf.
    lose?.ende();
    lose = schiebbar(ziel, {
      flaeche: $("#start"), hindernisse: [[$("#start-inhalt")], ...otter ? [[otter, { breit: 0.56, hoch: 0.8, w: 0.3 }]] : []],
      gestossen(was, wucht) { if (was === otter && !otter.getAnimations().some(a => a.playState === "running")) wackeln(Math.min(1.3, 0.2 + wucht / 18)); },
      fertig() { wackeln(1.5); ton.klopfen(0.7, { wann: 0.2 }); }
    });
    if (otter) otter.onclick = () => { wackeln(); lose.aufraeumen(); };
  }
  $("#start-weiter").hidden = !offen.length;
  $("#start-weiter").replaceChildren(...offen.map(partieKarte));
  const partie = letztePartie();
  $("#start-nachlese").hidden = !partie;
  if (partie) $("#start-nachlese").replaceChildren(
    el("button", { type: "button", klasse: "zettelchen", onclick: () => nachleseOeffnen(partie, { zurueck: "Start" }) }, el("b", {}, "Nachlese"), el("span", {}, partie.namen.slice(0, 6).map((n, i) => `${n} ${partie.punkte[i]}`).join(", "))),
    el("button", { type: "button", klasse: "zu", "aria-label": "Letzte Partie entfernen", onclick() { partieVergessen(); uebersichtZeichnen(); } }, "✕"));
}

function schonGesehen() {
  try { const schon = sessionStorage.getItem("wls.start"); sessionStorage.setItem("wls.start", "1"); return Boolean(schon); } catch { return false; }
}

// Eine laufende Partie als schmale Zeile: wer mitspielt und wer dran ist. So passen auch viele untereinander.
function partieKarte(k) {
  const leute = k.leute.filter(l => !l.raus || l.punkte), zahl = n => String(n).replace("-", "−");
  return el("div", { klasse: "laeuft" },
    el("button", { type: "button", klasse: "weiter", onclick: () => los({ weg: k.weg, raum: k.raum }) },
      el("span", { klasse: "leute" }, ...leute.map(l => el("span", { klasse: `${l.dran ? "dran" : ""} ${l.raus ? "raus" : ""}`.trim() }, el("b", {}, l.name), l.punkte === undefined ? null : el("i", {}, zahl(l.punkte))))),
      el("span", { klasse: `stand ${["Du bist dran", "Ihr seid dran"].includes(k.text) ? "du" : ""}`.trim() }, k.text)),
    el("button", { type: "button", klasse: "zu", "aria-label": "Partie entfernen", async onclick() {
      const wahl = await entfernenFragen(k);
      if (wahl === "aufgeben") los({ weg: k.weg, raum: k.raum, aufgeben: true });
      if (wahl === "weg") uebersichtZeichnen();
    } }, "✕"));
}

// ---------- Wie spielt ihr? ----------

function wieZeichnen() {
  // Ab etwa fünf Leuten wird das Warten lang. Dafür gibt es eigene Spielarten, alle übers Internet.
  const grosse = ["viele", "Für große Runden", () => oeffnen("#grosse-runde")];
  const wege = istKlein
    ? [["brett", "iPad in der Mitte", () => oeffnen("#einladung-ipad")], ["reihum", "Ein Handy für alle"], ["netz", "Übers Internet"], grosse, ["code", "Zwei Handys ohne Netz"]]
    : [["brett", "Brett in der Mitte", () => neu("brett")], ["reihum", "Alle an diesem Gerät"], ["netz", "Übers Internet"], grosse];
  // Ohne eingerichteten Briefkasten führt der Weg ins Leere, siehe README.
  $("#wie-karten").replaceChildren(...wege.filter(([weg]) => !["netz", "viele"].includes(weg) || erreichbar()).map(([weg, name, tun = () => neu(weg)]) =>
    el("button", { type: "button", klasse: `karte ${weg}`, onclick: tun }, el("span", { klasse: "bild" }, SZENEN[weg]()), el("b", {}, name))));
  $("#wie-brett").hidden = !istKlein;
  $("#wie-brett").onclick = () => neu("brett");
  $("#gross-karten").replaceChildren(...[["gleichzeitig", "Alle gleichzeitig", "Dieselben Steine für alle, zwei Minuten Zeit. Das beste Wort kommt aufs Brett."], ["teams", "In Teams", "Jedes Team teilt sich ein Bänkchen und berät, was es legt."]].map(([art, name, satz]) =>
    el("button", { type: "button", klasse: `karte ${art}`, onclick: () => neu("netz", art) }, el("span", { klasse: "bild" }, SZENEN[art]()), el("b", {}, name), el("small", {}, satz))));
}

// Übers Internet laufen beliebig viele Partien nebeneinander. Auf jedem anderen Weg liegt höchstens eine. Bevor eine neue sie ersetzt, wird gefragt.
// art: "gleichzeitig", "teams" oder null für eine gewöhnliche Partie
async function neu(weg, art = null) {
  const alt = weg !== "netz" && laufende().find(o => o.weg === weg);
  if (alt) {
    const wahl = await fragen("Hier läuft noch eine Partie", `${alt.leute.filter(l => !l.raus).map(l => l.name).join(", ")}: ${alt.text}.`, [["weiter", "Weiterspielen", "haupt"], ["neu", "Neue Partie", "", "Die alte geht verloren."]]);
    if (!wahl) return;
    if (wahl === "weiter") return los({ weg });
    if (weg === "brett") entfernen({ weg });
  }
  los({ weg, art, neu: true });
}

// ---------- Einladungen ----------

async function einladungAnnehmen(vomIpad) {
  const neulich = lesen("raum");
  scanner = new AbortController();
  const { signal } = scanner, ziel = await scannen(vomIpad ? "Code scannen" : "Einladung annehmen", verstehen, {
    wo: vomIpad ? "Öffne Wortotter auf dem iPad und tippe dort auf „Zusammen spielen“." : "Scanne den Code oder füge den Link ein.",
    zurueck: "Start", link: linkFeld, wieder: neulich ? { weg: "raum", inhalt: neulich } : null, abbruch: signal
  });
  if (signal.aborted) return;
  if (ziel) los(ziel); else zurueck();
}

// Das Feld für den Link. Ist er eingefügt, geht es ohne weiteres Tippen los, von Hand geschrieben erst mit „Öffnen“.
// Bei leerem Feld holt der Knopf daneben den Link aus der Zwischenablage. iOS fragt dabei immer selbst noch nach, das lässt sich nicht abstellen.
function linkFeld(fertig) {
  const feld = el("input", { klasse: "namensfeld", type: "text", inputmode: "url", enterkeyhint: "go", autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false", placeholder: "Link einfügen", "aria-label": "Link aus der Einladung" });
  const knopf = el("button", {}), hinweis = el("p", { klasse: "hinweis", role: "status" });
  let vorher = 0;
  const zeichnen = (satz = "") => { knopf.textContent = feld.value.trim() ? "Öffnen" : "Einfügen"; hinweis.textContent = satz; vorher = feld.value.length; };
  const nehmen = text => {
    const { wert, fehler } = verstehen(text.trim());
    zeichnen(wert ? "" : fehler);
    if (wert) fertig(wert);
    return Boolean(wert);
  };
  // Hier stehen die Zeilen der Einladung noch getrennt, im Feld rücken sie zusammen.
  feld.addEventListener("paste", e => { if (nehmen(e.clipboardData?.getData("text/plain") ?? "")) e.preventDefault(); });
  // Auch die Tastatur vom Handy bietet den kopierten Link an. Dann kommt er auf einen Schlag, aber nicht als „paste“.
  feld.addEventListener("input", () => { if (feld.value.length - vorher > 15) nehmen(feld.value); else zeichnen(); });
  zeichnen();
  return el("form", { klasse: "linkfeld", novalidate: true, async onsubmit(e) {
    e.preventDefault();
    if (feld.value.trim()) { nehmen(feld.value); return; }
    let text = "";
    try { text = await navigator.clipboard.readText(); } catch { /* dann von Hand */ }
    if (feld.value.trim()) return; // inzwischen selbst eingefügt
    if (text.trim()) { if (nehmen(text)) return; } else zeichnen(mitMaus ? "Füge den Link hier im Feld ein." : "Halte das Feld gedrückt, dann kannst du den Link einsetzen.");
    feld.focus();
  } }, feld, knopf, hinweis);
}

// Am Computer, ohne Kamera: nur das Feld
function linkOeffnen() {
  const d = el("dialog", { klasse: "frage" }, el("div", { klasse: "menue-kopf" }, el("h2", {}, "Einladung annehmen"), schliessKnopf(() => d.close())),
    linkFeld(ziel => { if (!d.open) return; d.close(); los(ziel); }));
  d.addEventListener("close", () => d.remove());
  danebenSchliesst(d);
  document.body.append(d);
  d.showModal();
  d.querySelector("input").focus();
}

// Was steckt in einem Code oder Link? Liefert { wert: { weg, … } } oder { fehler }.
export function verstehen(text) {
  const art = codeArt(text);
  if (art === "neuer") return { fehler: "Der Code stammt aus einer anderen Fassung von Wortotter. Öffnet die App auf beiden Geräten einmal mit Internet." };
  if (art) {
    const inhalt = art === "zug" ? zugAuspacken(text) : beutelAuspacken(text);
    return inhalt ? { wert: { weg: art === "zug" ? "code" : "offline", inhalt } } : { fehler: "Der Code ist nicht lesbar. Versuch es noch einmal." };
  }
  const netz = netzEinladungLesen(text);
  if (netz) return { wert: { weg: "netz", inhalt: netz } };
  const raum = einladungLesen(text);
  return raum ? { wert: { weg: "raum", inhalt: raum } } : { fehler: "Das ist keine Einladung und kein Code von Wortotter." };
}

// Öffnet einen Weg ohne Umweg über die Adresse. inhalt: was der Scanner mitgebracht hat. neu: frische Partie.
// aufgeben: Auf der Startseite wollte jemand die Partie los sein, siehe wege.js
export async function hingehen({ weg, inhalt = null, neu = false, aufgeben = false, raum = null, art = null }) {
  abgleich?.beenden(); // ab hier hält die Partie ihre Leitung selbst
  abgleich = null;
  $("#start").hidden = $("#scanner").hidden = true;
  if (weg === "brett") { location.hash = "#brett"; return; }
  if (weg === "raum") { const ziel = inhalt ?? lesen("raum"); if (ziel) bankStarten(ziel); else location.hash = "#start"; return; }
  if (weg === "offline") return (await import("./offlinebank.js")).offlineBankStarten(inhalt);
  return (await import("./handpartie.js")).handpartieStarten(weg, { inhalt, neu, aufgeben, raum, art });
}
