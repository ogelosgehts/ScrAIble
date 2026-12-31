// Entscheidet, was sich öffnet: Mit Raumnummer in der Adresse ist die Seite ein Bänkchen, mit #brett das Brett.
// Ohne alles geht es zum Start. Nur wer eben noch mitten in einer Partie war, landet gleich wieder dort.
// #zusammen und #einladung gehören zum Start, #ueben und #zug-23 führen zu den Übungen, #netz=… ist eine Einladung
// zu einer Partie übers Internet, #netz-… eine, die hier schon liegt. #ipad heißt: neben dem iPad, dessen Code hier zuletzt gescannt wurde.

import { $, istApp, istIOS, wachHalten } from "./hilfen.js";
import { einladungLesen } from "./verbindung.js";
import { netzEinladungLesen } from "./briefkasten.js";
import { brettStarten } from "./brett.js";
import { bankStarten } from "./baenkchen.js";
import { startseite, hingehen, istStart } from "./start.js";
import { zuletztGespielt, istVeraltet, zeitMerken, laufende } from "./wege.js";

// Innerhalb des Übens und auf der Startseite wechseln ueben.js und start.js selbst die Seite.
const istUeben = adresse => /#(ueben|zug-\d)/.test(adresse);
window.addEventListener("hashchange", e => { if (![istUeben, istStart].some(ist => ist(e.oldURL) && ist(e.newURL))) location.reload(); });
window.addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
// iOS beachtet maximum-scale nicht, das hier schon.
document.addEventListener("gesturestart", e => e.preventDefault());

// Für die Tastatur schiebt iOS die ganze Seite nach oben. Geht sie zu, bleibt die Seite manchmal verschoben: Dann treffen
// Tipps nicht mehr, was man sieht. Ein kleiner Ruck beim Scrollen rückt sie zurecht. Nur die Startseite darf gescrollt bleiben.
const tastaturOffen = () => document.activeElement?.matches("input:not([type=radio], [type=checkbox], [type=file]), textarea");
function zurechtruecken() {
  if (tastaturOffen()) return;
  const wurzel = document.documentElement, y = $("#start").hidden ? 0 : scrollY;
  wurzel.style.minHeight = "calc(100% + 2px)"; // sonst gibt es nichts zu scrollen
  scrollTo(0, y + 1);
  scrollTo(0, y);
  wurzel.style.minHeight = "";
}
if (istIOS) document.addEventListener("focusout", () => { for (const ms of [60, 400, 900]) setTimeout(zurechtruecken, ms); });

// Fehlt unten ein Streifen von der Höhe der Statusleiste? Dann malt iOS ihn, siehe .kurz in stil.css.
function laengeMessen() {
  const oben = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--statusleiste")) || 0, fehlt = screen.height - innerHeight;
  document.documentElement.classList.toggle("kurz", innerWidth === screen.width && oben >= 20 && Math.abs(fehlt - oben) <= 4);
}
if (istIOS && istApp) {
  laengeMessen();
  window.addEventListener("resize", laengeMessen);
}

wachHalten();

const unvollstaendig = was => {
  $("#meldung").textContent = `${was} wurde nicht vollständig geladen. Lade die Seite neu.`;
  $("#meldung").hidden = false;
};
const weiter = ziel => hingehen(ziel).catch(() => unvollstaendig("Wortotter"));

const { hash } = location, einladung = einladungLesen(hash), netz = netzEinladungLesen(hash);
// Eine Partie, die nur noch in der Adresse steht, weil der Browser einen alten Tab wieder öffnet, wartet auf der Startseite.
const netzRaum = (/^#netz-([a-z0-9]{24})$/.exec(hash) ?? [])[1] ?? null;
const weg = istVeraltet() ? null : { "#ipad": "raum" }[hash] ?? (netzRaum ? "netz" : null) ?? /^#(reihum|netz|code|offline|brett)$/.exec(hash)?.[1];

// Üben braucht weder iPad noch PeerJS und wird erst geladen, wenn es jemand öffnet. Dasselbe gilt für Partien nur mit Handys.
if (istUeben(hash)) import("./ueben.js").then(u => u.uebenStarten()).catch(() => unvollstaendig("Das Üben"));
else if (netz) weiter({ weg: "netz", inhalt: netz });
else if (["reihum", "netz", "code", "offline"].includes(weg)) weiter({ weg, raum: netzRaum });
else if (!window.Peer) unvollstaendig("Wortotter");
else if (einladung) bankStarten(einladung);
else if (weg === "brett") brettStarten();
else if (weg === "raum") weiter({ weg });
else {
  const letzte = hash && !weg && istStart(hash) ? null : zuletztGespielt();
  if (letzte) weiter(letzte); else startseite();
}

// Liegt das Gerät länger weg, wartet eine laufende Partie genau so, wie sie war. Alles andere, etwa eine leere Lobby
// oder das Handy neben einem iPad, das längst zu ist, macht der Startseite Platz.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return zeitMerken();
  const [hier, raum] = ({ "#ipad": "raum" }[location.hash] ?? location.hash.slice(1)).split("-");
  const inPartie = ["raum", "brett", "reihum", "netz", "code", "offline"].includes(hier);
  if (inPartie && istVeraltet() && !document.querySelector("dialog[open], #nachlese") && $("#scanner").hidden && !laufende().some(o => o.weg === hier && (!raum || o.raum === raum))) location.hash = "#start";
});
window.addEventListener("pagehide", zeitMerken);
