// Die teuren Dreier: alle gültigen Wörter aus drei Buchstaben mit einem teuren Stein, dazu alle anderen ab zehn Punkten.
// Was sie heißen, steht in bedeutungen.js. Abgeglichen wie die Zweier, siehe zweier.js. tests.js vergleicht die Liste mit dem Wortgraphen.

import { STEINE } from "../regeln.js";
import { ZWEIER, alsSatz, auskunft as auskunftZweier, gilt as giltZweier } from "./zweier.js";
import { BEDEUTUNGEN } from "./bedeutungen.js";

// Steine ab sechs Punkten. Das C zählt nur vier, hat aber keinen einzigen Zweier und bleibt deshalb genauso leicht liegen.
export const TEUER = [..."YQXÖÄÜJVC"];

// Die Reihenfolge bleibt für immer fest, Neues kommt hinten an. Daran hängt der Stand als Text, siehe uebstand.js.
export const DREIER = (
  "ACH ACT ÄFF ÄHM AJA ÄKS ÄON ÄRA ÄSE ÄSS ÄST ÄTZ ÄUG AVE AXT AYE BÄH BÄR BÄT BEY BÖE BÖG BÖS BÖT BOX BOY BÜK BÜX BYE CAB CAP CAR "
  + "CER CES CHI CIS COP CUP CUT DAX DÖS DRY DUC DÜS DYN ECK EXE EXT FAX FEX FIX FÖN FOX FÜG FÜR GÄB GÄR GÄU GAY GÖD GÖR HÄM HEX HEY "
  + "HÖB HÖG HÖH HÖR HÜB HÜF HÜT ICH ICK IXE IXT JAB JAG JÄH JAM JAS JÄT JET JEU JOA JOB JOD JOT JUP JUS JUX KÄM KÄS KÄU KOK KÖM KÖR "
  + "KÜR KUX LÄG LÄS LAX LEX LÖG LÖS LÖT LÜD LÜG LUV LUX MÄH MÄR MIX MOX MÜH MYS NÄH NIX NÖL NÖR NYS OCH ÖDE OFF ÖHM ÖHR OJE ÖKO ÖLE "
  + "ÖLS ÖLT ÖRE ÖSE ÖSI PAX POF POP PRÄ PYA QIS QUA RÄF RÄT REX RÖT RÜD RÜG RYE SÄE SÄG SÄH SÄN SÄT SAX SEC SEX SIC SÖG SÜD TÄT TEX "
  + "TIC TJA TÖN TÖS TÖT TÜR TÜT TYP ÜBE ÜBT ÜLK VAG VAN VIA VIF VOM VON VOR WÄG WÄR WÖB WÖG WÜT XIS YAK YEN YIN ZÄH ZÖG").split(" ");
const MENGE = new Set(DREIER);

// Gilt das kurze Wort? Für Zweier immer richtig, für Dreier nur, wenn ein teurer Stein dabei ist. Andere stehen hier nicht.
export const gilt = wort => giltZweier(wort) || MENGE.has(wort);
export const wert = wort => [...wort].reduce((summe, b) => summe + STEINE[b][1], 0); // ohne bunte Felder
export const sinn = wort => ZWEIER[wort] ?? BEDEUTUNGEN[wort][0];

// Alle kurzen Wörter mit diesem Stein, das teuerste zuerst
const nachWert = woerter => [...woerter].sort((a, b) => wert(b) - wert(a));
export const zweierMit = b => nachWert(Object.keys(ZWEIER).filter(w => w.includes(b)));
export const dreierMit = b => nachWert(DREIER.filter(w => w.includes(b)));

// Kennt jeder. Nach diesen fragt „Gibt’s das?“ nicht.
export const GELAEUFIG = ("ACH AXT BÄR BOX CUP FIX FÜR HEX HEY HÖR ICH JAG JOB LÜG MIX NÄH NIX ÖDE ÖSE POP SÄG SEX SÜD TÖT TÜR TYP ÜBE ÜBT "
  + "VOM VON VOR ZÄH").split(" ");

// ---------- Tafel ----------

const AB = 14; // so viele Punkte braucht ein Dreier für die erste Gruppe
const SAETZE = {
  Y: "Zwei Buchstaben reichen: EY, MY und NY. Mit drei geht das Y überall: vorn wie in YAK, in der Mitte wie in TYP, hinten wie in BOY.",
  Q: "QI, QIS und QUA, mehr gibt es nicht. QI und QIS brauchen kein U.",
  X: "Steht am liebsten hinten: BOX, FAX, MIX. Hinter EX passen E und T.",
  "Ö": "BÖ ist ein guter Anfang: BÖE, BÖG, BÖS und BÖT.",
  "Ä": "Oft fehlt nur ein E am Ende: KÄM heißt käme, WÄR heißt wäre.",
  "Ü": "BÜX bringt mehr als jeder andere Dreier. FÜR kennt jeder und bringt auch schon 11.",
  J: "Steht fast immer vorn. Nur AJA, OJE und TJA haben es in der Mitte.",
  V: "Kein einziger Zweier. Am leichtesten gehen VOM, VON und VOR.",
  C: "Kein einziger Zweier. Ohne H gehen CAP, COP und CUP."
};
// zuerst: Zweier, die denselben Stein loswerden
export const TAFEL_TEUER = [
  { name: `Ab ${AB} Punkten`, zuerst: [], w: nachWert(DREIER.filter(w => wert(w) >= AB)), satz: "Mehr als 17 Punkte bringen drei Buchstaben nur auf bunten Feldern." },
  ...TEUER.map(b => ({ name: `Mit ${b}`, stein: b, zuerst: zweierMit(b), w: dreierMit(b), satz: SAETZE[b] })),
  { name: "Mit F, K und P", zuerst: [], w: DREIER.filter(w => !TEUER.some(b => w.includes(b))), satz: "Zehn Punkte und mehr gehen auch ganz ohne teure Steine." }
];

// ---------- Fälschungen ----------

const WARUM = {
  VIP: "Eine Abkürzung.", YES: "Englisch.", SKY: "Englisch.", FLY: "Englisch.", TOY: "Englisch.", MAX: "Ein Vorname.",
  "MÜD": "Nur ganz geschrieben: MÜDE.", "KÜH": "Nur ganz geschrieben: KÜHE.", YAM: "Die Wurzel heißt YAMS.", YPS: "Der Buchstabe heißt YPSILON.",
  FUX: "Das Tier schreibt sich FUCHS.", "FÄN": "Nur mit A: FAN.", JIN: "Nur mit Y: YIN.", YUP: "Nur mit J: JUP.", YEP: "JUP gilt, YEP nicht.",
  EXI: "Hinter EX passen nur E und T.", "ÜBS": "ÜBE und ÜBT gelten, ÜBS nicht.", "HÜA": "HÜ gilt, HÜA nicht.", "ÖHA": "Der Ausruf steht nicht auf der Liste.",
  QUO: "Mit Q gehen nur QIS und QUA.", QUI: "Mit Q gehen nur QIS und QUA.", "LÜX": "LUX und BÜX gelten, LÜX nicht."
};
export const FALSCHE_DREIER = [...Object.keys(WARUM), ..."COX CRU HYP KYU VOX".split(" ")];

// "BOY gilt. Junge, auch Hoteldiener." oder "FÄN gilt nicht. Nur mit A: FAN."
export const auskunft = w => w.length === 2 ? auskunftZweier(w) : MENGE.has(w) ? `${w} gilt. ${alsSatz(sinn(w))}`
  : `${w} gilt nicht.${WARUM[w] ? ` ${WARUM[w]}` : ""}`;
