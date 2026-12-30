// Die Steine vom Schriftzug liegen lose auf dem Tisch: anfassen, schieben, anstupsen, wegschnippen, auch mit mehreren Fingern.
// Was im Weg liegt, wird mitgeschoben. Reine Zierde, gerechnet wird in tischphysik.js.
// Kommt ein Stein beim Loslassen auf einen passenden Platz, rastet er ein. Welches der vier T das ist, ist egal.

import { ruhig, ticken } from "./hilfen.js";
import { antrieb } from "./physik.js";
import { tischwelt, freierStein, festes, beruehrung } from "./tischphysik.js";
import * as ton from "./ton.js";

const TIPP_PX = 7, TIPP_MS = 260;     // darunter war es ein Stups und kein Schieben
const FANG = 0.24, FANG_WINKEL = 0.4; // so nah am Platz rastet ein Stein ein
const RAND = 20;                      // so dick sind die Wände ringsum, in Steinbreiten
const AUFRAEUMEN_MS = 340, ABSTAND_MS = 60;

const GRAD = 180 / Math.PI;
const kuerzester = w => w - Math.round(w / (2 * Math.PI)) * 2 * Math.PI; // ein halb verdrehter Stein dreht sich nicht dreimal zurück

// ziel: enthält die Steine. flaeche: so weit reicht der Tisch. hindernisse: [Element, { breit, hoch, w }], Maße als Anteil am Element.
// gestossen(element, wucht): Ein Stein ist gegen ein Hindernis geprallt. fertig(): Alles liegt wieder richtig, von Hand gelegt.
export function schiebbar(ziel, { flaeche, hindernisse = [], gestossen = () => {}, fertig = () => {} }) {
  const bilder = [...ziel.querySelectorAll(".stein")], ende = new AbortController(), { signal } = ende;
  const steine = new Map(), griffe = new Map();
  const schraeg = bilder.map(s => parseFloat(s.style.rotate || 0) / GRAD); // ganz gerade liegt auch im Schriftzug keiner
  let mass = 1, ecke = { x: 0, y: 0 }, fest = new Map(), plaetze = [], unordentlich = false, geklungen = 0;

  // Alles in Steinbreiten ab der Ecke vom Schriftzug.
  function messen() {
    const r = ziel.getBoundingClientRect(), f = flaeche.getBoundingClientRect(), hier = (x, y) => [(x - r.left) / mass, (y - r.top) / mass];
    mass = bilder[0].offsetWidth || 1;
    ecke = { x: r.left, y: r.top };
    const [l, o] = hier(f.left, f.top), [re, u] = hier(f.right, Math.max(f.bottom, innerHeight)), mx = (l + re) / 2, my = (o + u) / 2, b = re - l + 2 * RAND, h = u - o + 2 * RAND;
    fest = new Map([[Symbol("links"), festes(l - RAND / 2, my, RAND, h)], [Symbol("rechts"), festes(re + RAND / 2, my, RAND, h)], [Symbol("oben"), festes(mx, o - RAND / 2, b, RAND)], [Symbol("unten"), festes(mx, u + RAND / 2, b, RAND)]]);
    for (const [e, { breit = 1, hoch = 1, w = 0 } = {}] of hindernisse) {
      const k = e.getBoundingClientRect(), [x, y] = hier(k.left + k.width / 2, k.top + k.height / 2);
      if (k.width) fest.set(e, festes(x, y, e.offsetWidth / mass * breit, e.offsetHeight / mass * hoch, w));
    }
    // offsetLeft kennt keine Verschiebung und keine Drehung, also ist das immer der Platz im Schriftzug.
    plaetze = bilder.map((s, i) => ({ x: (s.offsetLeft - ziel.offsetLeft) / mass + 0.5, y: (s.offsetTop - ziel.offsetTop) / mass + 0.5, w: schraeg[i], b: s.textContent }));
    if (!unordentlich) bilder.forEach((s, i) => steine.set(s, freierStein(plaetze[i].x, plaetze[i].y, plaetze[i].w)));
  }

  const welt = tischwelt(steine, () => fest);
  const zeichnen = () => bilder.forEach((s, i) => {
    const k = steine.get(s);
    s.style.translate = `${((k.x - plaetze[i].x) * mass).toFixed(1)}px ${((k.y - plaetze[i].y) * mass).toFixed(1)}px`;
    s.style.rotate = `${(k.w * GRAD).toFixed(2)}deg`;
  });
  const loslegen = antrieb(welt, stoesse => {
    zeichnen();
    for (const [e, wucht] of stoesse) if (hindernisse.some(([h]) => h === e)) gestossen(e, wucht);
    klingen(stoesse);
  });

  // Ein Klack für alles, was im selben Augenblick aneinanderstößt, laut wie der stärkste Stoß.
  function klingen(stoesse) {
    const jetzt = performance.now();
    let [lautester, wucht] = [null, 0];
    for (const [s, w] of stoesse) if (steine.has(s) && w > wucht) [lautester, wucht] = [s, w];
    if (!lautester || jetzt - geklungen < 55) return;
    geklungen = jetzt;
    ton.klack(Math.min(0.9, 0.08 + wucht / 26), { ort: (ecke.x + steine.get(lautester).x * mass) / innerWidth * 2 - 1 });
    if (wucht > 6) ticken(5);
  }

  const setzen = (k, platz) => Object.assign(k, { x: platz.x, y: platz.y, w: platz.w, vx: 0, vy: 0, vw: 0 });

  // Lag er schon fast auf einem freien Platz mit seinem Buchstaben? Dann rückt ihn der Finger noch gerade.
  function einrasten(s) {
    const k = steine.get(s), verdreht = platz => Math.abs(kuerzester(k.w - platz.w));
    const platz = plaetze.find(p => p.b === s.textContent && Math.hypot(k.x - p.x, k.y - p.y) < FANG && verdreht(p) < FANG_WINKEL
      && ![...steine].some(([anderer, a]) => anderer !== s && beruehrung(freierStein(p.x, p.y, p.w), a)));
    if (!platz || Math.hypot(k.vx, k.vy) > 4) return false;
    k.w = platz.w + kuerzester(k.w - platz.w);
    zeichnen();
    setzen(k, platz);
    if (!ruhig()) s.animate([{ translate: s.style.translate, rotate: s.style.rotate }, {}], { duration: 110, easing: "ease-out" });
    zeichnen();
    ton.klack(0.4, { wann: 0.09 });
    ticken();
    if (plaetze.every(p => [...steine.values()].some(a => a.x === p.x && a.y === p.y))) { unordentlich = false; fertig(); }
    return true;
  }

  // Legt jeden Stein einzeln an seinen Platz zurück. sofort: ohne dass man es sieht
  function aufraeumen(sofort = false) {
    if (!unordentlich) return;
    griffe.forEach((_, finger) => welt.loslassen(finger));
    griffe.clear();
    messen();
    unordentlich = false;
    let nr = 0;
    bilder.forEach((s, i) => {
      const k = steine.get(s), p = plaetze[i], lag = Math.hypot(k.x - p.x, k.y - p.y) + Math.abs(k.w - p.w) > 0.01;
      s.classList.remove("gezogen");
      if (!lag) return;
      k.w = p.w + kuerzester(k.w - p.w);
      s.style.rotate = `${(k.w * GRAD).toFixed(2)}deg`;
      const von = { translate: s.style.translate, rotate: s.style.rotate };
      setzen(k, p);
      if (sofort || ruhig()) return;
      const delay = nr++ * ABSTAND_MS;
      s.animate([von, {}], { duration: AUFRAEUMEN_MS, delay, easing: "cubic-bezier(.4, 0, .2, 1)", fill: "backwards" });
      ton.klack(0.3, { wann: (delay + AUFRAEUMEN_MS * 0.9) / 1000 });
    });
    zeichnen();
  }

  const punkt = e => [(e.clientX - ecke.x) / mass, (e.clientY - ecke.y) / mass];

  ziel.addEventListener("pointerdown", e => {
    const s = e.target.closest(".stein");
    if (!s || e.button || [...griffe.values()].some(g => g.s === s)) return;
    // Wer während der Bewegung zugreift, überspringt sie.
    for (const b of bilder) for (const a of b.getAnimations()) a.finish();
    if (!griffe.size) messen();
    unordentlich = true;
    s.setPointerCapture(e.pointerId);
    s.classList.add("gezogen");
    griffe.set(e.pointerId, { s, x: e.clientX, y: e.clientY, um: e.timeStamp, weit: 0 });
    welt.anfassen(e.pointerId, s, ...punkt(e));
    ticken();
    loslegen();
  }, { signal });
  ziel.addEventListener("pointermove", e => {
    const g = griffe.get(e.pointerId);
    if (!g) return;
    g.weit = Math.max(g.weit, Math.hypot(e.clientX - g.x, e.clientY - g.y));
    welt.mitnehmen(e.pointerId, ...punkt(e));
  }, { signal });
  for (const art of ["pointerup", "pointercancel"]) ziel.addEventListener(art, e => {
    const g = griffe.get(e.pointerId);
    if (!g) return;
    griffe.delete(e.pointerId);
    welt.loslassen(e.pointerId);
    g.s.classList.remove("gezogen");
    if (art === "pointerup" && g.weit < TIPP_PX && e.timeStamp - g.um < TIPP_MS) stupsen(g.s, punkt(e)); else einrasten(g.s);
    loslegen();
  }, { signal });

  // Angetippt springt ein Stein vom Finger weg, je weiter am Rand getroffen, desto weiter.
  function stupsen(s, [x, y]) {
    const k = steine.get(s), dx = k.x - x, dy = k.y - y, weg = Math.hypot(dx, dy), winkel = weg > 0.08 ? Math.atan2(dy, dx) : Math.random() * 2 * Math.PI, v = 5 + 9 * Math.min(0.6, weg) + Math.random() * 2;
    welt.schubsen(s, Math.cos(winkel) * v, Math.sin(winkel) * v, (Math.random() - 0.5) * 16);
    ton.tupfen(0.8);
  }

  // Dreht jemand das Gerät, ist der Tisch ein anderer. Sonst läge womöglich ein Stein unter den Karten.
  let breite = innerWidth;
  window.addEventListener("resize", () => { if (innerWidth !== breite) { breite = innerWidth; aufraeumen(true); } }, { signal });

  return { aufraeumen, ende: () => ende.abort() };
}
