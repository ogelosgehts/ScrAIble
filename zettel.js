// Der Punktezettel auf dem iPad: ein Blatt, für jede Person eine Spalte, ein Bleistift.
// Er liegt immer aufrecht, damit alle ihn von ihrem Platz aus lesen. Was dort steht, kommt aus rechnungVon().

import { el, $, ruhig, schief } from "./hilfen.js";
import * as ton from "./ton.js";

const SVG = "http://www.w3.org/2000/svg";

// Strichfolge je Zeichen, 100 Einheiten hoch, so wie man es in Deutschland in der Schule lernt:
// Die Eins hat einen Aufstrich, die Sieben einen Querstrich.
const ZEICHEN = {
  0: [56, "M36 5C16 2 6 30 7 56C8 84 18 98 32 97C48 96 57 70 55 44C54 18 46 4 28 7"],
  1: [44, "M8 36C20 27 30 15 36 3C35 34 34 66 33 97"],
  2: [58, "M8 27C11 8 28 2 40 8C54 16 47 38 36 54C26 68 14 82 6 95C22 90 42 93 56 93"],
  3: [54, "M10 13C22 2 47 2 47 20C47 36 34 44 22 46C40 46 53 56 51 74C49 94 24 102 6 87"],
  4: [62, "M31 3C25 26 15 46 6 63C22 61 42 61 59 59", "M43 35C41 57 39 78 38 98"],
  5: [58, "M17 7C16 20 13 34 11 45C26 36 52 41 52 66C52 90 27 102 5 89", "M17 8C29 7 42 6 55 4"],
  6: [54, "M44 4C24 18 8 44 8 70C8 90 20 98 31 97C47 95 53 78 47 64C41 50 18 55 9 73"],
  7: [56, "M7 9C22 7 40 7 54 5C44 32 32 64 24 97", "M16 51C28 50 40 48 51 46"],
  8: [56, "M47 16C39 0 14 4 14 22C14 42 50 50 50 74C50 98 10 101 9 78C8 56 46 42 48 17"],
  9: [54, "M49 24C45 5 23 0 13 16C5 32 15 50 29 48C41 46 49 34 50 19C50 44 48 72 40 97"],
  "+": [58, "M8 57C24 56 39 56 51 55", "M31 35C30 49 30 64 29 78"],
  "-": [58, "M8 57C24 56 39 55 51 55"]
};
const OTTER_AB = 5; // Zeilen, darunter würde er die Summe verdrängen
const HAKEN = "M6 60C12 68 17 78 20 90C26 62 38 34 50 12";
// Unter der höchsten Punktzahl hat jemand einen Otter hingekritzelt. Strich für Strich, 100 Einheiten hoch.
const OTTER = [
  "M55 39.5C50 34.5 46 30 46 25.5C50 20 51.5 15 52 11.5C61 2.5 77 1.5 85 8C93 13 95.5 25 92.5 33C90 39 85 42.5 79.5 43.5",
  "M49.8 16C43.5 15 43.5 5.5 50.5 6C52.5 6.2 53.6 7.4 54.3 8.8", "M90.5 14.5C96 12.5 99.8 18 96.8 22C95.8 23.4 94.8 23.8 93.8 23.7",
  "M57.6 20.2L57.9 22.6", "M77.9 24.8L78.1 27.2", "M63.6 25.6C66 24.2 69.6 25 69.6 26.8C68.4 29.2 65 28.8 63.6 25.6Z",
  "M66.6 28.6C66.4 29.8 66 30.6 65.4 31.2C62.6 32.4 60 31.6 58.8 29.4M65.4 31.2C67.8 34.6 72.6 34.8 74.6 32",
  "M42.6 45.6C36.4 37.6 36.6 28.6 32.6 22.6C32.4 19 35 18.6 36 19C36.4 16.4 40 16 41 18.6C43.6 18.6 43 23.6 46 25.4",
  "M46.6 41.4C45.2 48 34 48.4 30.4 59.6",
  "M92 37.2C95 36.6 96 33.4 99.6 32.6C102.4 31.4 105.2 32.8 105 35.2C107.6 35.6 108 38.6 106.6 40.4C100.6 45 97.4 52.4 84.4 58",
  "M84.4 58C81.4 70.4 77 78.4 71 83.2C62 90 52 91.4 40 88.2", "M40 88.2C31 94.6 22 97.4 15.6 96C6 94 3 90.4 3 87.2C5 82.6 14 86.6 20.4 84.2C23.4 83 25.2 81.6 26.6 79.4",
  "M24.2 65C23.2 57.6 21.4 55.4 17.4 54.8C12.8 55.4 11.8 59 12.8 62C15 69.4 16.8 75 20.2 75.6C23 75.4 24.4 74.4 25.6 72",
  "M53 83C50 87 46 86.4 43.6 83C44.8 76 46 71 48 67C52 65 57 66.6 58 71C57.6 75 56.4 77.8 54.6 80", "M59 68.4C62 65.4 66 66.4 68.4 71.4",
  "M83 74.6C86 77 90 74 93 73C96 74 98 76.6 103.6 75.2", "M50 96.4C56 97.2 62 94 66 93.4C70 93.8 73 96.6 78 94.2"
];
const TEMPO = 0.85; // Einheiten je Millisekunde

const seite = []; // je Spalte ihre Elemente, dazu ist: was schon dasteht, vorgemerkt: Punkte oder null
let stift = null, arbeitet = false;
const soll = [];

const teil = (art, eigenschaften, ...kinder) => {
  const t = document.createElementNS(SVG, art);
  for (const [name, wert] of Object.entries(eigenschaften)) t.setAttribute(name, wert);
  t.append(...kinder);
  return t;
};
// Wer nicht warten mag, tippt irgendwohin: Dann steht alles, was gerade geschrieben wird, sofort da.
// auchGleich: Es wurde etwas übersprungen, das gleich aufgeschrieben wird. Liefert true, wenn der Stift gerade unterwegs war.
let eilig = false, eiligBis = 0;
const wecker = new Set(); // was gerade wartet oder zeichnet
export function eilen({ auchGleich = false } = {}) {
  if (auchGleich) eiligBis = performance.now() + 500;
  if (arbeitet) { eilig = true; for (const w of [...wecker]) w(); }
  return arbeitet;
}

const pause = ms => new Promise(ja => {
  const fertig = () => { clearTimeout(uhr); wecker.delete(fertig); ja(); }, uhr = setTimeout(fertig, eilig ? 0 : ms);
  wecker.add(fertig);
});
const ohneBewegung = () => eilig || performance.now() < eiligBis || ruhig() || document.hidden;

// ---------- Aufbau ----------

export function aufbauen() {
  const blatt = $("#zettel");
  // Graphit deckt nicht ganz, das Papierkorn bleibt darin hell.
  blatt.append(teil("svg", { class: "vorrat", "aria-hidden": "true" }, teil("defs", {},
    teil("pattern", { id: "graphit", width: 64, height: 64, patternUnits: "userSpaceOnUse", patternTransform: "rotate(28)" },
      teil("image", { href: "bilder/graphit.webp", width: 64, height: 64 })))));
  stift = el("div", { klasse: "bleistift", "aria-hidden": "true" });
  stift.append(stiftBild());
  blatt.append(stift);
  spalten(2);
  ablegen();
  new ResizeObserver(() => { seite.forEach(randSetzen); if (!arbeitet) ablegen(); }).observe(blatt);
}

// So viele Spalten braucht das Blatt. Vorhandene bleiben, wie sie sind.
export function spalten(anzahl) {
  if (seite.length === anzahl) return;
  for (const { spalte } of seite.splice(anzahl)) spalte.remove();
  soll.length = Math.min(soll.length, anzahl);
  while (seite.length < anzahl) {
    const name = el("div", { klasse: "name" }), reihen = el("div", { klasse: "reihen" }), naechste = el("div", { klasse: "naechste" });
    const beiwerk = el("div", { klasse: "beiwerk" }), rechnung = el("div", { klasse: "rechnung" }, el("div", { klasse: "saeule" }, reihen, naechste));
    const spalte = el("section", { klasse: "spalte" }, name, rechnung, beiwerk);
    seite.push({ name, spalte, rechnung, reihen, naechste, beiwerk, ist: null, vorgemerkt: null });
    stift.before(spalte);
  }
}

function stiftBild() {
  return teil("svg", { viewBox: "0 0 170 14" },
    teil("path", { class: "mine", d: "M0 7L8 5.2V8.8Z" }),
    teil("path", { class: "zeder", d: "M6 5.6L24 1V13L6 8.4Z" }),
    teil("path", { class: "lack", d: "M24 1Q21 2.8 24 4.9Q21 7 24 9.1Q21 11 24 13H156V1Z" }),
    teil("path", { class: "glanzlinie", d: "M24 3.4H156" }),
    teil("path", { class: "kante", d: "M23 9.6H156" }),
    teil("path", { class: "zwinge", d: "M150 1H160V13H150Z" }),
    teil("path", { class: "radierer", d: "M160 1.4H165Q169 1.4 169 7Q169 12.6 165 12.6H160Z" }));
}

// ---------- Schreiben ----------

// Setzt Ziffern nebeneinander. Jede fällt ein wenig anders aus, aber bei jedem Zeichnen gleich.
export function handschrift(text, saat, zusatz = []) {
  let breite = 4;
  const gruppen = [];
  for (const [i, z] of [...text].entries()) {
    const [weite, ...striche] = ZEICHEN[z], salz = saat * 13 + i;
    gruppen.push(teil("g", { transform: `translate(${(breite + schief(salz, 2)).toFixed(1)} ${schief(salz, 3, 1)}) rotate(${schief(salz, 3, 2)} 28 50) skewX(-5) scale(${1 + schief(salz, 0.05, 3)})` },
      ...striche.map(d => teil("path", { d }))));
    breite += weite + 5;
  }
  const svg = teil("svg", { viewBox: `0 -4 ${breite} 108`, style: `width:${(breite / 100).toFixed(2)}em` }, ...gruppen);
  if (zusatz.includes("weg")) svg.append(durchstrich(breite, saat));
  return svg;
}
const durchstrich = (breite, saat) => teil("path", { class: "quer", d: `M-6 ${62 + schief(saat, 5)}C${breite * .3} ${50 + schief(saat, 6, 1)} ${breite * .6} ${56 + schief(saat, 6, 2)} ${breite + 8} ${36 + schief(saat, 5, 3)}` });
const haken = () => teil("svg", { class: "haken", viewBox: "0 -4 56 108" }, teil("path", { d: HAKEN }));

const otterZeichnung = () => teil("svg", { viewBox: "0 -1 110 101", style: "width:1.18em" }, ...OTTER.map(d => teil("path", { d })));

const alsText = ({ art, wert }) => (wert < 0 ? "-" : art === "posten" ? "+" : "") + Math.abs(wert);

export function reihe(zeile, i, platz) {
  const r = el("div", { klasse: `reihe ${zeile.art}` });
  if (zeile.art === "otter") { r.append(otterZeichnung()); return r; }
  if (zeile.alle) r.append(el("span", { klasse: "notiz" }, "alle 7!"));
  if (zeile.haken) r.append(haken());
  const zahl = handschrift(alsText(zeile), i * 7 + platz * 3 + Math.abs(zeile.wert), zeile.weg ? ["weg"] : []);
  zahl.setAttribute("role", "img");
  zahl.setAttribute("aria-label", alsText(zeile).replace("-", "−"));
  r.append(zahl);
  if (zeile.art === "posten") r.append(strich(i));
  return r;
}
const strich = i => teil("svg", { class: "strich", viewBox: "0 0 100 6", preserveAspectRatio: "none" },
  teil("path", { d: `M1 ${3 + schief(i, 1.4)}C30 ${2 + schief(i, 1, 1)} 70 ${4 + schief(i, 1, 2)} 99 ${3 + schief(i, 1.4, 3)}` }));

// Wo ein Punkt eines Strichs auf dem Blatt liegt. Rechnet ohne Drehung, denn der Stift liegt auf demselben Blatt.
function aufBlatt(svg) {
  let x = 0, y = 0;
  for (let e = svg.parentElement; e && e.id !== "zettel"; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
  const eltern = svg.parentElement.getBoundingClientRect(), r = svg.getBoundingClientRect(), kasten = svg.viewBox.baseVal;
  // Die Schräglage des Blatts ist so klein, dass sie innerhalb einer Zeile nicht auffällt.
  x += r.left - eltern.left; y += r.top - eltern.top;
  return p => ({ x: x + (p.x - kasten.x) / kasten.width * r.width, y: y + (p.y - kasten.y) / kasten.height * r.height });
}

function lagePunkt(pfad, laenge) {
  const p = pfad.getPointAtLength(laenge), m = pfad.parentNode.tagName === "g" ? pfad.parentNode.transform.baseVal.consolidate()?.matrix : null;
  return m ? { x: m.a * p.x + m.c * p.y + m.e, y: m.b * p.x + m.d * p.y + m.f } : p;
}

const setzen = ({ x, y }, hoch = 0) => { stift.style.translate = `${x.toFixed(1)}px ${(y - hoch).toFixed(1)}px`; };

// Zieht die Striche einer Zeile nacheinander. Bricht ab, sobald niemand mehr zusieht, dann steht alles sofort da.
async function ziehen(pfade) {
  const liste = pfade.map(p => ({ p, laenge: p.getTotalLength(), ort: aufBlatt(p.ownerSVGElement) }));
  for (const { p, laenge } of liste) { p.style.strokeDasharray = `${laenge} ${laenge + 20}`; p.style.strokeDashoffset = laenge; p.style.opacity = 0; }
  for (const { p, laenge, ort } of liste) {
    if (ohneBewegung()) break;
    const nah = stift.classList.contains("schreibt"); // der erste Weg führt vom Blattrand her
    stift.classList.add("schreibt");
    stift.style.transition = nah ? "translate .045s linear" : "";
    setzen(ort(lagePunkt(p, 0)), nah ? 3 : 0);
    await pause(nah ? 46 : 230);
    stift.style.transition = "none";
    p.style.opacity = "";
    const dauer = Math.max(60, laenge / TEMPO);
    ton.kratzen(dauer / 1000, 0.6 + schief(laenge, 0.2));
    await new Promise(ja => {
      const fertig = () => { clearTimeout(uhr); wecker.delete(fertig); ja(); };
      const beginn = performance.now(), uhr = setTimeout(fertig, dauer + 400);
      wecker.add(fertig);
      const bild = jetzt => {
        if (!wecker.has(fertig)) return;
        const t = Math.min(1, (jetzt - beginn) / dauer), weit = laenge * (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
        p.style.strokeDashoffset = laenge - weit;
        setzen(ort(lagePunkt(p, weit)));
        if (t < 1) return requestAnimationFrame(bild);
        fertig();
      };
      requestAnimationFrame(bild);
    });
  }
  for (const { p } of liste) p.removeAttribute("style");
}

// Quer liegt er unter dem Blatt, hochkant rechts daneben.
function ablegen() {
  const blatt = $("#zettel"), unten = innerWidth > innerHeight;
  stift.classList.remove("schreibt");
  stift.style.transition = "";
  setzen(unten ? { x: Math.min(blatt.offsetWidth * 0.46, blatt.offsetWidth - 162), y: blatt.offsetHeight + 15 } : { x: blatt.offsetWidth + 26, y: innerWidth > 600 ? 92 : 24 }); // am iPad stehen darüber „Start“ und „Menü“
}

// ---------- Abgleichen ----------

const gleich = (a, b) => a.art === b.art && a.wert === b.wert && Boolean(a.alle) === Boolean(b.alle);

// Bringt eine Spalte einen Schritt näher an das, was dort stehen soll. Liefert false, wenn nichts mehr zu tun ist.
async function schritt(platz) {
  const s = seite[platz], ziel = soll[platz];
  if (!ziel) return false;
  const passt = s.ist && s.ist.length <= ziel.length && s.ist.every((z, i) => gleich(z, ziel[i]) && !(z.weg && !ziel[i].weg) && !(z.haken && !ziel[i].haken));
  if (!passt || ziel.length - s.ist.length > 4 || ohneBewegung()) {
    if (passt && s.ist.length === ziel.length && JSON.stringify(s.ist) === JSON.stringify(ziel)) return false;
    if (s.ist?.length && !ziel.length && !ohneBewegung()) abreissen(s);
    s.ist = structuredClone(ziel);
    s.reihen.replaceChildren(...ziel.map((z, i) => reihe(z, i, platz)));
    randSetzen(s);
    return true;
  }
  // Erst durchstreichen und abhaken, was sich an Altem ändert, dann das Neue darunter.
  const anders = s.ist.findIndex((z, i) => Boolean(z.weg) !== Boolean(ziel[i].weg) || Boolean(z.haken) !== Boolean(ziel[i].haken));
  if (anders >= 0) {
    const r = s.reihen.children[anders];
    s.ist[anders] = { ...ziel[anders] };
    r.replaceWith(reihe(ziel[anders], anders, platz));
    const neu = s.reihen.children[anders].querySelectorAll(ziel[anders].weg ? ".quer" : ".haken path");
    await ziehen([...neu]);
    return true;
  }
  const i = s.ist.length;
  if (i === ziel.length) return false;
  const r = reihe(ziel[i], i, platz), oben = () => s.reihen.getBoundingClientRect().top, vorher = oben();
  s.ist.push({ ...ziel[i] });
  s.reihen.append(r);
  randSetzen(s);
  const pfade = [...r.querySelectorAll("path")], hoch = vorher - oben();
  for (const p of pfade) p.style.opacity = 0;
  if (hoch > 1) { // unten angekommen: das Blatt ein Stück hochschieben
    s.reihen.animate([{ transform: `translateY(${hoch}px)` }, { transform: "none" }], { duration: 200, easing: "cubic-bezier(.3, 0, .2, 1)" });
    await pause(200);
  }
  await ziehen(pfade);
  return true;
}

// Was oben über den Rand reicht, läuft weich aus. Solange alles passt, bleibt die erste Zeile unberührt.
const randSetzen = s => s.rechnung.classList.toggle("voll", s.reihen.offsetHeight + s.naechste.offsetHeight > s.rechnung.clientHeight + 1);

// Neue Partie: Das volle Blatt wird abgezogen, darunter liegt ein leeres.
function abreissen(s) {
  const alt = s.reihen.cloneNode(true);
  alt.classList.add("alt");
  alt.style.top = `${s.reihen.offsetTop}px`;
  s.rechnung.append(alt);
  ton.blatt(1.2);
  alt.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(-60%) rotate(-3deg)", opacity: 0 }], { duration: 380, easing: "ease-in", fill: "both" })
    .finished.then(() => alt.remove(), () => alt.remove());
}

let arbeit = Promise.resolve();
async function arbeiten() {
  if (arbeitet) return;
  arbeitet = true;
  try { while (await naechsterSchritt()); } finally { ablegen(); arbeitet = eilig = false; }
}
async function naechsterSchritt() {
  for (let platz = 0; platz < seite.length; platz++) if (await schritt(platz)) return true;
  return false;
}

const passtOtter = r => r.clientHeight >= OTTER_AB * parseFloat(getComputedStyle(r).getPropertyValue("--zeile"));

// Schreibt so lange, bis die Rechnung auf dem Blatt steht. zeilen: siehe rechnungVon()
// gewonnen: Danach kommt der Otter darunter, wenn das Blatt hoch genug ist.
export function schreiben(platz, zeilen, gewonnen = false) {
  soll[platz] = gewonnen && passtOtter(seite[platz].rechnung) ? [...zeilen, { art: "otter", wert: 0 }] : zeilen;
  if (!arbeitet) arbeit = arbeiten();
}
// Erfüllt, sobald der Stift wieder liegt.
export const fertig = () => arbeit;

// Ganz blass schon einmal hingeschrieben: So viel gäbe das Wort, das gerade auf dem Brett probiert wird.
export function vormerken(platz, punkte) {
  const s = seite[platz];
  if (s.vorgemerkt === punkte) return;
  s.vorgemerkt = punkte;
  s.naechste.replaceChildren(...punkte === null ? [] : [handschrift(`+${punkte}`, punkte + platz)]);
}

// Name, Zustand und was sonst noch in der Spalte liegt. raus: ausgestiegen, der Name ist durchgestrichen. Liefert die Stelle für Beiwerk.
export function beschriften(platz, { name, dran, punkte, raus = false }) {
  const s = seite[platz];
  s.spalte.hidden = !name;
  s.name.textContent = name ?? "";
  s.spalte.classList.toggle("dran", Boolean(dran));
  s.spalte.classList.toggle("raus", raus);
  s.spalte.setAttribute("aria-label", name ? `${name}: ${punkte} Punkte${raus ? ", hat aufgegeben" : dran ? ", ist dran" : ""}` : "");
  return s.beiwerk;
}
