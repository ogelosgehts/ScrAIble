// Partien ohne iPad. Das Handy hält den Stand selbst und zeigt Brett und Bänkchen zusammen. Drei Wege, ein Spiel:
//   reihum: ein Handy, das ihr herumreicht, zwei bis sechs Personen
//   code:   zwei Handys, nach jedem Zug scannt das andere einen QR-Code
//   netz:   zwei bis sechs Handys übers Internet, siehe post.js und briefkasten.js
// Bänkchen, Ziehen und Tauschen kommen aus baenkchen.js. Regeln und Ablauf bleiben in partie.js.

import { JOKER_BUCHSTABEN, BAENKCHEN, PERSONEN_BIS, steinInfo, feldPos, pruefeEntwurf, istJoker, kurzeNamen, STRAFE_ANZWEIFELN } from "./regeln.js";
import { neuerStand, ausfuehren, fuerSmartphone, steineImEndspiel, neueKennung, pruefeStand, saubererName, naechste, dabei, darfZweifeln, zweiflerVon, darfZuruecknehmen, zurueckgenommen, vorigesUrteil, wieOftZurueck, wortKennung, ausgezaehlt, geradeAusgestiegen, geschenkFeld, geschenkGefunden, geschenkNaehe } from "./partie.js";
import { ausprobieren, ohneEntwurf, entwurfVon, auslegen } from "./entwurf.js";
import { $, el, istKlein, mitMaus, TIPPE, PFEIL_DREHEN, GERAET, lesen, schreiben, melden, fragen, punkteText, steineText, aufzaehlen, wessen, dudenAdresse, otterBild, imWasser, ticken, zumStart, beendenKnoepfe, aufgebenSicher, aufgebenFolge, revancheFragen, revancheFrageZu, beiTippWeiter, ruhig, linkTeilen, istIOS, istApp, auszaehlenSicher } from "./hilfen.js";
import { zufallsId } from "./verbindung.js";
import { bankMit, knopf, luft, zugKnoepfe, rueckgaengig, rueckfristStarten, urteilSatz, zurueckSatz, siegText, aufgegebenSatz, wortBild, geraetSchalter, geraetSchalten, siegOtter, aufgegebenSaetze, pokeKnopf } from "./baenkchen.js";
import { kleinesBrett } from "./kleinbrett.js";
import { zugAbschicken, zugAnnehmen } from "./packen.js";
import { qrBild } from "./qrbild.js";
import { scannen } from "./scanner.js";
import { verstehen } from "./start.js";
import { partieLesen, partieSichern, netzPartien, netzLesen, netzSichern, netzEntfernen, zuletztMerken, aufheben as partieAufheben, letztePartie, mitPunkten } from "./wege.js";
import { mitspielende, schlaefer } from "./garderobe.js";
import * as ecke from "./ecke.js";
import * as post from "./post.js";
import * as briefkasten from "./briefkasten.js";
import * as ton from "./ton.js";
import * as buehne from "./buehne.js";
import * as beutel from "./beutel.js";
import { zettelZeigen, mitschreiben, nameBauen } from "./punkteblatt.js";
import { hilfeZeigen } from "./spielhilfe.js";
import { baenkeZeigen } from "./zuschauer.js";
import { ART as GLEICHZEITIG, RUNDEN, istRunde, alsPartie } from "./runde.js";
import { rundenspiel, rundenElemente } from "./rundenbild.js";
import { inTeams, teamVon, ohneTeam, vorschlaege, vorschlagPasst } from "./teams.js";
import { teamwahl, teamListe, ratzeile } from "./teamseiten.js";
import { nebenraum } from "./nebenraum.js";
import * as tribuene from "./tribuene.js";
import * as zurufe from "./zurufe.js";

let weg, bank, brett;
let stand = null;         // was dieses Handy gerade zeigt, samt eigenem Entwurf
let ich = null;           // Index der Person an diesem Handy. reihum: null. netz: null, solange es nur zuschaut, siehe schautZu()
let zu = false;           // reihum: Die Steine liegen verdeckt, bis die richtige Person tippt
let gerade = false;       // reihum: Eben wurde gezogen, jetzt das Handy weitergeben
let frisch = false;       // Partie hat gerade angefangen, alle Steine kommen aus dem Beutel
let letzteAblage = { feld: null, zeit: 0 };
let notiz = null;         // Welche Steine vom eigenen Entwurf zurückkamen, weil dort jetzt ein Wort liegt. Steht da, bis man weiterlegt
let ablage = null;        // wo die eigenen Steine auf Bänkchen und Tisch liegen, damit es das Neuladen übersteht. Nicht reihum, da liegen mehrere Bänkchen

// Bewegung auf dem Brett, siehe bewegen()
let gemalt = null;        // was hier zuletzt wirklich zu sehen war: { zugNr, liegt: Feld → { stein, buchstabe }, entwurf: dasselbe, geprueft }
let gesehen = null;       // Kennung des letzten Worts, das hier schon gelandet ist
let auftritt = null;      // solange ein Wort landet und gezählt wird, steht oben noch der alte Punktestand: { wer, punkte }
let verpasst = false;     // Der Stand hat sich geändert, während niemand hinsah.
let weitergereicht = false; // reihum: Das Gerät ging eben an die nächste Person. Für sie landet das Wort nach dem Aufdecken noch einmal.

// Nur für code
let code = null;          // { kennung, nr, zeigen: Text des letzten eigenen Codes oder null, urteil }
let brettStattCode = false, codeBild = { text: null, bild: null };
// Nur für netz. Bei „Alle gleichzeitig“ steckt in stand.runde der Stand aus runde.js, siehe alsPartie() dort und rundenbild.js.
let netz = null;          // { raum, schluessel, ich, name, person, geraet, zuschauer, offen, leiht, tribuene, fach, offenUm, zeit }, siehe wege.js. Den eigenen Platz findet der Name: Steigt jemand aus, rücken in der Revanche alle auf.
let vergleich = null;     // beim Miträtseln: wie das Wort gegen das eigene war { zugNr, text }, siehe vergleichen()
let gestrichen = 0;       // so viele Wörter gingen zurück, bevor sie abgeschickt waren. Davon weiß der Stand nichts, nur das Bänkchen
let leitung = null, imNetz = false, gesendet = null, wartend = null;

const name = i => stand.spieler[i].name;
// Wer den Link erst öffnet, wenn die Partie schon läuft, gehört nicht dazu und darf nichts tun außer zusehen.
const schautZu = () => weg === "netz" && ich === null;
// Die Steine der anderen sieht nur, wer selbst nichts mehr davon hat: beim Zuschauen und nach dem Aufgeben übers Internet.
const darfSpicken = () => weg === "netz" && (schautZu() || binRaus());
// Beim Miträtseln liegen hier die Steine von jemand anderem, nur zum Ausprobieren. Liefert den Platz oder null. Gemerkt wird der Name.
const geliehen = () => { const i = netz?.leiht && stand?.phase === "legen" && darfSpicken() ? stand.spieler.findIndex(p => p.name === netz.leiht && !p.raus) : -1; return i < 0 ? null : i; };
const platzHier = () => geliehen() ?? ich; // wem der Entwurf auf diesem Gerät gehört
const wer = () => platzHier() ?? (stand.phase === "ende" && stand.offen ? naechste(stand, stand.offen.wer) : stand.amZug);
// In Teams teilen sich mehrere Handys einen Platz. Dann heißt es „ihr“.
const imTeam = () => weg === "netz" && ich !== null && Boolean(stand.spieler[ich].team);
const mitAnderen = () => imTeam() && stand.spieler[ich].team.length > 1;
const ihr = (du, ihr) => mitAnderen() ? ihr : du;
const zuZweit = () => stand.spieler.length === 2;
const andere = () => 1 - ich; // nur für code, da gibt es genau zwei
const binRaus = () => ich !== null && Boolean(stand.spieler[ich].raus);
const binDran = () => stand.phase === "legen" && stand.amZug === wer() && !zu && !codeOffen() && !schautZu() && geliehen() === null;
const codeOffen = () => weg === "code" && Boolean(code.zeigen);
// Jemand anderes ist dran, und das eigene Bänkchen liegt offen: Dann darf man schon etwas ausprobieren. Davon erfährt niemand.
const probiert = () => geliehen() !== null || ich !== null && stand.phase === "legen" && stand.amZug !== ich && !binRaus() && (!codeOffen() || brettStattCode);
const darfSetzen = () => binDran() || probiert();

// ---------- Start ----------

// aufgeben: Jemand wollte die Partie auf der Startseite entfernen und den anderen Bescheid geben.
// raum: welche der Partien übers Internet
// art: Spielart einer neuen Partie übers Internet: null, "gleichzeitig" oder "teams"
export async function handpartieStarten(derWeg, { inhalt = null, neu = false, aufgeben = false, raum = null, art = null } = {}) {
  weg = derWeg;
  if (location.hash !== `#${weg}` && !raum) history.replaceState(null, "", `#${weg}`); // der Schlüssel aus der Einladung bleibt nicht in der Adresse stehen
  if (!$("link[href='hand.css']")) document.head.append(el("link", { rel: "stylesheet", href: "hand.css" }));
  brett = kleinesBrett({ tippen: feldTippen });
  bank = bankMit({ klasse: "hand", empfangen, ansicht, tun, menue: menueZeigen, brett: { feldAn: brett.feldAn, ueberFeld: brett.ueberFeld, zielZeigen, legen: steinLegen } });
  brett.flaeche.append(el("div", { id: "buehne" }));
  $("#spiel-lage").after($("#beutel")); // derselbe wie neben dem Brett auf dem iPad, hier steht er bei den eigenen Steinen
  beiTippWeiter(buehne.ueberspringen);
  $("#spiel-brett").replaceChildren(brett.bild);
  $("#spiel-baenke").after(...rundenElemente());
  $("#spiel-baenke").before(zurufe.leisteBauen());
  window.addEventListener("keydown", tasteDruecken);
  GROSS.addEventListener("change", zeigen); // gedreht: Dann ist womöglich Platz für das Brett
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && verpasst) return weg === "netz" ? netzZeigen() : zeigen();
    if (document.hidden && weg === "reihum" && stand && stand.phase === "legen" && !zu) { zu = true; gerade = false; zeigen(); }
  });
  if (weg === "netz") { netzStarten(inhalt, neu, raum, art); if (aufgeben && spielt()) aufgebenFragen(); return; }

  const alt = neu ? null : partieLesen(weg);
  if (alt && !pruefeStand(alt.stand)) { ({ stand, ablage = null } = alt); gesehen = wortKennung(stand); }
  if (weg === "code") {
    if (stand) { ({ ich, code } = alt); }
    if (inhalt) await zugEinlesen(inhalt);
  }
  zu = weg === "reihum";
  if (!stand) return namenFragen();
  zuletztMerken(weg);
  zeigen();
}

// leise: Nur der eigene Entwurf hat sich geändert. Lässt er sich nicht merken, ist das keine Meldung bei jedem Stein wert.
function sichern({ leise = false } = {}) {
  if (weg === "netz" && netz.weg) return; // die gibt es nicht mehr
  ablage = bank.ablage() ?? ablage;
  if (weg === "netz") Object.assign(netz, { ablage, entwurf: entwurf ?? (stand && platzHier() !== null ? entwurfVon(stand) : null) }); // nur für hier, abgeschickt wird allein, was im Fach liegt
  if (!(weg === "netz" ? netzSichern(netz) : partieSichern(weg, weg === "reihum" ? { stand } : { stand, ich, code, ablage })) && !leise) melden("Die Partie wird hier nicht gespeichert. Ist der Browser im privaten Modus?", 8000);
}

const namensFeld = (text, wert, mehr = {}) => el("input", { klasse: "feldtext", maxlength: "16", autocomplete: "off", autocapitalize: "words", "aria-label": text, placeholder: text, value: wert ?? "", ...mehr });

const PLATZWORT = ["ersten", "zweiten", "dritten", "vierten", "fünften", "sechsten"];

function namenFragen() {
  const mitCode = weg === "code", letzte = (mitCode ? null : lesen("mitspielende")) ?? [lesen("mitspieler")];
  const felder = [lesen("name"), letzte[0]].map((wert, i) => namensFeld(mitCode ? ["Dein Name", "Name der anderen Person"][i] : `Name der ${PLATZWORT[i]} Person`, wert, { required: true }));
  const namen = el("div", { klasse: "stapel" }, ...felder), strafe = strafeSchalter();
  // Ab der dritten Person lässt sich ein Name auch wieder weglassen.
  const nochEins = wert => {
    const feld = namensFeld("", wert, { required: true }), zeile = el("div", { klasse: "feldzeile" }, feld, el("button", { type: "button", onclick() { zeile.remove(); felder.splice(felder.indexOf(feld), 1); beschriften(); } }, "✕"));
    felder.push(feld);
    namen.append(zeile);
    beschriften();
    return feld;
  };
  const beschriften = () => {
    felder.slice(2).forEach((feld, i) => {
      feld.placeholder = `Name der ${PLATZWORT[i + 2]} Person`;
      feld.setAttribute("aria-label", feld.placeholder);
      feld.nextSibling.setAttribute("aria-label", `Ohne die ${PLATZWORT[i + 2].slice(0, -1)} Person`);
    });
    dazu.hidden = mitCode || felder.length >= PERSONEN_BIS;
    imWasser($("#see-otter"), otter());
  };
  const dazu = el("button", { type: "button", klasse: "nochjemand", onclick: () => nochEins().focus() }, "+ Noch jemand");
  const otter = () => mitspielende(felder.map((_, i) => i)); // für jede Person taucht einer auf
  beschriften();
  if (!mitCode) for (const n of letzte.slice(1, PERSONEN_BIS - 1)) nochEins(n);
  const form = el("form", { klasse: "stapel" }, namen, dazu, strafe, el("button", { klasse: "haupt" }, "Partie starten"));
  form.addEventListener("submit", e => {
    e.preventDefault();
    const werte = felder.map(f => saubererName(f.value)), leer = neuerStand({ raum: "ohne", vermittlerToken: "ohne", einstellungen: { strafeAnzweifeln: strafe.firstChild.checked } });
    const start = ausfuehren(leer, { typ: "mitNamenStarten", wer: "ipad", namen: werte });
    if (!start.ok) return melden(start.fehler);
    schreiben("name", werte[0]);
    schreiben("mitspieler", werte[1]);
    if (!mitCode) schreiben("mitspielende", werte.slice(1));
    document.activeElement?.blur();
    beginnen(start.stand);
  });
  bank.zeigen({ typ: "blatt", otter, inhalt: [
    el("h1", {}, "Wer spielt mit?"),
    el("p", {}, mitCode ? "Nach jedem Zug scannt das andere Handy deinen Code. Starte nur auf einem der beiden." : `Nach jedem Zug gebt ihr das ${GERAET} weiter.`), form
  ] });
}

const strafeSchalter = () => el("label", { klasse: "schalter" }, el("input", { type: "checkbox", checked: true }), el("span", {}, "Falsch gezweifelt: 5 Punkte Abzug"));

function beginnen(neuer) {
  stand = neuer;
  frisch = true;
  if (weg === "reihum") { zu = true; gerade = false; }
  else { ich = 0; code = { kennung: neueKennung(), nr: 0, zeigen: null, urteil: null }; codeMachen(); }
  zuletztMerken(weg);
  sichern();
  zeigen();
}

// ---------- Aktionen ----------

const LOKAL = ["steinWaehlen", "feldTippen", "zurueckholen", "sortieren"]; // davon erfährt das andere Handy nichts
// Die letzte Partie zum Nachlesen ist immer eine, in der man selbst dabei war.
const aufheben = (vorher, jetzt) => schautZu() ? null : partieAufheben(vorher, jetzt, ich);
const fehler = text => bank.zeigen({ typ: "fehler", text: text ?? "Das geht gerade nicht" });

// Vom Bänkchen kommen dieselben Nachrichten, die sonst ans iPad gingen.
function empfangen(n) {
  if (n.typ === "beitreten") return netzName(n.name);
  if (!stand || zu || schautZu() && geliehen() === null || (codeOffen() && !probiert())) return zeigen();
  handeln({ typ: n.typ, wer: ich === null && n.typ === "zweifelZurueckziehen" ? zweiflerVon(stand) : wer(), stein: n.stein ?? null, buchstabe: n.buchstabe, steine: n.steine });
}

function handeln(aktion) {
  const lokal = LOKAL.includes(aktion.typ);
  if (geliehen() !== null ? !lokal : schautZu()) return false; // beim Zuschauen und Miträtseln erfährt die Partie nie etwas
  if (weg === "netz" && !lokal) return netzHandeln(aktion);
  const vorher = stand, e = lokal && platzHier() !== null ? ausprobieren(stand, platzHier(), aktion) : ausfuehren(stand, aktion);
  if (!e.ok) { if (e.fehler) fehler(e.fehler); else zeigen(); return false; }
  if (aktion.typ !== "sortieren") notiz = null;
  stand = aktion.typ === "urteil" && ich !== null ? auslegen(e.stand, ich, entwurfVon(vorher)).stand : e.stand; // nach dem Nachschlagen liegt wieder da, was man schon gelegt hatte
  aufheben(vorher, stand);
  klingen(vorher, stand);
  if (!lokal) nachZug(vorher, aktion);
  sichern({ leise: lokal && weg === "netz" });
  zeigen();
  return true;
}

function klingen(vorher, jetzt) {
  if (jetzt.entwurf.length > vorher.entwurf.length) ton.klack(0.8);
  if (jetzt.phase === "ende" && vorher.phase !== "ende") ton.klopfen(0.9);
}

// Nach allem, was über den eigenen Entwurf hinausgeht
function nachZug(vorher, aktion) {
  const gewechselt = stand.zugNr !== vorher.zugNr, neu = aktion.typ === "neuePartie";
  if (neu) frisch = true;
  if (aktion.typ === "zugLegen") rueckfristStarten(meinZug());
  if (aktion.typ === "zuruecknehmen") return; // reihum: Das Handy hat noch dieselbe Person in der Hand
  if (weg === "reihum" && stand.phase === "legen" && (gewechselt || neu || vorher.phase === "nachschlagen")) { zu = true; gerade = gewechselt && !neu; weitergereicht = gerade; }
  if (weg === "code") {
    if (vorher.phase === "nachschlagen" && aktion.typ === "urteil") code.urteil = aktion.gueltig ? "gilt" : "giltNicht";
    if (neu) code = { ...code, kennung: neueKennung(), nr: 0, urteil: null };
    // Weitergegeben wird erst, wenn die andere Person etwas tun kann oder die Partie zu Ende ist.
    if ((stand.phase === "ende" && !["zweifelZurueckziehen", "annehmen"].includes(aktion.typ)) || neu || (stand.phase === "legen" && stand.amZug !== ich)) codeMachen();
  }
}

// Mit Codes ist ein gelegtes Wort endgültig, das andere Handy könnte ihn schon gescannt haben. Deshalb fragt es vorher.
async function legen() {
  if (stand.runde) return runden.legen();
  if (weg === "code") {
    const { gueltig, woerter, punkte } = pruefeEntwurf(stand.brett, stand.entwurf);
    if (!binDran() || !gueltig) return zeigen();
    if (await fragen(`${aufzaehlen(woerter.map(w => w.wort))} legen?`, `Das gibt ${punkteText(punkte)}. Danach kannst du nichts mehr verschieben.`, [["ja", "Legen", "haupt"], ["nein", "Abbrechen"]]) !== "ja" || !binDran()) return;
  }
  handeln({ typ: "zugLegen", wer: wer() });
}

// Das eigene Wort noch einmal vom Brett nehmen, solange die Uhr am Knopf läuft. Reihum geht das nur, bis die nächste Person aufdeckt.
const meinWort = () => stand.offen && !schautZu() && (ich === null || stand.offen.wer === ich) && darfZuruecknehmen(ich === null ? stand : ohneEntwurf(stand, ich), stand.offen.wer);
const meinZug = () => `${stand.zugNr}.${wieOftZurueck(stand)} ${wortKennung(stand)}`;
const rueckKnopf = () => meinWort() ? rueckgaengig(meinZug(), stand.offen.woerter.map(w => w.wort), { aus: weg === "netz" && Boolean(netz.fach.offen) && !post.streichbar(netz.fach) }) : null;
function zuruecknehmen() {
  if (!meinWort()) return;
  if (weg === "netz" && post.streichbar(netz.fach)) { // das Wort hat dieses Handy noch gar nicht verlassen
    gestrichen++;
    fachSetzen(post.gestrichen(netz.fach));
    sichern();
    return netzNachZug("zuruecknehmen");
  }
  if (weg === "reihum") zu = gerade = false;
  handeln({ typ: "zuruecknehmen", wer: stand.offen.wer });
}

function feldTippen(feld) {
  if (!stand || !darfSetzen() || (stand.brett[feld] && !stand.inHand)) return;
  // Ein versehentlicher Doppeltipp soll den gerade gelegten Stein nicht gleich zurückschicken.
  if (letzteAblage.feld === feld && Date.now() - letzteAblage.zeit < 400) return;
  const vorher = stand.entwurf.length;
  ticken();
  if (!handeln({ typ: "feldTippen", wer: "ipad", feld })) return;
  if (stand.entwurf.length > vorher) letzteAblage = { feld, zeit: Date.now() };
}

// Mit Tastatur: Feld anklicken, Wort schreiben. Die Eingabetaste legt, die Rücktaste nimmt den letzten Stein zurück.
function tasteDruecken(e) {
  if (!stand || !darfSetzen() || bank.waehltAus() || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open], #nachlese") || e.target.closest?.("input")) return;
  const zeichen = e.key.length === 1 ? e.key.toUpperCase() : e.key, richtung = { ArrowRight: "waagerecht", ArrowDown: "senkrecht" }[zeichen];
  const { marke, entwurf } = stand, setzen = neu => { stand = { ...stand, inHand: null, inHandBuchstabe: null, marke: neu }; };
  if (zeichen === "Enter") {
    if (e.target !== document.body && !$("#spiel-brett").contains(e.target)) return; // ein Knopf oder Stein
    e.preventDefault();
    if (binDran() && pruefeEntwurf(stand.brett, entwurf).gueltig) legen();
  } else if (zeichen === "Backspace") {
    if (!entwurf.length) return;
    e.preventDefault();
    const { feld } = entwurf.at(-1);
    setzen({ feld, richtung: marke?.richtung ?? "waagerecht" });
    handeln({ typ: "feldTippen", wer: "ipad", feld });
  } else if (richtung) {
    if (!marke) return;
    e.preventDefault();
    setzen({ ...marke, richtung });
    zeigen();
  } else if (JOKER_BUCHSTABEN.includes(zeichen)) {
    e.preventDefault();
    if (!marke) return fehler("Klicke zuerst auf das Feld, auf dem dein Wort anfängt.");
    const { steine } = stand.spieler[wer()], stein = steine.find(nr => steinInfo(nr).buchstabe === zeichen) ?? steine.find(istJoker);
    if (stein === undefined) return fehler(`${zeichen} liegt nicht auf deinem Bänkchen.`);
    handeln({ typ: "steinWaehlen", wer: wer(), stein, buchstabe: zeichen });
  }
}

// Ein Stein, der vom Bänkchen aufs Brett gezogen wird. Liefert das Feld, wenn er dort liegen darf.
function zielZeigen(feld) {
  const frei = feld && darfSetzen() && !stand.brett[feld] && !stand.entwurf.some(e => e.feld === feld) ? feld : null;
  brett.zielZeigen(frei);
  return frei;
}
function steinLegen(stein, feld, buchstabe) {
  if (!zielZeigen(feld)) return;
  brett.zielZeigen(null);
  if (stand.marke) stand = { ...stand, marke: null }; // sonst landet er dort, wo der Pfeil steht
  if (!handeln({ typ: "steinWaehlen", wer: wer(), stein, buchstabe })) return;
  if (handeln({ typ: "feldTippen", wer: "ipad", feld })) letzteAblage = { feld, zeit: Date.now() };
}

// ---------- Zeigen ----------

// Das Bänkchen bekommt dieselbe Sicht wie vom iPad. Liegt etwas verdeckt, sind die Steine gar nicht erst dabei.
function zeigen() {
  nachleseAufraeumen();
  if (!stand) return;
  teamraumStellen();
  const sitz = wer(), probe = probiert(), verdeckt = zu || Boolean(stand.runde && stand.phase === "ende") || (codeOffen() && !probe) || (weg !== "netz" && stand.phase === "nachschlagen");
  const sicht = fuerSmartphone(stand, sitz);
  tribueneZeigen();
  brettZeichnen();
  zurufeZeigen();
  if (geliehen() !== null) bank.zeigen({ ...sicht, schautZu: true, probiert: true, duBistDran: false, pokbar: false, gepokt: [], ablage, frisch,
    imEntwurf: stand.entwurf.map(e => e.stein), inHand: stand.inHand, inHandBuchstabe: stand.inHandBuchstabe, marke: stand.marke });
  else if (darfSpicken()) bank.zeigen({ ...sicht, schautZu: true, verdeckt: true, duBistDran: false, pokbar: false, gepokt: [], steine: [], imEntwurf: [] });
  else bank.zeigen({ ...sicht, zurueckNr: sicht.zurueckNr + gestrichen, verdeckt, frisch: frisch && !verdeckt, ablage, pokbar: weg === "netz" && sicht.pokbar, // sonst erreicht er niemanden
    ...probe ? { probiert: true, imEntwurf: stand.entwurf.map(e => e.stein), inHand: stand.inHand, inHandBuchstabe: stand.inHandBuchstabe, marke: stand.marke } : {}, ...verdeckt ? { steine: [], imEntwurf: [] } : {},
    ...stand.runde ? { sitz: 0, amZug: 0, leute: [sicht.leute[sitz]] } : {} }); // das Bänkchen kennt nur dieses Gerät, es können ja zwanzig sein
  // Beide Bänkchen sind neu, aber nur das offene ist schon gezeigt.
  if (!verdeckt && (!schautZu() || geliehen() !== null)) frisch = false;
  engStellen();
  bewegen();
  geschenkMelden();
  if (!auftritt) { tribuene.aufloesen(); zurufe.gelandet(); } // sonst erst, wenn das Wort gezählt ist
  mitschreiben(stand, wer());
  wartenErklaeren();
}

// Braucht der Text über dem Brett mehr Platz als da ist, wird er kleiner. Sonst rutscht das Brett, sobald der erste Stein liegt.
function engStellen() {
  const lage = $("#spiel-lage"), teile = lage.querySelectorAll(":scope > *, .k-zuletzt > button");
  lage.classList.remove("eng");
  if (!teile.length || !lage.closest(".im-zug")) return;
  const rest = lage.getBoundingClientRect(), hochkant = innerWidth < 700 && innerHeight > innerWidth; // hochkant wächst die Zeile mit, quer und am iPad ist sie fest
  const platz = hochkant ? parseFloat(getComputedStyle(lage).minHeight) : rest.height;
  lage.classList.toggle("eng", Math.max(...[...teile].map(e => e.getBoundingClientRect().bottom)) - rest.top + lage.scrollTop > platz + 0.5);
}
addEventListener("resize", engStellen);
document.fonts?.ready.then(engStellen);

// Einmal je Gerät, und nur solange noch niemand selbst darauf gekommen ist
let erklaerenSpaeter = null;
function wartenErklaeren() {
  clearTimeout(erklaerenSpaeter);
  if (GROSS.matches || !stand || geliehen() !== null || !probiert() || stand.zugNr < 2 || lesen("warteninfo")) return;
  if ($("[data-tun=zuruecknehmen]")) { erklaerenSpaeter = setTimeout(wartenErklaeren, 1000); return; } // die Meldung läge genau auf „Zug rückgängig“
  schreiben("warteninfo", true);
  if (!liegtWas()) melden("Beim Warten kannst du schon Steine aufs Brett legen. Das siehst nur du.", 5000);
}

// ---------- Bewegung ----------

const leseReihe = (a, b) => { const p = feldPos(a), q = feldPos(b); return p.y - q.y || p.x - q.x; };
const steinDaten = (feld, { stein, buchstabe }) => ({ feld, buchstabe, punkte: steinInfo(stein).punkte, nr: stein });

// Vergleicht, was hier zuletzt zu sehen war, mit dem, was jetzt daliegt. So ist es gleich, ob der neue Stand aus dem Internet,
// aus einem Code oder von diesem Gerät kommt. Läuft nach dem Zeichnen, der Spielstand wartet auf nichts davon.
// Beim Neuladen fehlt der Vergleich. Dann landet nur ein Wort, das hier noch niemand gesehen hat.
function bewegen() {
  verpasst = document.hidden;
  if (verpasst || $("#spiel-brett").hidden) return beutel.abgleichen(stand.beutel.length);
  const vorher = gemalt, z = stand.letzterZug, neuerZug = vorher && vorher.zugNr !== stand.zugNr;
  gemalt = { zugNr: stand.zugNr, geprueft: Boolean(z?.geprueft), liegt: new Map(Object.entries(stand.brett)), entwurf: new Map(entwurfZeigen() ? stand.entwurf.map(e => [e.feld, e]) : []) };

  // Zurückgenommene Steine gehen in den Beutel, alles andere hebt nur ab: der eigene Entwurf und das Brett von der letzten Partie.
  const jetzt = feld => gemalt.liegt.get(feld)?.stein ?? gemalt.entwurf.get(feld)?.stein;
  const fort = liste => [...liste ?? []].filter(([feld, { stein }]) => jetzt(feld) !== stein).sort((a, b) => leseReihe(a[0], b[0]));
  const vomBrett = fort(vorher?.liegt), inBeutel = stand.zugNr > 1 && vomBrett.some(([, { stein }]) => stand.beutel.includes(stein));
  if (vomBrett.length || vorher && fort(vorher.entwurf).length) buehne.wegnehmen([...fort(vorher.entwurf), ...inBeutel ? [] : vomBrett].map(e => steinDaten(...e)), { inBeutel: false });
  if (inBeutel) {
    buehne.ueberspringen();
    beutel.halten();
    buehne.wegnehmen(vomBrett.map(e => steinDaten(...e)), { inBeutel: true }).then(() => beutel.loslassen(stand.beutel.length));
  } else if (neuerZug && z?.art === "getauscht" && (ich === null || z.wer !== ich)) beutel.tauschen(stand.beutel.length, z.anzahl);
  else beutel.abgleichen(stand.beutel.length);

  const kennung = wortKennung(stand);
  if (kennung && kennung !== gesehen) wortZeigen(vorher, z);
  else if (vorher && z?.geprueft && !vorher.geprueft && kennung) buehne.nicken(z.felder);
  if (kennung === gesehen) return;
  gesehen = kennung;
  if (weg === "netz") { netz.gesehen = kennung; sichern(); }
}

// Das eigene Wort liegt schon und wird nur gezählt, das von jemand anderem landet erst Stein für Stein.
function wortZeigen(vorher, z) {
  const lag = f => (vorher?.entwurf.get(f) ?? vorher?.liegt.get(f))?.stein === stand.brett[f].stein;
  const kommt = !z.felder.every(lag);
  if (kommt && !vorher && z.wer === ich) return; // nach dem Neuladen: das eigene
  const davor = { ...stand.brett }, entwurf = z.felder.map(feld => ({ feld, ...stand.brett[feld] }));
  for (const feld of z.felder) delete davor[feld];
  const { woerter, extra, gueltig } = pruefeEntwurf(davor, entwurf);
  if (!gueltig) return;
  const mitStand = stand.phase !== "ende", hing = auftritt, meiner = auftritt = mitStand && !ruhig() ? { wer: z.wer, punkte: z.punkte } : null;
  if (meiner || hing) bank.zeichnen(); // hing: Das Wort davor wurde noch gezählt, als schon das nächste kam
  buehne.wertungZeigen({
    woerter, extra, kommt: kommt ? [...z.felder].sort(leseReihe) : [], schild: `+${z.punkte}`,
    aufschreiben() {
      if (!meiner || auftritt !== meiner) return;
      auftritt = null;
      bank.zeichnen();
      $(".k-leute").children[z.wer]?.animate([{ scale: 1 }, { scale: 1.35, offset: 0.35 }, { scale: 1 }], { duration: 420, easing: "ease-out" });
      tribuene.aufloesen();
      zurufe.gelandet();
      geschenkMelden();
    }
  });
}

// Nur hier entscheidet sich, ob Steine zu sehen sind, die noch nicht gelegt sind.
const entwurfZeigen = darfSetzen;

function brettZeichnen() {
  const steine = new Map(), letzte = new Set(stand.letzterZug?.art === "gelegt" ? stand.letzterZug.felder : []);
  const legt = entwurfZeigen(), pruefung = pruefeEntwurf(stand.brett, stand.entwurf);
  const dazu = (feld, { stein, buchstabe }, klasse) => steine.set(feld, { buchstabe, punkte: steinInfo(stein).punkte, nr: stein, klasse });
  const schau = stand.runde && !legt ? runden.brettbild() : null, neu = schau ? new Set(schau.felder) : letzte; // bei „Alle gleichzeitig“ liegt dort auch mal das Wort von jemand anderem
  for (const [feld, f] of Object.entries(schau?.brett ?? stand.brett)) dazu(feld, f, neu.has(feld) ? "letzter" : "");
  if (legt) for (const e of stand.entwurf) dazu(e.feld, e, `neu${pruefung.code === "reihe" ? " falsch" : ""}${probiert() ? " probe" : ""}`);
  brett.zeichnen(steine, legt ? stand.marke : null, new Set(legt && pruefung.code === "luecke" ? pruefung.felder : []), siehtGeschenk() ? geschenkFeld(stand) : null);
  brett.bild.classList.toggle("fest", geschenkGefunden(stand));
}

// Wer spielt, soll suchen. Beim Miträtseln bleibt sie auch verborgen, denn da hält man jemandem das Handy hin. Am Ende sehen alle, wo sie lag.
const siehtGeschenk = () => stand.phase === "ende" ? !stand.offen : darfSpicken() && geliehen() === null;

// So groß, dass das Brett auch neben einem langen Text stehen bleibt, siehe hand.css
const GROSS = matchMedia("(orientation: portrait) and (min-width: 700px) and (min-height: 760px), (orientation: landscape) and (min-width: 900px) and (min-height: 481px)");

const zahl = n => String(n).replace("-", "−");
const punkteJetzt = (p, i) => zahl(p.punkte - (auftritt?.wer === i ? auftritt.punkte : 0));
// Ist der Beutel leer, liegt neben den Punkten ein kleiner Stein. Darauf steht, wie viele Steine die Person noch hat, siehe hand.css.
const punkteMitRest = (p, i) => { const n = steineImEndspiel(stand, i, wer()); return n ? el("span", { klasse: "mit-rest" }, punkteJetzt(p, i), el("i", { klasse: "rest" }, String(n))) : ` ${punkteJetzt(p, i)}`; };
const nochSteine = i => { const n = steineImEndspiel(stand, i, wer()); return n ? `, noch ${steineText(n)}` : ""; };
const leuteImKopf = () => { const kurz = kurzeNamen(stand.spieler.map(p => p.name)); return stand.spieler.map((p, i) => el("span", { klasse: p.raus ? "raus" : stand.phase !== "ende" && stand.amZug === i ? "dran" : "" },
  el("b", {}, ...nameBauen(p.team ? ohneTeam(p.name) : p.name, kurz[i])), punkteMitRest(p, i))); };
// Steht in der Leiste oben: ein Streifen vom Punktezettel. Antippen holt den ganzen hervor.
const kopf = () => [el("button", { type: "button", "data-tun": "punktezettel", klasse: `k-leute zu${stand.spieler.length}`, "aria-label": `Punktezettel: ${stand.spieler.map((p, i) => `${p.name} ${punkteJetzt(p, i)}${nochSteine(i)}`).join(stand.beutel.length ? ", " : "; ")}. Alle Züge ansehen` }, ...leuteImKopf())];

const woerterText = z => `${aufzaehlen(z.woerter.map(w => w.wort))}, ${punkteText(z.punkte).replace(" ", "\u00a0")}`;
const mitOtter = z => z.bonus ? `, davon ${z.bonus} vom Otter` : "";
const eins = z => z.woerter.length === 1;

const fremdesZurueck = () => { const z = zurueckgenommen(stand); return z && (schautZu() || z.wer !== wer()) ? z : null; };
// Was zuletzt geschah, in einem Satz. Hat seitdem jemand aufgegeben, steht das davor.
const letzterSatz = () => [aufgegebenSaetze(geradeAusgestiegen(stand).filter(i => i !== ich).map(name)), zugSatz()].filter(Boolean).join(" ");
function zugSatz() {
  const z = stand.letzterZug, weg = fremdesZurueck();
  if (weg) return zurueckSatz(name(weg.wer), weg.woerter);
  if (!z) return "";
  const n = name(z.wer);
  if (z.art === "gelegt") return z.geprueft ? `${eins(z) ? `${z.woerter[0].wort} gilt` : "Alle Wörter gelten"}${z.strafe ? `, ${name(z.zweifler ?? 1 - z.wer)} verliert ${punkteText(z.strafe)}` : ""}.` : `${n}: ${woerterText(z)}${mitOtter(z)}`;
  if (z.art === "getauscht") return `${n} hat ${steineText(z.anzahl)} getauscht.`;
  if (z.art === "gepasst") return `${n} hat gepasst.`;
  return `${z.woerter ? (eins(z) ? `${z.woerter[0].wort} gilt nicht.` : "Eins der Wörter gilt nicht.") : "Das Wort gilt nicht."} Die Steine sind zurück im Beutel.`;
}

const los = i => istJoker(stand.auslosung[i]) ? "den Joker" : steinInfo(stand.auslosung[i]).buchstabe;
const kurzerName = i => stand.spieler[i].team ? ohneTeam(name(i)) : name(i);
const loseSatz = () => stand.auslosung ? `${stand.auslosung.map((_, i) => zuZweit() || !i ? `${kurzerName(i)} zieht ${los(i)}` : `${kurzerName(i)} ${los(i)}`).join(", ")}.` : "";
// Mit langen Namen oder zu viert füllt die Auslosung auf dem Handy schon zwei, drei Zeilen. Dann bleibt der Hinweis kurz, sonst rutscht das Brett.
const ziehHinweis = () => !GROSS.matches && stand.zugNr === 1 && loseSatz().length > 30 ? "Zieh Steine aufs Brett." : "Zieh Steine aufs Brett. Oder tippe auf ein Feld, dann auf die Steine.";
const auslosungsSatz = () => `${loseSatz()} ${name(stand.amZug)} fängt an.`.trim();

// Liefert, was über, neben und unter den Steinen steht. Das Brett bleibt an seinem Platz.
function ansicht({ auswahl }) {
  const seite = ansichtWaehlen(auswahl);
  $("#spiel-brett").hidden = Boolean(seite.ohneBrett);
  $("#bank-spiel").classList.toggle("beim-pruefen", stand.phase === "nachschlagen" && !seite.ohneBrett);
  $("#bank-spiel").classList.toggle("im-zug", stand.phase === "legen" && !seite.ohneBrett);
  $("#bank-spiel").classList.toggle("ohne-brett", Boolean(seite.ohneBrett));
  // Neben dem Brett bleibt das leere Bänkchen stehen, sonst rutscht alles. Am Ende liegt dort der Zettel mit dem Ergebnis.
  const baenke = darfSpicken() && geliehen() === null && stand.phase === "legen" && !seite.ohneBrett;
  $("#steine").hidden = Boolean(baenke || seite.ohneBrett || seite.papier || seite.liste || stand.phase === "nachschlagen");
  $("#spiel-baenke").hidden = !baenke;
  if (baenke) baenkeZeigen($("#spiel-baenke"), dabei(stand).map(i => ({ person: i, name: kurzerName(i), steine: stand.spieler[i].steine, offen: liegtOffen(i), dran: i === stand.amZug })));
  $("#beutel").classList.toggle("weg", Boolean(seite.ohneBrett || stand.phase !== "legen"));
  if (!seite.ohneBrett) for (const e of seite.lage) for (const p of [e, ...e.children]) if (p.matches("p:not(.vorschau, .grund, .hinweis)")) steineImSatz(p, stand.letzterZug?.woerter ?? []);
  ecke.papierZeigen($("#spiel-papier"), seite.papier ?? null, nachlesen, weg !== "netz" ? null : schautZu() ? stand.offen && "Das letzte Wort steht noch nicht fest." : ecke.nochZu(stand, ich),
    seite.papier && letztesPruefen() ? ecke.wortFrage(stand) : null);
  return { ...seite, mitte: stand.runde ? runden.kopf() : kopf() };
}

// Davor steht, was aus dem eigenen Wort wurde. Sonst wäre es weg, und da stünde nur „Toto hat gepasst.“
const zuletztSatz = () => stand.zugNr === 1 && !fremdesZurueck() && !geradeAusgestiegen(stand).length ? auslosungsSatz()
  : [schautZu() || stand.phase === "ende" && ich === null ? "" : urteilSatz(vorigesUrteil(stand, wer()), { knapp: true }), letzterSatz()].filter(Boolean).join("\n"); // auf dem Handy eine neue Zeile, sonst ein Leerzeichen, siehe hand.css

// Wo Platz ist, stehen die Wörter vom letzten Zug als kleine Steine im Satz, wie neben dem iPad. Auf dem Handy bleibt es Schrift, siehe hand.css.
function steineImSatz(p, woerter) {
  const istBuchstabe = z => z !== undefined && z.toLowerCase() !== z.toUpperCase(), teile = [];
  let rest = p.textContent;
  for (const w of woerter) {
    let i = rest.indexOf(w.wort);
    while (i >= 0 && (istBuchstabe(rest[i - 1]) || istBuchstabe(rest[i + w.wort.length]))) i = rest.indexOf(w.wort, i + 1);
    if (i < 0) continue;
    const danach = i + w.wort.length, ende = danach + /^[,.]?/.exec(rest.slice(danach))[0].length; // Komma und Punkt rutschen nicht allein in die nächste Zeile
    teile.push(rest.slice(0, i), el("span", { klasse: "k-wort" }, el("span", {}, w.wort), wortBild(w), rest.slice(danach, ende)));
    rest = rest.slice(ende);
  }
  if (teile.length) p.replaceChildren(...teile, rest);
}

const titel = text => el("h1", {}, text), satz = (text, klasse = "") => el("p", { klasse }, text);
// Steht gleich hinter dem Satz über den letzten Zug. Vorgelesen wird, wessen Zug gemeint ist.
function zweifelKnopf() {
  const k = knopf("anzweifeln", "Anzweifeln");
  k.setAttribute("aria-label", `${wessen(name(stand.offen.wer))} Zug anzweifeln`);
  return k;
}
const mitZweifel = (s, zweifel) => el("div", { klasse: "k-zuletzt" }, s, zweifel);
// Was der eigene Entwurf bringt, oder was daran noch nicht stimmt. In der Wartezeit steht dabei, dass es der eigene ist.
function vorschau() {
  const p = pruefeEntwurf(stand.brett, stand.entwurf), zeile = satz(p.gueltig ? `${probiert() && geliehen() === null ? "Dein Plan: " : ""}${woerterText(p)}` : liegtWas() ? p.grund : "", p.gueltig ? "vorschau" : "grund");
  if (notiz) zeile.append(" ", el("small", {}, notiz));
  const rat = teamrat();
  return rat.some(v => !v.liegt) ? ratzeile(zeile, rat, netz.geraet) : zeile;
}
const liegtWas = () => stand.entwurf.length > 0;
const mischenOderZurueck = () => liegtWas() || stand.marke ? knopf("zurueckholen", "Zurückholen") : knopf("mischen", "Mischen");

function ansichtWaehlen(auswahl) {
  if (stand.runde) return runden.ansicht();
  if (stand.phase === "nachschlagen") return nachschlagen();
  if (codeOffen()) return codeAnsicht();
  if (stand.phase === "ende") return ende();
  const dran = name(stand.amZug), meldung = netzSatz();

  if (zu) return {
    lage: [titel(gerade && istKlein ? `Gib das Handy an ${dran}` : `${dran} ist dran`), satz(zuletztSatz())],
    neben: [rueckKnopf()].filter(Boolean),
    haupt: knopf("aufdecken", `Ich bin ${dran}`, { klasse: "haupt" })
  };
  if (geliehen() !== null) return mitraetseln();
  if (schautZu()) return { lage: [titel(stand.zugNr === 1 ? `${dran} fängt an` : `${dran} ist dran`), satz(meldung ?? (stand.zugNr === 1 && !fremdesZurueck() ? loseSatz() : zuletztSatz())), tribuene.zeile() ?? satz("Du schaust zu.", "hinweis")], ...zuschauKnoepfe() };
  const zweifel = darfZweifeln(stand, wer()), hilfe = zweifel ? zweifelKnopf() : null;
  if (binRaus()) return { lage: [titel(ihr("Du hast aufgegeben", "Ihr habt aufgegeben")), satz(meldung ?? `${dran} ist dran. ${letzterSatz()}`), tribuene.zeile()].filter(Boolean), ...zuschauKnoepfe() };
  if (stand.amZug !== wer()) return {
    // Zu dritt darf auch anzweifeln, wer noch nicht dran ist.
    lage: [titel(`${dran} ist dran`), ...[satz(meldung ?? zuletztSatz())].map(s => hilfe ? mitZweifel(s, hilfe) : s), ...wartezeit(!hilfe)],
    ...weg === "code" ? { neben: [mischenOderZurueck()], haupt: knopf("scannen", "Code scannen", { klasse: "haupt" }) }
      : { neben: [mischenOderZurueck(), ...[rueckKnopf()].map(k => k ?? pokeKnopf({ aus: weg === "netz" && Boolean(netz.fach.offen) }) ?? [luft(), luft()]).flat()], haupt: !liegtWas() ? luft() : mitAnderen() ? vorschlagKnopf("haupt") : knopf("zugLegen", "Legen", { klasse: "haupt", aus: true }) } // „Mischen“ bleibt, wo es ist
  };
  if (auswahl) {
    const n = auswahl.size;
    return {
      lage: [titel("Welche Steine tauschen?"), satz(`Danach ist ${name(naechste(stand, stand.amZug))} dran.`)],
      neben: [knopf("tauschen-nein", "Zurück"), knopf("tauschen-alle", n === stand.spieler[wer()].steine.length ? "Keine" : "Alle")],
      haupt: knopf("tauschen-ja", n ? `${n} tauschen` : "Tauschen", { klasse: "haupt", aus: !n })
    };
  }

  const liegt = liegtWas(), lage = [];
  lage.push(titel(stand.zugNr === 1 ? (ich === null ? `${dran} fängt an` : ihr("Du fängst an", "Ihr fangt an")) : ich === null ? `${dran} ist dran` : ihr("Du bist dran", "Ihr seid dran")));
  // Am eigenen Gerät nimmt erst das fertige Wort das davor an. Vielleicht lag der Entwurf schon, bevor es kam.
  if (liegt || notiz || hatRat()) lage.push(...ich !== null && stand.zugNr > 1 ? [mitZweifel(satz(meldung ?? zuletztSatz()), hilfe)] : [], vorschau());
  else {
    if (meldung) lage.push(satz(meldung));
    else if (stand.zugNr > 1 || geradeAusgestiegen(stand).length) lage.push(mitZweifel(satz(zuletztSatz()), hilfe));
    else if (loseSatz()) lage.push(satz(loseSatz())); // auch wer anfängt, will wissen, warum
    if (!stand.inHand && !zweifel && stand.zugNr < 4 && !vorigesUrteil(stand, wer())) lage.push(satz(stand.marke ? PFEIL_DREHEN : mitMaus ? "Zieh Steine aufs Brett. Oder klicke auf ein Feld und schreib dein Wort." : ziehHinweis(), "hinweis"));
    if (stand.inHand) lage.push(satz(`${TIPPE} dorthin, wo der Stein liegen soll.`, "hinweis"));
  }
  return {
    lage,
    neben: liegt && mitAnderen() ? [knopf("zurueckholen", "Zurückholen"), vorschlagKnopf()] : zugKnoepfe({ liegt, zurueckholen: liegt || stand.marke, tauschen: stand.beutel.length >= BAENKCHEN }),
    haupt: knopf("zugLegen", "Legen", { klasse: "haupt", aus: !pruefeEntwurf(stand.brett, stand.entwurf).gueltig })
  };
}

// ---------- Zuschauen ----------

// Offen liegen die Bänkchen nur, wenn man es will. Gemerkt wird es nach dem Namen, in der Revanche kann jemand fehlen.
const liegtOffen = i => (netz.offen ?? []).includes(name(i));
const alleOffen = () => dabei(stand).every(liegtOffen);
const spickKnopf = () => knopf("spicken", alleOffen() ? "Steine verdecken" : "Steine ansehen");
function spicken(namen, auf) {
  netz.offen = [...(netz.offen ?? []).filter(n => !namen.includes(n)), ...auf ? namen : []];
  ticken();
  sichern();
  zeigen();
}

const zuschauKnoepfe = () => ({ neben: [spickKnopf(), knopf("mitraetseln", "Miträtseln")], haupt: tribuene.knopf() });

// ---------- Miträtseln ----------

// Wer zuschaut, leiht sich die Steine einer Person und legt damit, was er mag. Solange sind nur diese Steine zu sehen: So kann man ihr
// das Handy auch hinhalten. wem: der Name oder null. Was schon dalag, wartet, bis man wieder zu dieser Person wechselt.
const geparkt = new Map();
function leihen(wem) {
  if (stand?.phase !== "legen") return;
  const von = geliehen();
  if (von !== null) { geparkt.set(netz.leiht, entwurfVon(stand)); stand = ohneEntwurf(stand, von); }
  netz.leiht = wem;
  notiz = vergleich = null;
  entwurf = geparkt.get(wem) ?? null;
  entwurfAuslegen();
  ticken();
  sichern();
  zeigen();
}
// Liegt genau ein Bänkchen offen, geht es mit dem los, sonst mit dem der Person, die dran ist.
function mitraetselnAb() {
  const offen = dabei(stand).filter(liegtOffen);
  leihen(name(offen.length === 1 ? offen[0] : stand.amZug));
}
async function leihWechseln() {
  const hier = geliehen(), andere = dabei(stand).filter(i => i !== hier);
  if (andere.length < 2) return leihen(name(andere[0]));
  const wahl = await fragen("Wessen Steine?", "", andere.map(i => [name(i), name(i), "", i === stand.amZug ? "ist gerade dran" : null]));
  if (wahl && stand?.phase === "legen" && dabei(stand).some(i => name(i) === wahl)) leihen(wahl);
}
const eigenesWort = () => { const p = stand.entwurf.length ? pruefeEntwurf(stand.brett, stand.entwurf) : null; return p?.gueltig ? { wort: p.woerter[0].wort, punkte: p.punkte } : null; };

function mitraetseln() {
  const i = geliehen(), n = name(i), dran = stand.amZug === i, liegt = liegtWas();
  const lage = [titel(liegt ? `Vorschlag für ${n}` : `Steine von ${n}`)];
  const neulich = vergleich?.zugNr === stand.zugNr ? vergleich.text : null;
  if (liegt || notiz) lage.push(vorschau(), ...neulich ? [satz(neulich, "hinweis")] : []);
  else {
    lage.push(satz(neulich ?? (stand.inHand ? `${TIPPE} dorthin, wo der Stein liegen soll.` : dran ? `${n} ist dran. Was würdest du legen?` : `${zuletztSatz().replace(/[^.]$/, "$&.")} Jetzt ist ${name(stand.amZug)} dran.`)));
    lage.push(tribuene.zeile({ knapp: true }) ?? satz("Was du hier legst, siehst nur du.", "hinweis"));
  }
  return { lage, neben: [mischenOderZurueck(), knopf("leihWechseln", "Wechseln"), knopf("leihEnde", "Fertig")], haupt: tribuene.knopf() };
}

// Eben hat die Person gelegt, deren Steine hier liegen. Wie war das gegen den eigenen Vorschlag?
function vergleichen(vorher, jetzt) {
  const i = geliehen(), z = jetzt.letzterZug, meins = i === null || vorher.zugNr === jetzt.zugNr ? null : eigenesWort();
  if (!meins || z?.wer !== i || z.geprueft || z.art === "abgelehnt") return;
  const n = name(i), seine = z.punkte - (z.bonus ?? 0), um = meins.punkte - seine;
  vergleich = { zugNr: jetzt.zugNr, text: z.art !== "gelegt" ? `${n} hat ${z.art === "gepasst" ? "gepasst" : "getauscht"}. Dein ${meins.wort} hätte ${punkteText(meins.punkte)} gebracht.`
    : z.woerter[0].wort === meins.wort && !um ? `${n} legt ${meins.wort}, genau wie du!`
    : `${n}: ${z.woerter[0].wort}, ${punkteText(seine)}. Dein ${meins.wort}: ${um > 0 ? `${um} mehr` : um < 0 ? `${-um} weniger` : "gleich viel"}.` };
}

// ---------- Tribüne ----------

// Nur wer zuschaut, sitzt dort und tippt, was als Nächstes passiert, siehe tribuene.js. Wer mitspielt, merkt davon nichts.
function tribueneZeigen() {
  if (!darfSpicken()) return tribuene.weg();
  tribuene.zuschauen({ netz, stand, sichern: () => sichern({ leise: true }), zeichnen: () => bank.zeichnen(), da: imNetz, wort: geliehen() === stand.amZug ? eigenesWort() : null, gewonnen: zurufe.gewonnen });
}

// ---------- Zurufe und Überraschung ----------

// Alle sehen sie, rufen darf nur, wer zuschaut. Wer spielt, kann auf die Wörter der anderen kurz reagieren. Auf kleinen Handys macht die Leiste beim Miträtseln Platz, siehe hand.css.
function zurufeZeigen() {
  if (weg !== "netz" || stand.runde) return zurufe.weg();
  zurufe.zeigen({ netz, stand, ich, schaut: darfSpicken(), eigenes: stand.letzterZug?.wer === ich && (!imTeam() || netz.gelegt === wortKennung(stand)), sichern: () => sichern({ leise: true }), da: imNetz, schenken: name => { if (netzEinwerfen({ typ: "geschenk", name })) netzZeigen(); } });
}
// Was mit der Überraschung geschieht, zeigt jedes Gerät einmal: Der Otter kommt, nach jedem Wort ein Hinweis, am Ende das Fest.
// Sieht gerade niemand hin, holt es das beim nächsten Mal nach. Was schon zu sehen war, merkt sich das Gerät.
function geschenkMelden() {
  const g = weg === "netz" && !stand.runde ? stand.geschenk : null;
  if (!g || document.hidden) return;
  const kennung = `${stand.auslosung?.join("-")} ${g.feld}`, wort = wortKennung(stand), gefunden = geschenkGefunden(stand);
  const merken = neu => { Object.assign(netz, neu); sichern({ leise: true }); };
  if (netz.geschenk !== kennung) {
    merken({ geschenk: kennung, nah: wort }); // das Wort, das schon dalag, zählt nicht
    if (!gefunden) return zurufe.otterKommt(g, siehtGeschenk());
  }
  if (auftritt) return; // erst, wenn das Wort gezählt ist
  if (gefunden) {
    if (netz.gefeiert === kennung) return;
    merken({ gefeiert: kennung });
    const fund = stand.verlauf.findLast(z => z.art === "gelegt" && z.felder?.includes(g.feld)) ?? stand.letzterZug;
    zurufe.feiern(g, fund?.felder?.includes(g.feld) ? name(fund.wer) : null);
  } else if (wort && netz.nah !== wort) {
    merken({ nah: wort });
    if (stand.phase === "legen" && !siehtGeschenk()) zurufe.hinweis(geschenkNaehe(stand));
  }
}

// Unter der Meldung, solange jemand anderes dran ist. Am Anfang der Partie steht da, dass es überhaupt geht. Auf dem Handy würde
// das Brett dafür kleiner, dort sagt es wartenErklaeren().
const wartezeit = platz => liegtWas() || notiz || hatRat() ? [vorschau()] : platz && GROSS.matches && stand.zugNr < 4 ? [satz(mitAnderen() ? "Leg schon mal Steine und schlag sie deinem Team vor." : "Leg schon mal Steine, das siehst nur du.", "hinweis")] : [];

// Während ihr nachschlagt, liegen die Wörter als Steine da. Wo Platz ist, bleibt auch das Brett stehen, auf dem Handy reicht er dafür nicht.
function nachschlagen() {
  const z = stand.offen, ohneBrett = !GROSS.matches, [erstes, ...weitere] = z.woerter, viele = weitere.length > 1, zweifler = zweiflerVon(stand), einzeln = eins(z), zweifelst = !schautZu() && (ich === null || zweifler === ich);
  const lage = [otterBild("lupe", "prueft"), titel(`${einzeln ? "Gilt" : "Gelten"} ${aufzaehlen(z.woerter.map(w => w.wort))}?`),
    satz(`${zweifler === ich ? ihr("Du zweifelst", "Ihr zweifelt") : `${name(zweifler)} zweifelt`} ${z.wer === ich ? ihr("deinen Zug", "euren Zug") : `den Zug von ${name(z.wer)}`} an.`),
    el("div", { klasse: "weitere" }, wortBild(erstes), ...weitere.map(w => wortBild(w, "klein"))),
    el("div", { klasse: `stapel${viele ? " zu-zweit" : ""}` }, ...z.woerter.map(w => el("a", { klasse: "knopf", target: "_blank", rel: "noopener noreferrer",
      href: dudenAdresse(w.wort), "aria-label": `${w.wort} im Duden nachschlagen` }, `${w.wort} im Duden${viele ? "" : " nachschlagen"}`)))];
  const ja = einzeln ? "Gilt" : "Alle gelten", nein = einzeln ? "Gilt nicht" : "Eins gilt nicht", meine = weg === "netz" ? stand.stimmen?.[ich] ?? null : null;
  if (weg === "netz") {
    const meldung = netzSatz();
    for (const text of stimmenSaetze(ja, nein, meine)) lage.push(satz(text));
    if (meldung) lage.push(satz(meldung));
  } else lage.push(satz("Entscheidet zusammen. Gilt es nicht, kommen die Steine zurück in den Beutel."));
  if (binRaus() || schautZu()) return { lage, ohneBrett };
  if (zweifelst) lage.push(knopf("zweifelZurueckziehen", "Doch nicht anzweifeln", { klasse: "leise" }));
  const wahl = (tun, text, an) => { const k = knopf(tun, text, { klasse: an ? "gewaehlt" : weg === "netz" ? "" : "haupt" }); k.setAttribute("aria-pressed", String(an)); return k; };
  return {
    lage, ohneBrett,
    neben: [wahl("gilt", ja, meine === true), wahl("giltNicht", nein, meine === false)]
  };
}

// Wer schon abgestimmt hat und auf wen ihr noch wartet
function stimmenSaetze(ja, nein, meine) {
  const da = dabei(stand).filter(i => i !== ich), stimme = i => stand.stimmen?.[i] ?? null;
  const gesagt = da.filter(i => stimme(i) !== null), offen = da.filter(i => stimme(i) === null);
  const sagen = gesagt.map(i => `${name(i)} sagt: ${stimme(i) ? ja : nein}.`).join(" "), warten = `Warte auf ${aufzaehlen(offen.map(name))} …`;
  if (schautZu()) return [sagen && !offen.length ? `Noch keine Mehrheit. ${sagen}` : sagen || "Jetzt stimmen sie ab.", ...sagen && offen.length ? [warten] : []];
  if (zuZweit()) return [gesagt.length && meine !== null ? `Ihr seid euch nicht einig. ${sagen}` : gesagt.length ? sagen : meine !== null ? warten : inTeams(stand) ? "Jedes Team hat eine Stimme. Das Urteil gilt, wenn ihr euch einig seid." : "Entscheidet beide. Das Urteil gilt, wenn ihr euch einig seid."];
  if (!offen.length && meine !== null) return [`Noch keine Mehrheit. ${sagen}`];
  return [sagen || inTeams(stand) ? "Jedes Team hat eine Stimme. Es gilt, was mehr als die Hälfte sagt." : "Stimmt alle ab. Es gilt, was mehr als die Hälfte sagt.", ...meine !== null ? [warten] : []];
}

const vorzeichen = n => n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "±0";
// „Max hat ausgezählt.“ oder null. Reihum weiß das Gerät nicht, wer da getippt hat.
function ausgezaehltSatz() {
  const z = ausgezaehlt(stand);
  return !z ? null : ich === null && !schautZu() ? "Ihr habt ausgezählt." : z.wer === null ? "Die Partie wurde ausgezählt." : z.wer === ich ? ihr("Du hast ausgezählt.", "Ihr habt ausgezählt.") : `${name(z.wer)} hat ausgezählt.`;
}
// Das eigene letzte Wort müssen die anderen erst sehen und anzweifeln können. Deshalb startet jemand von ihnen die Revanche.
// Mit Codes startet immer, wer den letzten gescannt hat. Sonst gäbe es zwei Revanchen mit verschiedenen Steinen.
const andereStarten = () => weg === "code" ? Boolean(code.letzter) : weg === "netz" && stand.offen?.wer === ich;
// Wer hier sitzt, entscheidet über das letzte Wort. Gefragt wird auf dem Zettel, siehe papierZeigen() in ecke.js.
const letztesPruefen = () => stand.phase === "ende" && !schautZu() && darfZweifeln(stand, wer());
function ende() {
  const { spieler, abrechnung } = stand, papier = ecke.nachzulesen(stand), zweifel = letztesPruefen() && !papier, rueck = rueckKnopf();
  const wartet = andereStarten(), warten = zuZweit() ? name(naechste(stand, ich ?? 0)) : "jemand von den anderen";
  // Zu fünft wird die Zeile so lang, dass auf dem Handy das Brett schrumpft. Dann reicht der Punktezettel, dort steht es auch.
  const uebrig = dabei(stand).length > 4 && !GROSS.matches ? "" : spieler.flatMap((p, i) => p.raus ? [] : [`${p.name} ${vorzeichen(abrechnung[i])}`]).join(", "), schluss = aufgegebenSatz(spieler, ich) ?? `${(ausgezaehltSatz() ?? zuletztSatz()).replace(/[^.]$/, "$&.")}${uebrig ? ` Übrige Steine: ${uebrig}.` : ""}`;
  return {
    papier,
    lage: [siegOtter(spieler, ich), titel(siegText(spieler, { ich })),
      el("div", { klasse: "k-zuletzt" }, satz(netzSatz() ?? `${schluss}${wartet ? ` Die Revanche startet ${warten}.` : ""}`), zweifel ? knopf("anzweifeln", "Anzweifeln") : null)],
    neben: [rueck, darfSpicken() ? tribuene.siegerKnopf() : null].filter(Boolean),
    haupt: binRaus() || schautZu() ? null : !wartet ? knopf("revanche", "Revanche", { klasse: "haupt" }) : weg === "code" ? knopf("scannen", "Code scannen", { klasse: "haupt" }) : rueck ? luft() : null // wo eben noch „Legen“ war, bleibt es leer
  };
}

// ---------- Nachlese ----------

let nachlese = null, wortfrage = null; // offene Nachlese, offene Frage nach dem letzten Wort: { offen, abbruch }
let gelesen = false; // Die Partie, die gerade zu Ende ist, hat hier schon jemand nachgelesen.

async function nachlesen() {
  if (nachlese || wortfrage || schautZu() && stand.offen) return;
  if (stand.runde) return rundenNachlesen();
  const { zugNr } = stand, nochDa = () => stand?.phase === "ende" && stand.zugNr === zugNr;
  if (stand.offen) {
    const abbruch = new AbortController();
    wortfrage = { offen: stand.offen, abbruch };
    const ja = await ecke.wortAnnehmen(stand, { ich, fern: weg === "netz", abbruch: abbruch.signal });
    wortfrage = null;
    if (!ja || !nochDa()) return;
    if (stand.offen && !handeln({ typ: "annehmen", wer: weg === "netz" ? ich : "ipad" })) return;
  }
  const partie = ecke.nachzulesen(stand);
  if (!partie) return;
  gelesen = true;
  nachlese = await ecke.nachleseOeffnen(partie, { revanche: binRaus() || schautZu() || andereStarten() ? null : revanche, zu() { nachlese = null; } }) ?? null;
  if (!nochDa()) nachleseAufraeumen();
}
// Startet jemand anderes währenddessen die Revanche, läuft dort schon die Uhr. Das steht dann oben, siehe nachleseAufraeumen().
async function rundenNachlesen() {
  const partie = letztePartie();
  if (stand.runde.phase !== "ende" || !partie) return;
  nachlese = await ecke.nachleseOeffnen(partie, { zurueck: "Rangliste", revanche: () => runden.taten.revanche(), zu() { nachlese = null; } }) ?? null;
  if (stand?.runde?.phase !== "ende") nachleseAufraeumen();
}
// Beim Zuschauen ist es die Partie, die hier eben noch lief.
const letzteHier = () => schautZu() ? mitPunkten(stand?.vorige) : letztePartie();
const letzteNachlesen = () => { const partie = letzteHier(); if (partie) ecke.nachleseOeffnen(partie, { zurueck: "Zum Spiel" }); };
const revanche = () => { if (stand.phase === "ende" && !andereStarten()) handeln({ typ: "neuePartie", wer: weg === "netz" ? ich : "ipad" }); };

// Geht die Partie weiter oder fängt eine neue an, bleibt von der alten nichts stehen. Nur wer übers Internet gerade noch
// blättert, während jemand anderes die Revanche startet, darf in Ruhe zu Ende lesen.
function nachleseAufraeumen() {
  if (stand?.phase === "ende") {
    if (!wortfrage || stand.offen) return;
    // Zu dritt hat jemand anderes Ja gesagt, während hier noch die Frage stand. Das gilt für alle, wie wenn jemand weiterlegt.
    const { offen, abbruch } = wortfrage, da = dabei(stand).filter(i => i !== offen.wer && i !== ich);
    abbruch.abort();
    if (stand.letzterZug?.geprueft) melden(letzterSatz()); else ecke.schonGeklaert(offen.woerter, da.length === 1 ? name(da[0]) : null);
    return;
  }
  revancheFrageZu();
  wortfrage?.abbruch.abort();
  if (weg === "netz" && stand?.phase === "legen") nachlese?.revancheLaeuft(stand.amZug === ich); else nachlese?.schliessen();
}

// ---------- Mit Codes ----------

function codeMachen() {
  code.nr++;
  let text;
  ({ text, stand } = zugAbschicken({ kennung: code.kennung, nr: code.nr, von: ich, urteil: code.urteil, stand })); // ab jetzt genau der Stand, den auch das andere Handy bekommt
  code = { ...code, zeigen: text, letzter: text, urteil: null };
  brettStattCode = false;
}

function codeAnsicht() {
  const probe = probiert(), neben = [knopf("brettStattCode", brettStattCode ? "Code zeigen" : "Brett zeigen"), ...probe ? [mischenOderZurueck()] : []];
  if (codeBild.text !== code.zeigen) {
    codeBild = { text: code.zeigen, bild: el("div", { klasse: "k-code", role: "img", "aria-label": "QR-Code mit deinem Zug" }) };
    const { bild, text } = codeBild;
    qrBild(text, { dicht: true }).then(svg => { bild.replaceChildren(svg); if (codeBild.bild === bild) bank.zeichnen(); }, () => melden("Der Code ließ sich nicht zeichnen. Lade die Seite neu."));
  }
  const wieder = stand.phase === "ende" ? knopf("codeFertig", "Ergebnis", { klasse: "haupt" }) : stand.amZug === ich ? knopf("codeFertig", "Du fängst an", { klasse: "haupt" }) : knopf("scannen", "Code scannen", { klasse: "haupt" });
  return {
    lage: probe ? [titel(`${name(andere())} ist dran`), satz(stand.zugNr === 1 ? auslosungsSatz() : letzterSatz()), ...wartezeit(true)] : [titel(`${name(andere())} scannt diesen Code`), satz(stand.phase === "ende" ? "Dann seht ihr beide das Ergebnis." : stand.zugNr === 1 ? auslosungsSatz() : `${letzterSatz().replace(/[^.]$/, "$&.")} Danach ist ${name(stand.amZug)} dran.`),
      ...brettStattCode ? [] : [codeBild.bild.cloneNode(true)]],
    ohneBrett: !brettStattCode, neben, haupt: wieder
  };
}

async function codeScannen() {
  const wert = await scannen(`Scanne den Code von ${name(andere())}`, text => {
    const { wert, fehler } = verstehen(text);
    if (fehler) return { fehler };
    if (wert.weg !== "code") return { fehler: "Das ist kein Zug vom anderen Handy." };
    const e = zugAnnehmen({ ...code, ich, stand }, wert.inhalt);
    return e.fehler ? e : { wert: wert.inhalt };
  });
  if (wert) await zugEinlesen(wert);
  zeigen();
}

// Übernimmt einen gescannten Zug.
async function zugEinlesen(paket) {
  const h = stand && { ...code, ich, stand };
  const probe = stand && entwurfVon(stand);
  let e = zugAnnehmen(h, paket);
  if (e.frage && await fragen("Neue Partie anfangen?", "Der Code gehört zu einer anderen Partie. Die laufende geht verloren.", [["ja", "Neue Partie", "haupt"], ["nein", "Abbrechen"]]) === "ja") e = zugAnnehmen(h, paket, true);
  if (e.fehler) melden(e.fehler, 5000);
  if (!e.h) return;
  if (!h || h.kennung !== e.h.kennung) frisch = true;
  aufheben(stand, e.h.stand);
  ({ ich, stand } = e.h);
  code = { kennung: e.h.kennung, nr: e.h.nr, zeigen: null, letzter: null, urteil: null };
  if (h?.kennung === code.kennung) { entwurf = probe; entwurfAuslegen(); }
  if (ruhig() || !wortKennung(stand)) ton.klopfen(0.6); // ein neues Wort hört man landen
  sichern();
}

// ---------- Übers Internet ----------

// Es können beliebig viele nebeneinander laufen. Eine Einladung, die hier schon liegt, führt wieder in ihre Partie.
function netzStarten(einladung, neu, raum, art) {
  if (einladung) return netzOeffnen(netzLesen(einladung.raum) ?? { ...einladung, ich: null, fach: post.neuesFach() });
  const alt = neu ? null : raum ? netzLesen(raum) : netzPartien()[0];
  if (alt) return netzOeffnen(alt);
  if (raum || !briefkasten.erreichbar()) return zumStart();
  netzFragen(art);
}

// Wer einlädt, sagt gleich, wie viele es werden. Dann geht es von allein los, sobald alle da sind.
function netzFragen(art) {
  if (art === GLEICHZEITIG) return rundenFragen();
  const feld = namensFeld("Dein Name", lesen("name"), { required: true });
  const teams = art === "teams", zahlen = Array.from({ length: PERSONEN_BIS - 1 }, (_, i) => i + 2);
  const anzahl = el("fieldset", { klasse: "anzahl" }, el("legend", {}, teams ? "Wie viele Teams?" : "Wie viele spielen mit?"),
    ...zahlen.map(n => el("label", {}, el("input", { type: "radio", name: "anzahl", value: String(n), checked: n === (teams ? 3 : 2) }), el("span", {}, String(n))))), strafe = strafeSchalter();
  const form = el("form", { klasse: "stapel" }, feld, anzahl, strafe, el("button", { klasse: "haupt" }, "Weiter"));
  form.addEventListener("submit", e => {
    e.preventDefault();
    const sauber = saubererName(feld.value);
    if (!sauber) return;
    schreiben("name", sauber);
    document.activeElement?.blur();
    const neu = post.einwerfen(post.neuesFach(), { id: zufallsId(16), typ: "eroeffnen", name: sauber, [teams ? "teams" : "personen"]: Number(new FormData(form).get("anzahl")), strafe: strafe.firstChild.checked });
    netzOeffnen({ ...briefkasten.neueEinladung(), ich: 0, name: sauber, person: sauber, fach: neu.fach });
  });
  bank.zeigen({ typ: "blatt", otter: "winkt", inhalt: [titel("Wie heißt du?"), ...teams ? [satz("Jedes Team teilt sich ein Bänkchen. In welches du gehst, wählst du gleich.")] : [], form] });
}

// Den eigenen Platz findet der Name: Treten zwei gleichzeitig bei oder steigt jemand aus, verschieben sich die Plätze.
// ich: null, solange dieses Handy keinen Platz hat
function fachSetzen(fach) {
  if (netz.fach !== fach || !netz.zeit) netz.zeit = Date.now();
  netz.fach = fach;
  const jetzt = post.aktuell(fach), leute = jetzt?.spieler ?? [];
  if (inTeams(jetzt)) netz.name = leute[netz.zuschauer ? -1 : teamVon(jetzt, netz.person)]?.name ?? null; // im Team zählt, wo der eigene Name steht
  else if (!netz.name && netz.ich !== null) netz.name = leute[netz.ich]?.name ?? null; // so gespeichert in älteren Fassungen
  const platz = leute.findIndex(p => p.name === netz.name);
  ich = netz.ich = platz < 0 ? null : platz;
}

function netzOeffnen(fach) {
  if (!briefkasten.erreichbar()) { melden("Partien übers Internet sind hier noch nicht eingerichtet.", 6000); return bank.zeigen({ typ: "blatt", inhalt: [titel("Das geht hier noch nicht")] }); }
  netz = { name: null, ...fach, offenUm: Date.now() };
  history.replaceState(history.state, "", `#netz-${netz.raum}`); // so findet auch das Neuladen die richtige
  fachSetzen(netz.fach);
  gesehen = netz.gesehen ?? null;
  ({ entwurf = null, ablage = null } = netz);
  zuletztMerken("netz");
  sichern();
  leitung = briefkasten.leitung({
    raum: netz.raum, schluessel: netz.schluessel, geduldig: () => ich === null,
    aufStatus(offen) { imNetz = offen; ersterBrief = offen; if (!offen) gesendet = null; netzZeigen(); },
    aufAngenommen(nr) {
      const vorher = netz.fach;
      fachSetzen(post.bestaetigt(netz.fach, nr));
      if (vorher !== netz.fach) { gesendet = null; sichern(); }
      netzZeigen();
    },
    aufPost: netzPost
  });
  netzZeigen();
}

let ersterBrief = true; // seit dem Verbinden: Was darin steht, kann schon lange her sein
function netzPost(p) {
  const live = !ersterBrief && !document.hidden;
  ersterBrief = false;
  if (p.fehler) return netzFehler(p.fehler);
  // Der Server weiß weniger als wir: Die Frist ist um, oder die Einladung stimmt nicht.
  if (p.nr < netz.fach.nr || (!p.nr && !netz.fach.offen)) return netzFehler("weg");
  const { stand: vorher, offen: vorherOffen } = netz.fach, e = post.zugestellt(netz.fach, p);
  const meine = e.verworfen ? vorherOffen.aktion : null, warte = p.stand?.phase === "lobby";
  if (meine?.typ === "beitreten") { netz.name = netz.ich = stand = null; } // jemand anderes hat den Namen oder den letzten Platz bekommen
  if (meine?.typ === "insTeam" && teamVon(vorher, netz.person) < 0 && teamVon(p.stand, netz.person) >= 0) netz.person = netz.wunsch = null; // jemand anderes mit demselben Namen
  fachSetzen(e.fach);
  const gleichzeitig = istRunde(p.stand);
  zusammengestossen = gleichzeitig && Boolean(vorherOffen && !vorherOffen.hier && e.fach.offen);
  if (gleichzeitig && meine) { if (meine.typ === "beitreten") melden("Den Namen hat gerade jemand anderes genommen."); if (meine.typ === "abgeben" && meine.steine.length) melden("Zu spät, die Runde war schon vorbei."); }
  else if (meine?.typ === "insTeam") melden(netz.person ? "Da war jemand schneller. Wähl noch mal." : "Den Namen hat gerade jemand anderes genommen.");
  else if (meine?.typ === "beitreten" && (warte || p.stand.spieler.length > 2)) melden(warte ? "Den Namen hat gerade jemand anderes genommen." : "Die Partie hat schon ohne dich angefangen.");
  else if (meine?.typ === "geschenk") melden(p.stand.geschenk ? "Da war jemand schneller, der Otter ist schon unterwegs." : "Der Otter kam zu spät. Versuch es gleich noch einmal.");
  else if (meine?.typ === "poken") melden("Zu spät, es ging schon weiter. Deinen Poke-Otter hast du noch.");
  else if (meine && meine.typ !== "starten" && !(meine.typ === "annehmen" && p.stand.phase === "ende" && !p.stand.offen)) melden(`${p.stand.spieler.length > 2 ? "Jemand" : "Das andere Handy"} war schneller. Schau noch mal.`);
  if (meine?.typ === "wort") entwurf = entwurfVon({ ...vorherOffen.stand, entwurf: meine.steine, marke: null, inHand: null });
  gesendet = null;
  sichern();
  const jetzt = netz.fach.stand;
  if (gleichzeitig) { aufheben(vorher, jetzt); netzUebernehmen(); runden.angekommen(live); return netzZeigen(); }
  revancheMelden(vorher, jetzt, aufheben(vorher, jetzt));
  if (vorher && jetzt !== vorher && jetzt?.phase === "ende" && vorher.phase !== "ende" && (ruhig() || wortKennung(jetzt) === wortKennung(vorher))) ton.klopfen(0.9);
  if (vorher && jetzt !== vorher && jetzt?.phase === "legen" && jetzt.amZug === ich && jetzt.zugNr !== vorher.zugNr) { if (ruhig() || !wortKennung(jetzt)) ton.klopfen(0.9); ticken(30); } // ein neues Wort hört man landen
  netzZeigen();
}

// Jemand anderes hat die Revanche gestartet. Wer die letzte Partie noch nicht nachgelesen hat, erfährt, wo sie jetzt steht.
// verpasst: Sie ging zu Ende, während hier niemand hinsah.
function revancheMelden(vorher, jetzt, gehoben) {
  if (!vorher || jetzt?.phase !== "legen" || ich === null) return;
  const verpasst = vorher.phase !== "ende" && gehoben, neue = verpasst || (vorher.phase === "ende" && jetzt.verlauf.length < vorher.verlauf.length && wieOftZurueck(jetzt) <= wieOftZurueck(vorher));
  if (!neue) return;
  const partie = letztePartie(), schon = gelesen || nachlese;
  gelesen = false;
  if (verpasst && partie) melden(`Die letzte Partie ist zu Ende: ${partie.namen.map((n, i) => `${n} ${zahl(partie.punkte[i])}`).join(", ")}. Nachlesen kannst du sie im Menü. Die Revanche läuft schon.`, 12000);
  else if (partie && !schon) melden("Die Revanche läuft. Die letzte Partie kannst du im Menü nachlesen.", 7000);
}

let netzStoerung = null;
function netzFehler(art) {
  netzStoerung = art;
  // Eine gelöschte Partie soll sich nicht bei jedem Öffnen wieder vordrängen.
  if (art === "weg") { netz.weg = true; netzEntfernen(netz.raum); }
  netzZeigen();
}

// ---------- Alle gleichzeitig ----------

const runden = rundenspiel({
  runde: () => stand?.runde ?? null, ich: () => ich, stand: () => stand,
  uhr(neu) { if (neu) { netz.uhr = neu; sichern({ leise: true }); } return netz.uhr ?? null; },
  bereit: () => imNetz && !netz.fach.offen, imNetz: () => imNetz, zeigen: () => netzZeigen(),
  nachlesen, zumNachlesen: () => Boolean(stand?.runde?.verlauf?.some(r => r.wer !== null)),
  einwerfen(aktion) { if (!netzEinwerfen({ ...aktion, wer: ich })) return false; if (stand) netzNachZug(aktion.typ); else netzZeigen(); return true; }
});

function rundenFragen() {
  const feld = namensFeld("Dein Name", lesen("name"), { required: true });
  const anzahl = el("fieldset", { klasse: "anzahl" }, el("legend", {}, "Wie viele Runden?"),
    ...RUNDEN.map(n => el("label", {}, el("input", { type: "radio", name: "runden", value: String(n ?? 0), checked: n === 10 }), el("span", {}, n ? String(n) : "Alle Steine"))));
  const form = el("form", { klasse: "stapel" }, feld, anzahl, el("button", { klasse: "haupt" }, "Weiter"));
  form.addEventListener("submit", e => {
    e.preventDefault();
    const sauber = saubererName(feld.value);
    if (!sauber) return;
    schreiben("name", sauber);
    document.activeElement?.blur();
    const neu = post.einwerfen(post.neuesFach(), { id: zufallsId(16), typ: "eroeffnen", art: GLEICHZEITIG, name: sauber, runden: Number(new FormData(form).get("runden")) || null, dauer: lesen("rundenzeit") ?? undefined }); // rundenzeit: zum Ausprobieren
    netzOeffnen({ ...briefkasten.neueEinladung(), ich: 0, name: sauber, fach: neu.fach });
  });
  bank.zeigen({ typ: "blatt", otter: mitspielende([0, 1, 2]), inhalt: [titel("Alle gleichzeitig"), satz("Jede Runde haben alle dieselben Steine und zwei Minuten Zeit. Kennt unsere Liste ein Wort nicht, stimmt ihr darüber ab."), form] });
}

function rundenLobby(da) {
  const leute = da.spieler.map(p => p.name), otter = leute.length > 1 ? mitspielende(leute.slice(0, PERSONEN_BIS).map((_, i) => i)) : "flasche";
  if (netz.fach.offen) return bank.zeigen({ typ: "blatt", otter, inhalt: [titel(ich ? "Du bist dabei" : "Lade die anderen ein"), satz(imNetz ? "Einen Moment …" : "Warte auf Internet …")] });
  bank.zeigen({ typ: "blatt", otter, inhalt: [titel(ich ? "Du bist dabei" : "Lade die anderen ein"),
    satz(ich ? `${leute[0]} startet, sobald alle da sind.` : leute.length > 1 ? "Sind alle da? Wer später kommt, kann noch einsteigen." : "Sobald jemand da ist, kannst du starten."),
    el("ul", { klasse: `dabei${leute.length > 8 ? " viele" : ""}`, "aria-label": "Wer schon da ist" }, ...leute.map(n => el("li", {}, n))),
    ...!ich && leute.length > 1 ? [blattKnopf("rundeStarten", `Los geht’s ${leute.length < ZU_WIE_VIELT.length ? `zu ${ZU_WIE_VIELT[leute.length]}` : `mit ${leute.length} Leuten`}`, "haupt")] : [],
    codeBild.bild.cloneNode(true),
    blattKnopf("einladen", ich ? "Noch jemanden einladen" : "Einladung schicken", !ich && leute.length < 2 ? "haupt" : "")] });
}

async function rundenMenue() {
  const mitten = stand && ["legen", "pruefen", "zeigen"].includes(stand.runde.phase), letzte = stand?.runde.phase !== "ende" && letztePartie();
  const wahl = await fragen("Menü", "", [["hilfe", "So geht’s"], ["einladen", "Noch jemanden einladen"], ...letzte ? [["nachlesen", "Letzte Partie nachlesen", "", endstandText(letzte)]] : [], ...geraetSchalter(), ...mitten ? [["aussteigen", "Aussteigen", "", "Die anderen spielen weiter."]] : []]);
  if (wahl === "hilfe") hilfeZeigen({ weg: GLEICHZEITIG });
  if (wahl === "einladen") einladungTeilen();
  if (wahl === "nachlesen") letzteNachlesen();
  if (wahl === "aussteigen" && await fragen("Wirklich aussteigen?", "Deine Punkte bleiben stehen. Über den Link kommst du wieder hinein.", [["ja", "Ja, aussteigen", "haupt"], ["nein", "Weiterspielen"]]) === "ja" && netzEinwerfen({ typ: "aussteigen", wer: ich })) zumStart(); // die Startseite schickt es ab, siehe abgleich.js
  geraetSchalten(wahl);
}

let gezeigt = null; // der Stand aus dem Fach, der gerade zu sehen ist
// Ein Entwurf, der gerade nicht auf dem Brett liegen kann: nach dem Neuladen, und solange ihr ein Wort nachschlagt. Siehe entwurf.js.
let entwurf = null;
function entwurfAuslegen() {
  const hier = platzHier();
  if (!entwurf || hier === null || stand.phase !== "legen") return;
  const { stand: neu, belegt } = auslegen(stand, hier, entwurf), gelegt = entwurf.steine.length && !neu.entwurf.length; // gelegt: Jemand aus dem Team hat die Steine benutzt
  entwurf = null;
  stand = gelegt && imTeam() ? ohneEntwurf(neu, ich) : neu;
  if (belegt.length) notiz = `${aufzaehlen(belegt)} ${belegt.length > 1 ? "kamen" : "kam"} zurück.`;
}

// Bringt den Stand aus dem Fach auf den Bildschirm.
function netzUebernehmen() {
  const neu = post.aktuell(netz.fach);
  if (!neu || neu.phase === "lobby") { stand = gezeigt = null; return; }
  if (stand && neu === gezeigt && !(stand.runde && stand.amZug !== (ich ?? 0))) return;
  const bild = istRunde(neu) ? alsPartie(neu, ich) : structuredClone(neu);
  if (stand && !stand.runde) vergleichen(stand, neu);
  if (stand?.phase === "legen" && platzHier() !== null) entwurf ??= entwurfVon(stand); // ein eigenes Wort, das zu spät kam, geht vor
  if (!stand) frisch = bild.zugNr === 1 && !ablage; // lagen die Steine hier schon, kommen sie nach dem Neuladen nicht noch einmal aus dem Beutel
  else if (bild.zugNr === 1 && stand.zugNr !== 1 && wieOftZurueck(neu) <= wieOftZurueck(stand)) frisch = true;
  if (stand && stand.zugNr !== bild.zugNr) notiz = null;
  // Hat die Person gelegt, deren Steine hier liegen, fehlt dem eigenen Vorschlag meistens etwas. Ein Rest ohne Sinn geht zurück.
  const geliehener = geliehen(), selbstGezogen = geliehener !== null && stand.zugNr !== neu.zugNr && neu.letzterZug?.wer === geliehener && neu.letzterZug.art !== "gepasst";
  gezeigt = neu;
  stand = bild;
  entwurfAuslegen();
  if (selbstGezogen && geliehen() !== null && !eigenesWort()) { stand = ohneEntwurf(stand, geliehen()); notiz = null; }
}

// Die anderen haben schon eine neuere Fassung. Die holt sich dieses Gerät von allein. Kommt sie nicht an, gibt es einen Knopf,
// der gründlicher lädt, und den Weg über den Browser. Sonst stünde man nach jedem Neuladen wieder vor demselben Blatt.
const GEHOLT = "wls.geholt", GEHOLT_MS = 10 * 60000;
let laedtNeu = false;
function neuereFassung() {
  let um = 0;
  try { um = Number(sessionStorage.getItem(GEHOLT)); if (Date.now() - um > GEHOLT_MS) sessionStorage.setItem(GEHOLT, String(Date.now())); }
  catch { um = Date.now(); } // lässt es sich nicht merken, dann nur mit dem Knopf, sonst hörte das Neuladen nie auf
  if (!laedtNeu && Date.now() - um > GEHOLT_MS) neuLaden("neueFassungHolen");
  if (laedtNeu) return bank.zeigen({ typ: "blatt", otter: schlaefer(), inhalt: [titel("Wortotter wird neu geladen"), satz("Es gibt eine neue Fassung. Gleich geht es hier weiter.")] });
  bank.zeigen({ typ: "blatt", inhalt: [titel("Lade Wortotter neu"), satz("Auf einem anderen Handy läuft eine neuere Fassung. Deine Partie bleibt erhalten."),
    blattKnopf("neuLaden", "Neu laden", "haupt"), satz("Hilft das nicht, kopiere den Link und öffne ihn im Browser.", "hinweis"), linkKopieren()] });
}
async function neuLaden(wie) {
  laedtNeu = true;
  try { await (await import("./fassung.js"))[wie](); } catch (e) { console.info("Neue Fassung:", e); }
  location.reload();
}

function netzZeigen() {
  if (netzStoerung) {
    leitung?.beenden();
    if (netzStoerung === "neuer") return neuereFassung();
    const alles = {
      kaputt: ["Das lässt sich nicht lesen", "Der Link passt nicht zu dieser Partie. Lass ihn dir noch einmal schicken."],
      weg: ["Diese Partie gibt es nicht mehr", "Partien ohne Zug werden nach 30 Tagen gelöscht."] }[netzStoerung];
    return bank.zeigen({ typ: "blatt", inhalt: [titel(alles[0]), satz(alles[1])] });
  }
  netzAbschicken();
  netzUebernehmen();
  const da = post.aktuell(netz.fach), gleichzeitig = istRunde(da);
  if (gleichzeitig && ich !== null && da.spieler[ich].raus) return bank.zeigen({ typ: "blatt", otter: "winkt", inhalt: [titel("Du bist ausgestiegen"), satz("Die anderen spielen weiter. Du kannst jederzeit wieder einsteigen."), blattKnopf("wiederDabei", "Wieder mitspielen", "haupt")] });
  if (stand && !willInsTeam && (ich !== null || netz.zuschauer && !fragtWer)) return zeigen();
  if (!da) return bank.zeigen({ typ: "blatt", otter: schlaefer(), inhalt: [titel(imNetz ? "Einen Moment …" : "Verbinde …"), ...imNetz ? [] : [satz("Dafür brauchst du Internet.")]] });
  if (ich === null && gleichzeitig) {
    const leute = da.spieler.filter(p => !p.raus).map(p => p.name), viele = leute.length > 4 ? `${aufzaehlen([...leute.slice(0, 3), `${leute.length - 3} weitere`])}` : aufzaehlen(leute), eins = leute.length === 1;
    return bank.zeigen({ typ: "nameFehlt", otter: mitspielende(leute.slice(0, PERSONEN_BIS).map((_, i) => i)), dazu: vielleichtInDerApp(), text: da.phase === "lobby" ? `${leute[0]} lädt dich zu einer Partie ein. Alle legen gleichzeitig, mit denselben Steinen.` : `${viele} ${eins ? "spielt" : "spielen"} gerade. Alle legen gleichzeitig, du kannst sofort einsteigen.` });
  }
  if (inTeams(da) && (da.phase === "lobby" ? !netz.zuschauer : willInsTeam && ich === null)) return teamsZeigen(da);
  if (ich === null) {
    const [erste, ...weitere] = da.spieler.map(p => p.name), lobby = da.phase === "lobby";
    if (fragtWer && !lobby) return werBistDu(da);
    // Ausgestiegen, und die anderen haben schon die Revanche begonnen.
    if (netz.name) return bank.zeigen({ typ: "blatt", otter: "winkt", inhalt: [titel("Die anderen spielen weiter"), satz("In dieser Partie bist du nicht mehr dabei."), blattKnopf("zuschauen", "Zuschauen", "haupt"), ...letztePartie() ? [el("button", { type: "button", "data-tun": "letzteNachlesen" }, "Letzte Partie nachlesen")] : []] });
    const otter = mitspielende(da.spieler.flatMap((p, i) => p.raus ? [] : [i]));
    if (lobby && inTeams(da)) return bank.zeigen({ typ: "blatt", otter, inhalt: [titel("Gleich geht es los"), satz("Die Teams stellen sich noch auf. Dann siehst du hier das Brett."), blattKnopf("mitspielen", "Doch mitspielen", "leise")] });
    if (lobby && netz.zuschauer) return bank.zeigen({ typ: "blatt", otter, inhalt: [titel("Gleich geht es los"),
      satz(`${weitere.length ? `${aufzaehlen([erste, ...weitere])} warten` : `${erste} wartet`} noch auf die anderen. Sobald alle da sind, siehst du hier das Brett.`), blattKnopf("mitspielen", "Doch mitspielen", "leise")] });
    // Neues Handy: Es ist noch ein Platz frei, oder die Partie läuft schon. Dann gibt es etwas zu sehen.
    if (lobby) return bank.zeigen({ typ: "nameFehlt", otter, dazu: [el("button", { type: "button", klasse: "leise", onclick: () => zuschauen(true) }, "Nur zuschauen"), ...vielleichtInDerApp()], text: `${erste} lädt dich zu einer Partie ein.${weitere.length ? ` ${aufzaehlen(weitere)} ${weitere.length > 1 ? "sind" : "ist"} schon dabei.` : ""}` });
    const vorbei = da.phase === "ende", leute = aufzaehlen(da.spieler.filter(p => vorbei || !p.raus).map(p => p.name));
    return bank.zeigen({ typ: "blatt", otter, inhalt: [titel(vorbei ? "Die Partie ist zu Ende" : "Die Partie läuft schon"),
      satz(vorbei ? `${leute} haben gespielt. Gibt es eine Revanche, kannst du zuschauen.` : `${leute} spielen gerade. Du kannst live zuschauen.`),
      blattKnopf("zuschauen", vorbei ? "Ergebnis ansehen" : "Zuschauen", "haupt"), ...inTeams(da) ? vorbei ? [] : [blattKnopf("insTeam", "In einem Team mitspielen")] : [blattKnopf("ichSpieleSchon", "Ich spiele schon mit", "leise")]] });
  }
  einladungZeigen(da);
}

const blattKnopf = (tun, text, klasse = "") => el("button", { type: "button", klasse, "data-tun": tun }, text);

const linkKopieren = () => el("button", { type: "button", klasse: "leise", async onclick() { try { await navigator.clipboard.writeText(briefkasten.netzEinladung(netz)); melden("Link kopiert"); } catch { melden("Kopieren hat nicht geklappt"); } } }, "Link kopieren");

// Ein Link öffnet sich auf dem iPhone immer im Browser. Wer Wortotter schon auf dem Home-Bildschirm hat, will vielleicht dort spielen.
const vielleichtInDerApp = () => istIOS && !istApp ? [
  el("p", { klasse: "hinweis" }, "Wortotter liegt schon auf deinem Home-Bildschirm? Kopiere den Link und tippe dort auf „Einladung annehmen“."),
  linkKopieren()
] : [];

// ---------- In Teams ----------

// wunsch: der eingegebene Name, solange noch kein Team gewählt ist. Erst dann gehört er diesem Handy, jemand anderes kann auch so heißen.
let willInsTeam = false; // Die Partie läuft schon, und jemand möchte noch dazu.
// Erst der Name, dann das Team. Wechseln kann man, bis es losgeht.
function teamsZeigen(da) {
  const lobby = da.phase === "lobby", [erste] = da.spieler.flatMap(p => p.team);
  if (!netz.person && netz.wunsch && teamVon(da, netz.wunsch) >= 0) { netz.wunsch = null; melden("Den Namen hat gerade jemand anderes genommen."); }
  if (!(netz.person ?? netz.wunsch)) return bank.zeigen({ typ: "nameFehlt", knopf: "Weiter", otter: "winkt", dazu: [...lobby ? [el("button", { type: "button", klasse: "leise", onclick: () => zuschauen(true) }, "Nur zuschauen")] : [], ...vielleichtInDerApp()],
    text: lobby ? `${erste} lädt dich zu einer Partie in Teams ein.` : "Danach wählst du dein Team." });
  const meins = ich ?? -1, otter = mitspielende(da.spieler.flatMap((p, i) => p.team.length && !p.raus ? [i] : []));
  if (!lobby || meins < 0) return bank.zeigen({ typ: "blatt", otter, inhalt: [titel("In welches Team?"), satz("Im Team seht ihr alle dieselben Steine. Legen muss nur eine Person."), teamwahl(da), blattKnopf("zuschauen", "Nur zuschauen", "leise")] });
  const fertig = da.spieler.filter(p => p.team.length).length > 1;
  einladungsbild();
  bank.zeigen({ typ: "blatt", otter, inhalt: [titel(`Du bist in ${da.spieler[meins].name}`), teamwahl(da, meins), codeBild.bild.cloneNode(true),
    ...netz.fach.offen ? [satz(imNetz ? "Einen Moment …" : "Warte auf Internet …")] : [el("button", { type: "button", klasse: fertig ? "" : "haupt", "data-tun": "einladen" }, "Einladung schicken"),
      ...fertig ? [el("button", { type: "button", klasse: "haupt", "data-tun": "losgehen" }, "Los geht’s")] : []],
    satz(fertig ? "Fangt an, wenn alle da sind. Wer später kommt, kann noch in ein Team." : "Es braucht mindestens zwei Teams. Zum Wechseln tippst du auf ein anderes.", "hinweis")] });
}

function teamWaehlen(team) {
  const da = post.aktuell(netz.fach), person = netz.person ?? netz.wunsch, schon = teamVon(da, person);
  if (da.spieler[schon]?.name === team) return;
  if (!netzEinwerfen({ typ: "insTeam", team, name: person, von: da.spieler[schon]?.name ?? null })) return;
  netz.person = person;
  netz.wunsch = null;
  willInsTeam = false;
  netz.zuschauer = false;
  fachSetzen(netz.fach);
  sichern();
  netzZeigen();
}

// Den Nebenraum gibt es, solange man in einem Team ist. Darin liegt von jeder Person der letzte Vorschlag.
let teamraum = null, ratschlaege = {}, gemeldet = null; // gemeldet: was davon schon einmal als Meldung zu sehen war
function teamraumStellen() {
  const zweck = imTeam() && !binRaus() && stand.phase !== "ende" ? stand.spieler[ich].name : null;
  if ((teamraum?.zweck ?? null) === zweck) return;
  teamraum?.raum.beenden();
  ratschlaege = {};
  teamraum = gemeldet = null;
  if (!zweck) return;
  netz.geraet ??= zufallsId(16);
  teamraum = { zweck, raum: nebenraum({ einladung: netz, zweck, passt: vorschlagPasst, aufNeues(alle) {
    ratschlaege = alle;
    if (stand && imTeam()) { ratMelden(); bank.zeichnen(); }
  } }) };
}
const teamrat = () => teamraum && imTeam() ? vorschlaege(stand, ich, ratschlaege) : [];
const hatRat = () => teamrat().some(v => !v.liegt);
// Was schon da war, als dieses Handy dazukam, steht nur in der Zeile.
function ratMelden() {
  const neu = teamrat().filter(v => v.geraet !== netz.geraet && !gemeldet?.has(`${v.geraet}${v.um}`));
  if (gemeldet && neu.length && !document.hidden) { const [v] = neu; melden(`${v.name} schlägt ${aufzaehlen(v.woerter)} vor, ${punkteText(v.punkte)}.`); ton.klopfen(0.5); ticken(20); }
  gemeldet = new Set(Object.entries(ratschlaege).map(([geraet, e]) => `${geraet}${e.um}`));
}

function vorschlagKnopf(klasse = "") {
  const schon = teamrat().some(v => v.liegt);
  return knopf("vorschlagen", schon ? "Vorgeschlagen ✓" : "Vorschlagen", { klasse, aus: schon || !pruefeEntwurf(stand.brett, stand.entwurf).gueltig });
}
function vorschlagen() {
  if (!teamraum || !pruefeEntwurf(stand.brett, stand.entwurf).gueltig) return;
  teamraum.raum.setzen(netz.geraet, { name: netz.person, partie: entwurfVon(stand).partie, steine: stand.entwurf.map(({ stein, feld, buchstabe }) => ({ stein, feld, buchstabe })) });
  ticken();
  const andere = stand.spieler[ich].team.filter(n => n !== netz.person);
  melden(`${aufzaehlen(andere)} ${andere.length > 1 ? "sehen" : "sieht"} deinen Vorschlag.`);
}
// Legt einen Vorschlag hin, als hätte man es selbst getan. Der eigene Entwurf geht dafür zurück aufs Bänkchen.
function ratAnnehmen(geraet) {
  const v = teamrat().find(v => v.geraet === geraet);
  if (!v || !darfSetzen()) return;
  notiz = null;
  stand = auslegen(ohneEntwurf(stand, ich), ich, { partie: stand.auslosung.join("-"), steine: v.steine, marke: null, inHand: null }).stand;
  ton.klack(0.8);
  sichern({ leise: true });
  zeigen();
}

function einladungsbild() {
  const url = briefkasten.netzEinladung(netz);
  if (codeBild.text === url) return;
  codeBild = { text: url, bild: el("div", { klasse: "k-code", role: "img", "aria-label": "QR-Code mit der Einladung" }) };
  const { bild } = codeBild;
  qrBild(url).then(svg => { bild.replaceChildren(svg); if (codeBild.bild === bild) netzZeigen(); }, () => {});
}

function einladungZeigen(da) {
  const leute = da.spieler.map(p => p.name), erwartet = da.erwartet ?? 2, mehrere = erwartet > 2;
  einladungsbild();
  if (istRunde(da)) return rundenLobby(da);
  const kopfzeile = titel(ich ? "Du bist dabei" : mehrere ? "Lade die anderen ein" : "Lade jemanden ein");
  const otter = leute.length > 1 ? mitspielende(leute.map((_, i) => i)) : "flasche"; // allein mit Flaschenpost, dann für jede Person einer
  // Vor der Bestätigung führt die Einladung noch ins Leere.
  if (netz.fach.offen) return bank.zeigen({ typ: "blatt", otter, inhalt: [kopfzeile, satz(!imNetz ? "Warte auf Internet …" : leute.length > 1 ? "Einen Moment …" : "Die Einladung wird vorbereitet …")] });
  bank.zeigen({ typ: "blatt", otter, inhalt: [kopfzeile,
    satz(!mehrere ? "Es geht los, sobald jemand dazukommt." : `Es geht los, sobald ihr zu ${ZU_WIE_VIELT[erwartet]} seid.`),
    ...mehrere ? [el("ul", { klasse: "dabei", "aria-label": "Wer schon da ist" }, ...leute.map(n => el("li", {}, n)), ...Array.from({ length: erwartet - leute.length }, () => el("li", { klasse: "frei" }, "frei")))] : [],
    codeBild.bild.cloneNode(true),
    el("button", { type: "button", klasse: "haupt", "data-tun": "einladen" }, "Einladung schicken"),
    ...!ich && leute.length > 1 ? [el("button", { type: "button", "data-tun": "losgehen" }, `Schon zu ${ZU_WIE_VIELT[leute.length]} anfangen`)] : [],
    satz("Wer den Link hat, kann mitspielen oder zuschauen und dabei alle Steine sehen.", "hinweis")] });
}
const ZU_WIE_VIELT = ["", "", "zweit", "dritt", "viert", "fünft", "sechst", "siebt", "acht", "neunt", "zehnt", "elft", "zwölft"];

// Zu zwanzigst schicken zum Ende der Runde alle gleichzeitig, und der Briefkasten nimmt von zwei Briefen nur den ersten. Wer zu spät war,
// wartet kurz und verschieden lang, sonst stoßen alle immer wieder zusammen und der Briefkasten sperrt sie aus.
let zusammengestossen = false, nachruecken = null;
function netzAbschicken() {
  if (!netz.fach.offen || !imNetz || nachruecken || gesendet === netz.fach.offen) return;
  if (zusammengestossen) {
    nachruecken = setTimeout(() => { nachruecken = null; zusammengestossen = false; if (!netzStoerung) netzAbschicken(); }, Math.random() * Math.min(1800, 90 * netz.fach.offen.stand.spieler.length));
    return;
  }
  if (netz.fach.offen.hier) { netz.fach = post.abgeschickt(netz.fach); sichern(); }
  const { offen } = netz.fach;
  gesendet = offen;
  clearTimeout(wartend);
  // Kommt keine Antwort, holt eine frische Leitung den Stand und schickt noch einmal.
  wartend = setTimeout(() => { if (netz.fach.offen === offen) leitung.sofort(); }, 6000);
  leitung.senden(offen);
}

function netzEinwerfen(aktion) {
  const e = post.einwerfen(netz.fach, { id: zufallsId(16), zugNr: post.aktuell(netz.fach)?.zugNr ?? 0, zurueck: wieOftZurueck(post.aktuell(netz.fach) ?? {}), ...aktion });
  if (!e.ok) { fehler(e.fehler); return false; }
  aufheben(post.aktuell(netz.fach), post.aktuell(e.fach));
  fachSetzen(e.fach);
  sichern();
  return true;
}

function netzHandeln({ typ, wer: am, person, steine, gueltig }) {
  const vorher = stand, wort = typ === "zugLegen"; // in stand liegt noch der eigene Entwurf
  if (!netzEinwerfen({ typ: wort ? "wort" : typ, wer: typ === "beenden" ? ich : am, person, steine: wort ? stand.entwurf : steine, gueltig,
    ...["anzweifeln", "stimmen"].includes(typ) ? { gegen: vorher.offen?.wer } : {} })) return false;
  netzNachZug(typ);
  return true;
}

function netzNachZug(typ) {
  const vorher = stand;
  notiz = null;
  if (["anzweifeln", "zweifelZurueckziehen", "stimmen", "annehmen", "poken", "abgeben", "auswerten"].includes(typ)) { if (stand.phase === "legen") entwurf ??= entwurfVon(stand); } else entwurf = null; // sonst ist der Entwurf gelegt oder hinfällig
  stand = null;
  netzUebernehmen();
  if (typ === "zugLegen") netz.gelegt = wortKennung(stand); // im Team weiß sonst niemand, wer es war
  sichern(); // eben lag der Entwurf noch da
  if (typ === "neuePartie") { frisch = true; gelesen = false; }
  if (typ === "zugLegen") rueckfristStarten(meinZug());
  if (typ === "zuruecknehmen") frisch = false; // auch nach dem allerersten Wort
  klingen(vorher, stand);
  netzZeigen();
}

async function netzName(eingabe) {
  const name = saubererName(eingabe), da = post.aktuell(netz.fach);
  if (!name || !da) return;
  if (inTeams(da)) {
    const platz = teamVon(da, name);
    if (platz >= 0 && await fragen("Bist du das?", `${name} ist schon in ${da.spieler[platz].name}.`, [["ja", "Ja, hier weiterspielen", "haupt"], ["nein", "Nein"]]) !== "ja") return fehler("Den Namen gibt es hier schon");
    if (platz < 0) netz.wunsch = name; else { netz.person = name; netz.zuschauer = willInsTeam = false; fachSetzen(netz.fach); }
    sichern();
    return netzZeigen();
  }
  const schon = da.spieler.find(p => p.name.toLowerCase() === name.toLowerCase());
  if (schon) {
    // Den Link im Browser geöffnet und dann noch einmal in der App: Die Person ist schon dabei.
    if (istRunde(da) && schon.raus) { netz.name = schon.name; if (!netzEinwerfen({ typ: "beitreten", wer: 0, name: schon.name })) netz.name = null; return netzZeigen(); }
    if ((istRunde(da) || (da.erwartet ?? 2) > 2) && await fragen("Bist du das?", `${schon.name} ist schon dabei.`, [["ja", "Ja, hier weiterspielen", "haupt"], ["nein", "Nein"]]) === "ja") return netzPlatz(schon.name);
    return fehler("Den Namen gibt es hier schon");
  }
  netz.name = name;
  // Sicher ist der Platz erst, wenn der Server zugestimmt hat. War jemand schneller, fragt netzZeigen() neu.
  if (!netzEinwerfen({ typ: "beitreten", wer: da.spieler.length, name })) { netz.name = null; return; }
  netzZeigen();
}

function netzPlatz(gewaehlt) {
  if (!post.aktuell(netz.fach)?.spieler.some(p => p.name === gewaehlt)) return;
  fragtWer = netz.zuschauer = false;
  netz.leiht = null;
  netz.name = gewaehlt;
  fachSetzen(netz.fach);
  sichern();
  netzZeigen();
}

// Auch wer aus der Partie ausgestiegen ist und bei der Revanche fehlt, kann zuschauen. Dann ist der alte Platz vergessen.
function zuschauen(ja) {
  fragtWer = willInsTeam = false;
  netz.zuschauer = ja;
  netz.name = netz.person = netz.wunsch = netz.ich = ich = netz.leiht = null;
  sichern();
  netzZeigen();
}

// Den Link noch einmal geöffnet, in einem anderen Browser oder auf einem neuen Handy: Dann gehört einer der Plätze diesem Gerät.
let fragtWer = false;
function werBistDu(da) {
  fragtWer = true;
  bank.zeigen({ typ: "blatt", otter: "winkt", inhalt: [titel("Wer bist du?"), satz("Nur für alle, die schon mitspielen und jetzt an diesem Gerät weitermachen."),
    el("div", { klasse: "stapel" }, ...da.spieler.filter(p => !p.raus).map(p => el("button", { type: "button", "data-tun": `platz:${p.name}` }, p.name))),
    el("button", { type: "button", klasse: "leise", "data-tun": "zuschauen" }, "Doch nur zuschauen"), ...vielleichtInDerApp()] });
}

// Solange der eigene Zug noch nicht draußen ist oder die Verbindung fehlt, steht das da. Sonst null, dann steht dort der letzte Zug.
function netzSatz() {
  if (weg !== "netz") return null;
  if (netz.fach.offen) return imNetz ? "Wird gesendet …" : "Kein Internet. Dein Zug ist gespeichert und geht raus, sobald es wieder klappt. Lass die App dafür offen.";
  return imNetz ? null : "Verbinde … Vielleicht ist das nicht der neueste Stand.";
}

// ---------- Knöpfe ----------

// true: erledigt. Alles andere macht baenkchen.js wie gewohnt.
function tun(was) {
  const taten = {
    start: zumStart,
    aufdecken() {
      zu = gerade = false;
      if (weitergereicht) weitergereicht = gemalt = gesehen = null;
      if (stand.offen) { stand = { ...stand, offen: { ...stand.offen, davor: undefined } }; sichern(); } // wer jetzt schaut, spielt weiter
      zeigen();
    },
    zuruecknehmen,
    ...weg === "code" || stand?.runde ? { zugLegen: legen } : {},
    rundeStarten: () => runden.beginnen("starten"),
    wiederDabei() { if (netzEinwerfen({ typ: "beitreten", wer: ich, name: netz.name })) netzZeigen(); },
    annehmen() { if (stand?.phase === "ende" && stand.offen) handeln({ typ: "annehmen", wer: weg === "netz" ? ich : "ipad" }); },
    gilt: () => urteilen(true),
    giltNicht: () => urteilen(false),
    revanche: () => revancheFragen(revanche),
    scannen: codeScannen,
    brettStattCode() { brettStattCode = !brettStattCode; zeigen(); },
    codeFertig() { code.zeigen = null; sichern(); zeigen(); },
    codeZeigen() { code.zeigen = code.letzter; sichern(); zeigen(); },
    einladen: einladungTeilen,
    letzteNachlesen,
    punktezettel: () => zettelZeigen(stand, wer()),
    spicken: () => spicken(dabei(stand).map(name), !alleOffen()),
    mitraetseln: mitraetselnAb,
    leihWechseln,
    leihEnde: () => leihen(null),
    tribuene: () => tribuene.oeffnen({ mitraetseln: () => leihen(name(stand.amZug)) }),
    zuschauen: () => zuschauen(true),
    mitspielen: () => zuschauen(false),
    ichSpieleSchon: () => werBistDu(post.aktuell(netz.fach)),
    insTeam() { willInsTeam = true; netzZeigen(); },
    vorschlagen,
    losgehen() { if (netzEinwerfen({ typ: "starten", wer: ich })) netzZeigen(); },
    ...weg === "reihum" && stand?.offen && dabei(stand).length > 2 ? { anzweifeln: werZweifelt } : {},
    ...stand?.runde ? runden.taten : {},
    neuLaden() { neuLaden("vonVorn"); netzZeigen(); }
  };
  const baenkchen = /^baenkchen(\d)$/.exec(was), platz = /^platz:(.+)$/.exec(was), team = /^team:(.+)$/.exec(was), rat = /^vorschlag:(.+)$/.exec(was);
  if (baenkchen) { const i = Number(baenkchen[1]); spicken([name(i)], !liegtOffen(i)); return true; }
  if (platz) { netzPlatz(platz[1]); return true; }
  if (team) { teamWaehlen(team[1]); return true; }
  if (rat) { ratAnnehmen(rat[1]); return true; }
  if (!Object.hasOwn(taten, was)) return false;
  taten[was]();
  return true;
}

// Auf einem gemeinsamen Gerät ist nicht zu sehen, wer da tippt. Es geht um die Strafe.
async function werZweifelt() {
  const { zugNr, offen, einstellungen } = stand;
  const wahl = await fragen("Wer zweifelt?", `Dann schlagt ihr zusammen nach.${einstellungen.strafeAnzweifeln ? ` ${offen.woerter.length > 1 ? "Gelten alle Wörter" : "Gilt das Wort"} doch, kostet es diese Person ${STRAFE_ANZWEIFELN} Punkte.` : ""}`,
    [...dabei(stand).filter(i => i !== offen.wer).map(i => [String(i), name(i)]), ["nein", "Abbrechen"]]);
  if (/^\d$/.test(wahl) && stand.zugNr === zugNr && stand.offen) handeln({ typ: "anzweifeln", wer: Number(wahl) });
}

// ---------- Aufgeben und Auszählen ----------

const spielt = () => stand && ["legen", "nachschlagen"].includes(stand.phase) && !binRaus() && !schautZu();
// Mit Codes erfährt das andere Handy nur dann davon, wenn dieses hier gerade am Zug ist und danach einen Code zeigt.
const amCode = () => weg !== "code" || (stand.amZug === ich && !codeOffen());
// Auszählen beendet die Partie für alle und nimmt das Wort davor an. Deshalb geht es überall nur im eigenen Zug.
const darfAuszaehlen = () => spielt() && stand.phase === "legen" && amCode() && (ich === null || stand.amZug === ich);

async function auszaehlenFragen() {
  if (!darfAuszaehlen()) return;
  const { zugNr } = stand, zurueck = wieOftZurueck(stand);
  if (!await auszaehlenSicher(stand.offen?.woerter.map(w => w.wort))) return;
  if (!stand || !darfAuszaehlen() || stand.zugNr !== zugNr || wieOftZurueck(stand) !== zurueck) return melden("Zu spät, es ging schon weiter.");
  handeln({ typ: "beenden", wer: "ipad", person: ich });
}

// Auf einem gemeinsamen Gerät ist nicht zu sehen, wer da tippt.
async function aufgebenFragen() {
  let person = ich;
  if (ich === null) {
    const wahl = await fragen("Wer gibt auf?", "", dabei(stand).map(i => [String(i), name(i)]));
    if (!/^\d$/.test(wahl)) return;
    person = Number(wahl);
  } else if (!await aufgebenSicher(`${ihr("", "Damit gibt euer ganzes Team auf. ")}${aufgebenFolge(dabei(stand).filter(i => i !== ich).map(name))}`)) return;
  if (spielt() && amCode()) handeln({ typ: "aufgeben", wer: person });
}

let urteilAb = 0;
function urteilen(gueltig) {
  if (Date.now() < urteilAb) return;
  urteilAb = Date.now() + 500; // das Urteil lässt sich nicht zurücknehmen
  handeln(weg === "netz" ? { typ: "stimmen", wer: ich, gueltig } : { typ: "urteil", wer: "ipad", gueltig });
}

// Muss auch verstehen, wer noch nie von Wortotter gehört hat.
// Läuft die Partie schon, führt derselbe Link zum Zuschauen.
const einladungTeilen = () => linkTeilen(istRunde(post.aktuell(netz.fach)) ? "Spielst du mit Wortotter? 🦦 Alle haben dieselben Steine und zwei Minuten Zeit, das beste Wort kommt aufs Brett. Tippe auf den Link und gib deinen Namen ein, einsteigen geht jederzeit. Du brauchst keine App und keine Anmeldung."
  : inTeams(post.aktuell(netz.fach)) ? `Lust auf eine Partie Wortotter in Teams? 🦦 Jedes Team teilt sich ein Bänkchen und berät, was es legt. Tippe auf den Link${stand ? "" : " und gib deinen Namen ein, dann wählst du dein Team"}.${stand ? " Die Partie läuft schon, du kannst noch in ein Team einsteigen oder zuschauen." : ""} Du brauchst keine App und keine Anmeldung.` : stand ? `${aufzaehlen(dabei(stand).map(name))} spielen gerade Wortotter. 🦦 Tippe auf den Link und schau live zu. Du brauchst keine App und keine Anmeldung.`
  : "Lust auf eine Partie Wortotter? 🦦 Wir legen abwechselnd Wörter, wann immer es gerade passt. Tippe auf den Link und gib deinen Namen ein, dann geht es los. Du brauchst keine App und keine Anmeldung.", briefkasten.netzEinladung(netz));

// Zu zwanzigst stehen nur die vorn da.
const endstandText = ({ namen, punkte }) => `${namen.slice(0, 6).map((n, i) => `${n} ${zahl(punkte[i])}`).join(", ")}${namen.length > 6 ? " …" : ""}`;

async function menueZeigen() {
  if (stand?.runde) return rundenMenue();
  const letzte = stand?.phase === "ende" ? null : letzteHier(); // am Ende liegt der Zettel mit der Ecke da
  const andere = spielt() ? dabei(stand).filter(i => i !== ich).map(name) : [];
  const wahl = await fragen("Menü", spielt() && !amCode() ? "Aufgeben und auszählen geht, wenn du am Zug bist." : inTeams(stand) ? teamListe(stand) : "", [
    ["hilfe", "So geht’s"],
    ...letzte ? [["nachlesen", "Letzte Partie nachlesen", "", endstandText(letzte)]] : [],
    ...weg === "code" && code.letzter && !code.zeigen ? [["code", "Letzten Code zeigen"]] : [],
    ...weg === "code" && stand?.phase === "ende" && !andereStarten() ? [["scannen", "Code scannen"]] : [], // falls das andere Handy doch schon angefangen hat
    ...weg === "netz" ? [["einladen", inTeams(stand) ? "Jemanden einladen" : "Zum Zuschauen einladen"]] : [],
    ...schautZu() && stand?.phase !== "ende" ? [inTeams(stand) ? ["insTeam", "In einem Team mitspielen"] : ["ichSpieleSchon", "Ich spiele schon mit", "", "An diesem Gerät weitermachen"]] : [],
    ...weg === "netz" && stand && !darfSpicken() ? [zurufe.schalter()] : [],
    ...geraetSchalter().filter(([was]) => was !== "locker" || !schautZu()), // zum Verrutschen liegt da nichts
    ...beendenKnoepfe({
      aufgeben: !spielt() || !amCode() ? null : ich !== null ? aufgebenFolge(andere) : zuZweit() ? "Die andere Person gewinnt." : "Die anderen spielen weiter.",
      auszaehlen: darfAuszaehlen() ? "Übrige Steine werden abgezogen." : null
    })
  ]);
  if (wahl === "hilfe") hilfeZeigen({ weg });
  if (wahl === "nachlesen") letzteNachlesen();
  if (wahl === "zurufe") zurufe.schalten();
  if (wahl === "code") tun("codeZeigen");
  if (wahl === "scannen") codeScannen();
  if (wahl === "einladen") einladungTeilen();
  if (wahl === "ichSpieleSchon") werBistDu(post.aktuell(netz.fach));
  if (wahl === "insTeam") tun("insTeam");
  if (wahl === "aufgeben") aufgebenFragen();
  if (wahl === "auszaehlen") auszaehlenFragen();
  geraetSchalten(wahl);
}
