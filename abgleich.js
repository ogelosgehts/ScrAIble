// Solange die Startseite offen ist, holt das hier den neuesten Stand aller Partien übers Internet. So steht dort gleich,
// wo du dran bist, und ein Zug, der noch auf Internet gewartet hat, geht raus. Wer eine Partie öffnet, beendet den Abgleich vorher.

import * as briefkasten from "./briefkasten.js";
import * as post from "./post.js";
import { netzPartien, netzLesen, netzSichern, netzEntfernen, aufheben } from "./wege.js";

const HOECHSTENS = 12; // so viele Leitungen gleichzeitig, die zuletzt gespielten zuerst

// aufNeues(): Auf der Startseite hat sich etwas geändert
export function netzAbgleichen(aufNeues) {
  if (!briefkasten.erreichbar() || !crypto.subtle) return null;
  const leitungen = new Map();
  for (const { raum, schluessel } of netzPartien().slice(0, HOECHSTENS)) leitungen.set(raum, anschliessen(raum, schluessel));

  function anschliessen(raum, schluessel) {
    let da = false, gesendet = null, erledigt = false;
    const schluss = () => { erledigt = true; leitung.beenden(); };
    // Immer vom Gespeicherten aus: Dieselbe Partie könnte in einem zweiten Tab offen sein.
    const merken = (partie, fach) => {
      const vorher = post.aktuell(partie.fach), jetzt = post.aktuell(fach);
      netzSichern({ ...partie, fach, ...jetzt === vorher ? {} : { zeit: Date.now() } });
      if (jetzt !== vorher && !partie.zuschauer) aufheben(vorher, jetzt, partie.ich); // zum Nachlesen nur eigene
      aufNeues();
    };
    function abschicken() {
      const partie = netzLesen(raum), offen = partie?.fach.offen;
      if (!da || !offen || gesendet === offen.aktion.id) return;
      gesendet = offen.aktion.id;
      if (offen.hier) netzSichern({ ...partie, fach: post.abgeschickt(partie.fach) });
      leitung.senden(offen);
    }
    const leitung = briefkasten.leitung({
      raum, schluessel,
      aufStatus(offen) { da = offen; if (!offen) gesendet = null; },
      aufAngenommen(nr) {
        const partie = !erledigt && netzLesen(raum), fach = partie && post.bestaetigt(partie.fach, nr);
        if (fach && fach !== partie.fach) merken(partie, fach);
      },
      aufPost(p) {
        const partie = !erledigt && netzLesen(raum);
        if (!partie) return schluss(); // inzwischen von der Startseite genommen
        // Was nicht zu lesen ist, erklärt die Partie selbst, wenn jemand sie öffnet.
        if (p.fehler) return schluss();
        if (p.nr < partie.fach.nr) { schluss(); netzEntfernen(raum); return aufNeues(); } // auf dem Server abgelaufen
        const e = post.zugestellt(partie.fach, p);
        if (e.verworfen) return schluss(); // auch das soll man erst in der Partie erfahren
        if (e.fach !== partie.fach) merken(partie, e.fach);
        gesendet = null;
        abschicken();
      }
    });
    return leitung;
  }

  return { beenden() { for (const l of leitungen.values()) l.beenden(); leitungen.clear(); } };
}
