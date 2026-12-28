// Entscheidet die Rolle: Mit Raumnummer in der Adresse ist die Seite ein Bänkchen, ohne ist sie das Brett.
// Auf einem Handy ohne Raumnummer (zum Beispiel als App geöffnet) geht es zur letzten Partie oder zum Start.
// #ueben und #zug-23 führen zu den Übungen.

import { $, istKlein, lesen, wachHalten } from "./hilfen.js";
import { einladungLesen } from "./verbindung.js";
import { brettStarten } from "./brett.js";
import { bankStarten } from "./baenkchen.js";
import { startseite } from "./start.js";

// Innerhalb des Übens wechselt ueben.js selbst die Seite.
const istUeben = adresse => /#(ueben|zug-\d)/.test(adresse);
window.addEventListener("hashchange", e => { if (!istUeben(e.oldURL) || !istUeben(e.newURL)) location.reload(); });
window.addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
// iOS beachtet maximum-scale nicht, das hier schon.
document.addEventListener("gesturestart", e => e.preventDefault());

wachHalten();

const einladung = einladungLesen(location.hash);
const letzte = lesen("raum");

// Üben braucht weder iPad noch PeerJS und wird erst geladen, wenn es jemand öffnet.
if (istUeben(location.hash)) import("./ueben.js").then(u => u.uebenStarten()).catch(() => {
  $("#meldung").textContent = "Das Üben wurde nicht vollständig geladen. Lade die Seite neu.";
  $("#meldung").hidden = false;
});
else if (!window.Peer) {
  $("#meldung").textContent = "Wortotter wurde nicht vollständig geladen. Lade die Seite neu.";
  $("#meldung").hidden = false;
} else if (einladung) bankStarten(einladung);
else if (location.hash === "#brett" || !istKlein) brettStarten();
else if (letzte && location.hash !== "#start") bankStarten(letzte);
else startseite(letzte);
