// Das Brett auf dem Handy: zeigt nur an und meldet Tipps. Für Partien ohne iPad und fürs Üben.
// Es bleibt immer ganz zu sehen und rückt beim Legen nicht heran.

import { BRETT, feldName, feldPos, bonusAuf, MITTE } from "./regeln.js";
import { el, schief, steinBild } from "./hilfen.js";
import { versetzbar } from "./versetzen.js";

const KUERZEL = { T: "3W", D: "2W", t: "3B", d: "2B" };
export const FELDNAME = { T: "Dreifacher Wortwert", D: "Doppelter Wortwert", t: "Dreifacher Buchstabenwert", d: "Doppelter Buchstabenwert" };

const WOHIN = { waagerecht: "nach rechts", senkrecht: "nach unten", links: "nach links", hoch: "nach oben" };
export const UEBER_DEM_FINGER = 34; // so viele Pixel höher schwebt ein gezogener Stein, sonst verdeckt ihn der Finger

// versetzen: { darf, frei, schieben, herunter }, siehe versetzen.js
export function kleinesBrett({ tippen, versetzen }) {
  const zellen = new Map(), flaeche = el("div", { klasse: "k-flaeche" }), rahmen = el("div", { klasse: "k-brett", role: "group", "aria-label": "Brett" }, flaeche);
  for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) {
    const feld = feldName(x, y), art = bonusAuf(feld);
    const leer = feld === MITTE ? "★" : KUERZEL[BRETT[y][x]] ?? "";
    const zelle = el("button", { type: "button", klasse: `feld ${art ? `bonus-${art}` : ""}`, "data-feld": feld, "data-kuerzel": leer, title: FELDNAME[art] });
    zellen.set(feld, { zelle, art, ort: `Zeile ${y + 1}, Spalte ${x + 1}`, leer, steht: null });
    flaeche.append(zelle);
  }

  rahmen.addEventListener("click", e => {
    const feld = e.target.closest("[data-feld]")?.dataset.feld;
    if (feld) tippen(feld);
  });

  versetzbar(flaeche, { ...versetzen, hoeher: UEBER_DEM_FINGER });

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
        z.zelle.setAttribute("aria-label", s ? `${z.ort}: ${s.buchstabe}` : pfeil ? `${z.ort}, hier geht es ${WOHIN[pfeil]} los` : z.art ? `${z.ort}: ${FELDNAME[z.art]}` : z.ort);
      }
      z.zelle.classList.toggle("belegt", Boolean(s));
      z.zelle.classList.toggle("luecke", luecken.has(feld));
      if (s) z.zelle.firstChild.className = `stein${s.punkte === 0 ? " joker" : ""}${s.klasse ? ` ${s.klasse}` : ""}`;
    }
  }
  zeichnen(new Map());
  return { bild: rahmen, flaeche, zeichnen, feldAn, zielZeigen, ueberFeld };
}
