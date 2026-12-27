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
export const istKlein = Math.min(screen.width, screen.height) < 600;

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
  clearTimeout(meldungEnde);
  meldungEnde = setTimeout(() => { m.hidden = true; }, dauer);
}

// Rückfrage mit eigenem Dialog. Liefert den Wert des Knopfs oder null bei Abbruch.
// abbruch: optionales AbortSignal, schließt die Frage von außen.
export function fragen(titel, text, knoepfe, abbruch) {
  return new Promise(fertig => {
    const d = el("dialog", { klasse: "frage" },
      el("h2", {}, titel),
      text ? el("p", {}, text) : null,
      el("div", { klasse: "knoepfe" }, ...knoepfe.map(([wert, beschriftung, klasse = ""]) =>
        el("button", { klasse, type: "button", onclick: () => { d.returnValue = wert; d.close(wert); } }, beschriftung))));
    d.addEventListener("close", () => { d.remove(); fertig(d.returnValue || null); });
    abbruch?.addEventListener("abort", () => d.close());
    document.body.append(d);
    d.showModal();
  });
}

// ---------- Anzeige ----------

export const punkteText = n => `${n} ${Math.abs(n) === 1 ? "Punkt" : "Punkte"}`;
export const vorzeichen = n => n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "±0";
export const zahl = n => n < 0 ? `−${-n}` : String(n);
export const steineText = n => `${n} ${n === 1 ? "Stein" : "Steine"}`;

export function steinBild(buchstabe, punkte, klasse = "") {
  const joker = punkte === 0;
  return el("span", { klasse: `stein ${joker ? "joker" : ""} ${klasse}` },
    el("b", {}, buchstabe === "_" ? "" : buchstabe),
    el("i", {}, joker ? (buchstabe === "_" ? "Joker" : "") : String(punkte)));
}

// Ersetzt den Inhalt nur, wenn er sich geändert hat, damit kein Tipp auf einen Knopf verloren geht.
// Knöpfe tragen deshalb data-tun statt eigener Ereignisse, siehe beiTun().
export function einsetzen(ziel, ...kinder) {
  const neu = ziel.cloneNode(false);
  neu.append(...kinder.filter(k => k !== null && k !== undefined));
  if (!neu.isEqualNode(ziel)) ziel.replaceChildren(...neu.childNodes);
}

export function beiTun(ziel, tun) {
  ziel.addEventListener("click", e => {
    const knopf = e.target.closest("[data-tun]");
    if (knopf && !knopf.disabled) tun(knopf.dataset.tun, knopf);
  });
}

export const wortListe = woerter => woerter.map(w => w.wort).join(", ");

// Beschreibt den letzten Zug in einer Zeile.
export function zugText(name, z, zweifler) {
  if (z.art === "getauscht") return `${name}: ${steineText(z.anzahl)} getauscht`;
  if (z.art === "gepasst") return `${name}: gepasst`;
  if (z.art === "abgelehnt") return `${name}: ${wortListe(z.woerter)} abgelehnt, 0 Punkte`;
  return `${name}: ${wortListe(z.woerter)}, ${punkteText(z.punkte)}`
    + (z.strafe ? `. Zu Unrecht angezweifelt: −${z.strafe} für ${zweifler}` : "");
}
