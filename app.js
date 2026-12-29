// Entscheidet, was sich öffnet: Mit Raumnummer in der Adresse ist die Seite ein Bänkchen, mit #brett das Brett.
// Ohne alles geht es dahin, wo auf diesem Gerät zuletzt gespielt wurde, beim ersten Mal zum Start. Ein iPad, das schon
// einmal das Brett war, bleibt es. #start zeigt immer den Start, #scannen öffnet dort gleich die Kamera.
// #ueben und #zug-23 führen zu den Übungen, #netz=… ist eine Einladung zu einer Partie übers Internet.

import { $, istKlein, wachHalten } from "./hilfen.js";
import { einladungLesen } from "./verbindung.js";
import { netzEinladungLesen } from "./briefkasten.js";
import { brettStarten } from "./brett.js";
import { bankStarten } from "./baenkchen.js";
import { startseite, hingehen } from "./start.js";
import { zuletztGespielt, warBrett } from "./wege.js";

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
const { hash } = location, zumStart = ["#start", "#scannen"].includes(hash), einladung = einladungLesen(hash), netz = netzEinladungLesen(hash), weg = /^#(reihum|netz|code|offline)$/.exec(hash)?.[1];

// Üben braucht weder iPad noch PeerJS und wird erst geladen, wenn es jemand öffnet. Dasselbe gilt für Partien nur mit Handys.
if (istUeben(hash)) import("./ueben.js").then(u => u.uebenStarten()).catch(() => unvollstaendig("Das Üben"));
else if (netz || weg) hingehen({ weg: weg ?? "netz", inhalt: netz }).catch(() => unvollstaendig("Wortotter"));
else if (!window.Peer) unvollstaendig("Wortotter");
else if (einladung) bankStarten(einladung);
else if (hash === "#brett" || (!istKlein && !zumStart && warBrett())) brettStarten();
else {
  const letzte = !zumStart && zuletztGespielt();
  if (letzte) hingehen(letzte).catch(() => unvollstaendig("Wortotter"));
  else startseite({ gleichScannen: hash === "#scannen" });
}
