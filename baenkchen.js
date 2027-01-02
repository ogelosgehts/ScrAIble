// Das Handy: zeigt die eigenen Steine und schickt Wünsche an das iPad.
// Es rechnet nichts selbst aus, maßgeblich ist immer der letzte Stand vom iPad.
// Punktestand und Beutel stehen nur auf dem iPad, denn sie gehen beide an.
//
// Ohne iPad übernimmt ein Antrieb dessen Rolle, siehe bankMit(): handpartie.js für Partien nur mit Handys,
// offlinebank.js neben einem iPad ohne Verbindung. Steine, Ziehen und Mischen bleiben überall gleich.

import { BAENKCHEN, JOKER_BUCHSTABEN, PERSONEN_BIS, mischen, sieger, umlegen } from "./regeln.js";
import { PROTOKOLL } from "./partie.js";
import { neueFassungHolen } from "./fassung.js";
import { einladung, zufallsId } from "./verbindung.js";
import { handyseite } from "./tisch.js";
import {
  $, el, lesen, schreiben, melden, fragen, einsetzen, beiTun, steinBild,
  steineText, punkteText, aufzaehlen, wessen, dudenAdresse, ruhig, schief, ticken, tastfeld, otterBild, imWasser,
  zumStart, beendenKnoepfe, aufgebenSicher, aufgebenFolge, beiTippWeiter, mitMaus
} from "./hilfen.js";
import { schuettbeutel, hochnehmen, abstellen } from "./beutel.js";
import { zuletztMerken, letztePartie, partieMerken, mitPunkten } from "./wege.js";
import { ketteBild } from "./brettbild.js";
import * as ecke from "./ecke.js";
import { mitspielende, schlaefer } from "./garderobe.js";
import * as neigung from "./neigung.js";
import { steinwelt, neuerStein, antrieb as physikAntrieb } from "./physik.js";
import * as ton from "./ton.js";
import { hilfeZeigen } from "./spielhilfe.js";
import * as plausch from "./plausch.js";
import * as pokeotter from "./pokeotter.js";

const ZIEHEN_AB = 10;       // Pixel Bewegung, darunter ist es ein Tipp
const SCHUETTELN_AB = 9;    // m/s², das Handy ist in der Hand und immer ein wenig in Bewegung
const UEBER_DEM_FINGER = 34; // so viele Pixel höher schwebt der Stein über dem Brett, sonst verdeckt ihn der Finger
const HINWEIS_NACH = 7000;
const RUECK_MS = 20000;     // so lange lässt sich das eigene Wort zurücknehmen
const RUECK_LUFT_MS = 1500; // danach bleibt der Platz noch kurz leer: Wer gerade darauf zielt, soll nicht den Knopf daneben treffen

let antrieb = null;         // null: Das iPad hält die Partie
let netz, raum, stand = null, verbunden = false, ansicht = "verbinden";
let getrenntSeit = Date.now(), grund = null, hinweisZeit = null;
let namensfrage = {};       // die letzte Nachricht nameFehlt, samt Text dazu
let blattOtter = null;      // schwimmt unter einem Blatt vom Antrieb: Name, Namen oder eine Funktion, die sie nennt
let warRaus = false;        // hat in der letzten Partie am iPad aufgehört und fehlt deshalb in der nächsten
let auswahl = null;         // Set beim Tauschen, sonst null
let ziehen = null;          // laufendes Verschieben
let wartet = false, wartetEnde = null;
let fertig = null;          // die beendete Partie zum Nachlesen, sobald das iPad sie schickt
let nachlese = null, wortfrage = null, nachleseWill = false; // offene Nachlese, offene Frage nach dem letzten Wort, wartet auf das iPad
let geuebt = lesen("geuebt") ?? {}; // welche Handgriffe schon einmal geklappt haben

export function bankStarten(ziel) {
  raum = ziel;
  // Die Einladung bleibt nicht in der Adresse stehen: Sonst wäre ein alter Tab nicht von einem frischen Link zu unterscheiden.
  history.replaceState(null, "", schreiben("raum", ziel) ? "#ipad" : einladung(ziel));
  zuletztMerken("raum");
  $("#bank").hidden = false;
  anschliessen();
  verbinden();
}

// antrieb: { klasse, empfangen(nachricht), ansicht({ auswahl, tisch }) → { mitte, lage, neben, haupt }, tun(name) → true, wenn erledigt,
//   menue(): der Knopf oben rechts, sonst öffnet er menueZeigen() }
// brett: { feldAn, ueberFeld (siehe kleinbrett.js), zielZeigen(feld) → feld, wenn es frei ist, legen(stein, feld, buchstabe) }, wenn Steine vom Bänkchen direkt aufs Brett gezogen werden können
// Die Antwort zeigt Nachrichten so an, als kämen sie vom iPad.
export function bankMit(neuer) {
  antrieb = neuer;
  netz = { senden(n) { setTimeout(() => antrieb.empfangen(n)); return true; }, beenden() {}, sofort() {} };
  verbunden = true;
  $("#bank").hidden = false;
  $("#bank").classList.add(antrieb.klasse);
  anschliessen();
  // waehltAus: Gerade werden Steine zum Tauschen angetippt. ablage: wo die Steine liegen, zum Merken. Kommt sie nach dem Neuladen mit dem Stand zurück, liegt alles wieder so da.
  return { zeigen: empfangen, zeichnen, waehltAus: () => Boolean(auswahl), ablage: () => bekannt && [...plaetze] };
}

const geraet = () => {
  let id = lesen("geraet");
  if (!id) schreiben("geraet", id = zufallsId(32));
  return id;
};

// ---------- Verbindung ----------

function verbinden() {
  netz = handyseite({
    ...raum,
    aufNachricht: empfangen,
    aufOffen(dauer) {
      grund = null;
      netz.senden({ typ: "beitreten", geraet: geraet(), dauer });
    },
    aufGetrennt(warum) {
      if (verbunden) getrenntSeit = Date.now();
      verbunden = false;
      if (warum !== "getrennt") grund = warum;
      hinweisPlanen();
      zeichnen();
    }
  });
  hinweisPlanen();
  zeichnen();
}

function hinweisPlanen() {
  clearTimeout(hinweisZeit);
  hinweisZeit = setTimeout(zeichnen, Math.max(0, getrenntSeit + HINWEIS_NACH - Date.now()) + 50);
}

function empfangen(n) {
  if (!["stand", "nameFehlt", "werBistDu", "fehler", "ersetzt", "blatt", "nachlese"].includes(n.typ)) return;
  if (n.typ === "nachlese") return fertigAnnehmen(n.partie);
  if (n.typ === "ersetzt") {
    netz.beenden();
    verbunden = false;
    ansicht = "ersetzt";
    return zeichnen();
  }
  verbunden = true;
  freigeben();
  if (n.typ === "fehler") { melden(String(n.text)); return zeichnen(); }
  if (n.typ === "blatt") {
    zudecken();
    ansicht = "blatt";
    blattOtter = n.otter ?? null;
    einsetzen($("#bank-blatt"), ...n.inhalt);
    return zeichnen();
  }
  if (n.typ === "nameFehlt") {
    stand = null;
    warRaus = false;
    if (ansicht !== "name") $("#name-feld").value = lesen("name") ?? "";
    ansicht = "name";
    namensfrage = n;
    $("#name-text").textContent = n.text ?? "";
    $("#name-text").hidden = !n.text;
    einsetzen($("#name-dazu"), ...n.dazu ?? []);
    $("#name-knopf").textContent = n.knopf ?? "Mitspielen";
  } else if (n.typ === "werBistDu" && (warRaus ||= Boolean(stand?.raus))) {
    stand = null;
    ansicht = "blatt";
    blattOtter = "winkt";
    einsetzen($("#bank-blatt"), el("h1", {}, "Die nächste Partie läuft"),
      el("p", {}, "Die anderen spielen ohne dich weiter. Willst du wieder mitspielen, tippt nach der Partie auf dem iPad auf „Zur Lobby“."));
  } else if (n.typ === "werBistDu") {
    stand = null;
    ansicht = "wer";
    $("#wer-text").textContent = n.platz ? "Neu dabei? In der nächsten Partie ist noch Platz für dich." : "";
    einsetzen($("#wer-namen"), ...n.namen.map(name => el("button", { type: "button", "data-tun": name }, name)));
  } else {
    if (n.version !== PROTOKOLL) {
      if (n.version > PROTOKOLL) neueFassungHolen(); // dieses Handy hinkt hinterher
      return melden("Auf iPad und Handy laufen verschiedene Fassungen von Wortotter. Öffne die App auf beiden zweimal nacheinander mit Internet.", 8000);
    }
    if (n.verdeckt) {
      if (!stand?.verdeckt) { zuletztOffen = stand ?? zuletztOffen; zudecken(); }
      stand = n;
      ansicht = "spiel";
      toeneStellen();
      schreiben("bankpartie", { laeuft: n.phase !== "ende" && !n.schautZu, zeit: Date.now() }); // die Startseite kennt diese Partien von selbst
      return zeichnen();
    }
    const vorher = stand?.verdeckt ? zuletztOffen : stand;
    stand = n;
    warRaus = Boolean(n.raus);
    ansicht = n.phase === "lobby" ? "warten" : "spiel";
    if (n.phase !== "ende") nachleseAufraeumen();
    toeneStellen();
    if (!antrieb) {
      dranMelden(vorher);
      if (n.zuruecknehmbar && vorher && (vorher.offenVon !== n.offenVon || zugVon(vorher) !== zugVon(n))) rueckfristStarten(zugVon(n)); // eben gelegt
    }
    // Für ueben.js: Solange ihr gegeneinander spielt, wäre das Üben ein Spickzettel.
    const spielt = !["lobby", "ende"].includes(n.phase) && !n.raus;
    schreiben("bankpartie", { laeuft: !n.allein && spielt && !n.schautZu, zeit: Date.now(),
      ...antrieb ? {} : { offen: spielt ? "spiel" : n.phase === "lobby" ? "lobby" : null, leute: n.leute.map((p, i) => ({ name: p.name, ich: i === n.sitz, raus: p.raus })) } }); // für die Startseite
    const gewendet = bankWechseln(vorher);
    plaetzeAbgleichen(vorher, gewendet);
    ueben(vorher);
    zurueckgelegt ||= Boolean(vorher && vorher.zugNr !== n.zugNr && n.letzterZug?.ich && n.letzterZug.art === "getauscht");
    if (auswahl) {
      if (n.phase !== "legen" || !n.duBistDran || !n.tauschenErlaubt) auswahl = null;
      else auswahl = new Set([...auswahl].filter(nr => n.steine.some(s => s.stein === nr)));
    }
    if (!darfSetzen() && $("#joker").open) $("#joker").close();
  }
  zeichnen();
  if (rutschen) gleiten(rutschen);
  rutschen = null;
  zurueckgelegt = false;
}

// Neben dem iPad klopft es, sobald man dran ist, genau wie übers Internet. Wer allein spielt, weiß es ohnehin.
function dranMelden(vorher) {
  if (!vorher || stand.allein || stand.phase !== "legen" || !stand.duBistDran || stand.zugNr === vorher.zugNr) return;
  ton.klopfen(0.9);
  ticken(30);
}

// ---------- Schalter für dieses Gerät ----------

// Töne und Verrutschen merkt sich jedes Gerät selbst. Was am iPad ausgeschaltet ist, bleibt auch hier aus.
let toeneAn = lesen("toene") ?? true, rutschenAn = lesen("locker") ?? true;
const toeneStellen = () => ton.toeneSchalten((antrieb || stand.toene) && (toeneAn = lesen("toene") ?? true));

// Für die Menüs auf dem Handy, siehe fragen()
export function geraetSchalter() {
  const rutscht = rutschenAn && !neigung.erlaubnisFehlt(), amIpadStumm = !antrieb && stand && !stand.toene;
  return [
    ...amIpadStumm ? [] : [["toene", toeneAn ? "Töne ausschalten" : "Töne einschalten"]],
    ...mitMaus || ruhig() || stand?.locker === false ? [] : [["locker", `Verrutschen beim Kippen ${rutscht ? "ausschalten" : "einschalten"}`, "", null, rutscht ? null : kippenErlauben]]
  ];
}
// Fragt iOS, das geht nur direkt im Fingertipp.
const kippenErlauben = async () => { if (!await neigung.erlauben()) melden("Ohne deine Erlaubnis bleiben die Steine liegen."); };
export function geraetSchalten(wahl) {
  if (wahl === "toene") { schreiben("toene", !toeneAn); toeneStellen(); }
  if (wahl === "locker") schreiben("locker", rutschenAn = !rutschenAn || neigung.erlaubnisFehlt());
}

// Neben dem iPad. Partien ohne iPad bringen ihr eigenes Menü mit.
async function menueZeigen() {
  const mitten = () => verbunden && ansicht === "spiel" && !stand.raus && !stand.allein && ["legen", "nachschlagen"].includes(stand.phase);
  const folge = mitten() && stand.aufgebbar ? aufgebenFolge(stand.leute.filter((p, i) => i !== stand.sitz && !p.raus).map(p => p.name)) : null;
  const wahl = await fragen("Menü", "", [["hilfe", "So geht’s"], ...geraetSchalter(), ...beendenKnoepfe({ aufgeben: folge })]);
  if (wahl === "hilfe") hilfeZeigen({ weg: "ipad" });
  if (wahl === "aufgeben" && await aufgebenSicher(folge) && mitten()) senden("aufgeben");
  geraetSchalten(wahl);
}

// ---------- Nachlese nach einer Partie mit dem iPad ----------

// Das iPad schickt die Partie einmal, sobald alles entschieden ist. Ab da braucht das Handy es nicht mehr.
function fertigAnnehmen(partie) {
  const mit = mitPunkten(partie);
  if (!mit) return;
  partieMerken(partie);
  if (stand?.phase !== "ende") return; // die Revanche läuft schon, dann steht sie auf der Startseite
  if (wortfrage) { wortfrage.abort(); ecke.schonGeklaert(stand.letzterZug?.woerter ?? []); }
  fertig = mit;
  zeichnen();
  if (nachleseWill) nachlesen();
}

async function nachlesen() {
  if (nachlese || wortfrage || stand?.phase !== "ende") return;
  if (!fertig) {
    if (!verbunden) return melden("Dafür braucht das Handy kurz das iPad.");
    // Noch steht das letzte Wort zur Debatte. Wer es anzweifeln dürfte, nimmt es hier an.
    const { sitz, zugNr, letzterZug: z } = stand;
    wortfrage = new AbortController();
    const ja = await ecke.wortAnnehmen({ offen: { wer: stand.offenVon ?? sitz, woerter: z.woerter }, spieler: stand.leute },
      { ich: stand.allein ? null : sitz, fern: true, abbruch: wortfrage.signal });
    wortfrage = null;
    if (!ja || stand?.phase !== "ende" || stand.zugNr !== zugNr) return;
    if (!fertig) { nachleseWill = senden("annehmen"); return; } // weiter geht es in fertigAnnehmen()
  }
  nachleseWill = false;
  nachlese = await ecke.nachleseOeffnen(fertig, { zu() { nachlese = null; } }) ?? null;
  if (stand?.phase !== "ende") nachleseAufraeumen();
}

function nachleseAufraeumen() {
  fertig = null;
  nachleseWill = false;
  wortfrage?.abort();
  if (stand?.phase === "nachschlagen") nachlese?.schliessen(); else nachlese?.revancheLaeuft(!stand.allein && stand.duBistDran);
}

// Das letzte Wort, solange es noch angezweifelt werden kann
const letztes = () => ({ offen: { wer: stand.offenVon, woerter: stand.letzterZug?.woerter }, spieler: stand.leute });

// Am Ende liegt der kleine Zettel dort, wo sonst die Steine sind.
function papierZeichnen() {
  if (antrieb) return;
  const { leute } = stand, da = stand.phase === "ende" && (stand.nachzulesen || Boolean(fertig));
  $("#steine").hidden = da;
  ecke.papierZeigen($("#spiel-papier"), da ? { namen: leute.map(p => p.name), punkte: leute.map(p => p.punkte), raus: leute.map(p => p.raus), aufgegeben: leute.findIndex(p => p.aufgegeben) } : null, nachlesen,
    fertig || stand.allein || stand.offenVon === null ? null : ecke.nochZu(letztes(), stand.sitz), !fertig && verbunden && stand.anzweifelbar ? ecke.wortFrage(letztes()) : null);
}

// Merkt sich, was schon einmal geklappt hat. Danach verschwindet die Erklärung dazu.
function ueben(vorher) {
  if (!vorher?.duBistDran) return;
  const legte = stand.imEntwurf.length > vorher.imEntwurf.length;
  const neu = { ...geuebt, stein: geuebt.stein || (legte && !vorher.marke), reihe: geuebt.reihe || (legte && Boolean(vorher.marke)) };
  if (vorher.zugNr !== stand.zugNr && geuebt.stein) neu.tipp = true;
  if (JSON.stringify(neu) !== JSON.stringify(geuebt)) schreiben("geuebt", geuebt = neu);
}

// Steine wählen und aufs Brett legen darf, wer dran ist, ohne iPad auch, wer in der Wartezeit etwas ausprobiert.
const darfSetzen = () => stand.phase === "legen" && (stand.duBistDran || Boolean(stand.probiert));

// Jede Spielnachricht trägt Zugnummer und eigene Kennung, damit das iPad Doppeltes verwirft.
function senden(typ, mehr = {}) {
  if (!verbunden || !stand) return false;
  return netz.senden({ typ, id: zufallsId(16), zugNr: stand.zugNr, ...mehr });
}

// Derselbe Zug wie eben? Nach „Rückgängig“ und einem neuen Wort ist es wieder dieselbe Nummer, aber ein anderer Zug.
const zugVon = s => `${s.zugNr}.${s.zurueckNr ?? 0}`;

// Für Knöpfe, die einen Zug beenden: bis zur Antwort gesperrt.
function sendenEinmal(typ, mehr) {
  if (wartet || !senden(typ, mehr)) return;
  wartet = true;
  clearTimeout(wartetEnde);
  wartetEnde = setTimeout(() => { freigeben(); zeichnen(); }, 2000);
  zeichnen();
}
function freigeben() { wartet = false; clearTimeout(wartetEnde); }

// ---------- Zeichnen ----------

function zeichnen() {
  if (ziehen) return; // Finger liegt auf einem Stein, nach dem Loslassen wird neu gezeichnet
  const sicht = ansicht === "blatt" ? "blatt" : ansicht === "verbinden" || (!verbunden && ansicht !== "spiel" && ansicht !== "ersetzt" && ansicht !== "name") ? "verbinden" : ansicht;
  for (const name of ["verbinden", "name", "wer", "warten", "ersetzt", "spiel", "blatt"]) $(`#bank-${name}`).hidden = name !== sicht;
  // Hell heißt: Du bist dran. Das sieht man auch aus dem Augenwinkel.
  $("#bank").classList.toggle("dran", sicht === "spiel" && verbunden && stand.duBistDran && !stand.verdeckt && stand.phase === "legen");

  const lange = !verbunden && Date.now() - getrenntSeit >= HINWEIS_NACH;
  const mitspieler = stand?.leute?.filter((_, i) => i !== stand.sitz) ?? [], da = mitspieler.filter(p => p.verbunden).map(p => p.name), fehlen = mitspieler.filter(p => !p.verbunden).map(p => p.name);
  // Für jede Person, die da ist, ein Otter. Dieselben zeigt das iPad.
  const otter = sicht === "blatt" ? typeof blattOtter === "function" ? blattOtter() : blattOtter : { verbinden: schlaefer(), name: namensfrage.otter ?? "winkt", wer: "winkt", warten: mitspielende((stand?.leute ?? []).flatMap((p, i) => i === stand.sitz || p.verbunden ? [i] : [])) }[sicht];
  $("#bank-see").hidden = !otter;
  $("#bank-menue").hidden = sicht !== "spiel";
  if (sicht !== "spiel") $("#bank-mitte").replaceChildren();
  if (otter) imWasser($("#see-otter"), otter);
  if (sicht === "verbinden") {
    $("#verbinden-titel").textContent = lange ? rat().titel : "Verbinde mit dem iPad …";
    $("#verbinden-hilfe").hidden = $("#verbinden-knoepfe").hidden = !lange;
    einsetzen($("#verbinden-hilfe"), ...lange ? hilfe() : []);
    // Ist das iPad schon zu, lässt sich die letzte Partie trotzdem nachlesen.
    const gemerkt = lange && !antrieb ? letztePartie() : null, letzte = gemerkt?.art ? null : gemerkt; // „Alle gleichzeitig“ passt mit zwanzig Namen nicht auf den Zettel
    ecke.papierZeigen($("#verbinden-papier"), letzte, () => ecke.nachleseOeffnen(letzte, { zurueck: "Fertig" }));
  }
  if (sicht === "warten" && stand) {
    $("#warten-titel").textContent = `Hallo ${stand.name}`;
    einsetzen($("#warten-leute"), ...stand.leute.map((p, i) => el("li", { klasse: i === stand.sitz || p.verbunden ? "" : "frei" }, p.name)), stand.leute.length < 2 ? el("li", { klasse: "frei" }, "frei") : null);
    $("#warten-text").textContent = fehlen.length ? `${aufzaehlen(fehlen)} ${fehlen.length > 1 ? "fehlen" : "fehlt"} noch.` : da.length ? "Startet die Partie auf dem iPad." : "Es fehlt noch ein Handy.";
  }
  if (sicht === "spiel" && stand) spielZeichnen(lange);
  plausch.warten(sicht === "spiel" ? aufWen() : null);
  pokeotter.zeigen(sicht === "spiel" && stand?.duBistDran ? stand.gepokt ?? [] : []);
  pokeUhrStellen();
}

// ---------- Poke-Otter ----------

// Ältere iPads kennen ihn nicht, dann fehlt `pokbar`.
const pokeRest = () => { const seit = verbunden && stand?.pokbar ? plausch.wartetSeit(aufWen()?.zug) : null; return seit === null ? null : seit + pokeotter.POKE_AB_MS - Date.now(); };
let pokeUhr = null;
function pokeUhrStellen() {
  clearTimeout(pokeUhr);
  const rest = pokeRest();
  if (rest > 0) pokeUhr = setTimeout(zeichnen, rest + 50);
}
// Steht beim Warten dort, wo am Anfang „Zug rückgängig“ war. null: noch nicht, oder er ruht sich aus
export function pokeKnopf(mehr = {}) {
  const rest = pokeRest();
  if (rest === null || rest > 0) return null;
  const k = knopf("poken", "Poke-Otter", { klasse: "doppelt poken", ...mehr });
  k.prepend(otterBild("stupst"));
  k.setAttribute("aria-label", "Poke-Otter schicken");
  return k;
}
async function poken() {
  const zug = zugVon(stand), name = stand.leute[stand.amZug].name;
  if (await fragen(`${name} den Poke-Otter schicken?`, "Er quengelt, bis er weggeklickt wird. Danach ruht er sich mindestens zwei Runden aus.", [["ja", "Los, Otter!", "haupt"], ["nein", "Lieber nicht"]]) !== "ja") return;
  if (!stand?.pokbar || zugVon(stand) !== zug) return melden("Zu spät, es ging schon weiter. Deinen Poke-Otter hast du noch.");
  if (senden("poken")) melden(`Der Poke-Otter ist unterwegs zu ${name}.`);
}
document.addEventListener("poke-weg", () => zeichnen());

// Auf wessen Zug dieses Gerät wartet, für den Otter. Beim Herumreichen, solange die Steine verdeckt liegen.
// Neben dem iPad ohne Verbindung weiß das Handy nicht, wer dran ist. Wer nur zuschaut, hat dort die Bänkchen der anderen, da säße er im Weg.
function aufWen() {
  if (!stand || !verbunden || stand.phase !== "legen" || stand.allein || stand.schautZu || stand.duBistDran && !stand.verdeckt || antrieb?.klasse === "offline") return null;
  return { zug: `${location.hash} ${zugVon(stand)} ${stand.amZug}`, name: stand.leute[stand.amZug].name };
}

// Was dazwischen nicht stimmt, soll man sehen und nicht lesen müssen: ein Bild mit der kaputten Stelle, darunter, was zu tun ist.
const RAT = {
  vermittler: { titel: "Dieses Handy ist offline", wo: "handy", pruefen: [["WLAN oder mobile Daten", "anschalten"]] },
  brettWeg: { titel: "Das iPad antwortet nicht", wo: "ipad", pruefen: [["iPad", "entsperren"], ["Wortotter", "dort öffnen"]] },
  // Dann geht auch der Umweg nicht, siehe tisch.js.
  keinWeg: { titel: "Kein Weg zum iPad", wo: "mitte", pruefen: [["Internet", "auf beiden prüfen"], ["Wortotter", "auf dem iPad neu öffnen"], ["VPN", "ausschalten"]], sonst: "Sonst hilft ein Hotspot vom Handy." }
};
const rat = () => RAT[grund] ?? RAT.keinWeg;
function hilfe() {
  const { wo, pruefen, sonst } = rat();
  return [ketteBild(wo), el("ul", { klasse: "pruefen" }, ...pruefen.map(([was, wie]) => el("li", {}, el("b", {}, was), wie))), sonst ? el("p", { klasse: "hinweis" }, sonst) : null];
}

export const knopf = (tun, text, { klasse = "", aus = false } = {}) =>
  el("button", { type: "button", "data-tun": tun, klasse, disabled: aus || !verbunden || wartet }, text, tastfeld());
export const luft = () => el("span", {});
// Steht dort, wo sonst „Tauschen“ und „Passen“ sind, nie unter „Legen“: Ein zweiter Tipp nähme sonst das Wort gleich wieder weg.
// zug: woran sich das Wort wiedererkennen lässt, siehe rueckfristStarten(). Ist die Zeit um, kommt null.
export function rueckgaengig(zug, woerter = [], mehr = {}) {
  const rest = rueckfrist?.zug === zug ? rueckRest() : -RUECK_LUFT_MS;
  if (rest <= -RUECK_LUFT_MS || rest > RUECK_MS) return null;
  const k = knopf("zuruecknehmen", "Zug rückgängig", { klasse: rest > 0 ? "doppelt" : "doppelt abgelaufen", ...mehr });
  k.dataset.rest = sekunden(rest);
  if (woerter.length) k.setAttribute("aria-label", `Zug rückgängig: ${aufzaehlen(woerter)} zurücknehmen`);
  rueckUhrStellen();
  return k;
}

// Die Uhr dazu läuft auf dem Gerät, das gelegt hat, und nur ab dem Legen. Nach dem Neuladen geht sie weiter, nicht von vorn.
let rueckfrist = lesen("rueckfrist"), rueckUhr = null; // { zug, seit }
export function rueckfristStarten(zug) { schreiben("rueckfrist", rueckfrist = { zug, seit: Date.now() }); }
const rueckRest = () => rueckfrist.seit + RUECK_MS - Date.now(), sekunden = ms => Math.max(0, Math.ceil(ms / 1000));
// Jede Sekunde ändert sich nur die Zahl. Neu gezeichnet wird erst, wenn der Knopf geht.
function rueckUhrStellen() {
  clearTimeout(rueckUhr);
  const rest = rueckRest();
  rueckUhr = setTimeout(() => {
    if (rueckRest() <= 0) return zeichnen();
    const knoepfe = document.querySelectorAll("[data-tun=zuruecknehmen]");
    for (const k of knoepfe) k.dataset.rest = sekunden(rueckRest());
    if (knoepfe.length) rueckUhrStellen();
  }, (rest > 0 ? rest - (sekunden(rest) - 1) * 1000 : rest + RUECK_LUFT_MS) + 5);
}
// Im eigenen Zug stehen hier immer dieselben drei am selben Platz. Ist der Beutel zu leer, wird „Tauschen“ nur blass.
export const zugKnoepfe = ({ liegt, zurueckholen, tauschen }) => [zurueckholen ? knopf("zurueckholen", "Zurückholen") : knopf("mischen", "Mischen"),
  knopf("tauschen", "Tauschen", { aus: liegt || !tauschen }), knopf("passen", "Passen", { aus: liegt })];
const uebenKnopf = () => el("button", { type: "button", "data-tun": "ueben" }, "Üben"); // geht auch ohne Verbindung

// "Jonas hat aufgegeben." oder null, wenn bis zum Schluss gespielt wurde
export function aufgegebenSatz(leute, ich = null) {
  const wer = leute.findIndex(p => p.aufgegeben);
  return wer < 0 ? null : wer === ich ? leute[wer].team?.length > 1 ? "Ihr habt aufgegeben." : "Du hast aufgegeben." : `${leute[wer].name} hat aufgegeben.`;
}

// Wer gewonnen hat, in wenigen Worten. leute: [{ name, punkte, raus, aufgegeben }], ich: die Person an diesem Gerät, sonst null
export function siegText(leute, { ich = null } = {}) {
  const vorn = sieger(leute), zuZweit = leute.length === 2;
  if (vorn.length > 1) return zuZweit || vorn.length === leute.length ? "Unentschieden" : `Unentschieden: ${aufzaehlen(vorn.map(i => leute[i].name))}`;
  return vorn[0] === ich ? "Gewonnen" : zuZweit && ich !== null ? "Gut gespielt" : `${leute[vorn[0]].name} gewinnt`;
}

// Der Otter dazu: Wer gewonnen hat, sieht ihn jubeln, wer nicht, klatschen, und teilen sich mehrere den Sieg, halten sie sich an der Pfote.
export function siegOtter(leute, ich = null) {
  const vorn = sieger(leute), gewonnen = ich === null || vorn.includes(ich);
  return otterBild(!gewonnen ? "klatscht" : vorn.length > 1 ? "paar" : "jubelt", "feiert");
}
export const aufgegebenSaetze = namen => namen.map(n => `${n} hat aufgegeben.`).join(" ");

// „CIS gilt nicht, die Steine sind zurück im Beutel.“ urteil: siehe vorigesUrteil() in partie.js
// knapp: Wo gleich noch der nächste Zug dahinter steht, reicht, dass es nicht gilt. Wohin die Steine gingen, stand schon nach dem Urteil da.
export function urteilSatz(urteil, { knapp = false } = {}) {
  if (!urteil) return "";
  const { gilt, woerter } = urteil, alle = aufzaehlen(woerter), eins = woerter.length === 1;
  if (gilt) return `${alle} ${eins ? "gilt" : "gelten"}.`;
  return `${eins ? alle : woerter.length ? `Eins der Wörter ${alle}` : "Dein Wort"} gilt nicht${knapp ? "" : ", die Steine sind zurück im Beutel"}.`;
}
export const zurueckSatz = (name, woerter) => `${name} hat ${aufzaehlen(woerter)} zurückgenommen.`;

// Ein Wort als Reihe kleiner Steine. Passt sich in der Größe an die Länge an.
export const wortBild = (w, klasse = "") => el("div", { klasse: `wort ${klasse}`, role: "img", "aria-label": w.wort, style: `--anzahl:${w.steine.length}` },
  ...w.steine.map(([buchstabe, wert], i) => {
    const s = steinBild(buchstabe, wert);
    s.style.rotate = `${schief(i + buchstabe.codePointAt(0), 1.6)}deg`;
    return s;
  }));

// Feste Zonen, damit nichts unter dem Finger verrutscht: oben die Lage, dann die Steine,
// darunter drei harmlose Knöpfe und ganz unten der eine, der den Zug beendet.
function spielZeichnen(lange) {
  if (antrieb) {
    const { mitte = [], lage, neben = [], haupt = null } = antrieb.ansicht({ auswahl, tisch: tischSteine() });
    einsetzen($("#bank-mitte"), ...mitte);
    einsetzen($("#spiel-lage"), ...lage);
    einsetzen($("#spiel-neben"), ...neben);
    einsetzen($("#spiel-haupt"), haupt);
    return reiheZeichnen();
  }
  papierZeichnen();
  const s = stand, z = s.letzterZug, wieHeisst = i => s.leute[i]?.name ?? "?", dran = wieHeisst(s.amZug), zuZweit = s.leute.length === 2;
  const legen = s.phase === "legen" && s.duBistDran, liegt = s.imEntwurf.length > 0;
  const lage = [];
  const titel = text => lage.push(el("h1", {}, text));
  const satz = (text, klasse = "") => lage.push(el("p", { klasse }, text));
  const zurueck = s.zuruecknehmbar ? rueckgaengig(zugVon(s), z?.woerter?.map(w => w.wort)) : null;
  let neben = [knopf("mischen", "Mischen"), ...zurueck && !legen ? [zurueck] : [pokeKnopf() ?? [luft(), luft()]].flat()], haupt = null;

  if (!verbunden && !(s.phase === "ende" && fertig)) {
    titel(lange ? rat().titel : "Verbinde neu …");
    if (lange) lage.push(el("div", { klasse: "netzhilfe" }, ...hilfe().filter(Boolean)));
    if (lange) haupt = el("button", { type: "button", klasse: "haupt", "data-tun": "neuScannen" }, "Neu scannen");
  } else if (s.raus && s.phase !== "ende") {
    titel("Du hast aufgegeben");
    satz("Die anderen spielen weiter.");
    neben = [uebenKnopf()];
  } else if (auswahl) {
    const n = auswahl.size;
    titel("Welche Steine tauschen?");
    satz(`Danach ist ${wieHeisst(s.danach)} dran.`);
    neben = [knopf("tauschen-nein", "Zurück"), knopf("tauschen-alle", n === s.steine.length ? "Keine" : "Alle"), luft()];
    haupt = knopf("tauschen-ja", n ? `${steineText(n)} tauschen` : "Tauschen", { klasse: "haupt", aus: !n });
  } else if (legen) {
    if (s.allein) titel(s.zugNr === 1 ? `${s.name} fängt an` : `${s.name} ist dran`);
    else titel(s.zugNr === 1 ? "Du fängst an" : "Du bist dran");
    if (s.ausgestiegen?.length) satz(aufgegebenSaetze(s.ausgestiegen.map(wieHeisst)));
    if (s.vorigesUrteil && !s.vorigesUrteil.gilt) satz(urteilSatz(s.vorigesUrteil));
    letzterZug();
    if (s.marke) { if (!geuebt.reihe) satz("Tippe deine Steine der Reihe nach an. Noch mal aufs Feld tippen dreht den Pfeil.", "hinweis"); }
    else if (!geuebt.stein) satz(s.inHand ? "Jetzt ein Feld auf dem iPad antippen." : "Tippe einen Stein an, dann ein Feld auf dem iPad.", "hinweis");
    else if (!geuebt.tipp && !liegt && !s.inHand) satz("Geht auch andersrum: erst das Feld, dann die Steine.", "hinweis");
    neben = zugKnoepfe({ liegt, zurueckholen: liegt || s.marke, tauschen: s.tauschenErlaubt });
    haupt = liegt && !s.entwurf.gueltig ? el("p", { klasse: "grund" }, s.entwurf.grund) : knopf("zugLegen", "Legen", { klasse: "haupt", aus: !liegt });
  } else if (s.phase === "legen") {
    titel(s.zugNr === 1 ? `${dran} fängt an` : `${dran} ist dran`);
    if (s.ausgestiegen?.length) satz(aufgegebenSaetze(s.ausgestiegen.map(wieHeisst)));
    if (s.zurueckgenommen) satz(zurueckSatz(wieHeisst(s.zurueckgenommen.wer), s.zurueckgenommen.woerter));
    else if (z?.ich && z.art === "abgelehnt") { abgelehnt(); }
    else if (z?.ich && z.geprueft) satz(gilt());
    else if (!zuZweit) letzterZug(); // auch wer noch nicht dran ist, darf anzweifeln
  } else if (s.phase === "nachschlagen") {
    const { woerter } = z;
    lage.push(otterBild("lupe", "prueft"));
    titel(`${woerter.length === 1 ? "Gilt" : "Gelten"} ${aufzaehlen(woerter.map(w => w.wort))}?`);
    const duZweifelst = s.zweifler === s.sitz;
    satz(`${duZweifelst && !s.allein ? "Du zweifelst" : `${wieHeisst(s.zweifler)} zweifelt`} ${s.offenVon === s.sitz ? "deinen Zug" : `den Zug von ${wieHeisst(s.offenVon)}`} an.`);
    lage.push(el("div", { klasse: "stapel" }, ...woerter.map(w => el("a", {
      klasse: "knopf", target: "_blank", rel: "noopener noreferrer",
      href: dudenAdresse(w.wort)
    }, `${w.wort} im Duden nachschlagen`))));
    satz(`${s.allein ? "Entscheide" : "Entscheidet"} dann auf dem iPad. Bei „${woerter.length === 1 ? "Gilt nicht" : "Eins gilt nicht"}“ wird der Zug zurückgenommen.`);
    if (duZweifelst) haupt = knopf("zweifelZurueckziehen", "Doch nicht anzweifeln");
  } else if (s.phase === "ende") {
    lage.push(siegOtter(s.leute, s.allein ? null : s.sitz));
    titel(siegText(s.leute, { ich: s.allein ? null : s.sitz }));
    if (s.anzweifelbar) { letzterZug(); if (!s.nachzulesen) haupt = knopf("anzweifeln", "Anzweifeln"); } // sonst fragt der Zettel
    else satz(aufgegebenSatz(s.leute, s.allein ? null : s.sitz) ?? (s.allein ? "Weiter geht es auf dem iPad." : "Die Revanche startet ihr auf dem iPad."));
    neben = [uebenKnopf(), zurueck].filter(Boolean);
  }

  function gilt() { return z.woerter.length === 1 ? `${z.woerter[0].wort} gilt` : "Alle Wörter gelten"; }
  function giltNicht() { return z.woerter.length === 1 ? `${z.woerter[0].wort} gilt nicht.` : "Eins der Wörter gilt nicht."; }

  function abgelehnt() { satz(giltNicht()); satz("Die gelegten Steine sind zurück im Beutel."); }

  // Das Wichtigste am letzten Zug ist das Wort, denn nur das lässt sich anzweifeln.
  function letzterZug() {
    if (!z || z.ich) return;
    if (z.art === "gepasst") satz(`${wieHeisst(z.wer)} hat gepasst`);
    if (z.art === "getauscht") satz(`${wieHeisst(z.wer)} hat ${steineText(z.anzahl)} getauscht`);
    if (z.art === "abgelehnt") return abgelehnt();
    if (z.art !== "gelegt") return;
    if (z.geprueft) return satz(gilt());
    if (!s.anzweifelbar) return; // angenommen, jetzt zählt nur noch das eigene Wort
    satz(`Von ${wieHeisst(z.wer)}`, "von");
    const [erstes, ...weitere] = z.woerter;
    lage.push(wortBild(erstes));
    if (weitere.length) lage.push(el("div", { klasse: "weitere" }, ...weitere.map(w => wortBild(w, "klein"))));
    if (s.phase === "ende") return;
    const zweifeln = knopf("anzweifeln", s.allein ? "Anzweifeln" : `${wessen(wieHeisst(z.wer))} Zug anzweifeln`);
    lage.push(zurueck ? el("div", { klasse: "nebeneinander" }, zweifeln, zurueck) : zweifeln); // allein: Unten stehen schon die Knöpfe der anderen Seite
  }

  einsetzen($("#spiel-lage"), ...lage);
  einsetzen($("#spiel-neben"), ...neben);
  einsetzen($("#spiel-haupt"), haupt);
  reiheZeichnen();
}

// ---------- Bänkchen und Tisch: je sieben feste Plätze ----------

// Ein gelegter Stein hinterlässt eine Lücke, nichts rückt nach. Kommt er zurück, liegt er wieder dort.
// Der Tisch über dem Bänkchen ist zum Ausprobieren, auch solange andere dran sind. Das iPad weiß davon nichts.
const LEER = Array(BAENKCHEN * 2).fill(null);
let plaetze = [...LEER];
let mulden = [];              // je Platz ein festes Element, der Stein liegt darin
let rutschen = null;          // Lage der Steine, bevor der Tisch abgeräumt wurde
let zurueckgelegt = false;    // gerade getauscht: Was geht, fällt in den Beutel statt aufs iPad
const heimat = new Map();     // Stein → Platz, auf dem er zuletzt lag
let bekannt = null;           // Steine, die hier schon offen lagen. null = Seite frisch geladen
let zuletztOffen = null;      // letzter Stand, bei dem die Steine zu sehen waren
const verdeckt = new Set();   // liegen schon da, aber mit der Rückseite nach oben
const unterwegs = new Set();  // gezogen, aber noch nicht angekommen
let ziehenAb = null, ziehenLauf = 0;
// Wer allein spielt oder das Handy herumreicht, hat mehrere Bänkchen darauf. Die anderen warten hier, bis sie wieder dran sind.
const leereBaenke = bekannt => Array.from({ length: PERSONEN_BIS }, () => ({ plaetze: [...LEER], bekannt: bekannt ? new Set() : null }));
let sitz = null, baenke = leereBaenke(false);

const tischSteine = () => plaetze.slice(BAENKCHEN).filter(nr => nr !== null);

// Alle Steine sofort vom Bildschirm, ohne jede Bewegung: Gleich schaut jemand anderes darauf.
function zudecken() {
  clearTimeout(ziehenAb);
  ziehenLauf++;
  verdeckt.clear();
  unterwegs.clear();
  auswahl = rutschen = ziehen = null;
  $("#steine").classList.remove("in-bewegung");
  for (const m of mulden) { m.classList.remove("ziel"); m.replaceChildren(); }
  for (const bild of document.querySelectorAll("#bank > .abbild")) bild.remove();
  beutelWeg();
  if ($("#joker").open) $("#joker").close();
}

const pause = ms => new Promise(ja => setTimeout(ja, ms));

// Zeigt das iPad jetzt das andere Bänkchen, dreht sich dieses um und auf der Rückseite liegen die anderen Steine.
function bankWechseln(vorher) {
  const alt = sitz;
  sitz = stand.sitz;
  if (alt === null || alt === sitz) return false;
  if (vorher && vorher.phase !== "lobby" && !antrieb && (stand.allein || vorher.allein)) wenden(sitz ? 1 : -1);
  abraeumen();
  baenke[alt] = { plaetze, bekannt };
  ({ plaetze, bekannt } = baenke[sitz]);
  if (bekannt) bekannt = new Set([...bekannt].filter(nr => stand.steine.some(s => s.stein === nr)));
  // Was noch verdeckt lag, gehört zum alten Bänkchen und ist beim nächsten Mal einfach offen.
  clearTimeout(ziehenAb);
  ziehenLauf++;
  verdeckt.clear();
  unterwegs.clear();
  auswahl = rutschen = null;
  beutelWeg();
  if ($("#joker").open) $("#joker").close();
  return true;
}

function wenden(richtung) {
  const steine = $("#steine"), r = steine.getBoundingClientRect();
  if (!ruhig() && !document.hidden && !ziehen && r.width) {
    const seite = grad => `perspective(900px) rotateY(${grad * richtung}deg)`;
    const alt = steine.cloneNode(true);
    alt.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;pointer-events:none`;
    alt.setAttribute("aria-hidden", "true");
    $("#bank").append(alt);
    alt.animate([{ transform: seite(0) }, { transform: seite(90) }], { duration: 190, easing: "ease-in", fill: "forwards" })
      .finished.then(() => alt.remove(), () => alt.remove());
    steine.style.pointerEvents = "none"; // in Bewegung stimmen die Orte zum Verschieben nicht
    const frei = () => { steine.style.pointerEvents = ""; };
    steine.animate([{ transform: seite(-90) }, { transform: seite(0) }], { duration: 260, delay: 190, easing: "cubic-bezier(.2, .8, .3, 1)", fill: "backwards" })
      .finished.then(frei, frei);
  }
  for (const m of mulden) m.replaceChildren(); // sonst sähe es aus, als höben die alten Steine ab
}

function plaetzeAbgleichen(vorher, gewendet) {
  const z = stand.letzterZug, da = stand.steine.map(s => s.stein);
  const zurueck = (stand.zurueckNr ?? 0) > (vorher?.zurueckNr ?? 0); // jemand hat das letzte Wort zurückgenommen, vielleicht das allererste
  const neuePartie = stand.frisch || stand.phase === "lobby" || (stand.zugNr === 1 && vorher && vorher.zugNr !== 1 && !zurueck);
  if (neuePartie) {
    plaetze = [...LEER];
    heimat.clear();
    verdeckt.clear();
    unterwegs.clear();
    bekannt = new Set();
    baenke = leereBaenke(true);
  } else if (!bekannt && Array.isArray(stand.ablage)) plaetze = LEER.map((_, i) => da.includes(stand.ablage[i]) && stand.ablage.indexOf(stand.ablage[i]) === i ? stand.ablage[i] : null);
  // Nach „Rückgängig“ fällt das schon Nachgezogene in den Beutel, die eigenen Steine liegen wieder in ihren Lücken.
  if (zurueck && !stand.zurueckgenommen && plaetze.some(nr => nr !== null && !da.includes(nr))) { zurueckgelegt = true; beutelKurz(); }
  plaetze.forEach((nr, i) => {
    if (nr === null || da.includes(nr)) return;
    heimat.set(nr, i);
    plaetze[i] = null;
    verdeckt.delete(nr);
    unterwegs.delete(nr);
  });
  // Der eigene Zug ist vorbei: Der Tisch wird frei, bevor neue Steine kommen.
  if (vorher?.duBistDran && !stand.duBistDran || stand.abraeumen) abraeumen();
  // Nach Tauschen oder "gilt nicht" sind manche Steine zurück im Beutel und beim nächsten Mal wieder neu.
  if ((zurueck || (z?.ich && ["getauscht", "abgelehnt"].includes(z.art))) && bekannt) {
    bekannt = new Set([...bekannt].filter(nr => da.includes(nr) || stand.imEntwurf.includes(nr)));
  }
  const gezogen = [];
  for (const nr of da) {
    if (plaetze.includes(nr)) continue;
    const platz = heimat.get(nr);
    plaetze[plaetze[platz] === null ? platz : plaetze.indexOf(null)] = nr;
    if (bekannt && !bekannt.has(nr)) gezogen.push(nr);
  }
  bekannt = new Set([...bekannt ?? [], ...da, ...stand.imEntwurf]);
  if (gezogen.length && stand.phase !== "ende") nachziehen(gezogen, z, gewendet && stand.zugNr > 1);
}

function abraeumen() {
  for (const [nr, platz] of heimat) if (platz >= BAENKCHEN) heimat.delete(nr);
  plaetze.forEach((nr, i) => {
    if (nr === null || i < BAENKCHEN) return;
    rutschen ??= lagen();
    plaetze[i] = null;
    plaetze[plaetze.indexOf(null)] = nr;
  });
}

// Neue Steine kommen sofort, auch wenn das iPad noch auslost oder wertet. Ein leeres Bänkchen sieht nach einem Fehler aus.
// Nur das Wenden und beim Tauschen das Abheben der alten Steine gehen vor.
function nachziehen(gezogen, z, gewendet) {
  if (ruhig() || document.hidden) return;
  gezogen.sort((a, b) => plaetze.indexOf(a) - plaetze.indexOf(b));
  for (const nr of gezogen) unterwegs.add(nr);
  clearTimeout(ziehenAb);
  const getauscht = z?.ich && z.art === "getauscht";
  if (!gewendet) beutelHolen();
  ziehenAb = setTimeout(aufdecken, gewendet ? 400 : getauscht ? 620 : 240);
}

// Wer nicht warten mag, tippt irgendwohin, dann liegt alles offen da.
let uebersprungen = new Set(); // Was der laufende Tipp aufgedeckt hat. Einen Stein, den man noch nicht sah, wählt er nicht auch noch.
function sofortAufdecken() {
  uebersprungen = new Set([...unterwegs, ...verdeckt]);
  if (!uebersprungen.size) return;
  clearTimeout(ziehenAb);
  ziehenLauf++;
  unterwegs.clear();
  beutelWeg();
  for (const nr of [...verdeckt]) umdrehen(nr);
  for (const m of mulden) for (const a of m.firstElementChild?.getAnimations() ?? []) if (!(a instanceof CSSTransition)) a.finish();
  zeichnen();
}

// Die Steine purzeln verdeckt aus dem Beutel und drehen sich einer nach dem anderen um. Der letzte zögert einen Augenblick.
async function aufdecken() {
  if (!unterwegs.size) return beutelWeg();
  const lauf = ++ziehenLauf, steine = [...unterwegs];
  beutelHolen();
  for (const nr of steine) {
    if (!unterwegs.delete(nr)) continue;
    verdeckt.add(nr);
    zeichnen();
    herausfallen(nr);
    await pause(75);
  }
  await pause(200);
  if (lauf === ziehenLauf) beutelWeg();
  await pause(160);
  for (const [i, nr] of steine.entries()) {
    if (lauf !== ziehenLauf) break; // ein neuer Griff in den Beutel deckt den Rest gleich mit auf
    if (!verdeckt.has(nr)) continue;
    if (i === steine.length - 1 && i > 0) {
      platzVon(nr)?.animate([{ transform: "none" }, { transform: "translateY(-7px) rotate(-2deg)", offset: 0.3 }, { transform: "translateY(-7px) rotate(2deg)", offset: 0.7 }, { transform: "none" }],
        { duration: 450, easing: "ease-in-out" });
      await pause(250);
    }
    umdrehen(nr);
    await pause(100);
  }
  if (lauf !== ziehenLauf) for (const nr of steine) umdrehen(nr);
}

// ---------- Der Beutel über dem Bänkchen ----------

const BEUTEL_BREIT = 170;
let beutel = null; // { bild, mund, fort } solange er zu sehen ist. fort: wohin er wieder verschwindet

function beutelHolen() {
  const r = $("#reihe").getBoundingClientRect();
  if (beutel || !r.width || ruhig() || document.hidden) return;
  const hoch = BEUTEL_BREIT * 130 / 120, bild = schuettbeutel();
  const mund = { x: r.left + r.width / 2, y: Math.max(hoch * 0.5, r.top - 130) };
  bild.style.cssText = `left:${mund.x - BEUTEL_BREIT / 2}px;top:${mund.y - hoch * 0.94}px;width:${BEUTEL_BREIT}px`;
  $("#bank").append(bild);
  // Steht der Beutel auf diesem Bildschirm, ist es derselbe: Er hebt dort ab und dreht sich um. Sonst kommt er von oben.
  const steht = hochnehmen();
  const dort = steht && `translate(${steht.left + steht.width / 2 - mund.x}px, ${steht.top + steht.height / 2 - mund.y + hoch * 0.44}px) rotate(-172deg) scale(${(steht.width / BEUTEL_BREIT).toFixed(3)})`;
  if (steht) bild.style.transformOrigin = "50% 50%";
  bild.animate([{ transform: dort ?? `translateY(${-mund.y - 40}px) rotate(-16deg)` }, { transform: "translateY(4px) rotate(5deg)", offset: 0.7 }, { transform: "none" }], { duration: 360, easing: "cubic-bezier(.2, .7, .3, 1)" });
  ton.rasseln(0.6, { wann: 0.12 }); // steht für alles, was gleich herausfällt und sich umdreht
  beutel = { bild, mund, fort: dort ?? `translateY(${-mund.y - 60}px) rotate(12deg)` };
}

function beutelWeg() {
  if (!beutel) return;
  const { bild, fort } = beutel, weg = () => { bild.remove(); if (!beutel) abstellen(); };
  beutel = null;
  bild.animate([{ transform: "none" }, { transform: fort }], { duration: 300, easing: "cubic-bezier(.5, 0, .9, .5)", fill: "forwards" }).finished.then(weg, weg);
}

// Nur, damit etwas hineinfallen kann
function beutelKurz() {
  clearTimeout(ziehenAb);
  ziehenLauf++;
  beutelHolen();
  ziehenAb = setTimeout(beutelWeg, 760);
}

const beutelRucken = () => beutel?.bild.firstChild.animate(
  [{ transform: "none" }, { transform: `translateY(5px) rotate(${schief(Math.random() * 99, 5)}deg) scale(1.02, .97)` }, { transform: "none" }], { duration: 150, easing: "ease-out" });

const wegZumMund = r => `translate(${beutel.mund.x - r.left - r.width / 2}px, ${beutel.mund.y - r.top - r.height / 2}px)`;

// Fällt aus der Öffnung, taumelt, setzt auf, wippt einmal nach.
function herausfallen(nr) {
  const platz = platzVon(nr);
  if (!platz) return;
  const von = beutel ? wegZumMund(platz.getBoundingClientRect()) : "translateY(-120px)", dreh = schief(nr, 170, 6);
  beutelRucken();
  platz.animate([
    { transform: `${von} rotate(${dreh}deg) scale(.55)`, opacity: 1, easing: "cubic-bezier(.45, 0, .9, .6)" },
    { transform: `rotate(${dreh * 0.04}deg)`, offset: 0.62, easing: "ease-out" },
    { transform: `translateY(-7px) rotate(${dreh * -0.03}deg)`, offset: 0.8, easing: "ease-in" },
    { transform: "none" }
  ], { duration: 430 });
  setTimeout(ticken, 265, 6);
}

const platzVon = nr => $(`#steine [data-stein="${nr}"]`);
const steinText = s => s.buchstabe === "_" ? "Joker" : `${s.buchstabe}, ${punkteText(s.punkte)}`;

// Dreht am vorhandenen Element, damit die Bewegung sichtbar ist. Das nächste Zeichnen findet nichts zu ändern.
function umdrehen(nr) {
  if (!verdeckt.delete(nr)) return;
  const platz = platzVon(nr), stein = stand.steine.find(s => s.stein === nr);
  if (!platz || !stein) return;
  platz.classList.remove("verdeckt");
  platz.setAttribute("aria-label", steinText(stein));
}

// Auf dem Bänkchen lehnen die Steine fast gerade, auf dem Tisch liegen sie, wie sie fallen.
function platzBild(nr, i) {
  const x = nr !== null && !unterwegs.has(nr) && stand.steine.find(s => s.stein === nr);
  if (!x) return null;
  const zu = verdeckt.has(nr), gewaehlt = auswahl ? auswahl.has(nr) : nr === stand.inHand;
  const joker = x.buchstabe === "_" && nr === stand.inHand ? stand.inHandBuchstabe : null;
  const bild = steinBild(joker ?? x.buchstabe, x.punkte, nr), nummer = stand.nummern?.indexOf(nr) ?? -1;
  if (nummer >= 0) bild.append(el("em", { klasse: "nummer" }, String(nummer + 1)));
  return el("button", {
    type: "button", klasse: ["platz", gewaehlt && "gewaehlt", zu && "verdeckt"].filter(Boolean).join(" "), "data-stein": nr, "aria-pressed": String(gewaehlt),
    style: `--schief:${schief(nr, i < BAENKCHEN ? 0.9 : 3.5, i)}deg`,
    "aria-label": zu ? "Verdeckter Stein" : steinText(x) + (stand.nummern ? `, Nummer ${stand.nummern.indexOf(nr) + 1}` : "")
  }, el("span", { klasse: "wendestein" }, el("span", { klasse: "stein rueckseite", style: `--m:${nr}` }), bild), tastfeld());
}

function reiheZeichnen() {
  plaetze.forEach((nr, i) => {
    const neu = platzBild(nr, i), alt = mulden[i].firstElementChild;
    if (alt === neu || alt?.isEqualNode(neu)) return;
    // Derselbe Stein, nur angehoben oder beschriftet: Das Element bleibt, damit die Bewegung weich ist.
    if (alt && neu && alt.dataset.stein === neu.dataset.stein) {
      for (const { name, value } of neu.attributes) if (alt.getAttribute(name) !== value) alt.setAttribute(name, value);
      if (!alt.firstElementChild.isEqualNode(neu.firstElementChild)) alt.firstElementChild.replaceWith(neu.firstElementChild);
      return;
    }
    // Verlässt ein Stein das Handy, hebt er ab. Landen wird er auf dem iPad.
    if (alt && !stand.steine.some(s => s.stein === Number(alt.dataset.stein))) abheben(alt, i);
    mulden[i].replaceChildren(...neu ? [neu] : []);
  });
  loseAbgleichen();
  $("#tisch").classList.toggle("benutzt", plaetze.some((nr, i) => nr !== null && i >= BAENKCHEN));
}

const lagen = () => new Map(mulden.flatMap(m => m.firstElementChild ? [[m.firstElementChild.dataset.stein, m.firstElementChild.getBoundingClientRect()]] : []));

// Lässt die Steine von ihrer alten Lage dorthin gleiten, wo sie jetzt liegen. bogen: weichen sich dabei aus.
function gleiten(vorher, { dauer = 260, bogen = 0 } = {}) {
  if (ruhig()) return;
  for (const [nr, jetzt] of lagen()) {
    const alt = vorher.get(nr);
    if (!alt) continue;
    const x = alt.left - jetzt.left, y = alt.top - jetzt.top;
    if (Math.abs(x) + Math.abs(y) < 1) continue;
    platzVon(nr).animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: `translate(${x / 2}px, ${y / 2 + (x > 0 ? -bogen : bogen)}px)` }, { transform: "translate(0, 0)" }],
      { duration: dauer, easing: "ease-in-out", composite: "add" });
  }
}

function abheben(platz, i) {
  if (ruhig()) return;
  const r = platz.getBoundingClientRect(), bild = platz.cloneNode(true);
  bild.className = "platz abbild";
  bild.style.cssText += `;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  $("#bank").append(bild);
  const fort = () => bild.remove();
  if (zurueckgelegt && beutel) {
    bild.animate([{ transform: "none" }, { transform: `${wegZumMund(r)} rotate(${schief(i, 120)}deg) scale(.5)`, opacity: 1, offset: 0.96 }, { transform: `${wegZumMund(r)} scale(.5)`, opacity: 0 }],
      { duration: 300, delay: 120 + i * 35, easing: "cubic-bezier(.3, 0, .7, 1)", fill: "both" }).finished.then(() => { beutelRucken(); fort(); }, fort);
    return;
  }
  bild.animate([{ transform: "none", opacity: 1 }, { transform: `translateY(-14px) scale(1.55) rotate(${schief(r.left, 9)}deg)`, opacity: 0 }], { duration: 200, easing: "ease-in", fill: "both" }).finished.then(fort, fort);
}

// ---------- Kippen und Schütteln ----------

// Wie auf dem Brett, nur dass die Steine in der Rille allein nach links und rechts können. Siehe physik.js.
// Glattes Holz in der Rille rutscht leichter als auf Pappe: ab ungefähr 13 bis 20 Grad.
const LUFT = 0.05; // so weit zu jeder Seite, in Steinbreiten
const lose = new Map();
const rille = steinwelt({ steine: lose, weit: LUFT, kante: 0.94, nachbarn: i => (i + 1) % BAENKCHEN ? [[i + 1, "x"]] : [] });
const loslegen = physikAntrieb(rille, () => {
  for (const [i, s] of lose) mulden[i].style.setProperty("--rutsch", `${(s.x * 100).toFixed(1)}%`);
});

// Welche Plätze gerade belegt sind. Wer neu kommt, liegt in der Mitte.
function loseAbgleichen() {
  mulden.forEach((m, i) => {
    const nr = m.firstElementChild?.dataset.stein;
    if (lose.get(i)?.nr === nr) return;
    lose.delete(i);
    m.style.removeProperty("--rutsch");
    if (nr) lose.set(i, { ...neuerStein(0.29 + schief(Number(nr), 0.06, 5)), nr });
  });
}

const darfRutschen = () => rutschenAn && stand?.locker && !ruhig() && !ziehen && ansicht === "spiel";

// Quer zur Rille passiert nichts, dort lehnen die Steine. Was sie hineindrückt, hält sie fest.
function rutschenLassen({ x, y, z }) {
  if (darfRutschen() && rille.ziehen({ x, y: 0, z: Math.hypot(y, z) })) loslegen();
}

// Ein kräftiger Ruck: Ein paar Steine hüpfen und setzen einzeln wieder auf.
function schuetteln(staerke) {
  if (!darfRutschen()) return;
  let gehuepft = false;
  for (const [i] of lose) {
    if (Math.random() > 0.35 + 0.5 * staerke) continue;
    const hoch = (1.5 + Math.random() * 5) * staerke, dauer = 60 + 22 * Math.sqrt(hoch) * 2;
    mulden[i].firstElementChild.animate(
      [{ transform: "none", easing: "cubic-bezier(.2, .6, .5, 1)" }, { transform: `translateY(-${hoch}px) rotate(${(Math.random() - 0.5) * 5 * staerke}deg)`, easing: "cubic-bezier(.5, 0, .8, .4)" }, { transform: "none" }],
      { duration: dauer, composite: "add" });
    gehuepft = true;
  }
  if (gehuepft) ticken(10);
}

// ---------- Steine antippen und verschieben ----------

function steinTippen(nr) {
  const stein = stand?.steine.find(s => s.stein === nr);
  if (!stein || !verbunden) return;
  if (uebersprungen.has(nr)) return ton.klack(0.4, { wann: 0.24 });
  if (stand.tippSchiebt) return hochschieben(nr);
  if (auswahl) {
    if (!auswahl.delete(nr)) auswahl.add(nr);
    ticken();
    return zeichnen();
  }
  if (!darfSetzen()) return;
  ticken();
  if (stand.inHand === nr) senden("steinWaehlen", { stein: null });
  else if (stein.buchstabe === "_") jokerFragen(nr);
  else senden("steinWaehlen", { stein: nr });
}

// Neben dem iPad ohne Verbindung: Ein Tipp schiebt den Stein auf den Tisch und zurück, das ist schneller als Ziehen.
function hochschieben(nr) {
  const von = plaetze.indexOf(nr), unten = von < BAENKCHEN, frei = plaetze.findIndex((x, i) => x === null && (i >= BAENKCHEN) === unten);
  if (frei < 0) return;
  const vorher = lagen();
  ticken();
  ton.klack(0.45, { wann: 0.12, ort: (frei % BAENKCHEN - 3) / 3 });
  neuOrdnen(umlegen(plaetze, von, frei));
  zeichnen();
  gleiten(vorher, { dauer: 160 });
}

let jokerAb = 0;
let jokerZiel = null; // das Feld, wenn der Joker schon dorthin gezogen wurde
function jokerFragen(nr, ziel = null) {
  jokerZiel = ziel;
  $("#joker").dataset.stein = nr;
  $("#joker").showModal();
  jokerAb = performance.now() + 300;
}

function neuOrdnen(neu) {
  plaetze = neu;
  senden("sortieren", { steine: neu.filter(nr => nr !== null) });
}

// Beim Mischen gleiten die Steine sichtbar aneinander vorbei. Was auf dem Tisch liegt, bleibt dort:
// So lässt sich "UNG" beiseitelegen und der Rest mischen. Erst wenn fast alles dort liegt, kommt alles zurück.
function durchmischen() {
  for (const nr of [...verdeckt]) umdrehen(nr);
  const vorher = lagen();
  if (plaetze.filter((nr, i) => nr !== null && i < BAENKCHEN).length < 2) abraeumen();
  rutschen = null;
  const neu = mischen(plaetze.filter((nr, i) => nr !== null && i < BAENKCHEN));
  neuOrdnen(plaetze.map((nr, i) => nr === null || i >= BAENKCHEN ? nr : neu.shift()));
  zeichnen();
  ton.rasseln(0.4);
  gleiten(vorher, { bogen: 16 });
}

function reiheAnschliessen() {
  const steine = $("#steine");
  for (const reihe of ["#reihe", "#tisch"]) for (let i = 0; i < BAENKCHEN; i++) {
    const m = el("span", { klasse: "mulde" });
    mulden.push(m);
    $(reihe).append(m);
  }
  const mitte = m => { const r = m.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };

  // Liegt der Tisch gleich unter dem Brett, wäre sonst der Finger noch auf dem Tisch und der Stein schon auf dem Brett.
  // Zum Tisch hin schwebt er deshalb immer weniger hoch, so ist auch die unterste Reihe noch zu treffen.
  const tischkante = () => {
    const r = $("#tisch").getBoundingClientRect();
    return antrieb?.brett && r.width && [15, 40, 60].some(weg => antrieb.brett.feldAn(r.left + r.width / 2, r.top - weg)) ? r.top : Infinity;
  };
  // Hat der Tisch sonst keinen Platz, klappt er über dem Text auf, solange ein Stein unterwegs ist.
  // Brett und Bänkchen bleiben dabei, wo sie sind.
  const aufklappen = () => {
    if ($("#tisch").offsetParent) return;
    $("#bank-spiel").classList.add("tisch-auf");
    ziehen.orte = mulden.map(mitte);
  };
  const hoeherUeber = y => UEBER_DEM_FINGER * Math.max(0, Math.min(1, (ziehen.kante - y) / 60));

  steine.addEventListener("pointerdown", e => {
    const platz = e.target.closest(".platz");
    if (!platz || ziehen || e.button > 0) return;
    const von = mulden.indexOf(platz.parentElement);
    ziehen = { platz, von, nach: von, ziel: null, zeiger: e.pointerId, x: e.clientX, y: e.clientY, orte: mulden.map(mitte), kante: tischkante(), laeuft: false, letztesX: e.clientX, ruhe: null };
    try { steine.setPointerCapture(e.pointerId); } catch { /* Zeiger schon wieder weg */ }
  });
  steine.addEventListener("pointermove", e => {
    if (!ziehen || e.pointerId !== ziehen.zeiger) return;
    const { platz, von } = ziehen, dx = e.clientX - ziehen.x;
    let dy = e.clientY - ziehen.y;
    if (!ziehen.laeuft) {
      if (Math.hypot(dx, dy) < ZIEHEN_AB || !verbunden) return;
      ziehen.laeuft = true;
      aufklappen();
      ticken();
      steine.classList.add("in-bewegung");
      platz.classList.add("gezogen");
    }
    const { orte } = ziehen;
    if (antrieb?.brett && darfSetzen() && !auswahl && !verdeckt.has(Number(platz.dataset.stein))) {
      const hoeher = e.pointerType === "mouse" ? 0 : hoeherUeber(e.clientY), feld = antrieb.brett.feldAn(e.clientX, e.clientY - hoeher);
      ziehen.ziel = antrieb.brett.zielZeigen(feld);
      if (feld) {
        platz.style.transform = antrieb.brett.ueberFeld(ziehen.ziel, { x: e.clientX, y: e.clientY - hoeher }, orte[von], platz.offsetWidth);
        ziehen.nach = von;
        for (const m of mulden) { m.classList.remove("ziel"); if (m.firstElementChild && m.firstElementChild !== platz) m.firstElementChild.style.transform = ""; }
        return;
      }
    }
    const unten = orte[0].y, oben = orte[BAENKCHEN].y;
    dy = Math.max(oben - 30, Math.min(unten + 30, orte[von].y + dy)) - orte[von].y;
    platz.style.transform = `translate(${dx}px, ${dy}px)`;
    // Lose zwischen den Fingern: Der Stein hängt der Bewegung etwas nach.
    platz.style.setProperty("--schwung", `${Math.max(-13, Math.min(13, (e.clientX - ziehen.letztesX) * 1.4)).toFixed(1)}deg`);
    ziehen.letztesX = e.clientX;
    clearTimeout(ziehen.ruhe);
    ziehen.ruhe = setTimeout(() => platz.style.removeProperty("--schwung"), 60);
    const spalte = orte.slice(0, BAENKCHEN).reduce((nah, o, i) => Math.abs(o.x - orte[von].x - dx) < Math.abs(orte[nah].x - orte[von].x - dx) ? i : nah, 0);
    const aufTisch = oben < unten && orte[von].y + dy < (oben + unten) / 2;
    const nach = spalte + (aufTisch ? BAENKCHEN : 0);
    if (nach !== ziehen.nach) ticken(4);
    ziehen.nach = nach;
    // Die anderen Steine zeigen schon, wohin sie ausweichen würden.
    const neu = umlegen(plaetze, von, ziehen.nach);
    mulden.forEach((m, i) => {
      m.classList.toggle("ziel", i === ziehen.nach);
      if (i === von || !m.firstElementChild) return;
      const hin = orte[neu.indexOf(plaetze[i])];
      m.firstElementChild.style.transform = hin && hin !== orte[i] ? `translate(${hin.x - orte[i].x}px, ${hin.y - orte[i].y}px)` : "";
    });
  });
  const loslassen = e => {
    if (!ziehen || e.pointerId !== ziehen.zeiger) return;
    const { platz, von, nach, ziel, laeuft } = ziehen, nr = Number(platz.dataset.stein), vorher = lagen();
    clearTimeout(ziehen.ruhe);
    ziehen = null;
    platz.style.removeProperty("--schwung");
    steine.classList.remove("in-bewegung");
    $("#bank-spiel").classList.remove("tisch-auf");
    platz.classList.remove("gezogen");
    for (const m of mulden) { m.classList.remove("ziel"); if (m.firstElementChild) m.firstElementChild.style.transform = ""; }
    antrieb?.brett?.zielZeigen(null);
    if (laeuft && ziel && e.type === "pointerup" && plaetze[von] === nr) {
      if (stand.steine.find(s => s.stein === nr)?.buchstabe === "_") jokerFragen(nr, ziel); else antrieb.brett.legen(nr, ziel);
      return zeichnen();
    }
    // Zwischenzeitlich kann ein neuer Stand gekommen sein, dann bleibt alles, wie es ist.
    const umgelegt = laeuft && e.type === "pointerup" && nach !== von && plaetze[von] === nr;
    if (umgelegt) neuOrdnen(umlegen(plaetze, von, nach));
    if (laeuft) { ton.klack(0.45, { wann: 0.1, ort: (nach % BAENKCHEN - 3) / 3 }); ticken(10); }
    if (!laeuft && e.type === "pointerup") steinTippen(nr);
    zeichnen();
    if (laeuft) { gleiten(vorher, { dauer: 140 }); if (umgelegt) wippen(nach); }
  };
  // Setzt ein Stein auf, wippen die daneben kurz mit.
  const wippen = platz => {
    if (ruhig() || platz >= BAENKCHEN) return;
    for (const seite of [-1, 1]) mulden[platz + seite < BAENKCHEN ? platz + seite : -1]?.firstElementChild?.firstElementChild.animate(
      [{ translate: "0 0" }, { translate: `${seite * 1.5}px -2px` }, { translate: "0 0" }], { duration: 180, delay: 90, easing: "ease-out" });
  };
  steine.addEventListener("pointerup", loslassen);
  steine.addEventListener("pointercancel", loslassen);
  // Ging das Loslassen verloren, etwa weil sich etwas über die App gelegt hat, bliebe sonst die ganze Seite stehen.
  document.addEventListener("pointerdown", e => { if (ziehen && e.isPrimary) loslassen({ type: "pointercancel", pointerId: ziehen.zeiger }); }, true);
  // Tastatur und Bedienhilfen lösen einen Klick ohne Zeiger aus.
  steine.addEventListener("click", e => {
    const platz = e.target.closest(".platz");
    if (platz && e.detail === 0) steinTippen(Number(platz.dataset.stein));
  });
}

// ---------- Bedienung ----------

function anschliessen() {
  reiheAnschliessen();
  beiTippWeiter(sofortAufdecken);
  $("#bank-zurueck").onclick = zumStart;
  $("#bank-menue").onclick = () => (antrieb?.menue ?? menueZeigen)();
  $("#warten-ueben").onclick = () => { location.hash = "#ueben"; };
  neigung.lauschen({ ab: SCHUETTELN_AB, ziehen: rutschenLassen, stoss: schuetteln });
  // Wer die Bewegung früher erlaubt hat, dessen Handy verbindet sich von allein und kommt nie an „Mitspielen“ vorbei.
  $("#bank-spiel").addEventListener("click", () => { if (stand?.locker) neigung.wiederErlauben(); });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !verbunden) { getrenntSeit = Date.now(); hinweisPlanen(); zeichnen(); }
  });

  for (const zone of ["#bank-mitte", "#spiel-lage", "#spiel-baenke", "#spiel-papier", "#spiel-neben", "#spiel-haupt", "#bank-blatt"]) beiTun($(zone), async tun => {
    if (antrieb?.tun(tun)) return;
    if (tun === "neuScannen") { location.hash = "#einladung"; return; }
    if (tun === "start") return zumStart();
    if (tun === "ueben") { location.hash = "#ueben"; return; }
    if (tun === "mischen") return durchmischen();
    if (tun === "poken") return poken();
    if (tun === "tauschen") {
      if (stand.inHand || stand.marke) senden("zurueckholen");
      for (const nr of [...verdeckt]) umdrehen(nr);
      auswahl = new Set();
      return zeichnen();
    }
    if (tun === "tauschen-nein") { auswahl = null; return zeichnen(); }
    if (tun === "tauschen-alle") {
      auswahl = new Set(auswahl.size === stand.steine.length ? [] : stand.steine.map(s => s.stein));
      return zeichnen();
    }
    if (tun === "tauschen-ja") {
      const steine = [...auswahl];
      auswahl = null;
      return sendenEinmal("tauschen", { steine });
    }
    const zug = zugVon(stand), { strafe, letzterZug: z, offenVon } = stand;
    if (tun === "passen") {
      const text = stand.passenBeendet ? `Dann ${stand.allein ? "haben beide Seiten" : stand.leute.length === 2 ? "habt ihr beide" : "habt ihr alle"} zweimal gepasst und die Partie ist zu Ende.` : `Danach ist ${stand.leute[stand.danach].name} dran.`;
      const wahl = await fragen("Passen?", text, [["ja", "Passen", "haupt"], ["nein", "Abbrechen"]]);
      if (wahl === "ja" && stand && zugVon(stand) === zug) { auswahl = null; sendenEinmal("passen"); }
      return;
    }
    if (tun === "anzweifeln" && strafe) {
      const woerter = z.woerter.map(w => w.wort), eins = woerter.length === 1;
      const wahl = await fragen(eins ? `${woerter[0]} anzweifeln?` : "Wörter anzweifeln?",
        eins ? `Dann schlagt ihr zusammen nach. Gilt es doch, verlierst du ${strafe} Punkte.` : `${aufzaehlen(woerter)}. Dann schlagt ihr zusammen nach. Gelten alle, verlierst du ${strafe} Punkte.`,
        [["ja", "Anzweifeln", "haupt"], ["nein", "Abbrechen"]]);
      if (wahl !== "ja") return;
      // Zu dritt legt vielleicht schon jemand weiter, während hier noch die Frage steht.
      if (!stand || zugVon(stand) !== zug || !stand.anzweifelbar || stand.offenVon !== offenVon) return melden("Zu spät, es ging schon weiter.");
    }
    if (tun === "anzweifeln") return sendenEinmal(tun, { gegen: offenVon });
    sendenEinmal(tun); // zugLegen, annehmen, zuruecknehmen, zurueckholen, zweifelZurueckziehen
  });

  $("#joker-buchstaben").append(...JOKER_BUCHSTABEN.map(b => el("button", { type: "button", "data-tun": b }, b)));
  beiTun($("#joker-buchstaben"), buchstabe => {
    $("#joker").close();
    const nr = Number($("#joker").dataset.stein);
    if (jokerZiel) antrieb.brett.legen(nr, jokerZiel, buchstabe); else senden("steinWaehlen", { stein: nr, buchstabe });
  });
  // Die Auswahl geht beim Loslassen auf. Der Klick desselben Tipps darf nicht schon einen Knopf darin treffen.
  $("#joker").addEventListener("click", e => { if (e.detail && performance.now() < jokerAb) { e.stopPropagation(); e.preventDefault(); } }, true);
  $("#joker-abbrechen").onclick = () => $("#joker").close();

  $("#bank-name").addEventListener("submit", e => {
    e.preventDefault();
    const name = $("#name-feld").value.trim();
    if (!name) return;
    schreiben("name", name);
    if (namensfrage.locker) neigung.vonAlleinFragen(); // nur hier steht sicher ein Fingertipp dahinter
    if (!netz.senden({ typ: "beitreten", geraet: geraet(), name })) melden("Gerade keine Verbindung. Tippe gleich noch mal.");
    $("#name-feld").blur();
  });
  beiTun($("#wer-namen"), name => {
    netz.senden({ typ: "platzWaehlen", geraet: geraet(), name });
    $("#wer-text").textContent = antrieb ? "" : "Jetzt auf dem iPad erlauben.";
  });
  $("#verbinden-nochmal").onclick = () => { getrenntSeit = Date.now(); netz.sofort(); };
  $("#ersetzt-hier").onclick = () => { ansicht = "verbinden"; getrenntSeit = Date.now(); verbinden(); };
  $("#verbinden-scannen").onclick = () => { location.hash = "#einladung"; };
}
