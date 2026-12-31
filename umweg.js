// Der Umweg: iPad und Handys reden über den Briefkasten im Internet, wenn das WLAN sie nicht zueinander lässt, etwa im Gast-WLAN.
// Wann er dran ist, entscheidet tisch.js. Der Server ist derselbe wie für Partien übers Internet, siehe briefkasten/worker.js.
// Er kennt nur Fächer, in denen genau ein Brief liegt, und reicht jeden neuen gleich weiter. Daraus wird hier ein Gespräch:
//
//   Klingel    ein Fach je Brett. Handys klingeln dort { klingelt: Kennung }, das iPad sagt { da: Instanz }, wenn es (wieder) da ist.
//   Postfach   ein Fach je Handy, beide Seiten schreiben hinein. Nummeriert wird gemeinsam, wer zu spät kommt, schickt noch einmal.
//              Handy: { von: "h", s, z, art, n }, iPad: { von: "i", s, z, b, i, art, n }
//              s: Sitzung, bei jedem Verbinden neu. z: laufende Nummer je Sitzung und Seite. b: bis dahin hat das iPad gelesen.
//              i: Instanz des iPads, nach dem Neuladen eine andere. art: "hallo", "weg" oder nichts. n: die Nachrichten vom Spiel
//
// Geht ein Brief verloren, fängt eine neue Sitzung an, genau wie nach einem Abriss im WLAN. Alles ist verschlüsselt. Schlüssel
// und Namen der Fächer folgen aus der Raumnummer im QR-Code, und die erfährt der Server nie.

import { adresse, erreichbar, alsText, alsBytes, siegel } from "./briefkasten.js";
import { zufallsId } from "./verbindung.js";

const PULS_MS = 10000;        // so oft wird geprüft, ob die Leitung zum Server noch steht
const ECHO_MS = 2500;         // so lange darf der Server dafür brauchen
const OEFFNEN_MS = 6000;
const HOECHSTENS_MS = 8000;   // längste Pause zwischen zwei Versuchen
const JE_LEITUNG = 30;        // Der Server erlaubt 40 Briefe je Minute und Leitung. Vorher übernimmt eine frische.
const FENSTER_MS = 62000;
const LEBENSZEICHEN_MS = 15000; // so oft meldet sich ein Handy, wenn sonst nichts ist
const STUMM_MS = 6000;        // so lange wartet das Handy auf eine Antwort vom iPad
const TOT_NACH_MS = 40000;    // so lange Stille vom Handy gilt am iPad als getrennt
const QUITTUNG_MS = 600;      // Hat das Spiel nichts zu antworten, bestätigt das iPad von sich aus
const FAECHER = 8;            // so viele Handys behält das iPad im Blick
const BRIEF_ZEICHEN = 30000;  // mehr passt sicher nicht in ein Fach

export const gehtUmweg = () => erreichbar() && Boolean(globalThis.crypto?.subtle) && typeof WebSocket !== "undefined";

// ---------- Fächer ----------

const alsZahlen = async text => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
const ZEICHEN = "abcdefghijkmnpqrstuvwxyz23456789";
export const fachName = async (raum, wofuer) => Array.from((await alsZahlen(`wortotter-umweg:${raum}:${wofuer}`)).slice(0, 24), b => ZEICHEN[b % 32]).join("");
const schluesselFuer = async raum => crypto.subtle.importKey("raw", await alsZahlen(`wortotter-umweg-schluessel:${raum}`), "AES-GCM", false, ["encrypt", "decrypt"]);

// Hält eine Leitung zu einem Fach. holen(): der nächste Brief oder null. aufBrief(brief, alt): alt heißt, er lag schon da.
// aufAngekommen(brief): liegt im Fach. aufLuecke(): Dazwischen ist etwas verloren gegangen. aufStatus(offen): Leitung zum Server
function fach({ raum, wofuer, holen, aufBrief, aufAngekommen = () => {}, aufLuecke = () => {}, aufStatus = () => {} }) {
  const bereit = Promise.all([fachName(raum, wofuer), schluesselFuer(raum)]);
  let ws = null, neue = null, offen = false, beendet = false, versuche = 0, anzahl = 0, fenster = 0;
  let nr = null, unterwegs = null, zurueck = null, schreibt = false, kette = Promise.resolve();
  let wiederholung = null, frist = null, echo = null, antwort = null;

  // Die alte Leitung bleibt, bis die neue steht. So geht beim Wechsel nichts verloren.
  async function verbinden() {
    clearTimeout(wiederholung);
    const [name] = await bereit;
    if (beendet) return;
    neue?.close();
    clearTimeout(frist);
    let w;
    try { w = neue = new WebSocket(`${adresse().replace(/^http/, "ws")}/partie/${name}`); } catch { return nochmal(); }
    frist = setTimeout(() => { if (w === neue) verloren(w); }, OEFFNEN_MS);
    w.onclose = w.onerror = () => verloren(w);
    w.onmessage = ({ data }) => {
      if (beendet || (w !== ws && w !== neue)) return;
      if (data === "pong") return clearTimeout(echo);
      if (w === neue) uebernehmen(w);
      // Der Reihe nach entschlüsseln, sonst überholt ein kurzer Brief einen langen.
      kette = kette.then(() => beendet || lesen(data)).catch(e => console.info("Umweg:", e));
    };
  }
  function uebernehmen(w) {
    const alt = ws;
    clearTimeout(frist);
    clearTimeout(echo);
    ws = w;
    neue = null;
    versuche = anzahl = 0;
    fenster = Date.now();
    alt?.close();
  }
  function verloren(w) {
    if (beendet || (w !== ws && w !== neue)) return;
    if (w === ws) { ws = null; clearTimeout(echo); if (offen) { offen = false; aufStatus(false); } }
    if (w === neue) { neue = null; clearTimeout(frist); w.close(); }
    if (!neue) nochmal();
  }
  function nochmal() {
    clearTimeout(wiederholung);
    wiederholung = setTimeout(verbinden, Math.min(HOECHSTENS_MS, 300 * 2 ** versuche++));
  }

  async function lesen(text) {
    const n = JSON.parse(text);
    if (n.typ === "angenommen") {
      if (unterwegs?.nr !== n.nr) return;
      nr = n.nr;
      return fertig();
    }
    if (n.typ !== "stand" || !Number.isSafeInteger(n.nr)) return;
    const alt = nr === null, meiner = unterwegs?.nr === n.nr && unterwegs.daten === n.daten;
    if (!offen) { offen = true; aufStatus(true); }
    if (alt || n.nr > nr || !n.nr) {
      const luecke = !alt && n.nr > nr + 1;
      nr = n.nr;
      if (meiner) return fertig();
      if (unterwegs) { zurueck = unterwegs.brief; unterwegs = null; } // jemand war schneller, dann eben unter der nächsten Nummer
      if (luecke) aufLuecke();
      const brief = n.nr ? await oeffnen(n) : null;
      if (brief && !beendet) aufBrief(brief, alt);
    } else if (unterwegs && unterwegs.leitung !== ws) { zurueck = unterwegs.brief; unterwegs = null; } // ging mit der alten Leitung unter
    schieben();
  }
  function fertig() {
    const { brief } = unterwegs;
    unterwegs = null;
    clearTimeout(antwort);
    aufAngekommen(brief);
    schieben();
  }
  async function oeffnen({ nr: nummer, daten }) {
    try {
      const [name, schluessel] = await bereit, bytes = alsBytes(daten);
      const brief = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12), additionalData: siegel(name, nummer) }, schluessel, bytes.slice(12))));
      return typeof brief === "object" ? brief : null;
    } catch { return null; }
  }

  // Es ist immer nur ein Brief unterwegs. Was derweil dazukommt, geht zusammen mit dem nächsten.
  async function schieben() {
    if (schreibt || beendet || unterwegs || !offen || !ws) return;
    if (Date.now() - fenster > FENSTER_MS) { fenster = Date.now(); anzahl = 0; }
    if (anzahl >= JE_LEITUNG) { if (!neue) verbinden(); if (anzahl >= JE_LEITUNG + 8) return; } // weiter geht es in uebernehmen()
    const brief = zurueck ?? holen();
    if (!brief) return;
    zurueck = null;
    schreibt = true;
    const nummer = nr + 1;
    try {
      const [name, schluessel] = await bereit, iv = crypto.getRandomValues(new Uint8Array(12));
      const geheim = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: siegel(name, nummer) }, schluessel, new TextEncoder().encode(JSON.stringify(brief)));
      const daten = alsText(new Uint8Array([...iv, ...new Uint8Array(geheim)]));
      if (nr + 1 === nummer && offen && ws?.readyState === WebSocket.OPEN) {
        unterwegs = { nr: nummer, brief, daten, leitung: ws };
        ws.send(JSON.stringify({ typ: "ablegen", nr: nummer, daten }));
        anzahl++;
        clearTimeout(antwort);
        antwort = setTimeout(() => { if (unterwegs) verbinden(); }, ECHO_MS);
      } else zurueck = brief;
    } finally { schreibt = false; }
    if (zurueck) schieben();
  }

  function pruefen() {
    if (beendet || neue) return;
    if (ws?.readyState !== WebSocket.OPEN) return verbinden();
    clearTimeout(echo);
    echo = setTimeout(verbinden, ECHO_MS);
    ws.send("ping");
  }
  const puls = setInterval(() => { if (offen) pruefen(); }, PULS_MS);
  verbinden();

  return {
    schieben, verbinden, pruefen, offen: () => offen,
    verwerfen() { zurueck = null; }, // Was noch auf die Reise sollte, gehört zu einer alten Sitzung
    beenden() {
      beendet = true;
      clearInterval(puls);
      for (const uhr of [wiederholung, frist, echo, antwort]) clearTimeout(uhr);
      ws?.close();
      neue?.close();
    }
  };
}

// So viele Nachrichten, wie in einen Brief passen. Mindestens eine.
export function einpacken(schlange) {
  let laenge = 0, n = 0;
  while (n < schlange.length && (laenge += JSON.stringify(schlange[n]).length) <= BRIEF_ZEICHEN || !n && schlange.length) n++;
  return schlange.splice(0, n);
}
const nachrichten = brief => (Array.isArray(brief.n) ? brief.n : []).filter(n => typeof n === "object" && n !== null);

// ---------- iPad ----------

// Eine Leitung hat senden(nachricht) und schliessen() wie die in verbindung.js. aufStatus(offen): Handys können hier klingeln
export function umwegBrett({ raum, aufNachricht, aufGetrennt, aufStatus }) {
  const instanz = zufallsId(12), postfaecher = new Map(); // Kennung → Postfach
  let begruesst = false, letzterPuls = Date.now();

  const klingel = fach({
    raum, wofuer: "klingel",
    holen() { if (begruesst) return null; begruesst = true; return { da: instanz }; },
    aufBrief({ klingelt }) { if (typeof klingelt === "string" && /^[a-z0-9]{16,64}$/.test(klingelt)) hingehen(klingelt); },
    // Während das iPad weg war, hat vielleicht jemand geklingelt und wurde von der nächsten Person überschrieben.
    aufStatus(offen) { if (offen) begruesst = false; aufStatus(offen); }
  });

  function hingehen(kennung) {
    const da = postfaecher.get(kennung);
    if (da) { if (!da.frisch()) da.fach.verbinden(); return; } // Die Leitung ist womöglich tot, dann holt eine neue das Hallo ab
    const wartend = [...postfaecher].filter(([, p]) => !p.belegt());
    if (postfaecher.size >= FAECHER) { const [alt, p] = wartend[0] ?? [...postfaecher][0]; p.beenden(); postfaecher.delete(alt); }
    postfaecher.set(kennung, postfach(kennung));
  }

  function postfach(kennung) {
    let sitzung = null; // { s, leitung, … } solange ein Handy dran ist
    const abschied = []; // Briefe an Sitzungen, die es hier nicht mehr gibt
    const eigenes = fach({
      raum, wofuer: `handy-${kennung}`,
      holen() {
        if (abschied.length) return abschied.shift();
        const l = sitzung;
        if (!l || !(l.schlange.length || l.quittieren || l.geht)) return null;
        clearTimeout(l.quittung);
        l.quittieren = false;
        const n = einpacken(l.schlange), schluss = l.geht && !l.schlange.length;
        if (schluss) sitzung = null;
        return { von: "i", s: l.s, z: ++l.z, b: l.gelesen, i: instanz, n, ...schluss ? { art: "weg" } : {} };
      },
      aufBrief(brief, alt) {
        if (brief.von !== "h" || typeof brief.s !== "string") return;
        if (brief.s !== sitzung?.s) {
          // Mitten im Gespräch, aber hier kennt es niemand: Das iPad hat neu geladen. Das Handy soll sich neu melden.
          if (brief.art !== "hallo") { if (!alt && brief.art !== "weg") verabschieden(brief.s); return; }
          verlieren();
          annehmen(brief.s);
        }
        const l = sitzung;
        if (l.geht || !(brief.z > l.gelesen)) return; // schon gelesen
        if (brief.z > l.gelesen + 1) { verabschieden(l.s); return verlieren(); }
        l.gelesen = brief.z;
        l.zuletzt = Date.now();
        if (brief.art === "weg") return verlieren();
        clearTimeout(l.quittung);
        l.quittung = setTimeout(() => { l.quittieren = true; eigenes.schieben(); }, brief.art === "hallo" ? 0 : QUITTUNG_MS);
        l.gleich = null; // Das Handy wartet auf eine Antwort, auch wenn sich nichts geändert hat.
        for (const n of nachrichten(brief)) if (sitzung === l && !l.geht) aufNachricht(l.leitung, n);
      },
      aufLuecke() { if (sitzung) { verabschieden(sitzung.s); verlieren(); } }
    });
    const verabschieden = s => { abschied.push({ von: "i", s, z: Number.MAX_SAFE_INTEGER, b: 0, i: instanz, n: [], art: "weg" }); eigenes.schieben(); };

    function annehmen(s) {
      const l = sitzung = { s, z: 0, gelesen: 0, schlange: [], quittieren: false, quittung: null, geht: false, gleich: null, zuletzt: Date.now(), beginn: Date.now() };
      l.leitung = {
        umweg: true,
        senden(n) {
          if (sitzung !== l || l.geht) return;
          // Vom Stand zählt nur der neueste. Ändert sich für dieses Handy nichts, weil jemand anderes nur Steine sortiert, bleibt es still.
          if (n.typ === "stand") {
            const inhalt = JSON.stringify(n), i = l.schlange.findIndex(x => x.typ === "stand");
            if (l.gleich === inhalt) return;
            l.gleich = inhalt;
            if (i >= 0) l.schlange.splice(i, 1);
          }
          l.schlange.push(structuredClone(n));
          eigenes.schieben();
        },
        schliessen() { if (sitzung === l) { l.geht = true; eigenes.schieben(); } }
      };
    }
    function verlieren() {
      const l = sitzung;
      sitzung = null;
      if (!l) return;
      clearTimeout(l.quittung);
      eigenes.verwerfen();
      if (!l.geht) aufGetrennt(l.leitung);
    }
    return {
      fach: eigenes, verlieren,
      belegt: () => Boolean(sitzung),
      frisch: () => Boolean(sitzung) && Date.now() - sitzung.beginn < 4000,
      still: seit => Boolean(sitzung) && sitzung.zuletzt < seit,
      schonen(seit) { if (sitzung) sitzung.zuletzt = Math.max(sitzung.zuletzt, seit); },
      beenden() { verlieren(); eigenes.beenden(); }
    };
  }

  const alle = tun => { tun(klingel); for (const p of postfaecher.values()) tun(p.fach); };
  const puls = setInterval(() => {
    const jetzt = Date.now(), pause = jetzt - letzterPuls;
    letzterPuls = jetzt;
    // War die Seite eingefroren, sind die Leitungen wohl hin, und alle bekommen erst noch eine Chance.
    if (pause > 8000) { alle(f => f.verbinden()); for (const p of postfaecher.values()) p.schonen(jetzt - TOT_NACH_MS + 15000); }
    for (const p of postfaecher.values()) if (p.still(jetzt - TOT_NACH_MS)) p.verlieren();
  }, 2500);

  return {
    auffrischen() { alle(Date.now() - letzterPuls > 5000 ? f => f.verbinden() : f => f.pruefen()); },
    beenden() {
      clearInterval(puls);
      klingel.beenden();
      for (const p of postfaecher.values()) p.fach.beenden();
      postfaecher.clear();
    }
  };
}

// ---------- Handy ----------

// aufOffen() sobald das iPad antwortet, aufNachricht(nachricht), aufGetrennt(). serverDa(): Der Server ist zu erreichen, vom iPad aus gesehen heißt das noch nichts.
export function umwegHandy({ raum, aufOffen, aufNachricht, aufGetrennt }) {
  const kennung = zufallsId(24); // bleibt, solange die Seite offen ist. So kennt das iPad das Fach schon, wenn dieses Handy aufwacht
  let l = null, offen = false, klingeln = false, beendet = false, versteckt = null, versuche = 0, gemeldet = null, letzterPuls = Date.now();

  const klingel = fach({
    raum, wofuer: "klingel",
    holen() { if (!klingeln) return null; klingeln = false; return { klingelt: kennung }; },
    aufBrief({ da }, alt) { if (typeof da === "string" && !alt && da !== l?.instanz) neueSitzung(); } // Das iPad ist gerade erst dazugekommen oder hat neu geladen
  });
  const eigenes = fach({
    raum, wofuer: `handy-${kennung}`,
    holen() {
      if (!l || !(l.schlange.length || l.art || l.lebenszeichen)) return null;
      const { art } = l, n = art === "hallo" ? [] : einpacken(l.schlange);
      l.art = null;
      l.lebenszeichen = false;
      l.gesendet = Date.now();
      return { von: "h", s: l.s, z: ++l.z, n, ...art ? { art } : {} };
    },
    aufAngekommen({ art }) { if (art === "hallo") { klingeln = true; klingel.schieben(); } }, // Erst das Hallo ins Fach, dann klingeln
    aufBrief(brief) {
      if (brief.von !== "i" || brief.s !== l?.s || !(brief.z > l.gelesen)) return;
      const luecke = brief.art !== "weg" && brief.z > l.gelesen + 1;
      if (luecke) return abreissen();
      l.gelesen = brief.z;
      l.instanz = brief.i;
      l.wartetSeit = brief.b >= l.z && !l.schlange.length ? null : Date.now();
      if (!offen && brief.art !== "weg") { offen = true; versuche = 0; aufOffen(); }
      const diese = l;
      for (const n of nachrichten(brief)) { if (beendet || l !== diese) return; aufNachricht(n); }
      if (brief.art === "weg" && l === diese) abreissen();
    },
    aufLuecke: () => abreissen()
  });

  function neueSitzung() {
    if (beendet) return;
    const war = offen;
    offen = false;
    eigenes.verwerfen();
    l = { s: zufallsId(12), z: 0, gelesen: 0, schlange: [], art: "hallo", lebenszeichen: false, wartetSeit: null, gesendet: Date.now(), beginn: Date.now(), instanz: null };
    if (war) aufGetrennt();
    eigenes.schieben();
  }
  const abreissen = () => { if (offen) neueSitzung(); else if (l) l.beginn = 0; };

  const puls = setInterval(() => {
    const jetzt = Date.now(), pause = jetzt - letzterPuls;
    letzterPuls = jetzt;
    if (!l || versteckt) return;
    if (pause > 6000) return sofort();
    if (!offen) {
      // Keine Antwort: Vielleicht ist eine Leitung tot, vielleicht das iPad gerade zu.
      if (jetzt - l.beginn > Math.min(12000, STUMM_MS - 1000 + 2000 * versuche)) { versuche++; klingel.pruefen(); eigenes.pruefen(); neueSitzung(); }
    } else if (l.wartetSeit && jetzt - l.wartetSeit > STUMM_MS) { eigenes.pruefen(); neueSitzung(); }
    else if (jetzt - l.gesendet > LEBENSZEICHEN_MS) { melden(); }
  }, 1000);

  // Das iPad bestätigt auch ein leeres Lebenszeichen. Bleibt das aus, ist es nicht mehr da.
  function melden() {
    l.lebenszeichen = true;
    l.wartetSeit ??= Date.now();
    eigenes.schieben();
  }

  function sofort() {
    if (beendet) return;
    versuche = 0;
    klingel.verbinden();
    eigenes.verbinden();
    neueSitzung();
  }
  // Wer das Handy weglegt, meldet sich ab. Beim Aufwachen steht die Leitung schneller neu, als sich die alte prüfen lässt.
  function beiSichtwechsel() {
    clearTimeout(gemeldet);
    if (document.hidden) {
      versteckt = Date.now();
      gemeldet = setTimeout(abmelden, 1500);
      return;
    }
    const weg = versteckt ? Date.now() - versteckt : 0;
    versteckt = null;
    letzterPuls = Date.now();
    if (!offen || weg > 4000) sofort(); else { eigenes.pruefen(); melden(); }
  }
  function abmelden() {
    if (!offen) return;
    l.art = "weg";
    eigenes.schieben();
    offen = false;
    aufGetrennt();
  }
  const beiOnline = () => { if (!document.hidden) sofort(); };
  document.addEventListener("visibilitychange", beiSichtwechsel);
  window.addEventListener("online", beiOnline);
  if (document.hidden) versteckt = Date.now(); else neueSitzung();

  return {
    sofort,
    serverDa: () => klingel.offen() || eigenes.offen(),
    senden(n) {
      if (!offen) return false;
      l.schlange.push(structuredClone(n));
      l.wartetSeit ??= Date.now();
      eigenes.schieben();
      return true;
    },
    beenden() {
      if (beendet) return;
      beendet = true;
      clearInterval(puls);
      clearTimeout(gemeldet);
      document.removeEventListener("visibilitychange", beiSichtwechsel);
      window.removeEventListener("online", beiOnline);
      klingel.beenden();
      if (offen) { l.art = "weg"; eigenes.schieben(); setTimeout(eigenes.beenden, 1000); } else eigenes.beenden();
      offen = false;
    }
  };
}
