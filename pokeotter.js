// Der Poke-Otter: Überlegt jemand länger als zwei Minuten, dürfen ihm alle, die warten, einmal je Partie einen ungeduldigen Otter schicken.
// Er kommt groß auf den Bildschirm der Person am Zug, quengelt und bleibt, bis sie ihn wegklickt. Wer ihn schon geschickt hat,
// steht im Spielstand, siehe „poken“ in partie.js. Was weggeklickt ist, merkt sich das Gerät. Den Knopf dazu zeigt baenkchen.js.

import { $, el, lesen, schreiben, otterBild, ticken, ruhig } from "./hilfen.js";
import * as ton from "./ton.js";

export const POKE_AB_MS = 120000;
const NOCHMAL_MS = 4200; // dann fällt ihm der nächste Spruch ein
const MERKEN = 20;

const SPRUECHE = ["Bist du noch da?", "Wird’s bald?", "Na, schwirrt dir schon der Kopf?", "Huhu! Jemand zu Hause?", "Tick, tack, tick, tack …", "Ich werd hier noch grau im Fell.",
  "Legst du heute noch was?", "Mein Fisch wird kalt!", "Andere bauen in der Zeit einen ganzen Damm.", "Ist das noch Denken oder schon Schlafen?", "Es muss kein Meisterwerk sein.",
  "Soll ich dir einen Kaffee holen?", "Ich hab schon alle meine Haare gezählt.", "Die Steine legen sich nicht von allein.", "Psst! Du bist dran.", "Ich steh hier nur auf einem Bein, ja?"];
const WEG = ["Ja, ja, ich mach ja schon!", "Husch, ab ins Wasser!", "Gleich hab ich’s!", "Nicht drängeln!"];

let offen = null; // { id, d, uhr }

// Jeder Spruch kommt einmal, bevor sich einer wiederholt.
let stapel = [];
function naechster() {
  if (!stapel.length) stapel = SPRUECHE.map(s => [Math.random(), s]).sort((a, b) => a[0] - b[0]).map(([, s]) => s);
  return stapel.pop();
}

// Nach jedem Zeichnen. pokes: [{ id, name }], die gerade an die Person an diesem Gerät gerichtet sind. Kommt jemand anderes dran, geht er von allein.
export function zeigen(pokes) {
  if (offen && !pokes.some(p => p.id === offen.id)) schliessen();
  const weg = lesen("weggepokt") ?? [], neu = offen ? null : pokes.find(p => !weg.includes(p.id));
  if (neu) kommen(neu);
}

function kommen({ id, name }) {
  const d = el("dialog", { klasse: "poke", "aria-labelledby": "poke-spruch" },
    el("div", { klasse: "poke-blase" }, el("p", { id: "poke-spruch", role: "status" })),
    otterBild("stupst"),
    el("p", { klasse: "poke-von" }, `${name} schickt dir den Poke-Otter.`),
    el("button", { type: "button", klasse: "haupt", onclick: () => d.close() }, WEG[Math.floor(Math.random() * WEG.length)]));
  const meiner = offen = { id, d, uhr: setInterval(() => quengeln(d), NOCHMAL_MS) };
  d.addEventListener("close", () => {
    clearInterval(meiner.uhr);
    d.remove();
    if (offen !== meiner) return; // von allein gegangen
    offen = null;
    schreiben("weggepokt", [...lesen("weggepokt") ?? [], id].slice(-MERKEN));
    document.dispatchEvent(new CustomEvent("poke-weg")); // vielleicht wartet schon der nächste
  });
  document.body.append(d);
  d.showModal();
  quengeln(d);
}

function schliessen() {
  const { d } = offen;
  offen = null;
  d.close();
}

// Zweimal tippt er mit der Pfote, dazu ein neuer Spruch.
function quengeln(d) {
  $("#poke-spruch", d).textContent = naechster();
  if (document.hidden) return;
  ticken([25, 90, 25]);
  ton.klopfen(0.5);
  ton.klopfen(0.6, { wann: 0.17 });
  if (ruhig()) return;
  const stups = { transform: "translateX(-16px) rotate(-7deg)" }, steht = { transform: "none" };
  $(".otter", d).animate([steht, stups, steht, stups, steht], { duration: 520, easing: "ease-in-out" });
  $(".poke-blase", d).animate([{ scale: 0.86 }, { scale: 1.04, offset: 0.6 }, { scale: 1 }], { duration: 320, easing: "ease-out" });
}
