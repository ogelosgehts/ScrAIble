// iPhone und iPad: hält zusammen, was man sieht und was ein Tipp trifft.
//
// Schiebt iOS die Seite für die Tastatur nach oben oder ändert ihre Höhe, etwa nach einem Ausflug in den Duden, malt es
// manchmal schon die neue Lage und verrechnet die Tipps noch mit der alten (webkit.org/b/254861 und 244264). Dann trifft man
// das Feld daneben, oder ein Knopf rührt sich nicht. Ein Ruck um einen Pixel beim Scrollen bringt beides wieder zusammen.
// Von selbst merkt die Seite den Fehler nicht. Deshalb ruckt sie nach allem, was ihn auslösen kann, und nach jedem Tipp ins Leere.

import { $, el, istApp, istIOS } from "./hilfen.js";

const NACH_MS = [60, 400, 900]; // iOS braucht unterschiedlich lange, bis die neue Lage gilt
const KLICK_MS = 350;           // so lange nach dem Loslassen kann der Klick noch kommen
const BEDIENBAR = "button, a, input, textarea, label, select, dialog, .stein, .platz";

let termine = [], offen = false; // offen: Es wäre ein Ruck fällig, beim nächsten Loslassen kommt er
let losgelassen = -Infinity, massstab = null;
const finger = new Set();

// Bleibt der Cursor im Feld, obwohl jemand die Tastatur zugeklappt hat, verrät das nur die Höhe. Kurz nach dem Antippen ist sie noch unterwegs.
let imFeldSeit = 0;
const tastaturOffen = () => Boolean(document.activeElement?.matches("input:not([type=radio], [type=checkbox], [type=file]), textarea"))
  && !(performance.now() - imFeldSeit > 1000 && window.visualViewport?.height > innerHeight - 80);

function rucken() {
  if (document.hidden) return;
  // Nie, während ein Finger liegt oder sein Klick noch unterwegs ist: Sonst ginge genau dieser Tipp verloren.
  if (finger.size || performance.now() - losgelassen < KLICK_MS) { offen = true; return; }
  laengeMessen();
  if (tastaturOffen()) return;
  offen = false;
  // Nur die Startseite darf gescrollt bleiben. Alle anderen Seiten stehen fest, an ihnen ist von dem Ruck nichts zu sehen.
  const wurzel = document.documentElement, start = !$("#start").hidden, y = start ? scrollY : 0;
  const zurueck = () => { scrollTo(0, y); wurzel.style.minHeight = ""; };
  wurzel.style.minHeight = "calc(100% + 2px)"; // sonst gibt es nichts zu scrollen
  scrollTo(0, y + 1);
  // Auf den festen Seiten liegt ein Bild dazwischen, sonst fasst iOS Hin und Her zu nichts zusammen.
  if (start) zurueck(); else setTimeout(zurueck, 50);
}
const absagen = () => { termine.forEach(clearTimeout); termine = []; };
function planen() {
  absagen();
  termine = NACH_MS.map(ms => setTimeout(rucken, ms));
}

// Fehlt unten ein Streifen von der Höhe der Statusleiste? Dann malt iOS ihn, siehe .kurz in stil.css.
// seite: so hoch ist die Seite wirklich, schirm: der ganze Bildschirm, oben: die Statusleiste
export const istKurz = ({ seite, schirm, oben }) => oben >= 20 && Math.abs(schirm - seite - oben) <= 4;
function laengeMessen() {
  if (!massstab) return;
  const oben = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--statusleiste")) || 0;
  document.documentElement.classList.toggle("kurz", innerWidth === screen.width && istKurz({ seite: massstab.offsetHeight, schirm: screen.height, oben }));
}

export function zurechtHalten() {
  if (!istIOS) return;
  document.addEventListener("focusin", () => { imFeldSeit = performance.now(); });
  document.addEventListener("focusout", planen);
  const los = e => {
    finger.delete(e.pointerId);
    losgelassen = performance.now();
    // Wer scrollt, rückt die Seite selbst zurecht und soll dabei nicht gestört werden.
    if (e.type === "pointercancel") { absagen(); offen = true; }
    else if (offen || !e.target.closest?.(BEDIENBAR)) planen();
  };
  const leise = { capture: true, passive: true };
  document.addEventListener("pointerdown", e => { if (e.isPrimary) finger.clear(); finger.add(e.pointerId); }, leise);
  for (const art of ["pointerup", "pointercancel"]) document.addEventListener(art, los, leise);
  if (!istApp) return; // Safari selbst kennt nur den Fehler mit der Tastatur

  // innerHeight hinkt manchmal hinterher, und nicht jede Änderung meldet sich mit "resize". Ein unsichtbarer Streifen, der
  // wie die Seiten von oben bis unten reicht, ist immer so hoch wie das, was man sieht.
  massstab = el("div", { "aria-hidden": "true", style: "position:fixed;top:0;bottom:0;left:0;width:0;visibility:hidden;pointer-events:none" });
  document.body.append(massstab);
  laengeMessen();
  let hoehe = massstab.offsetHeight;
  new ResizeObserver(() => {
    if (massstab.offsetHeight === hoehe) return;
    hoehe = massstab.offsetHeight;
    laengeMessen();
    planen();
  }).observe(massstab);
  for (const art of ["resize", "orientationchange", "pageshow", "focus"]) window.addEventListener(art, planen);
  window.visualViewport?.addEventListener("resize", planen);
  document.addEventListener("visibilitychange", () => { if (document.hidden) finger.clear(); else planen(); });
  document.addEventListener("close", planen, true); // Dialoge
  // Ein Link nach draußen legt Safari über die App. Meldet sich danach nichts, ruckt es nach dem ersten Tipp.
  document.addEventListener("click", e => { if (e.target.closest?.("a[target=_blank]")) offen = true; }, true);
}
