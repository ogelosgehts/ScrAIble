// Startseite: führt zum passenden Weg. Ein Scanner für alles, was ein QR-Code sein kann:
// das iPad mit Verbindung, das iPad ohne, der Zug vom anderen Handy und die Einladung übers Internet.

import { $, el, istApp, istIOS, istKlein, mitMaus, melden, fragen, otterBild, ruhig, schriftzug } from "./hilfen.js";
import { einladungLesen } from "./verbindung.js";
import { codeArt, beutelAuspacken, zugAuspacken } from "./packen.js";
import { netzEinladungLesen, erreichbar } from "./briefkasten.js";
import { bankStarten } from "./baenkchen.js";
import { scannen } from "./scanner.js";
import { laufende, letztePartie } from "./wege.js";
import { nachleseOeffnen } from "./ecke.js";
import { zugDesTages } from "./uebstand.js";
import { hilfeZeigen } from "./spielhilfe.js";

// Auf Tablet und Computer passen die Worte vom Handy nicht. Dort ist der große Bildschirm vor allem das Brett.
const GROSS = {
  netz: ["Jeder am eigenen Gerät", "Übers Internet, egal wo ihr seid"],
  reihum: ["Zusammen an diesem Gerät", "Ihr legt abwechselnd, auch ohne Internet"],
  brett: ["Dieser Bildschirm als Brett", "Eure Handys halten die Steine"]
};

export function startseite({ gleichScannen = false } = {}) {
  $("#start").hidden = false;
  // „Zurück“ im Browser führt von überall wieder hierher und nicht in die laufende Partie oder ganz hinaus.
  history.replaceState(null, "", "#start");
  const los = ziel => { if (ziel.weg !== "brett") history.pushState(null, "", `#${ziel.weg}`); return hingehen(ziel); };
  const otter = otterBild("stein", "lehnt");
  otter.onclick = () => {
    if (!ruhig()) otter.animate([0, -7, 6, -4, 2, 0].map(grad => ({ rotate: `${grad}deg` })), { duration: 620, easing: "ease-in-out" });
  };
  schriftzug($("#start .schriftzug"), { dazu: otter });
  $("#start-installieren").hidden = istApp || !istIOS;

  const offen = laufende();
  $("#start-weiter").hidden = !offen.length;
  $("#start-weiter").replaceChildren(...offen.length ? [el("h2", {}, "Weiterspielen")] : [],
    ...offen.map(({ weg, text }, i) => el("button", { type: "button", klasse: `weg ${i ? "" : "haupt"}`, onclick: () => los({ weg }) }, el("b", {}, text))));
  const partie = letztePartie();
  $("#start-nachlese").hidden = !partie;
  if (partie) $("#start-nachlese").replaceChildren(el("button", { type: "button", klasse: "weg", onclick: () => nachleseOeffnen(partie, { zurueck: "Zum Start" }) },
    el("b", {}, "Nachlese mit dem Otterbot"), el("small", {}, `Letzte Partie: ${partie.namen.map((n, i) => `${n} ${partie.punkte[i]}`).join(", ")}`)));
  // Hell ist immer genau ein Knopf: die laufende Partie, sonst das Rätsel, das geht sofort und allein.
  $("#start-raetsel").classList.toggle("haupt", !offen.length);
  if (!istKlein) for (const [weg, [name, text]] of Object.entries(GROSS)) $(`#start-${weg}`).replaceChildren(el("b", {}, name), el("small", {}, text));
  if (!istKlein) $("#start-mehr").replaceWith($("#start-brett"));
  $("#start-scannen").hidden = mitMaus; // niemand hält ein Handy vor die Kamera am Computer
  // Ohne eingerichteten Briefkasten führt der Weg ins Leere, siehe README.
  $("#start-netz").hidden = !erreichbar();

  $("#start-scannen").onclick = async () => {
    $("#start").hidden = true;
    const ziel = await scannen("Scanne den Code", verstehen);
    if (ziel) los(ziel); else $("#start").hidden = false;
  };
  if (gleichScannen) $("#start-scannen").onclick();
  for (const weg of istKlein ? ["reihum", "netz", "code"] : ["reihum", "netz"]) $(`#start-${weg}`).onclick = async () => {
    const alt = offen.find(o => o.weg === weg);
    if (alt && await fragen("Neue Partie?", `Die laufende geht verloren: ${alt.text}.`, [["weiter", "Weiterspielen", "haupt"], ["neu", "Neue Partie"], ["nein", "Abbrechen"]]).then(wahl => {
      if (wahl === "weiter") los({ weg });
      return wahl !== "neu";
    })) return;
    los({ weg, neu: true });
  };
  $("#start-raetsel").onclick = () => { location.hash = `#zug-${zugDesTages(new Date())}`; };
  $("#start-hilfe").onclick = () => hilfeZeigen();
  $("#start-ueben").onclick = () => { location.hash = "#ueben"; };
  $("#start-brett").onclick = () => { location.hash = "#brett"; };
  $("#start-link").onclick = async () => {
    let text = "";
    try { text = await navigator.clipboard.readText(); } catch { /* dann von Hand */ }
    if (!verstehen(text).wert) text = await linkFragen();
    if (!text) return;
    const { wert, fehler } = verstehen(text);
    if (wert) los(wert); else melden(fehler);
  };
}

// Von Hand einfügen, wenn der Browser die Zwischenablage nicht hergibt oder dort etwas anderes liegt.
function linkFragen() {
  return new Promise(fertig => {
    const feld = el("input", { klasse: "namensfeld", type: "text", autocomplete: "off", autocapitalize: "off", spellcheck: "false", required: true, placeholder: "https://…", "aria-label": "Link aus der Einladung" });
    const form = el("form", { klasse: "knoepfe" }, feld, el("button", { klasse: "haupt" }, "Öffnen"), el("button", { type: "button", onclick: () => d.close() }, "Abbrechen"));
    const d = el("dialog", { klasse: "frage" }, el("h2", {}, "Link einfügen"), el("p", {}, "Kopiere den Link aus der Nachricht und füge ihn hier ein."), form);
    form.addEventListener("submit", e => { e.preventDefault(); d.close("ja"); });
    d.addEventListener("close", () => { d.remove(); fertig(d.returnValue === "ja" ? feld.value : null); });
    document.body.append(d);
    d.showModal();
  });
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
  if (weg === "brett") { location.hash = "#brett"; return; }
  if (weg === "raum") return bankStarten(inhalt ?? laufende().find(o => o.weg === "raum").ziel);
  if (weg === "offline") return (await import("./offlinebank.js")).offlineBankStarten(inhalt);
  return (await import("./handpartie.js")).handpartieStarten(weg, { inhalt, neu });
}
