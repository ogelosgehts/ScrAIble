// Das Brett auf dem Handy: zeigt nur an und meldet Tipps. Für Partien ohne iPad und fürs Üben.
// Ein Feld ist dort nur gut 20 Pixel groß. Deshalb rückt das Brett beim ersten Tipp näher heran.

import { BRETT, feldName, feldPos, bonusAuf, MITTE } from "./regeln.js";
import { el, schief, steinBild, ruhig, mitMaus } from "./hilfen.js";

const KUERZEL = { T: "3W", D: "2W", t: "3B", d: "2B" };
export const FELDNAME = { T: "Dreifacher Wortwert", D: "Doppelter Wortwert", t: "Dreifacher Buchstabenwert", d: "Doppelter Buchstabenwert" };
const NAH = 40;          // so groß soll ein Feld zum Tippen sein, in Pixeln
const WISCH_AB = 8;      // ab hier wird geschoben statt getippt

// tippen(feld): kommt erst, wenn das Feld nah genug ist, um es zu treffen, oder wenn der Tipp sich noch korrigieren lässt.
// zoomen: false lässt das Brett, wie es ist. Eine Maus trifft auch kleine Felder, für sie ruckt es nie.
export function kleinesBrett({ tippen, zoomen = true, aufZoom = () => {} }) {
  const zellen = new Map(), flaeche = el("div", { klasse: "k-flaeche" }), rahmen = el("div", { klasse: "k-brett", role: "group", "aria-label": "Brett" }, flaeche);
  for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) {
    const feld = feldName(x, y), art = bonusAuf(feld);
    const leer = feld === MITTE ? "★" : KUERZEL[BRETT[y][x]] ?? "";
    const zelle = el("button", { type: "button", klasse: `feld ${art ? `bonus-${art}` : ""}`, "data-feld": feld, "data-kuerzel": leer, title: FELDNAME[art] });
    zellen.set(feld, { zelle, art, ort: `Zeile ${y + 1}, Spalte ${x + 1}`, leer, steht: null });
    flaeche.append(zelle);
  }

  // ---------- Näher heran ----------

  let lupe = 1, x0 = 0, y0 = 0, wischen = null, gewischt = 0;
  const seite = () => rahmen.clientWidth;
  const stellen = weich => {
    const rand = seite() * (lupe - 1), grenze = n => Math.max(-rand, Math.min(0, n));
    x0 = grenze(x0); y0 = grenze(y0);
    flaeche.style.transition = weich && !ruhig() ? "" : "none";
    flaeche.style.transform = lupe === 1 ? "" : `translate(${x0}px, ${y0}px) scale(${lupe})`;
    rahmen.classList.toggle("nah", lupe > 1);
  };
  function weit() { if (lupe === 1) return; lupe = 1; x0 = y0 = 0; stellen(true); aufZoom(false); }
  function heran(feld) {
    const klein = seite() / 15;
    if (!zoomen || mitMaus || lupe > 1 || klein >= NAH * 0.85) return;
    lupe = Math.min(2.4, Math.max(1.5, NAH / klein));
    const { x, y } = feldPos(feld);
    x0 = seite() / 2 - (x + 0.5) * klein * lupe;
    y0 = seite() / 2 - (y + 0.5) * klein * lupe;
    stellen(true);
    aufZoom(true);
  }
  // Rückt nur so weit nach, dass das Feld mit etwas Luft zu sehen ist.
  function mitnehmen(feld) {
    if (lupe === 1) return;
    const { x, y } = feldPos(feld), gross = seite() / 15 * lupe, luft = gross * 1.3;
    const ruecken = (start, nr) => { const von = start + nr * gross; return von < luft ? luft - nr * gross : von + gross > seite() - luft ? seite() - luft - (nr + 1) * gross : start; };
    x0 = ruecken(x0, x); y0 = ruecken(y0, y);
    stellen(true);
  }

  rahmen.addEventListener("pointerdown", e => { if (lupe > 1 && (!wischen || e.isPrimary)) wischen = { zeiger: e.pointerId, x: e.clientX, y: e.clientY, x0, y0, laeuft: false }; });
  rahmen.addEventListener("pointermove", e => {
    if (e.pointerId !== wischen?.zeiger) return;
    const dx = e.clientX - wischen.x, dy = e.clientY - wischen.y;
    if (!wischen.laeuft && Math.hypot(dx, dy) < WISCH_AB) return;
    if (!wischen.laeuft) { wischen.laeuft = true; try { rahmen.setPointerCapture(e.pointerId); } catch { /* schon weg */ } }
    x0 = wischen.x0 + dx; y0 = wischen.y0 + dy;
    stellen(false);
  });
  for (const art of ["pointerup", "pointercancel"]) rahmen.addEventListener(art, e => {
    if (e.pointerId !== wischen?.zeiger) return;
    if (wischen.laeuft) gewischt = Date.now();
    wischen = null;
  });
  rahmen.addEventListener("click", e => {
    const feld = e.target.closest("[data-feld]")?.dataset.feld;
    if (!feld || Date.now() - gewischt < 80) return;
    tippen(feld, { nah: lupe > 1, heran: () => heran(feld) });
  });
  new ResizeObserver(() => { if (lupe > 1) stellen(false); }).observe(rahmen);

  // ---------- Steine aufs Brett ziehen ----------

  // Welches Feld liegt an dieser Stelle des Bildschirms? null: daneben
  function feldAn(x, y) {
    const r = rahmen.getBoundingClientRect(), f = flaeche.getBoundingClientRect();
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return null;
    const nr = (wo, start, laenge) => Math.max(0, Math.min(14, Math.floor((wo - start) / laenge * 15)));
    return feldName(nr(x, f.left, f.width), nr(y, f.top, f.height));
  }
  // Wohin ein gezogener Stein gehört: genau auf das Feld, oder frei dorthin, wo der Zeiger ist. mitte: wo der Stein ohne Verschiebung liegt
  function ueberFeld(feld, zeiger, mitte, breite) {
    const f = flaeche.getBoundingClientRect(), gross = f.width / 15, { x, y } = feld ? feldPos(feld) : {};
    const [hinX, hinY] = feld ? [f.left + (x + 0.5) * gross, f.top + (y + 0.5) * gross] : [zeiger.x, zeiger.y];
    return `translate(${hinX - mitte.x}px, ${hinY - mitte.y}px) scale(${gross / breite * (feld ? 1 : 1.15)})`;
  }
  // Umrandet das Feld, auf das der Stein fallen würde.
  let ziel = null;
  function zielZeigen(feld) {
    if (feld === ziel) return;
    zellen.get(ziel)?.zelle.classList.remove("ziel");
    zellen.get(feld)?.zelle.classList.add("ziel");
    ziel = feld;
  }

  // ---------- Zeichnen ----------

  // steine: Feld → { buchstabe, punkte, nr, klasse }. marke: { feld, richtung } oder null. luecken: Menge von Feldern
  function zeichnen(steine, marke = null, luecken = new Set()) {
    for (const [feld, z] of zellen) {
      const s = steine.get(feld), pfeil = !s && marke?.feld === feld ? marke.richtung : "";
      const steht = s ? `${s.nr}${s.buchstabe}${s.punkte}` : pfeil;
      if (z.steht !== steht) {
        const { x, y } = feldPos(feld);
        z.steht = steht;
        z.zelle.replaceChildren(s ? steinBild(s.buchstabe, s.punkte, s.nr) : pfeil ? el("span", { klasse: `marke ${pfeil}` }) : el("span", { klasse: "kuerzel" }, z.leer));
        if (s) z.zelle.firstChild.style.rotate = `${schief(y * 15 + x, 0.9, 3)}deg`;
        z.zelle.setAttribute("aria-label", s ? `${z.ort}: ${s.buchstabe}` : pfeil ? `${z.ort}, hier geht es ${pfeil} los` : z.art ? `${z.ort}: ${FELDNAME[z.art]}` : z.ort);
      }
      z.zelle.classList.toggle("belegt", Boolean(s));
      z.zelle.classList.toggle("luecke", luecken.has(feld));
      if (s) z.zelle.firstChild.className = `stein${s.punkte === 0 ? " joker" : ""}${s.klasse ? ` ${s.klasse}` : ""}`;
    }
  }
  zeichnen(new Map());
  return { bild: rahmen, flaeche, zeichnen, weit, heran, mitnehmen, feldAn, zielZeigen, ueberFeld, istNah: () => lupe > 1 };
}
