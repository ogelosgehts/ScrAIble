// Der Otter vertreibt die Wartezeit: Überlegt jemand anderes länger als eine Minute, setzt er sich aufs Bänkchen und erzählt etwas.
// Nur auf Geräten, deren Person gerade nicht dran ist. Ein Stups, er grübelt, und der nächste Fakt kommt. Das ✕ schickt ihn für
// diesen Zug weg. Wer Steine oder Brett anfasst, plant gerade: Dann taucht er ab und kommt erst wieder, wenn eine Weile Ruhe ist.
// Was er erzählt, steht in daten/fakten.js und lädt erst, wenn er gleich kommt.

import { $, el, lesen, schreiben, otterBild, ticken } from "./hilfen.js";
import { erzaehler, tageszeit } from "./garderobe.js";
import * as ton from "./ton.js";

const NACH_MS = 60000;            // so lange darf jemand in Ruhe überlegen
const RUHE_MS = 30000;            // so lange lässt er in Ruhe, wer gerade selbst Steine schiebt
const ANKUNFT_MS = 4000;          // frisch geöffnet: erst sehen, was los ist
const GRUEBELN_MS = [2000, 3600];

const HALLO = [n => `${n} überlegt noch. Ich hab da was für dich …`, n => `Das dauert bei ${n}. Warte, ich weiß was …`, () => "Psst. Willst du was wissen?", () => "Langweilig? Moment, ich hab da was …", n => `Während ${n} grübelt, grübel ich mit …`];
const HMM = ["Hmm …", "Lass mich überlegen …", "Moment, gleich hab ich’s …", "Da war doch was …", "Ich krame kurz im Fell …", "Wo hab ich das gelesen …", "Warte, der ist gut …", "Kurz nachdenken …", "Einen hab ich noch …", "Ich frag schnell eine Muschel …"];
const HMM_ZUR_ZEIT = { tag: ["Erst ein Schluck Kaffee …", "Moment, der Kaffee wirkt gleich …"], abend: ["Kurz gähnen, dann …", "Einen noch, dann geh ich schlafen …"] };
const KITZELT = ["Hihi, das kitzelt!", "Nicht drängeln, ich denke!", "He, ich hab’s fast!", "Stupsen macht mich nicht schneller."];

let zug = null, name = "";        // auf wen hier gerade gewartet wird. null: niemand, oder man ist selbst dran
let wecker = null, denkt = null, ruheBis = Date.now() + ANKUNFT_MS;
let bild = null, thema = null, erzaehlt = null; // erzaehlt: was er in diesem Zug zuletzt gesagt hat, damit es nach dem Abtauchen noch dasteht

const von = liste => liste[Math.floor(Math.random() * liste.length)];

// Nach jedem Zeichnen. wartet: { zug: Kennung vom Zug, name: wer überlegt } oder null
export function warten(wartet) {
  if ((wartet?.zug ?? null) !== zug) {
    abtauchen();
    zug = wartet?.zug ?? null;
    erzaehlt = null;
    // Seit wann, übersteht das Neuladen. Weggeklickt auch.
    if (zug && lesen("plausch")?.zug !== zug) schreiben("plausch", { zug, seit: Date.now() });
  }
  name = wartet?.name ?? "";
  if (bild) hinsetzen(); else planen();
}

// Seit wann hier schon auf diesen Zug gewartet wird, oder null. Für den Poke-Otter.
export const wartetSeit = kennung => { const merk = lesen("plausch"); return kennung && merk?.zug === kennung ? merk.seit : null; };

function planen() {
  clearTimeout(wecker);
  const merk = zug && lesen("plausch");
  if (!merk || merk.zug !== zug || merk.weg) return;
  wecker = setTimeout(kommen, Math.max(merk.seit + NACH_MS, ruheBis) - Date.now());
}

// Gerade fasst jemand Brett oder Steine an.
document.addEventListener("pointerdown", e => {
  if (!zug || !e.target.closest?.("#steine, #spiel-brett, #spiel-neben") || e.target.closest(".plausch")) return;
  ruheBis = Date.now() + RUHE_MS;
  if (bild) abtauchen();
  planen();
}, true);

// ---------- Auftritt ----------

let laden = null;
const fakten = () => laden ??= import("./daten/fakten.js").catch(() => { laden = null; return null; });

async function kommen() {
  const meiner = zug, da = await fakten();
  if (!da || !meiner || zug !== meiner || bild || Date.now() < ruheBis) return;
  bild = el("div", { klasse: "plausch" },
    el("button", { type: "button", klasse: "plausch-otter", "aria-label": "Otter anstupsen: noch ein Fakt", onclick: stupsen }, otterBild(erzaehler("erklaert"), "redet"), otterBild(erzaehler("sinnt"), "sinnt")),
    el("div", { klasse: "blase" },
      el("p", { role: "status" }), el("span", { klasse: "punkte", "aria-hidden": "true" }, el("i"), el("i"), el("i")),
      el("small", { hidden: Boolean(lesen("gestupst")) }, "Stups mich an für mehr."),
      el("button", { type: "button", klasse: "blase-zu", "aria-label": "Otter wegschicken", onclick: wegschicken }, "✕")));
  hinsetzen();
  if (erzaehlt) sagen(erzaehlt); else gruebeln(von(HALLO)(name));
}

// Am liebsten auf dem Bänkchen. Zeigt das Handy gerade den Code für das andere, sitzt er darunter.
function hinsetzen() {
  const steine = $("#steine"), frei = !steine.hidden, ziel = frei ? steine : $("#bank-spiel");
  if (bild.parentElement !== ziel) ziel.append(bild);
}

function sagen(text, denkend = false) {
  bild.classList.toggle("denkt", denkend);
  const p = $("p", bild);
  p.textContent = text;
  $(".blase", bild).animate([{ scale: 0.86, opacity: 0.4 }, { scale: 1.03, opacity: 1, offset: 0.6 }, { scale: 1 }], { duration: 320, easing: "ease-out" });
}

// Erst nachdenken, dann reden. So ist auch das Warten auf den Otter etwas wert.
function gruebeln(text) {
  sagen(text, true);
  const [kurz, lang] = GRUEBELN_MS;
  denkt = setTimeout(async () => {
    denkt = null;
    const da = await fakten();
    if (!bild || !da) return;
    const fakt = da.naechsterFakt(lesen("fakten") ?? [], thema);
    schreiben("fakten", fakt.gekannt);
    thema = fakt.thema;
    sagen(erzaehlt = fakt.satz);
  }, kurz + Math.random() * (lang - kurz));
}

function stupsen() {
  ticken();
  ton.tupfen(0.8);
  $(".plausch-otter", bild).animate([{ transform: "none" }, { transform: "rotate(-7deg) scale(1.04, .95)" }, { transform: "rotate(5deg)" }, { transform: "none" }], { duration: 380, easing: "ease-out" });
  if (denkt) { $("p", bild).textContent = von(KITZELT); return; }
  schreiben("gestupst", true);
  $("small", bild).hidden = true;
  gruebeln(von([...HMM, ...HMM_ZUR_ZEIT[tageszeit()]]));
}

function wegschicken() {
  const merk = lesen("plausch");
  if (merk) schreiben("plausch", { ...merk, weg: true });
  abtauchen();
}

function abtauchen() {
  clearTimeout(wecker);
  clearTimeout(denkt);
  denkt = null;
  if (!bild) return;
  const alt = bild, fort = () => alt.remove();
  bild = null;
  alt.classList.add("geht");
  alt.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(26px)" }], { duration: 220, easing: "ease-in", fill: "forwards" }).finished.then(fort, fort);
}
