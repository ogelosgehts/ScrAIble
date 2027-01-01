// Leitung zum Briefkasten für Partien übers Internet, siehe briefkasten/worker.js. Das iPad benutzt ihn als Umweg, siehe umweg.js. Er speichert nur verschlüsselte Stände.
// Der Schlüssel steht im Einladungslink hinter "#" und verlässt damit nie eure Handys.

import { lesen } from "./hilfen.js";
import { zufallsId } from "./verbindung.js";
import { briefSchreiben, briefLesen } from "./post.js";

// Hier die Adresse des eigenen Workers eintragen, zum Beispiel "wss://wortotter-briefkasten.name.workers.dev".
// Sie ist kein Geheimnis. Solange sie leer ist, fehlt der Weg „Übers Internet“ bei „Zusammen spielen“.
const ADRESSE = "wss://wortotter-briefkasten.gckb29vwjg.workers.dev";

export const adresse = () => lesen("briefkasten") || ADRESSE; // der gespeicherte Wert ist zum Ausprobieren
export const erreichbar = () => Boolean(adresse());

const PULS_MS = 25000, STILLE_MS = 8000, HOECHSTENS_MS = 20000;
const VOLL = 1013, GEDULD_MS = 30000; // siehe worker.js: Es sind zu viele da. Wer nur zuschaut, drängelt dann nicht, sonst werfen sich alle reihum hinaus.

// ---------- Einladung ----------

const ROH = { name: "AES-GCM" };
export const alsText = bytes => { let t = ""; for (const b of bytes) t += String.fromCharCode(b); return btoa(t).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
export const alsBytes = text => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), z => z.charCodeAt(0));

export const neueEinladung = () => ({ raum: zufallsId(24), schluessel: alsText(crypto.getRandomValues(new Uint8Array(32))) });
export const netzEinladung = ({ raum, schluessel }) => `${location.origin}${location.pathname}#netz=${raum}.${schluessel}`;
export function netzEinladungLesen(text) {
  const [, raum, schluessel] = /#netz=([a-z0-9]{24})\.([\w-]{43})(?![\w-])/.exec(String(text ?? "")) ?? [];
  return raum ? { raum, schluessel } : null;
}

// ---------- Leitung ----------

// Raum und Nummer sind mit gesichert: Der Server kann keinen alten Stand unter neuer Nummer ausgeben.
export const siegel = (raum, nr) => new TextEncoder().encode(`${raum}:${nr}`);

// geduldig(): Schaut dieses Handy nur zu?
// packen, auspacken: Was im Brief steht. Ohne Angabe ist es eine Partie, siehe post.js. In einem Nebenraum ist es etwas anderes, siehe nebenraum.js.
// aufPost({ nr, stand, ids }) | aufPost({ nr, fehler }): letzter Stand auf dem Server, nr 0 heißt leer. aufAngenommen(nr), aufStatus(offen)
export function leitung({ raum, schluessel, aufPost, aufAngenommen, aufStatus, geduldig = () => false, packen = briefSchreiben, auspacken = briefLesen }) {
  const schluesselBereit = crypto.subtle.importKey("raw", alsBytes(schluessel), ROH, false, ["encrypt", "decrypt"]);
  let ws = null, offen = false, beendet = false, versuche = 0, wiederholung = null, stille = null, schlange = Promise.resolve();

  function verbinden() {
    clearTimeout(wiederholung);
    if (beendet || document.hidden) return;
    trennen();
    const w = ws = new WebSocket(`${adresse().replace(/^http/, "ws")}/partie/${raum}`);
    stille = setTimeout(() => w === ws && abbruch(), STILLE_MS);
    w.onopen = () => { if (w === ws) clearTimeout(stille); };
    w.onclose = w.onerror = ({ code }) => { if (w === ws) abbruch(code === VOLL && geduldig()); };
    // Der Reihe nach entschlüsseln, sonst könnte ein alter Stand einen neuen überholen.
    w.onmessage = ({ data }) => {
      clearTimeout(stille);
      if (data !== "pong") schlange = schlange.then(() => w === ws && lesenUndMelden(data)).catch(e => console.info("Briefkasten:", e));
    };
  }
  function trennen() {
    clearTimeout(stille);
    const alt = ws;
    ws = null;
    alt?.close();
    if (offen) { offen = false; aufStatus(false); }
  }
  function abbruch(warten = false) {
    trennen();
    if (!beendet) wiederholung = setTimeout(verbinden, warten ? GEDULD_MS : Math.min(HOECHSTENS_MS, 500 * 2 ** versuche++));
  }
  const sofort = () => { versuche = 0; verbinden(); };

  async function lesenUndMelden(text) {
    const n = JSON.parse(text);
    if (n.typ === "angenommen") return aufAngenommen(n.nr);
    if (n.typ !== "stand") return;
    let post = { nr: n.nr };
    if (n.nr) {
      try {
        const bytes = alsBytes(n.daten);
        const klar = await crypto.subtle.decrypt({ ...ROH, iv: bytes.slice(0, 12), additionalData: siegel(raum, n.nr) }, await schluesselBereit, bytes.slice(12));
        Object.assign(post, auspacken(JSON.parse(new TextDecoder().decode(klar))));
      } catch { post.fehler = "kaputt"; }
    }
    if (!offen) { offen = true; versuche = 0; aufStatus(true); }
    aufPost(post);
  }

  const beiSicht = () => { if (!document.hidden) { if (offen) pruefen(); else sofort(); } };
  const pruefen = () => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return sofort();
    clearTimeout(stille);
    stille = setTimeout(sofort, 3000);
    ws.send("ping");
  };
  const puls = setInterval(() => { if (offen && !document.hidden) pruefen(); }, PULS_MS);
  document.addEventListener("visibilitychange", beiSicht);
  window.addEventListener("online", sofort);
  verbinden();

  return {
    sofort,
    async senden(brief) {
      const { nr } = brief, iv = crypto.getRandomValues(new Uint8Array(12)), w = ws;
      const geheim = await crypto.subtle.encrypt({ ...ROH, iv, additionalData: siegel(raum, nr) }, await schluesselBereit, new TextEncoder().encode(JSON.stringify(packen(brief))));
      const daten = alsText(new Uint8Array([...iv, ...new Uint8Array(geheim)]));
      if (w === ws && w?.readyState === WebSocket.OPEN) w.send(JSON.stringify({ typ: "ablegen", nr, daten }));
    },
    beenden() {
      beendet = true;
      clearInterval(puls);
      clearTimeout(wiederholung);
      document.removeEventListener("visibilitychange", beiSicht);
      window.removeEventListener("online", sofort);
      trennen();
    }
  };
}
