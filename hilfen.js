// Kleine Helfer für beide Rollen: Speicher, Bildschirm wach halten, Dialoge, Meldungen.

export const $ = (wahl, wurzel = document) => wurzel.querySelector(wahl);

// Baut ein Element. Text landet immer als Text im Dokument, nie als HTML.
export function el(art, eigenschaften = {}, ...kinder) {
  const e = document.createElement(art);
  for (const [name, wert] of Object.entries(eigenschaften)) {
    if (name === "klasse") e.className = wert;
    else if (name.startsWith("on")) e.addEventListener(name.slice(2), wert);
    else if (wert !== false && wert !== null && wert !== undefined) e.setAttribute(name, wert === true ? "" : wert);
  }
  e.append(...kinder.filter(k => k !== null && k !== undefined));
  return e;
}

// Ein Link nach draußen
export const link = (text, href) => el("a", { href, target: "_blank", rel: "noopener" }, text);

// ---------- Speicher ----------

const VORSATZ = "wls.";
const ersatz = new Map(); // falls der Browser den Speicher sperrt

export function lesen(name) {
  try {
    const text = localStorage.getItem(VORSATZ + name);
    return text === null ? ersatz.get(name) ?? null : JSON.parse(text);
  } catch { return ersatz.get(name) ?? null; }
}

export function schreiben(name, wert) {
  try { localStorage.setItem(VORSATZ + name, JSON.stringify(wert)); ersatz.delete(name); return true; }
  catch { ersatz.set(name, wert); return false; }
}

// ---------- Gerät ----------

export const istIOS = /iPhone|iPad|iPod/.test(navigator.userAgent)
  || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const istApp = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
export const mitMaus = matchMedia("(hover: hover) and (pointer: fine)").matches; // Computer, meistens mit Tastatur
export const TIPPE = mitMaus ? "Klicke" : "Tippe"; // am Computer heißt Tippen Schreiben
export const PFEIL_DREHEN = `${TIPPE} noch mal aufs Feld, dann dreht sich der Pfeil.`;
export const istKlein = Math.min(screen.width, screen.height) < 600;
export const GERAET = istKlein ? "Handy" : "Gerät";

const wenigerBewegung = matchMedia("(prefers-reduced-motion: reduce)");
export const ruhig = () => wenigerBewegung.matches;

export function wachHalten() {
  let sperre = null, laeuft = false;
  const anfordern = async () => {
    if (sperre || laeuft || document.hidden || !navigator.wakeLock) return;
    laeuft = true;
    try {
      sperre = await navigator.wakeLock.request("screen");
      sperre.addEventListener("release", () => { sperre = null; });
    } catch { /* kommt beim nächsten Tippen noch einmal dran */ }
    laeuft = false;
  };
  document.addEventListener("visibilitychange", anfordern);
  document.addEventListener("pointerdown", anfordern);
  anfordern();
}

// ---------- Fühlen ----------

// Android vibriert auf Zuruf. iOS kennt das nicht, dort tickt nur ein echter Tipp auf einen Systemschalter.
// Deshalb liegt über Steinen und Knöpfen ein unsichtbarer Schalter, siehe tastfeld(). iPads können beides nicht.
export const ticken = (ms = 8) => { if (istKlein) navigator.vibrate?.(ms); };

const schalterTickt = istIOS && istKlein && "switch" in HTMLInputElement.prototype;
export function tastfeld() {
  if (!schalterTickt) return null;
  const schalter = el("input", { type: "checkbox", switch: true, tabindex: "-1", onclick: e => e.stopPropagation() });
  return el("label", { klasse: "tastfeld", "aria-hidden": "true" }, schalter);
}

export function skriptLaden(pfad) {
  return new Promise((ja, nein) => {
    const s = el("script", { src: pfad });
    s.onload = ja;
    s.onerror = () => nein(new Error(`${pfad} konnte nicht geladen werden`));
    document.head.append(s);
  });
}

// ---------- Meldungen und Rückfragen ----------

let meldungEnde = null;
export function melden(text, dauer = 3500) {
  const m = $("#meldung");
  m.textContent = text;
  m.hidden = false;
  m.onclick = () => { m.hidden = true; }; // sie liegt über den Knöpfen: Ein Tipp räumt sie weg, trifft aber nicht, was darunter ist
  clearTimeout(meldungEnde);
  meldungEnde = setTimeout(() => { m.hidden = true; }, dauer);
}

// Jeder Dialog schließt sich auch mit einem Tipp daneben. Kurz nach dem Öffnen zählt das nicht, da war noch etwas anderes gemeint.
export function danebenSchliesst(d) {
  const ab = performance.now() + 350;
  d.addEventListener("click", e => {
    const r = d.getBoundingClientRect(), daneben = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    if (e.target === d && e.detail && daneben && performance.now() > ab) d.close();
  });
}
export const schliessKnopf = tun => el("button", { type: "button", klasse: "zu", "aria-label": "Schließen", onclick: tun }, "✕");

// Rückfrage mit eigenem Dialog. Liefert den Wert des Knopfs oder null, wenn jemand sie nur schließt.
// knoepfe: [Wert, Beschriftung, Klasse, kleine Zeile darunter, was noch im Tipp selbst geschehen muss]. abbruch: optionales AbortSignal, schließt die Frage von außen.
export function fragen(titel, text, knoepfe, abbruch) {
  return new Promise(fertig => {
    const d = el("dialog", { klasse: "frage" },
      el("div", { klasse: "menue-kopf" }, el("h2", {}, titel), schliessKnopf(() => d.close())),
      text ? el("p", {}, text) : null,
      el("div", { klasse: "knoepfe" }, ...knoepfe.map(([wert, beschriftung, klasse = "", klein = null, sofort = null]) =>
        el("button", { klasse, type: "button", onclick: () => { sofort?.(); d.returnValue = wert; d.close(wert); } }, klein ? el("b", {}, beschriftung) : beschriftung, klein ? el("small", {}, klein) : null))));
    d.addEventListener("close", () => { d.remove(); fertig(d.returnValue || null); });
    abbruch?.addEventListener("abort", () => d.close());
    danebenSchliesst(d);
    document.body.append(d);
    d.showModal();
  });
}

// ---------- Teilen ----------

// Die Adresse steht mit im Text, am Ende und in einer eigenen Zeile: Gibt man sie extra mit, lassen manche Apps sie weg
// und schicken nur den Text. Ohne Teilen-Menü landet alles in der Zwischenablage.
export const mitLink = (text, url) => `${text}\n\n${url}`;
export async function linkTeilen(text, url) {
  const alles = mitLink(text, url);
  if (navigator.share) try { return await navigator.share({ text: alles }); } catch (e) { if (e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(alles); melden("Kopiert. Füge es jetzt in eine Nachricht ein."); return "kopiert"; } catch { melden("Teilen hat nicht geklappt"); }
}

// ---------- Der Weg zurück ----------

// Auf jeder Seite derselbe Knopf an derselben Stelle: oben links, sofort da.
export const zurueckKnopf = (text, tun) => el("button", { type: "button", klasse: "zurueck", "aria-label": `Zurück: ${text}`, onclick: tun }, text);
export const zumStart = () => { location.hash = "#start"; };

// Hinaus geht es ohne Frage, die Partie wartet auf der Startseite. Wer sie beenden will, findet das im Menü: diese Knöpfe für fragen().
// aufgeben, auszaehlen: was dann passiert, in wenigen Worten. null: geht gerade nicht.
export const beendenKnoepfe = ({ aufgeben = null, auszaehlen = null }) => [
  ...auszaehlen ? [["auszaehlen", "Jetzt auszählen", "", auszaehlen]] : [],
  ...aufgeben ? [["aufgeben", "Aufgeben", "", aufgeben]] : []
];
export const aufgebenSicher = async folge => await fragen("Wirklich aufgeben?", folge, [["ja", "Ja, aufgeben", "haupt"], ["nein", "Weiterspielen"]]) === "ja";
// Die Revanche beginnt für alle sofort, und beim Blättern tippt man leicht einmal zu oft. Deshalb fragt jeder Knopf dafür nach.
// tun: startet sie, noch im Tipp selbst. Kommt etwas dazwischen, etwa eine Revanche von jemand anderem, räumt revancheFrageZu() die Frage weg.
let revancheFrage = null;
export function revancheFragen(tun, allein = false) {
  revancheFrage?.abort();
  revancheFrage = new AbortController();
  fragen(allein ? "Noch mal spielen?" : "Revanche starten?", allein ? "" : "Dann beginnt für alle eine neue Partie.", [["ja", "Ja, los geht’s", "haupt", null, tun], ["nein", "Noch nicht"]], revancheFrage.signal);
}
export const revancheFrageZu = () => revancheFrage?.abort();
// woerter: was noch angezweifelt werden könnte. Damit gilt es, wie beim Passen.
export const auszaehlenSicher = async (woerter = []) => await fragen("Wirklich auszählen?", `${woerter.length ? `${aufzaehlen(woerter)} ${woerter.length > 1 ? "gelten" : "gilt"} damit. ` : ""}Die Partie ist dann für alle zu Ende, und übrige Steine werden abgezogen.`, [["ja", "Ja, auszählen", "haupt"], ["nein", "Weiterspielen"]]) === "ja";
// "Jonas gewinnt." oder ab drei Personen "Ada und Jonas spielen weiter."
export const aufgebenFolge = andere => andere.length > 1 ? `${aufzaehlen(andere)} spielen weiter.` : `${andere[0]} gewinnt.`;

// ---------- Anzeige ----------

export { punkteText } from "./regeln.js";
export const steineText = n => `${n} ${n === 1 ? "Stein" : "Steine"}`;

// nr: Nummer des Steins. Jeder ist aus einem anderen Stück Holz und behält seine Maserung die ganze Partie.
export function steinBild(buchstabe, punkte, nr = buchstabe.codePointAt(0) + punkte) {
  const joker = punkte === 0;
  return el("span", { klasse: `stein${joker ? " joker" : ""}`, style: `--m:${nr}` },
    el("b", {}, buchstabe === "_" ? "" : buchstabe),
    el("i", {}, joker ? (buchstabe === "_" ? "Joker" : "") : String(punkte)));
}

// Ersetzt den Inhalt nur, wenn er sich geändert hat. Knöpfe und Links, die es danach noch gibt, bleiben dabei dieselben
// Elemente: Kommt genau zwischen Drücken und Loslassen etwas Neues an, ginge der Tipp sonst verloren.
// Knöpfe tragen deshalb data-tun statt eigener Ereignisse, siehe beiTun().
export function einsetzen(ziel, ...kinder) {
  const neu = ziel.cloneNode(false);
  neu.append(...kinder.filter(k => k !== null && k !== undefined));
  if (!neu.isEqualNode(ziel)) angleichen(ziel, neu);
}

const TASTE = "[data-tun], a[href]", EIGENSINNIG = "form, input:not(.tastfeld *), button:not([data-tun])"; // hören selbst zu
const tasten = e => [e, ...e.querySelectorAll(TASTE)].filter(t => t.matches(TASTE))
  .map(t => [t.dataset.tun ?? t.getAttribute("href"), t.getAttribute("aria-label"), t.textContent].join("|")); // steht etwas anderes darauf, ist es ein anderer
const dasselbe = (alt, neu) => alt.nodeType === 1 && alt.tagName === neu.tagName && alt.matches(TASTE) === neu.matches(TASTE)
  && ![alt, neu].some(e => e.matches(EIGENSINNIG) || e.querySelector(EIGENSINNIG)) && tasten(neu).some(t => tasten(alt).includes(t));
function angleichen(ziel, neu) {
  let stelle = ziel.firstChild;
  const weiter = () => { const weg = stelle; stelle = stelle.nextSibling; weg.remove(); };
  for (const n of [...neu.childNodes]) {
    let alt = stelle;
    while (alt && !dasselbe(alt, n)) alt = alt.nextSibling;
    if (!alt) { ziel.insertBefore(n, stelle); continue; }
    while (stelle !== alt) weiter();
    stelle = alt.nextSibling;
    if (alt.isEqualNode(n)) continue;
    for (const { name } of [...alt.attributes]) if (!n.hasAttribute(name)) alt.removeAttribute(name);
    for (const { name, value } of n.attributes) if (alt.getAttribute(name) !== value) alt.setAttribute(name, value);
    angleichen(alt, n);
  }
  while (stelle) weiter();
}

export function beiTun(ziel, tun) {
  ziel.addEventListener("click", e => {
    const knopf = e.target.closest("[data-tun]");
    if (knopf && !knopf.disabled) tun(knopf.dataset.tun, knopf);
  });
}

// Die Suche im Duden. Bei gebeugten Formen schlägt sie meistens das Grundwort vor.
export const dudenAdresse = wort => `https://www.duden.de/suchen/dudenonline/${encodeURIComponent(wort.toLowerCase())}`;

// "TISCH und EIST", "TISCH, EIST und AB"
export const aufzaehlen = woerter => woerter.length < 2 ? woerter.join("")
  : `${woerter.slice(0, -1).join(", ")} und ${woerter.at(-1)}`;

// "Adas", "Jonas’", "Fritz’"
export const wessen = name => /[sßxz]$/i.test(name) ? `${name}’` : `${name}s`;

// Fester Zufall zu einer Zahl, von -weit bis weit. So liegt derselbe Stein nach dem Neuzeichnen noch genauso schief.
export function schief(zahl, weit = 1, salz = 0) {
  const x = Math.sin(zahl * 127.1 + salz * 311.7 + 5.3) * 43758.5453;
  return Number(((x - Math.floor(x)) * 2 * weit - weit).toFixed(3));
}

// Ein Tipp irgendwohin überspringt, was gerade nur Zierde ist. Der Tipp selbst wirkt trotzdem, wo er hingehört.
export const beiTippWeiter = tun => document.addEventListener("pointerdown", tun, true);

// Der Name des Spiels als zwei gekreuzte Wörter aus Steinen: WORT quer, OTTER senkrecht. Beide teilen sich das O.
// dazu: was in die freie Ecke rechts unten kommt. gerade: alles in einer Zeile, wo die Höhe knapp ist
export function schriftzug(ziel, { dazu = null, gerade = false } = {}) {
  // Buchstabe, Punkte, Zeile, Spalte. Gelegt wird in dieser Reihenfolge.
  const zeichen = gerade ? [["W", 3], ["O", 2], ["R", 1], ["T", 1], ["O", 2], ["T", 1], ["T", 1], ["E", 1], ["R", 1]].map((z, i) => [...z, 1, i + 1])
    : [["W", 3, 1, 1], ["O", 2, 1, 2], ["R", 1, 1, 3], ["T", 1, 1, 4], ["T", 1, 2, 2], ["T", 1, 3, 2], ["E", 1, 4, 2], ["R", 1, 5, 2]];
  ziel.setAttribute("aria-label", "Wortotter");
  ziel.replaceChildren(...zeichen.map(([b, punkte, zeile, spalte], nr) => {
    const s = steinBild(b, punkte, 60 + nr * 7);
    s.style.cssText += `;grid-area:${zeile}/${spalte};--nr:${nr};rotate:${schief(nr + 1, 1.6)}deg`;
    s.setAttribute("aria-hidden", "true");
    return s;
  }), ...dazu ? [dazu] : []);
}

// Die Otter im Wasser, einer oder mehrere nebeneinander. Wer dazukommt, taucht auf, wer geht, taucht ab, und der Rest rückt zusammen.
export async function imWasser(ziel, wer) {
  const namen = [wer].flat(), reihe = namen.join(" ");
  if (ziel.dataset.otter === reihe) return;
  ziel.dataset.otter = reihe;
  const bilder = namen.map((name, i) => {
    let bild = $(`.${name}`, ziel);
    if (!bild) ziel.append(bild = otterBild(name, `${name} ${name.split("-")[0].replace(/\d/, "")}`));
    bild.style.setProperty("--versatz", i - (namen.length - 1) / 2);
    bild.style.setProperty("--zahl", namen.length);
    return bild;
  });
  for (const o of ziel.children) if (!bilder.includes(o)) o.classList.remove("da");
  await Promise.all(bilder.map(b => b.decode().catch(() => {}))); // sonst taucht ein leeres Bild auf
  if (ziel.dataset.otter === reihe) for (const b of bilder) b.classList.add("da");
}

// Der Otter aus Filz. Reine Zierde, deshalb ohne Beschreibung für Vorleseprogramme.
export const otterBild = (name, klasse = "") => el("img", { klasse: `otter ${klasse}`, src: `bilder/otter/${name}.webp`, alt: "", draggable: "false" });
