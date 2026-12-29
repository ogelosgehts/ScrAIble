// Startseite auf dem Handy: führt zum passenden Weg. Ein Scanner für alles, was ein QR-Code sein kann:
// das iPad mit Verbindung, das iPad ohne, der Zug vom anderen Handy und die Einladung übers Internet.

import { $, el, istApp, istIOS, melden, fragen, otterBild, ruhig, schriftzug } from "./hilfen.js";
import { einladungLesen } from "./verbindung.js";
import { codeArt, beutelAuspacken, zugAuspacken } from "./packen.js";
import { netzEinladungLesen, erreichbar } from "./briefkasten.js";
import { bankStarten } from "./baenkchen.js";
import { scannen } from "./scanner.js";
import { laufende, letztePartie } from "./wege.js";
import { nachleseOeffnen } from "./ecke.js";

export function startseite({ gleichScannen = false } = {}) {
  $("#start").hidden = false;
  const otter = otterBild("stein", "lehnt");
  otter.onclick = () => {
    if (!ruhig()) otter.animate([0, -7, 6, -4, 2, 0].map(grad => ({ rotate: `${grad}deg` })), { duration: 620, easing: "ease-in-out" });
  };
  schriftzug($("#start .schriftzug"), { dazu: otter });
  $("#start-installieren").hidden = istApp || !istIOS;

  const offen = laufende();
  $("#start-weiter").hidden = !offen.length;
  $("#start-weiter").replaceChildren(...offen.length ? [el("h2", {}, "Weiterspielen")] : [],
    ...offen.map(({ weg, text }) => el("button", { type: "button", klasse: "weg", onclick: () => hingehen({ weg }) }, el("b", {}, text))));
  const partie = letztePartie();
  $("#start-nachlese").hidden = !partie;
  if (partie) $("#start-nachlese").replaceChildren(el("button", { type: "button", klasse: "weg", onclick: () => nachleseOeffnen(partie, { zurueck: "Zum Start" }) },
    el("b", {}, "Nachlese mit dem Otterbot"), el("small", {}, `Letzte Partie: ${partie.namen.map((n, i) => `${n} ${partie.punkte[i]}`).join(", ")}`)));
  // Ohne eingerichteten Briefkasten führt der Weg ins Leere, siehe README.
  $("#start-netz").hidden = !erreichbar();

  $("#start-scannen").onclick = async () => {
    $("#start").hidden = true;
    const ziel = await scannen("Scanne den Code", verstehen);
    if (ziel) hingehen(ziel); else $("#start").hidden = false;
  };
  if (gleichScannen) { history.replaceState(null, "", "#start"); $("#start-scannen").onclick(); }
  for (const weg of ["reihum", "netz", "code"]) $(`#start-${weg}`).onclick = async () => {
    const alt = offen.find(o => o.weg === weg);
    if (alt && await fragen("Neue Partie?", `Die laufende geht verloren: ${alt.text}.`, [["weiter", "Weiterspielen", "haupt"], ["neu", "Neue Partie"], ["nein", "Abbrechen"]]).then(wahl => {
      if (wahl === "weiter") hingehen({ weg });
      return wahl !== "neu";
    })) return;
    hingehen({ weg, neu: true });
  };
  $("#start-ueben").onclick = () => { location.hash = "#ueben"; };
  $("#start-brett").onclick = () => { location.hash = "#brett"; };
  $("#start-link").onclick = async () => {
    let text = "";
    try { text = await navigator.clipboard.readText(); } catch { /* dann von Hand */ }
    if (!verstehen(text).wert) text = prompt("Einladung einfügen");
    if (text === null) return;
    const { wert, fehler } = verstehen(text);
    if (wert) hingehen(wert); else melden(fehler);
  };
}

// Was steckt in einem Code oder Link? Liefert { wert: { weg, … } } oder { fehler }.
export function verstehen(text) {
  const art = codeArt(text);
  if (art === "neuer") return { fehler: "Der Code stammt aus einer anderen Fassung von Wortotter. Öffnet die App auf beiden Geräten einmal mit Internet." };
  if (art) {
    const inhalt = art === "zug" ? zugAuspacken(text) : beutelAuspacken(text);
    return inhalt ? { wert: { weg: art === "zug" ? "code" : "offline", inhalt } } : { fehler: "Der Code ist nicht lesbar. Versuch es noch einmal." };
  }
  const netz = netzEinladungLesen(text);
  if (netz) return { wert: { weg: "netz", inhalt: netz } };
  const raum = einladungLesen(text);
  return raum ? { wert: { weg: "raum", inhalt: raum } } : { fehler: "Das ist keine Einladung und kein Code von Wortotter." };
}

// Öffnet einen Weg ohne Umweg über die Adresse. inhalt: was der Scanner mitgebracht hat. neu: frische Partie
export async function hingehen({ weg, inhalt = null, neu = false }) {
  $("#start").hidden = $("#scanner").hidden = true;
  if (weg === "raum") return bankStarten(inhalt ?? laufende().find(o => o.weg === "raum").ziel);
  if (weg === "offline") return (await import("./offlinebank.js")).offlineBankStarten(inhalt);
  return (await import("./handpartie.js")).handpartieStarten(weg, { inhalt, neu });
}
