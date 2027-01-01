// Das iPad: hält die Partie, zeigt das Brett und ist die einzige Stelle, die den Spielstand ändert.

import { ANZAHL_STEINE, PERSONEN_BIS, bonusAuf, feldName, feldPos, steinInfo, pruefeEntwurf, istJoker, sieger } from "./regeln.js";
import { neuerStand, ausfuehren, fuerSmartphone, sitzVon, spieltAllein, dabei, darfZweifeln, zweiflerVon, saubererName, rechnungVon, anheben, pruefeStand, neueKennung, alsDatei, ausDatei } from "./partie.js";
import { einladung, vermittlerOptionen, zufallsId } from "./verbindung.js";
import { brettseite } from "./tisch.js";
import {
  $, el, lesen, schreiben, melden, fragen, einsetzen, beiTun, steinBild, ruhig,
  steineText, aufzaehlen, wessen, imWasser, zumStart, auszaehlenSicher, revancheFragen, revancheFrageZu, beiTippWeiter, danebenSchliesst, linkTeilen as teilen
} from "./hilfen.js";
import * as buehne from "./buehne.js";
import * as beutel from "./beutel.js";
import * as lage from "./lage.js";
import * as neigung from "./neigung.js";
import * as zettel from "./zettel.js";
import * as eingabe from "./eingabe.js";
import { qrBild } from "./qrbild.js";
import { toeneSchalten } from "./ton.js";
import { aufheben, letztePartie, zuletztMerken } from "./wege.js";
import { nachleseFuerHandy } from "./verlauf.js";
import { mitspielende, schlaefer } from "./garderobe.js";
import * as ecke from "./ecke.js";
import { hilfeZeigen } from "./spielhilfe.js";
import { aufgegebenSatz } from "./baenkchen.js";

const BONUS = { T: ["3W", "Dreifacher Wortwert"], D: ["2W", "Doppelter Wortwert"], t: ["3B", "Dreifacher Buchstabenwert"], d: ["2B", "Doppelter Buchstabenwert"] };
const SERVER = { verbinde: "verbindet", verbunden: "verbunden", belegt: "alte Anmeldung läuft noch aus", gestoert: "nicht erreichbar" };
const VOM_HANDY = ["steinWaehlen", "zugLegen", "zuruecknehmen", "zurueckholen", "passen", "tauschen", "anzweifeln", "zweifelZurueckziehen", "annehmen", "sortieren", "aufgeben", "poken"];
const AUFFRISCHEN_MS = 45000;
const STOSS_AB = 1.8; // m/s², ein Finger auf dem Glas bleibt darunter
const URTEIL_SPERRE_MS = 500; // das Urteil lässt sich nicht zurücknehmen, deshalb kein Tipp aus Versehen

let stand, netz, vermittler = lesen("vermittler") ?? "", vermittlerStatus = "verbinde";
let codeOffen = false, codeSpaeter = false; // Code für Handys ohne Verbindung: auf Wunsch gezeigt, gerade zurückgestellt
let alleinWartet = false; // „Allein spielen“ ohne Handy: Das erste, das sich meldet, startet die Partie
let vergeblich = false;   // Ein Handy klopft an, aber es kommt keine Leitung zustande
let tauscht = null;       // Lobby: Kennung des Handys, dessen Platz gerade getauscht wird
let qrOffen = false, qrInhalt = "", letzteAblage = { feld: null, zeit: 0 }, gespeichert = true, urteilAb = 0;
const aktiv = new Map();       // Gerätekennung → neueste Leitung
const leitungen = new Set();   // alle Leitungen, die sich gemeldet haben, auch ohne Platz
const erledigt = new Set();    // Kennungen verarbeiteter Nachrichten

const frischerStand = (mehr = {}) => neuerStand({ raum: zufallsId(), vermittlerToken: zufallsId(), ...mehr });
const verbunden = i => Boolean(stand.spieler[i]) && aktiv.has(stand.spieler[i].token);
const alleVerbunden = () => stand.spieler.map((_, i) => verbunden(i));
const personVon = leitung => aktiv.get(leitung.geraet) === leitung ? sitzVon(stand, leitung.geraet) : -1;
const nameVon = leitung => stand.spieler.find(p => p.token === leitung.geraet).name;

// ---------- Start ----------

// Nur ein Tab darf das Brett sein, sonst überschreiben sich zwei Partien.
export async function brettStarten() {
  if (navigator.locks && !(await sperreHolen())) {
    await fragen("Wortotter ist schon woanders offen", "", [["hier", "Hier weiterspielen", "haupt"]]);
    await sperreHolen(true);
  }
  starten();
}

function sperreHolen(uebernehmen = false) {
  return new Promise(async fertig => {
    // Nach dem Neuladen gibt die alte Seite die Sperre erst nach einem Augenblick frei.
    for (let i = 0; i < (uebernehmen ? 1 : 8); i++) {
      const bekommen = await new Promise(ja => {
        navigator.locks.request("wls-brett", uebernehmen ? { steal: true } : { ifAvailable: true }, sperre => {
          ja(Boolean(sperre));
          return sperre ? new Promise(() => {}) : undefined;
        }).catch(() => abgeloest());
      });
      if (bekommen) return fertig(true);
      await new Promise(ja => setTimeout(ja, 250));
    }
    fertig(false);
  });
}

function abgeloest() {
  netz?.beenden();
  netz = null;
  document.body.replaceChildren(el("main", { klasse: "blatt" },
    el("h1", {}, "Wortotter ist schon woanders offen"),
    el("button", { klasse: "haupt", onclick: () => location.reload() }, "Hier weiterspielen")));
}

function starten() {
  const alt = anheben(lesen("partie"));
  const brauchbar = alt && !pruefeStand(alt) && alt.raum && alt.vermittlerToken;
  stand = brauchbar ? alt : frischerStand();
  if (alt && !brauchbar) melden("Die letzte Partie ließ sich nicht öffnen.", 6000);
  navigator.storage?.persist?.().catch(() => {});

  $("#brettseite").hidden = false;
  brettAufbauen();
  zettel.aufbauen();
  eingabe.aufbauen({ stand: () => stand, handeln, neuZeichnen: () => zeichnen() });
  bedienungAnschliessen();
  sichern();
  verbindungStarten();
  zeichnen();
  neigung.lauschen({ ab: STOSS_AB, ziehen: gezogen, kippen: gekippt, stoss: gestossen });

  let versteckt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) versteckt = Date.now();
    else if (Date.now() - versteckt > 3000) { protokollieren("iPad wieder wach"); netz?.auffrischen(); }
  });
  // Beim Verlassen sauber abmelden, dann ist die Kennung nach dem Neuladen sofort wieder frei.
  window.addEventListener("pagehide", () => netz?.beenden());
  // Fehlt jemand, könnte auch die Anmeldung beim Vermittler unbemerkt tot sein.
  setInterval(() => {
    const fehlt = stand.phase === "lobby" ? alleVerbunden().filter(Boolean).length < PERSONEN_BIS : dabei(stand).some(i => !verbunden(i));
    if (fehlt && !document.hidden && vermittlerStatus === "verbunden" && !netz?.imAufbau()) netz?.auffrischen();
  }, AUFFRISCHEN_MS);
}

function verbindungStarten() {
  netz?.beenden();
  netz = null;
  aktiv.clear();
  leitungen.clear();
  vergeblich = false;
  if (stand.offline) return; // die Handys erfahren alles aus dem QR-Code
  netz = brettseite({
    raum: stand.raum, token: stand.vermittlerToken, vermittler,
    aufNachricht: empfangen,
    aufGetrennt(leitung) {
      leitungen.delete(leitung);
      leitung.frage?.abort();
      if (aktiv.get(leitung.geraet) !== leitung) return;
      const person = personVon(leitung);
      aktiv.delete(leitung.geraet);
      if (person >= 0) protokollieren(`${nameVon(leitung)} getrennt`);
      verteilen();
      zeichnen();
    },
    aufVermittler(status) {
      if (status !== vermittlerStatus && status !== "verbinde") protokollieren(`Server: ${SERVER[status]}`);
      vermittlerStatus = status;
      zeichnen();
    },
    aufVergeblich(ja) { if (ja !== vergeblich) { vergeblich = ja; zeichnen(); } },
    aufRaumVerloren() {
      neuerRaum();
      protokollieren("Neuer QR-Code");
    }
  });
}

function neuerRaum() {
  stand = { ...stand, raum: zufallsId(), vermittlerToken: zufallsId() };
  qrOffen = true;
  sichern();
  verbindungStarten();
  zeichnen();
}

// ---------- Spielstand ändern ----------

function sichern() {
  if (stand.phase !== "lobby") zuletztMerken("brett"); // ab der ersten Partie öffnet sich hier immer das Brett
  const ok = schreiben("partie", stand);
  if (!ok && gespeichert) melden("Die Partie wird hier nicht gespeichert. Sichere sie über das Menü.", 8000);
  gespeichert = ok;
}

// Einziger Weg, auf dem sich der Spielstand ändert. Liefert { ok, fehler }.
function handeln(aktion) {
  const ergebnis = ausfuehren(stand, aktion);
  // Erst kommt die Siegfeier, dann knickt am Zettel die Ecke um. Ein zurückgezogener Zweifel wird nicht noch einmal gefeiert.
  if (ergebnis.ok && ergebnis.stand.phase === "ende" && stand.phase !== "ende") feiert = aktion.typ === "zweifelZurueckziehen" ? null : {};
  if (ergebnis.ok) uebernehmen(ergebnis.stand, inszenieren(aktion, stand, ergebnis.stand));
  return ergebnis;
}

function uebernehmen(neu, danach) {
  const plaetze = s => JSON.stringify([s.phase === "lobby", s.spieler.map(p => p.token)]);
  const andereLeute = plaetze(neu) !== plaetze(stand);
  if (neu.phase !== stand.phase) urteilAb = Date.now() + URTEIL_SPERRE_MS;
  const fertig = aufheben(stand, neu);
  const offlineGewechselt = Boolean(neu.offline) !== Boolean(stand.offline);
  if (neu.offline?.nr !== stand.offline?.nr || neu.phase !== stand.phase) codeSpaeter = codeOffen = false;
  if (neu.phase !== "ende") { revancheFrageZu(); wortfrage?.abort(); nachlese?.schliessen(); }
  stand = neu;
  sichern();
  if (offlineGewechselt) verbindungStarten();
  if (andereLeute) for (const l of leitungen) begruessen(l); else verteilen();
  // Mit der Revanche ist auch das letzte Wort angenommen, die Handys haben die Partie davor dann noch nicht.
  if (fertig && neu.phase !== "ende") for (const l of aktiv.values()) nachleseSenden(l, { typ: "nachlese", partie: fertig });
  zeichnen();
  danach?.();
}

// ---------- Bewegung ----------

let feiert = null;        // solange der Sieg noch gefeiert wird, bleibt der Zettel, wie er ist
let auftritt = null;      // solange ein Zug vorgezählt wird, wartet der Zettel darauf

// Bereitet zu einer Aktion die passende Bewegung vor. Läuft vor dem Neuzeichnen,
// der Rückgabewert danach. Neuladen und Wiederverbinden kommen hier nie vorbei.
function inszenieren(aktion, alt, neu) {
  const vorher = new Set(alt.entwurf.map(e => e.feld)), nachher = new Set(neu.entwurf.map(e => e.feld));
  if (nachher.size > vorher.size || alt.phase === "ende") buehne.abbrechen();

  if (aktion.typ === "zugLegen") return wertungVorbereiten(alt, neu);
  if (aktion.typ === "zuruecknehmen") { // vielleicht wird das Wort gerade noch vorgezählt oder der Sieg gefeiert
    buehne.abbrechen();
    auftritt = feiert = null;
    return buehne.abnehmen(alt.offen.steine.map(s => s.feld));
  }
  if (aktion.typ === "tauschen") return () => beutel.tauschen(neu.beutel.length, neu.letzterZug.anzahl);
  if (["starten", "alleinStarten", "offlineStarten", "neuePartie"].includes(aktion.typ)) {
    const eingepackt = buehne.einpacken(Object.keys(alt.brett), { takt: 7 });
    beutel.halten();
    return () => eingepackt.then(() => auslosen(neu));
  }
  if (neu.phase === "ende" && ["beenden", "passen", "aufgeben"].includes(aktion.typ)) return () => siegFeiern();
  if (aktion.typ === "urteil") {
    const felder = alt.offen.steine.map(s => s.feld);
    if (aktion.gueltig) return () => { buehne.nicken(felder); if (neu.phase === "ende") siegFeiern(); };
    const eingepackt = buehne.einpacken(felder);
    beutel.halten(); // voller wird er erst, wenn die Steine angekommen sind
    return () => eingepackt.then(() => {
      beutel.loslassen(stand.beutel.length);
      if (stand.phase === "ende") siegFeiern();
    });
  }
  const weg = [...vorher].filter(f => !nachher.has(f)), dazu = [...nachher].filter(f => !vorher.has(f));
  if (weg.length) buehne.abnehmen(weg);
  return () => dazu.forEach(buehne.landen);
}

function wertungVorbereiten(alt, neu) {
  const { woerter, extra } = pruefeEntwurf(alt.brett, alt.entwurf), wer = alt.amZug;
  const meiner = auftritt = {};
  return () => buehne.wertungZeigen({
    woerter, extra,
    aufschreiben() {
      if (auftritt !== meiner) return;
      zettel.vormerken(platzVon(wer), null);
      zettel.schreiben(platzVon(wer), rechnungVon(neu, wer, false));
    }
  }).then(() => {
    if (auftritt !== meiner) return;
    auftritt = null;
    zeichnen();
    if (stand.phase === "ende") siegFeiern();
  });
}

function auslosen({ auslosung, spieler, amZug, offline }) {
  if (offline) return beutel.loslassen(stand.beutel.length); // steht beim Code, siehe eingabe.js
  // Alle Handys ziehen sofort, der Beutel leert sich im selben Takt.
  if (stand.zugNr !== 1) return beutel.loslassen(stand.beutel.length);
  beutel.halten(ANZAHL_STEINE);
  beutel.loslassen(stand.beutel.length);
  const lose = platzfolge().map(i => ({
    name: spieler[i].name, nr: auslosung[i], punkte: steinInfo(auslosung[i]).punkte, buchstabe: steinInfo(auslosung[i]).buchstabe, beginnt: i === amZug
  }));
  const nennen = i => istJoker(auslosung[i]) ? "Der Joker" : steinInfo(auslosung[i]).buchstabe;
  const vorn = spieler.length === 2 ? `vor ${nennen(1 - amZug)}` : "zuerst";
  buehne.auslosungZeigen(lose, `${nennen(amZug)} kommt ${vorn}. ${spieler[amZug].name} beginnt.`);
}

// Alles, was hier länger dauert, endet mit einem Tipp irgendwohin.
let pauseEnde = null, geschluckt = false;
function weitertippen(e) {
  const bewegt = buehne.ueberspringen(e), schreibt = zettel.eilen({ auchGleich: bewegt });
  geschluckt = bewegt || schreibt || Boolean(pauseEnde); // Dieser Tipp wählt nicht auch noch das Feld darunter.
  pauseEnde?.();
}

// Erst werden auf dem Zettel die übrigen Steine abgerechnet, dann kommt der Name.
async function siegFeiern() {
  const { zugNr } = stand, meine = feiert;
  await zettel.fertig();
  await new Promise(ja => { pauseEnde = ja; setTimeout(ja, ruhig() ? 0 : 900); });
  pauseEnde = null;
  if (stand.phase !== "ende" || stand.zugNr !== zugNr || auftritt) return;
  const vorn = sieger(stand.spieler).map(i => stand.spieler[i].name), aufgegeben = aufgegebenSatz(stand.spieler);
  if (vorn.length === 1) await buehne.siegZeigen(vorn[0], aufgegeben ? `gewinnt. ${aufgegeben}` : "gewinnt");
  else await buehne.siegZeigen("Unentschieden", vorn.length === dabei(stand).length ? "Gleich viele Punkte" : `${aufzaehlen(vorn)} liegen gleichauf`);
  if (feiert !== meine) return;
  feiert = null;
  zeichnen();
}

// ---------- Nachlese ----------

let nachlese = null, wortfrage = null; // offene Nachlese, offene Frage nach dem letzten Wort

function eckeZeichnen() {
  const partie = stand.phase === "ende" && !auftritt && !feiert && ecke.nachzulesen(stand), blatt = $("#zettel"), da = Boolean(partie);
  if ($("#brettseite").classList.contains("nachlesen") !== da) {
    $("#brettseite").classList.toggle("nachlesen", da);
    $("#hinterm-zettel").replaceChildren(...da ? [ecke.lugt()] : []);
    $(".eselsohr", blatt)?.remove();
    if (da) blatt.append(ecke.eselsohr());
  }
  for (const [name, wert] of Object.entries({ role: "button", tabindex: "0" })) if (da) blatt.setAttribute(name, wert); else blatt.removeAttribute(name);
  const reihenfolge = platzfolge();
  blatt.setAttribute("aria-label", da ? ecke.vorlesen(reihenfolge.map(i => partie.namen[i]), reihenfolge.map(i => partie.punkte[i])) : "Punktezettel");
}

async function nachlesen() {
  if (!$("#brettseite").classList.contains("nachlesen") || nachlese || wortfrage) return;
  if (stand.offen) {
    const { zugNr } = stand;
    wortfrage = new AbortController();
    const ja = await ecke.wortAnnehmen(stand, { abbruch: wortfrage.signal });
    wortfrage = null;
    if (!ja || stand.phase !== "ende" || stand.zugNr !== zugNr || (stand.offen && !vomIpad("annehmen"))) return;
  }
  const partie = ecke.nachzulesen(stand);
  if (!partie) return;
  nachlese = await ecke.nachleseOeffnen(partie, {
    revanche: spieltAllein(stand) ? null : revanche,
    zu() { nachlese = null; }
  }) ?? null;
  if (stand.phase !== "ende") nachlese?.schliessen();
}
const revanche = () => { kippenErlauben(); neuePartie(); };

// ---------- Kippen und Stoßen ----------

// iOS fragt nur nach einem Fingertipp. Ist der Schalter aus, fragt niemand.
const kippenErlauben = () => { if (stand.einstellungen.locker) neigung.vonAlleinFragen(); };

const gekippt = ({ x }) => { if (stand.einstellungen.locker) beutel.kippen({ x }); };
const gezogen = kraft => { if (stand.einstellungen.locker) lage.ziehen(kraft); };

function gestossen(staerke, richtung) {
  if (!stand.einstellungen.locker) return;
  lage.stossen(staerke, richtung);
  beutel.anstossen(richtung.x * 8, 4 * staerke);
}

const vomIpad = (typ, mehr = {}) => {
  const e = handeln({ typ, wer: "ipad", ...mehr });
  if (!e.ok && e.fehler) melden(e.fehler);
  return e.ok;
};

// ---------- Nachrichten ----------

function verteilen() {
  for (const leitung of aktiv.values()) if (personVon(leitung) >= 0) standSenden(leitung);
}

function standSenden(leitung) {
  leitung.senden(fuerSmartphone(stand, personVon(leitung), alleVerbunden()));
  nachleseSenden(leitung, nachleseFuerHandy(stand));
}

// Jede Leitung bekommt eine fertige Partie nur einmal. Wer sich nach dem Ende neu verbindet, bekommt sie noch einmal.
function nachleseSenden(leitung, nachricht) {
  const inhalt = nachricht && JSON.stringify(nachricht);
  if (!inhalt || leitung.nachlese === inhalt) return;
  leitung.nachlese = inhalt;
  leitung.senden(nachricht);
}

function begruessen(leitung) {
  const person = personVon(leitung);
  if (person >= 0) standSenden(leitung);
  else if (stand.phase === "lobby" && alleVerbunden().filter(Boolean).length < PERSONEN_BIS) leitung.senden({ typ: "nameFehlt", locker: stand.einstellungen.locker });
  else leitung.senden({ typ: "werBistDu", namen: stand.spieler.filter(p => !p.raus).map(p => p.name), platz: !spieltAllein(stand) && dabei(stand).length < PERSONEN_BIS });
}

function empfangen(leitung, n) {
  if (n.typ === "beitreten") return beitreten(leitung, n);
  if (!leitung.geraet) return;
  if (n.typ === "platzWaehlen") return platzWaehlen(leitung, n);

  const wer = personVon(leitung);
  if (wer < 0 || !VOM_HANDY.includes(n.typ) || typeof n.id !== "string" || erledigt.has(n.id)) return;
  erledigt.add(n.id.slice(0, 64));
  if (erledigt.size > 500) erledigt.delete(erledigt.values().next().value);
  // Veraltete Zugnummer: Die Person hat einen alten Stand gesehen. Nur beim Sortieren und Aufgeben ist das egal.
  if (!["sortieren", "aufgeben"].includes(n.typ) && n.zugNr !== stand.zugNr) return begruessen(leitung);
  // Beim letzten Wort bleibt die Zugnummer gleich. Dann zählt, wessen Wort das Handy anzweifeln wollte.
  if (n.typ === "anzweifeln" && n.gegen !== undefined && n.gegen !== stand.offen?.wer) return begruessen(leitung);

  if (n.typ === "annehmen") { if (stand.phase === "ende" && darfZweifeln(stand, wer)) vomIpad("annehmen"); return; }
  const e = handeln({ typ: n.typ, wer, stein: n.stein ?? null, buchstabe: n.buchstabe, steine: n.steine, id: n.id });
  if (e.ok) { if (n.typ === "aufgeben" && stand.phase !== "ende") melden(`${stand.spieler[wer].name} hat aufgegeben.`, 6000); return; }
  if (e.fehler) leitung.senden({ typ: "fehler", text: e.fehler });
  begruessen(leitung);
}

function beitreten(leitung, n) {
  if (typeof n.geraet !== "string" || !/^[a-z0-9]{16,64}$/.test(n.geraet)) return;
  const neu = !leitung.geraet;
  leitung.geraet = n.geraet;
  leitung.nachlese = null;
  leitungen.add(leitung);

  if (aktiv.get(n.geraet) !== leitung) ersetzen(n.geraet);
  aktiv.set(n.geraet, leitung);

  if (n.name) {
    platzRaeumen(n);
    const e = handeln({ typ: "beitreten", wer: "ipad", geraet: n.geraet, name: n.name });
    if (!e.ok && e.fehler) leitung.senden({ typ: "fehler", text: e.fehler });
    if (!e.ok) begruessen(leitung);
    return alleinPruefen();
  }
  const person = personVon(leitung);
  if (neu && person >= 0) {
    const dauer = Number.isFinite(n.dauer) ? Math.max(0, n.dauer) : null;
    const name = nameVon(leitung);
    protokollieren(`${name} verbunden${dauer === null ? "" : ` nach ${sekunden(dauer)}`}${leitung.umweg ? " übers Internet" : ""}`, name, dauer);
  }
  begruessen(leitung);
  verteilen();
  zeichnen();
  alleinPruefen();
}

// In der Lobby zählen Handys, nicht Namen. Wer neu dazukommt, bekommt den Platz eines Handys, das nicht mehr da ist:
// den mit demselben Namen, etwa nach dem Wechsel von Safari in die App, oder irgendeinen, wenn alle belegt sind.
function platzRaeumen({ geraet, name }) {
  if (stand.phase !== "lobby" || stand.spieler.some(p => p.token === geraet)) return;
  const wieIch = p => p.name.toLowerCase() === saubererName(name).toLowerCase();
  const weg = stand.spieler.flatMap((p, i) => verbunden(i) ? [] : [i]), person = weg.find(i => wieIch(stand.spieler[i])) ?? (stand.spieler.length >= PERSONEN_BIS ? weg[0] : undefined);
  if (person !== undefined) vomIpad("platzFreigeben", { person });
}

// Ein gesperrtes Handy ist nur kurz weg und verbindet sich wieder. Vielleicht ist aber auch jemand nicht mehr da.
async function partieStarten() {
  kippenErlauben();
  const weg = stand.spieler.filter((_, i) => !verbunden(i)), da = stand.spieler.length - weg.length;
  if (da < 2) return;
  if (weg.length) {
    const wer = aufzaehlen(weg.map(p => p.name));
    const wahl = await fragen(`Ohne ${wer} starten?`, weg.length === 1 ? "Das Handy ist gerade nicht verbunden." : "Die Handys sind gerade nicht verbunden.",
      [["ohne", `Ohne ${wer}`, "haupt"], ["mit", `Mit ${wer}`], ["nein", "Noch warten"]]);
    if (wahl === "nein" || !wahl || stand.phase !== "lobby") return;
    if (wahl === "ohne") for (const { token } of weg) {
      const person = stand.spieler.findIndex(p => p.token === token);
      if (person >= 0 && !verbunden(person)) vomIpad("platzFreigeben", { person }); // vielleicht ist es inzwischen wieder da
    }
  }
  vomIpad("starten");
}

// Startet mit dem Handy, das da ist. Ohne eins wartet die Lobby auf das erste.
function alleinSpielen() {
  kippenErlauben();
  alleinWartet = !alleinWartet;
  alleinPruefen();
  zeichnen();
}

function alleinPruefen() {
  const person = alleVerbunden().indexOf(true);
  if (!alleinWartet || stand.phase !== "lobby" || person < 0) return;
  alleinWartet = false;
  vomIpad("alleinStarten", { person });
}

// Pro Person zählt nur die neueste Leitung. Die ältere erfährt das noch und wird dann geschlossen.
function ersetzen(geraet) {
  const alt = aktiv.get(geraet);
  if (!alt) return;
  alt.senden({ typ: "ersetzt" });
  aktiv.delete(geraet);
  leitungen.delete(alt);
  setTimeout(() => alt.schliessen(), 500);
}

// Ein unbekanntes Gerät will einen Platz übernehmen. Das bestätigt immer jemand am iPad.
async function platzWaehlen(leitung, n) {
  const person = stand.spieler.findIndex(p => p.name === n.name);
  if (person < 0 || personVon(leitung) >= 0 || leitung.frage) return;
  leitung.frage = new AbortController();
  const { name, token } = stand.spieler[person];
  // Bei einer allein gespielten Partie ist beides möglich: Jemand kommt dazu, oder das eigene Handy ist ein anderes.
  const wahl = spieltAllein(stand)
    ? await fragen("Neues Handy", `Bisher hält ein Handy beide Seiten. Was übernimmt das neue?`,
      [["ja", `Nur ${name}`, "haupt"], ["beide", "Beide Seiten"], ["nein", "Ablehnen"]], leitung.frage.signal)
    : await fragen(`Neues Handy für ${name}?`,
      `Es zeigt dann die Steine von ${name}.`,
      [["ja", "Erlauben", "haupt"], ["nein", "Ablehnen"]], leitung.frage.signal);
  leitung.frage = null;
  if (!leitungen.has(leitung)) return;
  if (wahl !== "ja" && wahl !== "beide") { leitung.senden({ typ: "fehler", text: "Auf dem iPad wurde abgelehnt" }); return begruessen(leitung); }
  const jetzt = stand.spieler.findIndex(p => p.token === token && p.name === name);
  if (jetzt < 0) return;
  const allein = spieltAllein(stand), beide = allein && wahl === "beide";
  // Kommt jemand dazu, behält das bisherige Handy die andere Seite.
  if (!allein || beide) ersetzen(token);
  vomIpad("geraetErsetzen", { person: jetzt, geraet: leitung.geraet, beide });
}

// ---------- Verbindungsprotokoll ----------

const sekunden = ms => `${(ms / 1000).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;

function protokollieren(text, name = null, dauer = null) {
  const liste = lesen("protokoll") ?? [];
  liste.push({ zeit: Date.now(), text, name, dauer });
  schreiben("protokoll", liste.slice(-150));
}

function protokollZeigen() {
  const liste = lesen("protokoll") ?? [];
  const jeName = new Map();
  for (const p of liste) if (p.dauer !== null) jeName.set(p.name, [...jeName.get(p.name) ?? [], p]);
  einsetzen($("#protokoll-uebersicht"), ...[...jeName].map(([name, p]) => el("p", {},
    `${name}: ${p.length}-mal verbunden, davon ${p.filter(x => x.dauer < 5000).length}-mal unter 5 s, längstes Warten ${sekunden(Math.max(...p.map(x => x.dauer)))}`)));
  einsetzen($("#protokoll-liste"), ...liste.slice(-60).reverse().map(p => el("li", {},
    el("time", {}, new Date(p.zeit).toLocaleTimeString("de-DE")), ` ${p.text}`)));
}

// ---------- Brett zeichnen ----------

const zellen = new Map();

const kuerzel = feld => feld === "H8" ? "★" : BONUS[bonusAuf(feld)]?.[0] ?? "";

function brettAufbauen() {
  const brett = $("#brett");
  for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) {
    const feld = feldName(x, y), art = bonusAuf(feld);
    const zelle = el("button", { klasse: `feld ${art ? `bonus-${art}` : ""}`, "data-feld": feld, "data-kuerzel": kuerzel(feld), type: "button" });
    zellen.set(feld, zelle);
    brett.append(zelle);
  }
  brett.append(el("div", { id: "buehne" }));
  lage.streichenAnschliessen(brett);
}

function brettZeichnen(pruefung) {
  const entwurf = new Map(stand.entwurf.map(e => [e.feld, e]));
  const letzte = new Set(stand.letzterZug?.art === "gelegt" ? stand.letzterZug.felder : []);
  const legt = stand.phase === "legen";
  // "Zu kurz" oder "Mitte fehlt" ist beim Aufbau eines Worts normal. Nur eine Lücke wird markiert.
  const luecken = new Set(legt && pruefung.code === "luecke" ? pruefung.felder : []);
  for (const [feld, zelle] of zellen) {
    const neu = entwurf.get(feld), stein = stand.brett[feld] ?? neu;
    const marke = legt && stand.marke?.feld === feld ? stand.marke.richtung : "";
    const bild = stein ? `${stein.stein}${stein.buchstabe}` : marke;
    if (zelle.dataset.bild !== bild) {
      zelle.dataset.bild = bild;
      const art = bonusAuf(feld), { x, y } = feldPos(feld), ort = `Zeile ${y + 1}, Spalte ${x + 1}`;
      zelle.replaceChildren(stein ? steinBild(stein.buchstabe, steinInfo(stein.stein).punkte, stein.stein)
        : marke ? el("span", { klasse: `marke ${marke}` })
        : el("span", { klasse: "kuerzel" }, kuerzel(feld)));
      zelle.setAttribute("aria-label", stein ? `${ort}: ${stein.buchstabe}` : art ? `${ort}: ${BONUS[art][1]}` : ort);
    }
    zelle.classList.toggle("belegt", Boolean(stein));
    // Nur Klassen ändern: Der Stein selbst bleibt stehen, damit laufende Bewegungen nicht abreißen.
    const { classList } = zelle.firstChild;
    if (stein) {
      classList.toggle("neu", Boolean(neu));
      classList.toggle("falsch", Boolean(neu) && pruefung.code === "reihe");
      classList.toggle("letzter", letzte.has(feld));
      classList.toggle("fraglich", stand.phase === "nachschlagen" && letzte.has(feld));
    }
    zelle.classList.toggle("luecke", luecken.has(feld));
  }

  lage.abgleichen(new Map([...Object.entries(stand.brett), ...entwurf].map(([feld, { stein }]) => [feld, stein])), stand.einstellungen.locker);
}

// ---------- Zettel und Ablage ----------

// Platz 0 ist die linke Spalte auf dem Zettel, Platz 1 die rechte. Das lässt sich zu zweit tauschen.
// Sind es mehr, stehen die Spalten so, wie es reihum geht. Die Reihenfolge ändert ihr in der Lobby.
const getauscht = () => stand.einstellungen.seitenTauschen && stand.spieler.length < 3;
const platzVon = person => getauscht() && person < 2 ? 1 - person : person;
const platzfolge = (anzahl = Math.max(2, stand.spieler.length)) => Array.from({ length: anzahl }, (_, platz) => platzVon(platz));
const knopf = (tun, text, klasse = "") => el("button", { "data-tun": tun, klasse, type: "button" }, text);

function spalteZeichnen(ich, pruefung) {
  const platz = platzVon(ich), du = stand.spieler[ich], zeilen = [];
  if (!du || stand.spieler.length < 2 || stand.phase === "lobby") {
    einsetzen(zettel.beschriften(platz, {}));
    zettel.vormerken(platz, null);
    return zettel.schreiben(platz, []);
  }
  const ende = stand.phase === "ende" && !auftritt, dran = stand.phase !== "ende" && stand.amZug === ich;
  const vorn = ende && sieger(stand.spieler).includes(ich);

  if (dran && stand.inHand) zeilen.push(el("div", { klasse: "hand" }, steinBild(stand.inHandBuchstabe, steinInfo(stand.inHand).punkte, stand.inHand)));
  if (dran && !stand.offline && !verbunden(ich)) zeilen.push(el("p", {}, vermittlerStatus === "gestoert" ? "Kein Internet am iPad" : "Handy entsperren"));
  if (ende) {
    zeilen.push(el("div", { klasse: "uebrig" }, ...du.steine.map((nr, i) => {
      const s = steinBild(steinInfo(nr).buchstabe, steinInfo(nr).punkte, nr);
      s.style.setProperty("--nr", i);
      return s;
    })));
  } else if (stand.phase !== "ende" && !stand.beutel.length) {
    const n = du.steine.length + (dran ? stand.entwurf.length : 0);
    if (n && !du.raus) zeilen.push(el("p", {}, `noch ${steineText(n)}`));
  }

  einsetzen(zettel.beschriften(platz, { name: du.name, dran: dran || vorn, punkte: du.punkte, raus: Boolean(du.raus) }), ...zeilen);
  if (auftritt) return;
  zettel.vormerken(platz, dran && stand.phase === "legen" && pruefung.gueltig ? pruefung.punkte : null);
  zettel.schreiben(platz, rechnungVon(stand, ich), vorn);
}

function ablageZeichnen() {
  $("#beutel").classList.toggle("weg", stand.phase === "lobby" || stand.phase === "ende");
  beutel.abgleichen(stand.beutel.length);
  let mitte = null, zweit = null;
  if (stand.phase === "nachschlagen") {
    const woerter = stand.offen.woerter.map(w => w.wort), eins = woerter.length === 1;
    mitte = el("div", { klasse: "urteil" },
      el("p", {}, `${stand.spieler.length > 2 ? `${stand.spieler[zweiflerVon(stand)].name} zweifelt. ` : ""}${eins ? "Gilt" : "Gelten"} ${aufzaehlen(woerter)}?`),
      knopf("gilt", eins ? "Gilt" : "Alle gelten"), knopf("giltNicht", eins ? "Gilt nicht" : "Eins gilt nicht"),
      stand.offline ? knopf("zurueckziehen", "Doch nicht anzweifeln", "leise") : null);
  } else if (stand.offline && stand.phase === "legen") {
    mitte = el("div", { klasse: "zugknoepfe" },
      stand.offen ? knopf("anzweifeln", `${wessen(stand.spieler[stand.offen.wer].name)} Zug anzweifeln`, "breit") : null,
      stand.beutel.length >= 7 ? knopf("tauschen", "Tauschen") : null, knopf("passen", "Passen"));
  } else if (stand.phase === "ende" && !auftritt) {
    // Wer allein gespielt hat, will danach eher in die Lobby als noch einmal gegen sich selbst antreten.
    const allein = spieltAllein(stand);
    mitte = allein ? knopf("lobby", "Zur Lobby", "haupt") : knopf("revanche", "Revanche", "haupt");
    zweit = allein ? knopf("revanche", "Noch mal", "zweit") : knopf("lobby", "Zur Lobby", "zweit");
    if (stand.offline && stand.offen) mitte = el("div", { klasse: "zugknoepfe" }, knopf("anzweifeln", `${wessen(stand.spieler[stand.offen.wer].name)} Zug anzweifeln`, "breit"), knopf("revanche", "Revanche", "haupt breit"));
  }
  einsetzen($("#ablage-rest"), mitte, zweit);
}

// ---------- Lobby ----------

// Ein kurzer Satz, wenn etwas fehlt oder klemmt. Sonst reichen Code, Plätze und der große Knopf. da: Personen mit verbundenem Handy
function lobbyHinweis(da) {
  const lobby = stand.phase === "lobby", { spieler } = stand, name = i => spieler[i].name;
  const weg = spieler.flatMap((p, i) => p.raus || verbunden(i) ? [] : [p.name]), fehlen = `${aufzaehlen(weg)} ${weg.length === 1 ? "fehlt" : "fehlen"} noch.`;
  if (vermittlerStatus === "gestoert" && !da.length) return lobby ? "Das iPad ist offline. Zu zweit könnt ihr trotzdem spielen." : "Das iPad ist offline.";
  if (vergeblich) return "Ein Handy kommt nicht durch. Haben beide Geräte Internet?";
  if (!lobby) return spieltAllein(stand) ? "Scanne den Code. Wer dazukommt, kann eine Seite übernehmen." : weg.length ? "Scannt den Code. Eure Steine sind noch da." : spieler.length === 2 ? "Beide Handys sind verbunden." : "Alle Handys sind verbunden.";
  if (alleinWartet) return "Scanne den Code, dann geht es los.";
  if (tauscht) return `Mit wem tauscht ${spieler.find(p => p.token === tauscht).name} den Platz?`;
  if (da.length && weg.length) return fehlen;
  if (da.length === 1) return "Es fehlt noch ein Handy.";
  if (da.length > 2) return sitztRundherum() ? "Setzt euch so ums iPad. Zum Tauschen zwei Namen antippen." : "Zum Tauschen zwei Namen antippen.";
  if (spieler.length && !da.length) return "Entsperrt eure Handys oder scannt den Code.";
  return vermittlerStatus === "verbunden" ? "" : "Einen Moment …";
}

// Ab drei Personen dreht sich das Brett im Uhrzeigersinn von Seite zu Seite. Dafür müssen alle richtig sitzen.
const sitztRundherum = () => QUER.matches && stand.einstellungen.drehen;
const SEITEN = ["sitzt unten", "sitzt links", "sitzt oben", "sitzt rechts"];
// Das iPad hat nur vier Seiten: Zu fünft und zu sechst sitzen an den langen zwei nebeneinander. 0: unten, 1: links, 2: oben, 3: rechts
const RUNDHERUM = { 5: [0, 0, 1, 2, 3], 6: [0, 0, 1, 2, 2, 3] };
const ECKEN = { 5: ["unten rechts", "unten links", "links", "oben", "rechts"], 6: ["unten rechts", "unten links", "links", "oben links", "oben rechts", "rechts"] };
const wo = i => { const ecke = ECKEN[stand.spieler.length]?.[i]; return ecke ? `sitzt ${ecke}` : SEITEN[i]; };

function platzZeichnen(i) {
  const p = stand.spieler[i], lobby = stand.phase === "lobby", viele = stand.spieler.length > 2;
  // Wer allein spielt, hält beide Bänkchen.
  if (lobby && alleinWartet) return el("li", { klasse: "leer" }, i === platzfolge()[0] ? "Du" : "Auch du");
  if (!p) return el("li", { klasse: "leer" }, "Noch frei");
  const da = verbunden(i), dazu = p.raus ? "hat aufgegeben" : !da ? "Handy entsperren" : lobby && viele ? (sitztRundherum() ? wo(i) : `Platz ${i + 1}`) : null;
  return el("li", { klasse: `${da ? "da" : ""} ${tauscht === p.token ? "gewaehlt" : ""}`.trim() },
    lobby && viele ? el("button", { klasse: "name", type: "button", "data-tun": `platz${i}`, "aria-pressed": String(tauscht === p.token), "aria-label": `${p.name}: Platz tauschen` }, p.name) : el("b", {}, p.name),
    dazu ? el("span", {}, dazu) : null,
    lobby ? el("button", { klasse: "zu", type: "button", "data-tun": `weg${i}`, "aria-label": `${p.name} entfernen` }, "✕") : null);
}

function platzTippen(tun) {
  const i = Number(tun.slice(-1));
  if (tun.startsWith("weg")) return vomIpad("platzFreigeben", { person: i });
  const { token } = stand.spieler[i], mit = stand.spieler.findIndex(p => p.token === tauscht);
  tauscht = mit < 0 ? token : null;
  if (mit < 0 || mit === i) return zeichnen();
  vomIpad("plaetzeTauschen", { person: i, mit });
}

// Der große Knopf ist erst da, wenn er etwas tut. Bis dahin stehen dort leise die beiden anderen Wege.
function lobbyKnoepfe(da) {
  if (stand.phase !== "lobby") return [knopf("brett", "Zurück zum Brett", "haupt"),
    spieltAllein(stand) || stand.phase === "ende" ? knopf("andere", "Neue Partie mit anderen", "breit") : null];
  if (da.length >= 2) return [knopf("starten", "Partie starten", "haupt")];
  if (vermittlerStatus === "gestoert" && !da.length) return [knopf("offline", "Ohne Internet spielen", "haupt")];
  if (alleinWartet) return [knopf("allein", "Doch nicht allein")];
  return [knopf("allein", "Allein spielen", "leise"), knopf("offline", "Ohne Internet", "leise")];
}

function lobbyZeichnen() {
  const lobby = stand.phase === "lobby", da = platzfolge().filter(verbunden);
  // In der Lobby ist immer noch ein Platz frei, bis alle vergeben sind.
  const plaetze = platzfolge(lobby && !alleinWartet ? Math.min(PERSONEN_BIS, Math.max(2, stand.spieler.length + 1)) : lobby ? 2 : undefined);
  if (!lobby || !stand.spieler.some(p => p.token === tauscht) || stand.spieler.length < 3) tauscht = null;
  $("#lobby").hidden = !(lobby || qrOffen);
  if ($("#lobby").hidden) return;
  $("#lobby-titel").textContent = lobby ? "Wer spielt mit?" : "Handy verbinden";
  $("#lobby-start").textContent = lobby ? "Start" : "Brett"; // mitten in der Partie geht es zurück zum Brett
  $("#lobby-hinweis").textContent = lobbyHinweis(da);
  $("#lobby-hinweis").classList.toggle("warnt", vergeblich || vermittlerStatus === "gestoert");
  // Die Plätze stehen hier so nebeneinander wie später die Namen auf dem Zettel.
  $("#lobby-plaetze").classList.toggle("rundherum", lobby && stand.spieler.length > 2 && sitztRundherum());
  einsetzen($("#lobby-plaetze"), ...plaetze.map(platzZeichnen));
  einsetzen($("#lobby-knoepfe"), ...lobbyKnoepfe(da));
  // Der Otter schläft, bis das erste Handy da ist. Dann taucht für jede Person einer auf, und sie halten sich an der Pfote.
  imWasser($("#lobby-otter"), da.length ? mitspielende(da) : schlaefer());
  $("#qr").classList.toggle("blass", vermittlerStatus !== "verbunden");
  qrZeichnen(einladung({ raum: stand.raum, vermittler }));
}

async function qrZeichnen(inhalt) {
  if (qrInhalt === inhalt) return;
  qrInhalt = inhalt;
  const bild = await qrBild(inhalt);
  if (qrInhalt === inhalt) $("#qr").replaceChildren(bild);
}

// Zu zweit sitzt ihr euch gegenüber. Ab drei Personen geht es im Uhrzeigersinn um das iPad: unten, links, oben, rechts.
const viertelVon = person => stand.spieler.length === 2 ? 2 * platzVon(person) : RUNDHERUM[stand.spieler.length]?.[person] ?? person;
let gedreht = 0; // in Grad, zählt weiter statt zurückzuspringen, damit sich das Brett immer auf dem kurzen Weg dreht
function brettDrehen(viertel) {
  const weit = ((viertel * 90 - gedreht) % 360 + 540) % 360 - 180;
  if (!weit) return;
  gedreht += weit === -180 && gedreht % 360 === 0 ? 180 : weit;
  $("#brett-rahmen").dataset.viertel = viertel;
  $("#brett-rahmen").style.transform = gedreht ? `rotate(${gedreht}deg)` : "";
}

const QUER = matchMedia("(orientation: landscape)");
QUER.addEventListener("change", () => { if (stand) zeichnen(); });

function zeichnen() {
  const { drehen } = stand.einstellungen, allein = spieltAllein(stand);
  const pruefung = pruefeEntwurf(stand.brett, stand.entwurf);
  const lobby = stand.phase === "lobby";
  toeneSchalten(stand.einstellungen.toene);
  if (!auftritt) brettDrehen(QUER.matches && drehen && !allein && !["lobby", "ende"].includes(stand.phase) ? viertelVon(stand.amZug) : 0);
  brettZeichnen(pruefung);
  const personen = platzfolge();
  zettel.spalten(personen.length);
  $("#brettseite").dataset.personen = personen.length;
  for (const ich of personen) spalteZeichnen(ich, pruefung);
  ablageZeichnen();
  eckeZeichnen();
  lobbyZeichnen();
  eingabe.zeichnen(stand, pruefung, gedreht % 360 !== 0);
  eingabe.codeZeichnen(stand, Boolean(stand.offline) && !auftritt && (codeOffen || (stand.offline.faellig && !codeSpaeter && stand.phase === "legen")));
  $("#m-qr").textContent = stand.offline ? "Code zeigen" : "Handy verbinden";
  $("#m-qr").hidden = $("#m-neu").hidden = $("#m-sichern").hidden = lobby;
  $("#m-link").hidden = Boolean(stand.offline);
  $("#m-seiten").hidden = stand.spieler.length > 2;
  $("#m-nachlese").hidden = stand.phase === "ende" || !letztePartie(); // am Ende führt die Ecke am Zettel dorthin
  $("#m-ueben").hidden = stand.phase !== "ende"; // mitten in der Partie wäre es ein Spickzettel, und die Handys verlören das iPad
  $("#m-aufgeben").hidden = !mitten() || allein;
  $("#m-auszaehlen").hidden = stand.phase !== "legen" || allein;
  $("#m-beenden").hidden = !mitten() || !allein;
  for (const id of ["#m-strafe", "#m-drehen"]) $(id).hidden = allein;
  for (const s of document.querySelectorAll("[data-einstellung]")) s.checked = stand.einstellungen[s.dataset.einstellung];
}

// ---------- Bedienung ----------

function bedienungAnschliessen() {
  beiTippWeiter(weitertippen);
  $("#brett-zurueck").onclick = zumStart;
  $("#brett-menue").onclick = menueOeffnen;
  beiTun($("#ablage"), tun => {
    if (tun === "lobby") zurLobby({ mitgehen: true });
    if (tun === "revanche") revancheFragen(revanche, spieltAllein(stand));
    if (["tauschen", "passen", "anzweifeln", "zurueckziehen"].includes(tun)) amIpad(tun);
    if ((tun === "gilt" || tun === "giltNicht") && Date.now() >= urteilAb) vomIpad("urteil", { gueltig: tun === "gilt" });
  });

  $("#zettel").addEventListener("click", nachlesen);
  $("#zettel").addEventListener("keydown", e => { if (["Enter", " "].includes(e.key)) { e.preventDefault(); nachlesen(); } });

  $("#brett").addEventListener("click", e => {
    const feld = e.target.closest("[data-feld]")?.dataset.feld;
    if (!feld || lage.gestrichen() || (geschluckt && !stand.inHand)) return; // Wer einen Stein in der Hand hat, meint das Feld
    if (stand.brett[feld] && !stand.inHand) return lage.geraderuecken([feld]);
    if (stand.phase !== "legen") return;
    if (stand.offline?.faellig) { codeSpaeter = false; return zeichnen(); } // erst scannen, dann weiter
    // Ein versehentlicher Doppeltipp soll den gerade gelegten Stein nicht gleich zurückschicken.
    if (letzteAblage.feld === feld && Date.now() - letzteAblage.zeit < 400) return;
    const vorher = stand.entwurf.length;
    vomIpad("feldTippen", { feld });
    if (stand.entwurf.length > vorher) letzteAblage = { feld, zeit: Date.now() };
  });

  const menue = $("#menue");
  $("#menue-zu").onclick = () => menue.close();
  danebenSchliesst(menue);
  $("#lobby-menue").onclick = menueOeffnen;
  beiTun($("#lobby-knoepfe"), async tun => {
    if (tun === "starten") partieStarten();
    if (tun === "allein") alleinSpielen();
    if (tun === "offline") offlineStarten();
    if (tun === "brett") zumBrett();
    if (tun === "andere" && (stand.phase === "ende" || await fragen("Neue Partie mit anderen?", "Die laufende geht verloren.",
      [["ja", "Zur Lobby", "haupt"], ["nein", "Abbrechen"]]) === "ja")) zurLobby();
  });
  beiTun($("#codeseite"), tun => {
    if (tun === "gescannt") { codeOffen = false; if (stand.offline.faellig) vomIpad("gescannt"); else zeichnen(); }
    if (tun === "spaeter") { codeOffen = false; codeSpaeter = stand.offline.faellig; zeichnen(); }
    if (tun === "anzweifeln") amIpad(tun);
  });
  $("#m-nachlese").onclick = () => { menue.close(); ecke.nachleseOeffnen(letztePartie(), { zurueck: "Zum Brett" }); };
  $("#m-ueben").onclick = () => { menue.close(); location.hash = "#ueben"; };
  const zumBrett = () => { qrOffen = false; zeichnen(); };
  $("#lobby-start").onclick = () => stand.phase === "lobby" ? zumStart() : zumBrett();
  $("#m-link").onclick = () => { menue.close(); linkTeilen(); };
  $("#m-hilfe").onclick = () => { menue.close(); hilfeZeigen({ weg: stand.offline ? "offline" : "ipad" }); };
  beiTun($("#lobby-plaetze"), platzTippen);

  $("#m-qr").onclick = () => { menue.close(); if (stand.offline) codeOffen = true; else qrOffen = true; zeichnen(); };
  $("#m-sichern").onclick = () => { menue.close(); dateiSichern(); };
  $("#m-laden").onclick = () => { menue.close(); $("#datei").click(); };
  $("#m-auszaehlen").onclick = () => { menue.close(); auszaehlenFragen(); };
  $("#m-aufgeben").onclick = () => { menue.close(); aufgebenFragen(); };
  $("#m-beenden").onclick = () => { menue.close(); if (mitten()) zurLobby({ mitgehen: true }); };
  $("#m-neu").onclick = () => { menue.close(); neuFragen(); };
  menue.addEventListener("change", e => {
    const name = e.target.dataset.einstellung;
    if (name) vomIpad("einstellen", { name, wert: e.target.checked });
    if (name === "locker" && e.target.checked) neigung.erlauben(); // ausdrücklich gewollt, also auch nach einem früheren Nein
  });
  $("#m-technik").addEventListener("toggle", protokollZeigen);
  $("#protokoll-leeren").onclick = () => { schreiben("protokoll", []); protokollZeigen(); };
  $("#m-vermittler").addEventListener("submit", e => { e.preventDefault(); vermittlerAendern(); });
  $("#datei").addEventListener("change", e => {
    const [datei] = e.target.files;
    e.target.value = "";
    if (datei) dateiLaden(datei);
  });
}

function menueOeffnen() {
  $("#vermittler-feld").value = vermittler;
  protokollZeigen();
  $("#menue").showModal();
}

// Lobby im selben Raum, verbundene Handys bleiben dran. mitgehen: Alle behalten Platz und Namen.
// Sonst sind die Plätze leer, und die Handys fragen neu nach dem Namen.
function zurLobby({ mitgehen = false } = {}) {
  const { raum, vermittlerToken, einstellungen, spieler, offline } = stand;
  const neu = neuerStand({ raum, vermittlerToken, einstellungen });
  if (mitgehen && !offline) neu.spieler = (spieltAllein(stand) ? spieler.slice(0, 1) : spieler.filter(p => !p.raus)).map(({ token, name }) => ({ token, name, steine: [], punkte: 0 }));
  alleinWartet = false;
  buehne.abbrechen();
  auftritt = null;
  beutel.loslassen(neu.beutel.length);
  qrOffen = false;
  uebernehmen(neu);
}

// Jede Partie ohne Verbindung hat ihre eigene Kennung, damit kein Handy einen alten Code annimmt.
const neuePartie = () => vomIpad("neuePartie", stand.offline ? { kennung: neueKennung() } : {});

async function offlineStarten() {
  const namen = await eingabe.namenFragen(lesen("offlinenamen") ?? []);
  if (!namen) return;
  alleinWartet = false;
  kippenErlauben();
  if (vomIpad("offlineStarten", { namen, kennung: neueKennung() })) schreiben("offlinenamen", stand.spieler.map(p => p.name));
}

// Ohne Verbindung macht das iPad im Namen der Person, was sonst ihr Handy schickt.
async function amIpad(tun) {
  const { zugNr, phase, offen, offline: { kennung } } = stand, wer = stand.amZug, nochDa = () => stand.zugNr === zugNr && stand.phase === phase && stand.offline?.kennung === kennung;
  const machen = (typ, person, mehr = {}) => { const e = handeln({ typ, wer: person, ...mehr }); if (!e.ok && e.fehler) melden(e.fehler); };
  if ((tun === "tauschen" || tun === "passen") && stand.offline.faellig) { codeSpaeter = false; return zeichnen(); }
  if (tun === "tauschen") {
    const steine = await eingabe.tauschenFragen(stand);
    if (steine && nochDa()) machen("tauschen", wer, { steine });
  }
  if (tun === "passen") {
    const wahl = await fragen(`${stand.spieler[wer].name} passt?`, stand.passenInFolge === 3 ? "Dann habt ihr beide zweimal gepasst und die Partie ist zu Ende." : `Danach ist ${stand.spieler[1 - wer].name} dran.`, [["ja", "Passen", "haupt"], ["nein", "Abbrechen"]]);
    if (wahl === "ja" && nochDa()) machen("passen", wer);
  }
  if (tun === "anzweifeln") {
    const woerter = offen.woerter.map(w => w.wort);
    if (stand.einstellungen.strafeAnzweifeln && await fragen(woerter.length === 1 ? `${woerter[0]} anzweifeln?` : "Wörter anzweifeln?",
      `${woerter.length === 1 ? "Gilt es" : `${aufzaehlen(woerter)}. Gelten alle`} doch, verliert ${stand.spieler[1 - offen.wer].name} 5 Punkte.`, [["ja", "Anzweifeln", "haupt"], ["nein", "Abbrechen"]]) !== "ja") return;
    if (nochDa() && stand.offen) machen("anzweifeln", 1 - stand.offen.wer);
  }
  if (tun === "zurueckziehen") machen("zweifelZurueckziehen", 1 - offen.wer);
}

const mitten = () => ["legen", "nachschlagen"].includes(stand.phase);

async function auszaehlenFragen() {
  const { zugNr } = stand;
  if (await auszaehlenSicher(stand.offen?.woerter.map(w => w.wort)) && mitten()) stand.zugNr === zugNr ? vomIpad("beenden") : melden("Zu spät, es ging schon weiter.");
}

async function aufgebenFragen() {
  if (!mitten()) return;
  const leute = dabei(stand).map(i => stand.spieler[i]), wahl = await fragen("Wer gibt auf?", "", leute.map((p, i) => [String(i), p.name]));
  const person = leute[wahl] ? stand.spieler.findIndex(q => q.token === leute[wahl].token && q.name === leute[wahl].name && !q.raus) : -1;
  if (person < 0) return;
  const e = handeln({ typ: "aufgeben", wer: person });
  if (!e.ok && e.fehler) melden(e.fehler);
}

async function neuFragen() {
  const namen = stand.spieler.filter(p => !p.raus).map(p => p.name);
  const laeuft = stand.phase !== "ende";
  const wahl = await fragen("Neue Partie?", laeuft ? "Die laufende geht verloren." : "",
    [["gleich", spieltAllein(stand) ? "Wieder allein" : `Mit ${aufzaehlen(namen)}`, "haupt"], ["andere", "Mit anderen Personen"], ["nein", "Abbrechen"]]);
  if (wahl === "andere") zurLobby();
  if (wahl === "gleich") { neuePartie(); qrOffen = false; zeichnen(); }
}

async function linkTeilen() {
  await teilen("Spiel mit uns Wortotter! Tippe auf den Link und gib deinen Namen ein, dann liegen deine Steine auf deinem Handy. Das Brett ist unser iPad. Du brauchst keine App und keine Anmeldung.", einladung({ raum: stand.raum, vermittler }));
}

async function dateiSichern() {
  const { name, text } = alsDatei(stand);
  const datei = new File([text], name, { type: "text/plain" });
  if (navigator.canShare?.({ files: [datei] })) {
    try { await navigator.share({ files: [datei] }); return; }
    catch (e) { if (e.name === "AbortError") return; }
  }
  const url = URL.createObjectURL(datei);
  el("a", { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

async function dateiLaden(datei) {
  if (datei.size > 1e6) return melden("In dieser Datei ist keine Partie.");
  const { stand: neu, fehler } = ausDatei(await datei.text(), { raum: zufallsId(), vermittlerToken: zufallsId() });
  if (fehler) return melden(fehler, 6000);
  if (stand.phase !== "lobby" && stand.phase !== "ende") {
    const wahl = await fragen("Laufende Partie ersetzen?", "Sie geht verloren.",
      [["ja", "Ersetzen", "haupt"], ["nein", "Abbrechen"]]);
    if (wahl !== "ja") return;
  }
  buehne.abbrechen();
  auftritt = feiert = null;
  beutel.loslassen(neu.beutel.length);
  stand = neu;
  codeOffen = codeSpaeter = false;
  qrOffen = !stand.offline;
  sichern();
  verbindungStarten();
  zeichnen();
}

function vermittlerAendern() {
  const neu = $("#vermittler-feld").value.trim();
  try { vermittlerOptionen(neu); } catch { return melden("Die Adresse muss mit https:// beginnen"); }
  vermittler = neu;
  schreiben("vermittler", neu);
  $("#menue").close();
  neuerRaum();
}
