// Entscheidet die Rolle: Mit Raumnummer in der Adresse ist die Seite ein Bänkchen, ohne ist sie das Brett.
// Auf einem Handy ohne Raumnummer (zum Beispiel als App geöffnet) geht es zur letzten Partie oder zum Start.
// #start zeigt immer den Start, #scannen öffnet dort gleich die Kamera.
// #ueben und #zug-23 führen zu den Übungen, #netz=… ist eine Einladung zu einer Partie übers Internet.

import { $, istKlein, wachHalten } from "./hilfen.js";
import { einladungLesen } from "./verbindung.js";
import { netzEinladungLesen } from "./briefkasten.js";
import { brettStarten } from "./brett.js";
import { bankStarten } from "./baenkchen.js";
import { startseite, hingehen } from "./start.js";
import { zuletztGespielt } from "./wege.js";

// Innerhalb des Übens wechselt ueben.js selbst die Seite.
const istUeben = adresse => /#(ueben|zug-\d)/.test(adresse);
window.addEventListener("hashchange", e => { if (!istUeben(e.oldURL) || !istUeben(e.newURL)) location.reload(); });
window.addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
// iOS beachtet maximum-scale nicht, das hier schon.
document.addEventListener("gesturestart", e => e.preventDefault());

wachHalten();

const unvollstaendig = was => {
  $("#meldung").textContent = `${was} wurde nicht vollständig geladen. Lade die Seite neu.`;
  $("#meldung").hidden = false;
};
const { hash } = location, einladung = einladungLesen(hash), netz = netzEinladungLesen(hash), weg = /^#(reihum|netz|code|offline)$/.exec(hash)?.[1];

// Üben braucht weder iPad noch PeerJS und wird erst geladen, wenn es jemand öffnet. Dasselbe gilt für Partien nur mit Handys.
if (istUeben(hash)) import("./ueben.js").then(u => u.uebenStarten()).catch(() => unvollstaendig("Das Üben"));
else if (netz || weg) hingehen({ weg: weg ?? "netz", inhalt: netz }).catch(() => unvollstaendig("Wortotter"));
else if (!window.Peer) unvollstaendig("Wortotter");
else if (einladung) bankStarten(einladung);
else if (hash === "#brett" || !istKlein) brettStarten();
else {
  const letzte = !["#start", "#scannen"].includes(hash) && zuletztGespielt();
  if (letzte) hingehen(letzte).catch(() => unvollstaendig("Wortotter"));
  else startseite({ gleichScannen: hash === "#scannen" });
}
