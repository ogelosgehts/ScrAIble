// Gelegte Steine noch einmal anfassen: auf ein anderes Feld ziehen, mit einem eigenen Stein tauschen oder neben das Brett ziehen,
// dann geht er zurück aufs Bänkchen. Gilt für jedes Brett, auf dem iPad, auf dem Handy und beim Rätsel. Ein Tipp bleibt ein Tipp.

import { feldName, feldPos } from "./regeln.js";
import { ticken } from "./hilfen.js";

const ZIEHEN_AB = 10;  // ab so vielen Pixeln wird gezogen statt getippt
const RAND = 0.5;      // so weit daneben zählt noch als Brett, in Feldern

// Um so viele Viertel ist das Brett gedreht. Wohin zeigt eine Richtung vom Bildschirm auf dem Brett?
export const aufsBrett = ({ x, y }, viertel = 0) => [{ x, y }, { x: y, y: -x }, { x: -x, y: -y }, { x: -y, y: x }][viertel];

// Welche Stelle vom Brett liegt unter diesem Punkt? In Feldern ab der Ecke links oben, auch außerhalb. r: Rechteck vom Brett auf dem Bildschirm
export function stelleAuf(r, x, y, viertel = 0) {
  const d = aufsBrett({ x: x - r.left - r.width / 2, y: y - r.top - r.height / 2 }, viertel);
  return { x: d.x / r.width * 15 + 7.5, y: d.y / r.height * 15 + 7.5 };
}
export function feldBei({ x, y }) {
  if (Math.min(x, y) < -RAND || Math.max(x, y) > 15 + RAND) return null;
  const nr = wo => Math.max(0, Math.min(14, Math.floor(wo)));
  return feldName(nr(x), nr(y));
}

// darf(feld): Liegt dort ein Stein, der sich bewegen lässt? frei(feld): Darf einer dorthin? Ein eigener Stein dort tauscht den Platz.
// schieben(von, nach), herunter(von). hoeher: so viele Pixel schwebt der Stein über dem Finger. viertel(): siehe aufsBrett()
export function versetzbar(flaeche, { darf, frei, schieben, herunter, hoeher = 0, viertel = () => 0 }) {
  let griff = null, geschoben = -Infinity;
  const zelle = feld => flaeche.querySelector(`[data-feld="${feld}"]`);
  const zielZeigen = feld => {
    if (feld === griff.ziel) return;
    if (griff.ziel) zelle(griff.ziel).classList.remove("ziel");
    if (feld) { zelle(feld).classList.add("ziel"); ticken(4); }
    griff.ziel = feld;
  };

  flaeche.addEventListener("pointerdown", e => {
    if (griff && e.isPrimary) loslassen({ type: "pointercancel", pointerId: griff.zeiger, timeStamp: e.timeStamp }); // das Loslassen ging verloren
    const von = e.target.closest("[data-feld]")?.dataset.feld;
    if (griff || !von || e.button > 0 || !darf(von)) return;
    griff = { von, zeiger: e.pointerId, x: e.clientX, y: e.clientY, stein: zelle(von).querySelector(".stein"), ziel: null, daneben: false, laeuft: false, ende: new AbortController() };
    const { signal } = griff.ende;
    window.addEventListener("pointermove", bewegen, { signal });
    window.addEventListener("pointerup", loslassen, { signal });
    window.addEventListener("pointercancel", loslassen, { signal });
  });

  function bewegen(e) {
    if (e.pointerId !== griff?.zeiger) return;
    const { von, stein } = griff;
    if (!griff.laeuft && Math.hypot(e.clientX - griff.x, e.clientY - griff.y) < ZIEHEN_AB) return;
    // Inzwischen kann ein neuer Stand gekommen sein, dann liegt er vielleicht gar nicht mehr da.
    if (!stein?.isConnected || !darf(von)) return loslassen({ type: "pointercancel", pointerId: e.pointerId, timeStamp: e.timeStamp });
    if (!griff.laeuft) {
      griff.laeuft = true;
      try { flaeche.setPointerCapture(e.pointerId); } catch { /* Zeiger schon wieder weg */ }
      zelle(von).classList.add("zieht");
      ticken();
    }
    const r = flaeche.getBoundingClientRect(), stelle = stelleAuf(r, e.clientX, e.clientY - (e.pointerType === "mouse" ? 0 : hoeher), viertel()), feld = feldBei(stelle);
    griff.daneben = !feld;
    zielZeigen(feld && feld !== von && frei(feld) ? feld : null);
    // Über einem freien Feld und über seinem eigenen rastet er ein, sonst schwebt er.
    const fest = griff.ziel ?? (feld === von ? von : null), start = feldPos(von), p = fest && feldPos(fest);
    const dx = p ? p.x - start.x : stelle.x - start.x - 0.5, dy = p ? p.y - start.y : stelle.y - start.y - 0.5, gross = r.width / 15;
    stein.style.transform = `translate(${dx * gross}px, ${dy * gross}px) scale(${fest ? 1.06 : 1.18})`;
  }

  function loslassen(e) {
    if (e.pointerId !== griff?.zeiger) return;
    const { von, stein, ziel, daneben, laeuft, ende } = griff;
    ende.abort();
    zielZeigen(null);
    griff = null;
    if (!laeuft) return; // ein Tipp, den Rest erledigt der Klick
    geschoben = e.timeStamp;
    zelle(von).classList.remove("zieht");
    if (stein) stein.style.transform = "";
    if (e.type !== "pointerup" || !stein.isConnected || !darf(von)) return;
    if (ziel && frei(ziel)) schieben(von, ziel); else if (daneben) herunter(von);
  }

  // Sonst scrollt die Seite mit, und der nächste Tipp geht verloren.
  flaeche.addEventListener("touchmove", e => { if (griff && e.cancelable) e.preventDefault(); }, { passive: false });
  // Nach dem Ziehen kommt je nach Browser noch ein Klick. Der soll den Stein nicht zurückholen.
  flaeche.addEventListener("click", e => {
    if (e.timeStamp - geschoben > 80) return;
    e.stopPropagation();
    e.preventDefault();
  }, true);
}
