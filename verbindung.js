// Direkte Verbindung zwischen Brett und Bänkchen im WLAN. Das Spiel kennt nur "senden" und "empfangen".
// Lässt das WLAN die Geräte nicht zueinander, springt der Umweg übers Internet ein, siehe tisch.js und umweg.js.
//
// Zwei Dinge fallen unabhängig voneinander aus:
//  - der Vermittler (PeerJS-Server), nötig nur zum Verbinden
//  - die Leitung zu einem Smartphone (WebRTC), stirbt bei jedem Sperren

const PRAEFIX = "wls-";
const PULS_MS = 2500;        // Abstand der Pings
const TOT_NACH_MS = 9000;    // so lange Stille gilt als getrennt
const VERSUCH_MS = 10000;    // so lange darf ein Verbindungsversuch dauern
const FRISTEN_MS = [3000, 3000, 5000, 7000, VERSUCH_MS]; // je Versuch des Smartphones
const STUMM_MS = 1500;       // Vermittler nimmt an, meldet sich aber nicht
const BELEGT_MAX_MS = 120000;

const ZEICHEN = "abcdefghijkmnpqrstuvwxyz23456789"; // 32 Zeichen ohne l, o, 0, 1

export function zufallsId(laenge = 24) {
  return Array.from(crypto.getRandomValues(new Uint8Array(laenge)), b => ZEICHEN[b % 32]).join("");
}

// ---------- Adressen ----------

// Leerer Text = kostenloser PeerJS-Dienst. Sonst eine Adresse wie https://peer.example.org/pfad
export function vermittlerOptionen(adresse) {
  if (!adresse) return {};
  const url = new URL(adresse);
  const lokal = ["localhost", "127.0.0.1"].includes(url.hostname);
  if (url.protocol !== "https:" && !(lokal && url.protocol === "http:")) throw new Error("Nur https-Adressen sind erlaubt");
  const secure = url.protocol === "https:";
  return { host: url.hostname, port: Number(url.port) || (secure ? 443 : 80), path: url.pathname, secure };
}

export function einladung({ raum, vermittler }) {
  const teile = new URLSearchParams({ raum });
  if (vermittler) teile.set("v", vermittler);
  return `${location.origin}${location.pathname}#${teile}`;
}

// Liest eine Einladung aus einem Link, einem "#raum=…"-Teil oder der bloßen Raumnummer.
export function einladungLesen(text) {
  const t = String(text ?? "").trim();
  if (/^[a-z0-9]{16,64}$/.test(t)) return { raum: t, vermittler: "" };
  const teile = new URLSearchParams(t.slice(t.indexOf("#") + 1).split(/\s/)[0]); // rundherum steht vielleicht noch der Text der Einladung
  const raum = teile.get("raum"), vermittler = teile.get("v") ?? "";
  if (!t.includes("#") || !/^[a-z0-9]{16,64}$/.test(raum ?? "")) return null;
  try { vermittlerOptionen(vermittler); } catch { return null; }
  return { raum, vermittler };
}

// ---------- iPad ----------

// aufNachricht(leitung, nachricht), aufGetrennt(leitung), aufVermittler("verbinde" | "verbunden" | "belegt" | "gestoert"),
// aufRaumVerloren() nach 2 Minuten mit belegter Kennung. aufVergeblich(ja): Ein Handy meldet sich über den Vermittler,
// aber die Leitung kommt nicht zustande. Meistens ist es in einem anderen WLAN oder im Gast-WLAN.
// raumHalten(): Der Raum wird noch gebraucht, auch wenn der Vermittler ihn gerade nicht hergibt.
export function brettseite({ raum, token, vermittler, aufNachricht, aufGetrennt, aufVermittler, aufRaumVerloren, aufVergeblich = () => {}, raumHalten = () => false }) {
  const leitungen = new Set();
  const id = PRAEFIX + raum;
  let peer = null, beendet = false, versuche = 0, belegtSeit = null;
  let wiederholung = null, waechter = null, letzterPuls = Date.now();
  let fehlversuche = 0, vergessen = null;

  // Ein einzelner Fehlversuch kommt vor, wenn das iPad gerade aufwacht. Zwei hintereinander nicht.
  function versuchZaehlen(geklappt) {
    clearTimeout(vergessen);
    fehlversuche = geklappt ? 0 : fehlversuche + 1;
    if (!geklappt) vergessen = setTimeout(() => versuchZaehlen(true), 20000);
    if (!beendet) aufVergeblich(fehlversuche >= 2);
  }

  function neuerPeer() {
    const p = peer = new window.Peer(id, { ...vermittlerOptionen(vermittler), token });
    p.on("open", () => {
      if (p !== peer) return;
      clearInterval(waechter);
      versuche = 0;
      belegtSeit = null;
      aufVermittler("verbunden");
    });
    p.on("connection", annehmen);
    p.on("disconnected", () => { if (p === peer) erneutPlanen(); });
    p.on("error", fehler => {
      if (p !== peer) return;
      console.info("Vermittler:", fehler.type);
      if (fehler.type === "unavailable-id") belegtSeit ??= Date.now();
    });
    ueberwachen();
  }

  function erneutPlanen(sofort = false) {
    clearInterval(waechter);
    if (beendet) return;
    if (sofort) { clearTimeout(wiederholung); wiederholung = null; versuche = 0; }
    if (wiederholung) return;
    if (belegtSeit && Date.now() - belegtSeit > BELEGT_MAX_MS && !raumHalten()) { beenden(); aufRaumVerloren(); return; }
    aufVermittler(belegtSeit ? "belegt" : versuche < 3 ? "verbinde" : "gestoert");
    const pause = sofort ? 0 : Math.min(30000, 500 * 2 ** versuche);
    versuche++;
    wiederholung = setTimeout(() => {
      wiederholung = null;
      if (beendet) return;
      if (peer.destroyed) neuerPeer();
      else if (peer.disconnected) { peer.reconnect(); ueberwachen(); }
    }, belegtSeit ? Math.min(pause, 8000) : pause);
  }

  // Hängt die alte Verbindung beim Vermittler noch, hängt er die neue still daran an und
  // meldet nie "open". Einmal sauber trennen räumt das auf, danach klappt die Anmeldung.
  function ueberwachen() {
    clearInterval(waechter);
    const p = peer, beginn = Date.now();
    let stummSeit = null;
    waechter = setInterval(() => {
      if (p !== peer || p.open || p.disconnected || p.destroyed) return clearInterval(waechter);
      if (p.socket?._socket?.readyState === WebSocket.OPEN) stummSeit ??= Date.now();
      const stumm = stummSeit && Date.now() - stummSeit > STUMM_MS;
      if (stumm) versuche = 0;
      if (stumm || Date.now() - beginn > VERSUCH_MS) p.disconnect();
    }, 250);
  }

  // Meldet das iPad frisch beim Vermittler an. Bestehende Leitungen bleiben dabei offen.
  function auffrischen() {
    if (beendet) return;
    if (!peer.destroyed && !peer.disconnected) peer.disconnect();
    erneutPlanen(true);
  }

  function annehmen(conn) {
    const leitung = {
      zuletzt: Date.now(),
      offen: false,
      senden(nachricht) { if (conn.open) try { conn.send(nachricht); } catch (e) { console.info("Senden:", e); } },
      schliessen() { weg(false); }
    };
    let erledigt = false;
    function weg(melden = true) {
      if (erledigt) return;
      erledigt = true;
      clearTimeout(frist);
      if (!leitung.offen) versuchZaehlen(false);
      leitungen.delete(leitung);
      conn.close();
      if (melden) aufGetrennt(leitung);
    }
    leitung.verloren = weg;
    leitungen.add(leitung);
    const frist = setTimeout(() => { if (!conn.open) weg(false); }, 2 * VERSUCH_MS);
    conn.on("open", () => { leitung.offen = true; leitung.zuletzt = Date.now(); versuchZaehlen(true); });
    conn.on("close", () => weg());
    conn.on("error", () => weg());
    conn.on("data", n => {
      if (erledigt || typeof n !== "object" || n === null) return;
      leitung.zuletzt = Date.now();
      if (n.typ === "ping") leitung.senden({ typ: "pong" });
      else if (n.typ !== "pong") aufNachricht(leitung, n);
    });
  }

  const puls = setInterval(() => {
    const jetzt = Date.now();
    // War die Seite eingefroren, bekommen alle erst noch eine Chance zu antworten.
    if (jetzt - letzterPuls > 3 * PULS_MS) for (const l of leitungen) l.zuletzt = jetzt - TOT_NACH_MS + 4000;
    letzterPuls = jetzt;
    for (const l of [...leitungen]) {
      if (!l.offen) continue;
      if (jetzt - l.zuletzt > TOT_NACH_MS) l.verloren(); else l.senden({ typ: "ping" });
    }
  }, PULS_MS);

  function beenden() {
    beendet = true;
    clearInterval(puls);
    clearTimeout(vergessen);
    clearTimeout(wiederholung);
    clearInterval(waechter);
    peer?.destroy();
  }

  const beiOnline = () => auffrischen();
  window.addEventListener("online", beiOnline);

  aufVermittler("verbinde");
  neuerPeer();

  return {
    auffrischen,
    // Baut gerade ein Smartphone seine Leitung auf?
    imAufbau: () => [...leitungen].some(l => !l.offen),
    beenden() { window.removeEventListener("online", beiOnline); beenden(); }
  };
}

// ---------- Smartphone ----------

// aufNachricht(nachricht), aufOffen(dauerMs) sobald die Leitung steht,
// aufGetrennt(grund) mit "vermittler" | "brettWeg" | "keinWeg" | "getrennt".
export function handyseite({ raum, vermittler, aufNachricht, aufOffen, aufGetrennt }) {
  let lauf = 0, peer = null, conn = null, beendet = false;
  let frist = null, wiederholung = null, probe = null;
  let offen = false, zuletzt = 0, versuche = 0, beginn = Date.now(), versteckt = null, letzterPuls = Date.now();

  function aufraeumen() {
    lauf++;
    clearTimeout(frist);
    clearTimeout(wiederholung);
    clearTimeout(probe);
    offen = false;
    const alt = peer;
    peer = conn = null;
    alt?.destroy();
  }

  function verbinden() {
    aufraeumen();
    if (beendet || document.hidden) return;
    const nr = lauf;
    // Jeder Versuch nutzt eine frische Kennung, damit nichts Altes im Weg ist.
    const p = peer = new window.Peer(PRAEFIX + zufallsId(), vermittlerOptionen(vermittler));
    const scheitern = grund => { if (nr === lauf) abbruch(grund); };
    // Im WLAN steht die Leitung in unter einer Sekunde. Geht ein Versuch ins Leere, weil das iPad gerade
    // erst wieder aufwacht, soll der nächste schnell kommen. Spätere Versuche dürfen länger dauern.
    frist = setTimeout(() => scheitern(p.open ? "keinWeg" : "vermittler"), FRISTEN_MS[Math.min(versuche, FRISTEN_MS.length - 1)]);

    p.on("error", f => {
      if (offen && f.type !== "webrtc") return; // Nach dem Verbinden ist der Vermittler egal
      scheitern(f.type === "peer-unavailable" ? "brettWeg" : f.type === "webrtc" ? "keinWeg" : "vermittler");
    });
    p.on("open", () => {
      if (nr !== lauf || conn) return;
      const c = conn = p.connect(PRAEFIX + raum, { reliable: true, serialization: "json" });
      c.on("open", () => {
        if (nr !== lauf) return;
        clearTimeout(frist);
        offen = true;
        versuche = 0;
        zuletzt = Date.now();
        aufOffen(Date.now() - beginn);
      });
      c.on("close", () => scheitern("getrennt"));
      c.on("error", () => scheitern("keinWeg"));
      c.on("data", n => {
        if (nr !== lauf || typeof n !== "object" || n === null) return;
        zuletzt = Date.now();
        clearTimeout(probe);
        if (n.typ === "ping") senden({ typ: "pong" });
        else if (n.typ !== "pong") aufNachricht(n);
      });
    });
  }

  function abbruch(grund) {
    const warOffen = offen;
    aufraeumen();
    if (beendet) return;
    if (warOffen) { beginn = Date.now(); versuche = 0; }
    aufGetrennt(grund);
    if (!document.hidden) wiederholung = setTimeout(verbinden, Math.min(4000, 300 * 2 ** versuche++));
  }

  function sofort() {
    if (beendet) return;
    beginn = Date.now();
    versuche = 0;
    aufGetrennt("getrennt");
    verbinden();
  }

  function senden(nachricht) {
    if (!conn?.open) return false;
    try { conn.send(nachricht); return true; } catch { return false; }
  }

  // iPhones halten die Leitung beim Sperren an. Nach kurzer Abwesenheit wird sie geprüft, sonst gleich ersetzt.
  function beiSichtwechsel() {
    if (document.hidden) { versteckt = Date.now(); return; }
    const weg = versteckt ? Date.now() - versteckt : 0;
    versteckt = null;
    letzterPuls = Date.now();
    if (!offen || weg > 4000) sofort();
    else pruefen();
  }

  function pruefen() {
    clearTimeout(probe);
    probe = setTimeout(sofort, 1500);
    if (!senden({ typ: "ping" })) sofort();
  }

  const puls = setInterval(() => {
    const jetzt = Date.now(), pause = jetzt - letzterPuls;
    letzterPuls = jetzt;
    if (!offen || document.hidden) return;
    if (pause > 3 * PULS_MS) pruefen();
    else if (jetzt - zuletzt > TOT_NACH_MS) sofort();
    else senden({ typ: "ping" });
  }, PULS_MS);

  const beiOnline = () => { if (!document.hidden) sofort(); };
  document.addEventListener("visibilitychange", beiSichtwechsel);
  window.addEventListener("online", beiOnline);
  verbinden();

  return {
    senden,
    sofort,
    // Leitung kappen und nicht wiederkommen, etwa weil ein anderer Tab übernommen hat.
    beenden() {
      beendet = true;
      clearInterval(puls);
      document.removeEventListener("visibilitychange", beiSichtwechsel);
      window.removeEventListener("online", beiOnline);
      aufraeumen();
    }
  };
}
