// iPad in der Mitte, Handys ringsum: Hier entscheidet sich, auf welchem Weg sie reden. Am liebsten direkt im WLAN, siehe
// verbindung.js. Klappt das nicht, etwa im Gast-WLAN, geht es von allein übers Internet weiter, siehe umweg.js.
// Das Spiel merkt davon nichts, und niemand muss etwas einstellen.

import * as direkt from "./verbindung.js";
import { umwegBrett, umwegHandy, gehtUmweg } from "./umweg.js";
import { lesen, schreiben } from "./hilfen.js";

const VORSPRUNG_MS = 2500;          // Im WLAN steht die Leitung in etwa einer Sekunde. Erst danach kommt der Umweg dazu
const GEMERKT_MS = 2 * 3600000;     // Ging es eben nur über den Umweg, startet er beim nächsten Mal gleich mit

// Das iPad ist auf beiden Wegen zu erreichen. Angaben wie bei brettseite() in verbindung.js
export function brettseite({ aufVermittler, aufVergeblich = () => {}, ...rest }) {
  let status = "verbinde", vergeblich = false, umwegDa = false;
  const melden = () => { aufVermittler(umwegDa ? "verbunden" : status); aufVergeblich(vergeblich && !umwegDa); };
  const wlan = direkt.brettseite({ ...rest, raumHalten: () => umwegDa,
    aufVermittler(neu) { status = neu; melden(); },
    aufVergeblich(ja) { vergeblich = ja; melden(); } });
  const umweg = gehtUmweg() ? umwegBrett({ raum: rest.raum, aufNachricht: rest.aufNachricht, aufGetrennt: rest.aufGetrennt, aufStatus(offen) { umwegDa = offen; melden(); } }) : null;
  const beiOnline = () => umweg?.auffrischen();
  window.addEventListener("online", beiOnline);
  return {
    imAufbau: wlan.imAufbau,
    auffrischen() { wlan.auffrischen(); umweg?.auffrischen(); },
    beenden() { window.removeEventListener("online", beiOnline); wlan.beenden(); umweg?.beenden(); }
  };
}

// Das Handy versucht beides und bleibt bei dem Weg, der zuerst steht. Reißt er ab, geht das Rennen von vorn los.
// Angaben wie bei handyseite() in verbindung.js
export function handyseite({ raum, vermittler, aufNachricht, aufOffen, aufGetrennt }) {
  let wlan = null, umweg = null, weg = null, beendet = false, beginn = Date.now(), wecker = null;
  const zuletztUmweg = () => { const u = lesen("umweg"); return u?.raum === raum && Date.now() - u.zeit < GEMERKT_MS; };

  function gewonnen(welcher) {
    weg = welcher;
    clearTimeout(wecker);
    if (weg === "wlan") { umweg?.beenden(); umweg = null; if (zuletztUmweg()) schreiben("umweg", null); }
    else { wlan?.beenden(); wlan = null; if (!zuletztUmweg()) schreiben("umweg", { raum, zeit: Date.now() }); }
    aufOffen(Date.now() - beginn);
  }

  // Erreicht das Handy den Server vom Umweg, ist es nicht offline. Dann fehlt das iPad.
  function verloren(grund) {
    if (weg) { weg = null; beginn = Date.now(); }
    aufGetrennt(grund === "vermittler" && umweg?.serverDa() ? "brettWeg" : grund);
  }

  function wlanStarten() {
    const meins = {}; // Was von einer beendeten Leitung noch nachkommt, zählt nicht mehr
    wlan = Object.assign(meins, direkt.handyseite({ raum, vermittler,
      aufNachricht(n) { if (weg === "wlan" && wlan === meins) aufNachricht(n); },
      aufOffen() { if (!beendet && !weg) gewonnen("wlan"); },
      aufGetrennt(grund) {
        if (beendet || weg === "umweg") return;
        verloren(grund);
        umwegPlanen(grund === "getrennt" ? VORSPRUNG_MS / 2 : 0); // ein klares Nein vom WLAN muss niemand abwarten
      } }));
  }

  function umwegPlanen(ms) {
    if (umweg || !gehtUmweg()) return;
    clearTimeout(wecker);
    wecker = setTimeout(umwegStarten, zuletztUmweg() ? 0 : ms);
  }
  function umwegStarten() {
    if (beendet || umweg || weg) return;
    const meiner = {};
    umweg = Object.assign(meiner, umwegHandy({ raum,
      aufNachricht(n) { if (weg === "umweg" && umweg === meiner) aufNachricht(n); },
      aufOffen() { if (!beendet && !weg && umweg === meiner) gewonnen("umweg"); },
      aufGetrennt() {
        if (beendet || weg !== "umweg") return;
        verloren("getrennt");
        if (!wlan) wlanStarten(); // vielleicht ist das Handy inzwischen im richtigen WLAN
      } }));
  }

  wlanStarten();
  umwegPlanen(VORSPRUNG_MS);

  return {
    senden: n => Boolean((weg === "wlan" ? wlan : weg === "umweg" ? umweg : null)?.senden(n)),
    sofort() {
      if (weg) { weg = null; aufGetrennt("getrennt"); }
      beginn = Date.now();
      if (wlan) wlan.sofort(); else wlanStarten();
      if (umweg) umweg.sofort(); else umwegPlanen(VORSPRUNG_MS);
    },
    beenden() {
      beendet = true;
      clearTimeout(wecker);
      wlan?.beenden();
      umweg?.beenden();
    }
  };
}
