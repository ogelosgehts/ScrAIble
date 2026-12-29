// Handy neben einem iPad ohne Verbindung. Es kennt den Beutel aus dem QR-Code und zieht selbst nach, siehe offline.js.
// Gezeigt wird nur, was das Handy sicher weiß: die eigenen Steine. Punkte, Zugfolge und Wörter stehen auf dem iPad.

import { BAENKCHEN, steinInfo } from "./regeln.js";
import { PROTOKOLL } from "./partie.js";
import { codeAnnehmen, brauchtCode, gelegt, zurueck, tauschNummern } from "./offline.js";
import { el, lesen, schreiben, fragen, steineText } from "./hilfen.js";
import { bankMit, knopf } from "./baenkchen.js";
import { scannen } from "./scanner.js";
import { verstehen } from "./start.js";
import { partieLesen, partieSichern, zuletztMerken } from "./wege.js";

let bank, h = null, wartet = null, tauscht = false, frisch = false, abraeumen = false, liegt = [];

export function offlineBankStarten(code) {
  if (location.hash !== "#offline") history.replaceState(null, "", "#offline");
  bank = bankMit({ klasse: "offline", empfangen, ansicht, tun });
  h = partieLesen("offline");
  if (code) return annehmen(code);
  if (!h) { location.hash = "#start"; return; }
  zuletztMerken("offline");
  zeigen();
}

async function annehmen(code, ich = null, sicher = false) {
  const e = codeAnnehmen(h, code, ich, sicher);
  if (e.frage) {
    zeigen();
    if (await fragen("Andere Partie?", "Der Code gehört zu einer anderen Partie. Deine Steine hier gehen verloren.", [["ja", "Andere Partie", "haupt"], ["nein", "Abbrechen"]]) === "ja") annehmen(code, ich, true);
    return;
  }
  if (e.fehler) { zeigen(); return bank.zeigen({ typ: "fehler", text: e.fehler }); }
  if (e.wer) { wartet = code; return bank.zeigen({ typ: "werBistDu", namen: e.wer }); }
  frisch = h?.kennung !== e.h.kennung;
  wartet = null;
  tauscht = false;
  // Ein Stein kann mit dem Code zurückkommen, der hier schon als gelegt galt. Er darf dann nicht noch oben liegen.
  abraeumen = true;
  merken(e.h);
  zuletztMerken("offline");
}

function merken(neu) { h = neu; partieSichern("offline", h); zeigen(); }

function empfangen(n) {
  if (n.typ === "platzWaehlen" && wartet) return annehmen(wartet, wartet.namen.indexOf(n.name), true);
  zeigen(); // Sortieren merkt sich das Bänkchen selbst
}

function zeigen() {
  if (!h) return;
  bank.zeigen({
    typ: "stand", version: PROTOKOLL, zugNr: 2, phase: "legen", duBistDran: false, sitz: 0, allein: false, name: h.namen[h.ich],
    steine: h.steine.map(stein => ({ stein, ...steinInfo(stein) })), imEntwurf: [], inHand: null, inHandBuchstabe: null, marke: null, entwurf: null,
    leute: [h.namen[h.ich], h.namen[1 - h.ich]].map(name => ({ name })), amZug: 1, danach: 1, letzterZug: null, toene: lesen("toene") ?? true, locker: true,
    frisch, abraeumen, tippSchiebt: !tauscht, nummern: tauscht ? tauschNummern(h.steine, h.kennung) : null
  });
  frisch = abraeumen = false;
}

function ansicht({ tisch }) {
  liegt = tisch;
  const n = tisch.length, code = brauchtCode(h), kennt = lesen("offlinegeuebt");
  const lage = [el("p", { klasse: "offline-schild" }, "Offline"), el("h1", {}, tauscht ? "Steine tauschen" : `Steine von ${h.namen[h.ich]}`)];
  if (tauscht) return {
    lage: [...lage, el("p", {}, "Tippe auf dem iPad auf „Tauschen“ und dort auf die Nummern der Steine, die weg sollen. Scanne danach den neuen Code.")],
    neben: [knopf("tauschen-nein", "Zurück")], haupt: knopf("scannen", "Code scannen", { klasse: "haupt" })
  };
  if (!kennt) lage.push(el("ol", { klasse: "schritte" }, el("li", {}, "Bist du dran, schieb dein Wort nach oben. Antippen genügt."), el("li", {}, "Gib es auf dem iPad ein."), el("li", {}, "Tippe hier auf „gelegt“, dann kommen neue Steine.")));
  if (code) lage.push(el("p", {}, "Der Beutel ist fast leer. Nach jedem Wort zeigt das iPad einen neuen Code für euch beide."));
  else if (h.leer) lage.push(el("p", {}, "Der Beutel ist leer."));
  if (h.vorher) lage.push(knopf("zurueck", "„Gelegt“ rückgängig machen"));
  lage.push(el("button", { type: "button", klasse: "leise unten", "data-tun": "verlassen" }, "Partie verlassen"));
  return {
    lage,
    neben: [knopf("mischen", "Mischen"), knopf("tauschen", "Tauschen", { aus: h.beutel.length < BAENKCHEN }), knopf("scannen", "Code scannen")],
    haupt: knopf(code && n ? "scannen" : "gelegt", n ? `${steineText(n)} gelegt${code ? ": Code scannen" : ""}` : "Gelegt", { klasse: "haupt", aus: !n })
  };
}

function tun(was) {
  if (was === "gelegt") {
    const neu = gelegt(h, liegt);
    if (neu) { schreiben("offlinegeuebt", true); merken(neu); }
    return true;
  }
  if (was === "zurueck") { merken(zurueck(h)); return true; }
  if (was === "scannen") { codeScannen(); return true; }
  if (was === "tauschen" || was === "tauschen-nein") { tauscht = was === "tauschen"; zeigen(); return true; }
  if (was === "verlassen") { verlassen(); return true; }
  return false;
}

async function codeScannen() {
  const code = await scannen("Scanne den Code auf dem iPad", text => {
    const { wert, fehler } = verstehen(text);
    if (fehler) return { fehler };
    if (wert.weg !== "offline") return { fehler: "Das ist nicht der Code der Partie auf dem iPad." };
    const e = codeAnnehmen(h, wert.inhalt);
    return e.fehler ? e : { wert: wert.inhalt };
  });
  if (code) annehmen(code);
}

async function verlassen() {
  if (await fragen("Partie verlassen?", "Dieses Handy vergisst deine Steine. Mit dem Code vom iPad kommst du wieder hinein.", [["ja", "Verlassen", "haupt"], ["nein", "Weiterspielen"]]) !== "ja") return;
  partieSichern("offline", null);
  location.hash = "#start";
}
