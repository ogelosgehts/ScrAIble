// Das iPad: hält die Partie, zeigt das Brett und ist die einzige Stelle, die den Spielstand ändert.

import { ANZAHL_STEINE, bonusAuf, feldName, feldPos, steinInfo, pruefeEntwurf, istJoker } from "./regeln.js";
import { neuerStand, ausfuehren, fuerSmartphone, sitzVon, spieltAllein, rechnungVon, anheben, pruefeStand, neueKennung, alsDatei, ausDatei } from "./partie.js";
import { brettseite, einladung, vermittlerOptionen, zufallsId } from "./verbindung.js";
import {
  $, el, lesen, schreiben, melden, fragen, einsetzen, beiTun, steinBild, schriftzug, ruhig,
  steineText, aufzaehlen, otterBild
} from "./hilfen.js";
import * as buehne from "./buehne.js";
import * as beutel from "./beutel.js";
import * as lage from "./lage.js";
import * as neigung from "./neigung.js";
import * as zettel from "./zettel.js";
import * as eingabe from "./eingabe.js";
import { qrBild } from "./qrbild.js";
import { toeneSchalten } from "./ton.js";

const BONUS = { T: ["3W", "Dreifacher Wortwert"], D: ["2W", "Doppelter Wortwert"], t: ["3B", "Dreifacher Buchstabenwert"], d: ["2B", "Doppelter Buchstabenwert"] };
const SERVER = { verbinde: "verbindet", verbunden: "verbunden", belegt: "alte Anmeldung läuft noch aus", gestoert: "nicht erreichbar" };
const VOM_HANDY = ["steinWaehlen", "zugLegen", "zurueckholen", "passen", "tauschen", "anzweifeln", "zweifelZurueckziehen", "sortieren"];
const AUFFRISCHEN_MS = 45000;
const STOSS_AB = 1.8; // m/s², ein Finger auf dem Glas bleibt darunter
const URTEIL_SPERRE_MS = 500; // das Urteil lässt sich nicht zurücknehmen, deshalb kein Tipp aus Versehen

let stand, netz, vermittler = lesen("vermittler") ?? "", vermittlerStatus = "verbinde";
let codeOffen = false, codeSpaeter = false; // Code für Handys ohne Verbindung: auf Wunsch gezeigt, gerade zurückgestellt
let qrOffen = false, qrInhalt = "", letzteAblage = { feld: null, zeit: 0 }, gespeichert = true, urteilAb = 0;
const aktiv = new Map();       // Gerätekennung → neueste Leitung
const leitungen = new Set();   // alle Leitungen, die sich gemeldet haben, auch ohne Platz
const erledigt = new Set();    // Kennungen verarbeiteter Nachrichten

const frischerStand = (mehr = {}) => neuerStand({ raum: zufallsId(), vermittlerToken: zufallsId(), ...mehr });
const verbunden = i => Boolean(stand.spieler[i]) && aktiv.has(stand.spieler[i].token);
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
  // Zwischen zwei Wellen aus Filz schwimmen die beiden Otter, siehe lobbyZeichnen().
  schriftzug($("#lobby-schriftzug"), el("div", { klasse: "teich", "aria-hidden": "true" }, otterBild("teich-hinten", "hinten"),
    el("div", { klasse: "paar" }, el("i", { klasse: "links" }), el("i", { klasse: "rechts" })), otterBild("teich", "vorn")));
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
    const fehlt = !verbunden(0) || !verbunden(1);
    if (fehlt && !document.hidden && vermittlerStatus === "verbunden" && !netz?.imAufbau()) netz?.auffrischen();
  }, AUFFRISCHEN_MS);
}

function verbindungStarten() {
  netz?.beenden();
  netz = null;
  aktiv.clear();
  leitungen.clear();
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
  const ok = schreiben("partie", stand);
  if (!ok && gespeichert) melden("Die Partie wird hier nicht gespeichert. Sichere sie über das Menü.", 8000);
  gespeichert = ok;
}

// Einziger Weg, auf dem sich der Spielstand ändert. Liefert { ok, fehler }.
function handeln(aktion) {
  const ergebnis = ausfuehren(stand, aktion);
  if (ergebnis.ok) uebernehmen(ergebnis.stand, inszenieren(aktion, stand, ergebnis.stand));
  return ergebnis;
}

function uebernehmen(neu, danach) {
  const plaetze = s => JSON.stringify([s.phase === "lobby", s.spieler.map(p => p.token)]);
  const andereLeute = plaetze(neu) !== plaetze(stand);
  if (neu.phase !== stand.phase) urteilAb = Date.now() + URTEIL_SPERRE_MS;
  const offlineGewechselt = Boolean(neu.offline) !== Boolean(stand.offline);
  if (neu.offline?.nr !== stand.offline?.nr || neu.phase !== stand.phase) codeSpaeter = codeOffen = false;
  stand = neu;
  sichern();
  if (offlineGewechselt) verbindungStarten();
  if (andereLeute) for (const l of leitungen) begruessen(l); else verteilen();
  zeichnen();
  danach?.();
}

// ---------- Bewegung ----------

let auftritt = null;      // solange ein Zug vorgezählt wird, wartet der Zettel darauf

// Bereitet zu einer Aktion die passende Bewegung vor. Läuft vor dem Neuzeichnen,
// der Rückgabewert danach. Neuladen und Wiederverbinden kommen hier nie vorbei.
function inszenieren(aktion, alt, neu) {
  const vorher = new Set(alt.entwurf.map(e => e.feld)), nachher = new Set(neu.entwurf.map(e => e.feld));
  if (nachher.size > vorher.size || alt.phase === "ende") buehne.abbrechen();

  if (aktion.typ === "zugLegen") return wertungVorbereiten(alt, neu);
  if (aktion.typ === "tauschen") return () => beutel.tauschen(neu.beutel.length, neu.letzterZug.anzahl);
  if (["starten", "alleinStarten", "offlineStarten", "neuePartie"].includes(aktion.typ)) {
    const eingepackt = buehne.einpacken(Object.keys(alt.brett), { takt: 7 });
    beutel.halten();
    return () => eingepackt.then(() => auslosen(neu));
  }
  if (aktion.typ === "beenden" || (aktion.typ === "passen" && neu.phase === "ende")) return () => siegFeiern();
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
  // Beide Handys ziehen sofort, der Beutel leert sich im selben Takt.
  if (stand.zugNr !== 1) return beutel.loslassen(stand.beutel.length);
  beutel.halten(ANZAHL_STEINE);
  beutel.loslassen(stand.beutel.length);
  const lose = platzfolge().map(i => ({
    name: spieler[i].name, nr: auslosung[i], punkte: steinInfo(auslosung[i]).punkte, buchstabe: steinInfo(auslosung[i]).buchstabe, beginnt: i === amZug
  }));
  const nennen = i => istJoker(auslosung[i]) ? "Der Joker" : steinInfo(auslosung[i]).buchstabe;
  buehne.auslosungZeigen(lose, `${nennen(amZug)} kommt vor ${nennen(1 - amZug)}. ${spieler[amZug].name} beginnt.`);
}

// Erst werden auf dem Zettel die übrigen Steine abgerechnet, dann kommt der Name.
async function siegFeiern() {
  const { zugNr } = stand;
  await zettel.fertig();
  await new Promise(ja => setTimeout(ja, ruhig() ? 0 : 900));
  if (stand.phase !== "ende" || stand.zugNr !== zugNr || auftritt) return;
  const [a, b] = stand.spieler;
  if (a.punkte === b.punkte) buehne.siegZeigen("Remis", "Gleich viele Punkte");
  else buehne.siegZeigen((a.punkte > b.punkte ? a : b).name, "gewinnt");
}

// ---------- Kippen und Stoßen ----------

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
  for (const leitung of aktiv.values()) {
    const person = personVon(leitung);
    if (person >= 0) leitung.senden(fuerSmartphone(stand, person, [verbunden(0), verbunden(1)]));
  }
}

function begruessen(leitung) {
  const person = personVon(leitung);
  if (person >= 0) leitung.senden(fuerSmartphone(stand, person, [verbunden(0), verbunden(1)]));
  else if (stand.phase === "lobby" && stand.spieler.length < 2) leitung.senden({ typ: "nameFehlt" });
  else leitung.senden({ typ: "werBistDu", namen: stand.spieler.map(p => p.name) });
}

function empfangen(leitung, n) {
  if (n.typ === "beitreten") return beitreten(leitung, n);
  if (!leitung.geraet) return;
  if (n.typ === "platzWaehlen") return platzWaehlen(leitung, n);

  const wer = personVon(leitung);
  if (wer < 0 || !VOM_HANDY.includes(n.typ) || typeof n.id !== "string" || erledigt.has(n.id)) return;
  erledigt.add(n.id.slice(0, 64));
  if (erledigt.size > 500) erledigt.delete(erledigt.values().next().value);
  // Veraltete Zugnummer: Die Person hat einen alten Stand gesehen. Nur beim Sortieren ist das egal.
  if (n.typ !== "sortieren" && n.zugNr !== stand.zugNr) return begruessen(leitung);

  const e = handeln({ typ: n.typ, wer, stein: n.stein ?? null, buchstabe: n.buchstabe, steine: n.steine });
  if (e.ok) return;
  if (e.fehler) leitung.senden({ typ: "fehler", text: e.fehler });
  begruessen(leitung);
}

function beitreten(leitung, n) {
  if (typeof n.geraet !== "string" || !/^[a-z0-9]{16,64}$/.test(n.geraet)) return;
  const neu = !leitung.geraet;
  leitung.geraet = n.geraet;
  leitungen.add(leitung);

  if (aktiv.get(n.geraet) !== leitung) ersetzen(n.geraet);
  aktiv.set(n.geraet, leitung);

  if (n.name) {
    const e = handeln({ typ: "beitreten", wer: "ipad", geraet: n.geraet, name: n.name });
    if (!e.ok && e.fehler) leitung.senden({ typ: "fehler", text: e.fehler });
    if (!e.ok) begruessen(leitung);
    return;
  }
  const person = personVon(leitung);
  if (neu && person >= 0) {
    const dauer = Number.isFinite(n.dauer) ? Math.max(0, n.dauer) : null;
    const name = nameVon(leitung);
    protokollieren(`${name} verbunden${dauer === null ? "" : ` nach ${sekunden(dauer)}`}`, name, dauer);
  }
  begruessen(leitung);
  verteilen();
  zeichnen();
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

// Platz 0 ist die linke Spalte auf dem Zettel, Platz 1 die rechte. Das lässt sich tauschen.
const platzVon = person => stand.einstellungen.seitenTauschen ? 1 - person : person;
const platzfolge = () => [platzVon(0), platzVon(1)];
const knopf = (tun, text, klasse = "") => el("button", { "data-tun": tun, klasse, type: "button" }, text);

function spalteZeichnen(ich, pruefung) {
  const platz = platzVon(ich), du = stand.spieler[ich], zeilen = [];
  if (!du || stand.spieler.length < 2 || stand.phase === "lobby") {
    einsetzen(zettel.beschriften(platz, {}));
    zettel.vormerken(platz, null);
    return zettel.schreiben(platz, []);
  }
  const ende = stand.phase === "ende" && !auftritt, dran = stand.phase !== "ende" && stand.amZug === ich;
  const vorn = ende && du.punkte >= stand.spieler[1 - ich].punkte;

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
    if (n) zeilen.push(el("p", {}, `noch ${steineText(n)}`));
  }

  einsetzen(zettel.beschriften(platz, { name: du.name, dran: dran || vorn, punkte: du.punkte }), ...zeilen);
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
      el("p", {}, `${eins ? "Gilt" : "Gelten"} ${aufzaehlen(woerter)}?`),
      knopf("gilt", eins ? "Gilt" : "Alle gelten"), knopf("giltNicht", eins ? "Gilt nicht" : "Eins gilt nicht"),
      stand.offline ? knopf("zurueckziehen", "Doch nicht anzweifeln", "leise") : null);
  } else if (stand.offline && stand.phase === "legen") {
    mitte = el("div", { klasse: "zugknoepfe" },
      stand.offen ? knopf("anzweifeln", stand.offen.woerter.length === 1 ? `${stand.offen.woerter[0].wort} anzweifeln` : "Zug anzweifeln", "breit") : null,
      stand.beutel.length >= 7 ? knopf("tauschen", "Tauschen") : null, knopf("passen", "Passen"));
  } else if (stand.phase === "ende" && !auftritt) {
    // Wer allein gespielt hat, will danach eher in die Lobby als noch einmal gegen sich selbst antreten.
    const allein = spieltAllein(stand);
    mitte = allein ? knopf("lobby", "Zur Lobby", "haupt") : knopf("revanche", "Revanche", "haupt");
    zweit = allein ? knopf("revanche", "Noch mal", "zweit") : knopf("lobby", "Zur Lobby", "zweit");
    if (stand.offline && stand.offen) mitte = el("div", { klasse: "zugknoepfe" }, knopf("anzweifeln", "Letzten Zug anzweifeln", "breit"), knopf("revanche", "Revanche", "haupt breit"));
  }
  einsetzen($("#ablage-rest"), mitte, zweit, knopf("menue", "Menü", "leise"));
}

// ---------- Lobby ----------

function lobbyZeichnen() {
  const lobby = stand.phase === "lobby", bereit = vermittlerStatus === "verbunden";
  $("#lobby").hidden = !(lobby || qrOffen);
  if ($("#lobby").hidden) return;
  $("#lobby-schriftzug").hidden = !lobby;
  $("#lobby-titel").hidden = lobby;
  $("#lobby-hinweis").textContent = lobby ? "Scannt den Code mit euren Handys."
    : spieltAllein(stand) ? "Scanne den Code. Wer dazukommt, kann eine Seite übernehmen." : "Scannt den Code. Eure Steine sind noch da.";
  // Die Plätze stehen hier so nebeneinander wie später die Namen auf dem Zettel.
  einsetzen($("#lobby-plaetze"), ...platzfolge().map(i => {
    const p = stand.spieler[i];
    if (!p) return el("li", { klasse: "leer" }, "Noch frei");
    return el("li", { klasse: verbunden(i) ? "da" : "" }, el("b", {}, p.name),
      verbunden(i) ? null : el("span", {}, "nicht verbunden"),
      lobby ? el("button", { klasse: "leise", type: "button", "data-tun": String(i), "aria-label": `${p.name} entfernen` }, "Entfernen") : null);
  }));
  // Jedes verbundene Handy bringt einen Otter mit. Sind beide da, halten sie sich an der Pfote.
  platzfolge().forEach((i, platz) => $(platz ? ".teich .rechts" : ".teich .links").classList.toggle("da", verbunden(i)));
  $("#lobby-seiten").hidden = !lobby || stand.spieler.length < 2;
  $("#lobby-verbindung").hidden = bereit;
  $("#lobby-verbindung").textContent = vermittlerStatus === "gestoert" ? "Keine Verbindung. Ohne Internet geht es mit „Ohne Internet spielen“ weiter." : "Einen Moment …";
  $("#qr").classList.toggle("blass", !bereit);
  $("#lobby-starten").hidden = !lobby;
  $("#lobby-starten").disabled = stand.spieler.length < 2;
  $("#lobby-offline").hidden = !lobby || stand.spieler.length > 0;
  $("#lobby-offline").className = vermittlerStatus === "gestoert" ? "haupt" : "";
  $("#lobby-allein").hidden = !lobby || stand.spieler.length !== 1;
  $("#lobby-schliessen").hidden = lobby;
  $("#lobby-ueben").hidden = !lobby;
  $("#lobby-andere").hidden = lobby || !(spieltAllein(stand) || stand.phase === "ende");
  qrZeichnen(einladung({ raum: stand.raum, vermittler }));
}

async function qrZeichnen(inhalt) {
  if (qrInhalt === inhalt) return;
  qrInhalt = inhalt;
  const bild = await qrBild(inhalt);
  if (qrInhalt === inhalt) $("#qr").replaceChildren(bild);
}

const QUER = matchMedia("(orientation: landscape)");
QUER.addEventListener("change", () => { if (stand) zeichnen(); });

function zeichnen() {
  const { drehen } = stand.einstellungen, allein = spieltAllein(stand);
  const pruefung = pruefeEntwurf(stand.brett, stand.entwurf);
  const lobby = stand.phase === "lobby";
  toeneSchalten(stand.einstellungen.toene);
  if (!auftritt) $("#brett-rahmen").classList.toggle("gedreht", QUER.matches && drehen && !allein && platzVon(stand.amZug) === 1 && !["lobby", "ende"].includes(stand.phase));
  brettZeichnen(pruefung);
  spalteZeichnen(0, pruefung);
  spalteZeichnen(1, pruefung);
  ablageZeichnen();
  lobbyZeichnen();
  eingabe.zeichnen(stand, pruefung, $("#brett-rahmen").classList.contains("gedreht"));
  eingabe.codeZeichnen(stand, Boolean(stand.offline) && !auftritt && (codeOffen || (stand.offline.faellig && !codeSpaeter && stand.phase === "legen")));
  $("#m-qr").textContent = stand.offline ? "Code für die Handys zeigen" : "Handy verbinden";
  $("#m-qr").hidden = $("#m-neu").hidden = $("#m-seiten").hidden = $("#m-sichern").hidden = $("#m-ueben").hidden = lobby;
  $("#m-beenden").hidden = stand.phase !== "legen";
  for (const id of ["#m-strafe", "#m-drehen"]) $(id).hidden = allein;
  for (const s of document.querySelectorAll("[data-einstellung]")) s.checked = stand.einstellungen[s.dataset.einstellung];
}

// ---------- Bedienung ----------

function bedienungAnschliessen() {
  beiTun($("#ablage"), tun => {
    if (tun === "menue") menueOeffnen();
    if (tun === "lobby") zurLobby();
    if (tun === "revanche") { neigung.wiederErlauben(); neuePartie(); }
    if (["tauschen", "passen", "anzweifeln", "zurueckziehen"].includes(tun)) amIpad(tun);
    if ((tun === "gilt" || tun === "giltNicht") && Date.now() >= urteilAb) vomIpad("urteil", { gueltig: tun === "gilt" });
  });

  $("#brett").addEventListener("click", e => {
    const feld = e.target.closest("[data-feld]")?.dataset.feld;
    if (!feld || lage.gestrichen()) return;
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
  $("#lobby-menue").onclick = menueOeffnen;
  $("#lobby-starten").onclick = () => { neigung.wiederErlauben(); vomIpad("starten"); };
  $("#lobby-allein").onclick = () => { neigung.wiederErlauben(); vomIpad("alleinStarten"); };
  $("#lobby-offline").onclick = offlineStarten;
  beiTun($("#codeseite"), tun => {
    if (tun === "gescannt") { codeOffen = false; if (stand.offline.faellig) vomIpad("gescannt"); else zeichnen(); }
    if (tun === "spaeter") { codeOffen = false; codeSpaeter = true; zeichnen(); }
    if (tun === "anzweifeln") amIpad(tun);
  });
  $("#lobby-ueben").onclick = () => { location.hash = "#ueben"; };
  $("#m-ueben").onclick = async () => {
    menue.close();
    if (stand.phase !== "ende" && await fragen("Partie unterbrechen?", "Sie bleibt gespeichert. Nach dem Üben geht es hier weiter.",
      [["ja", "Allein üben", "haupt"], ["nein", "Weiterspielen"]]) !== "ja") return;
    location.hash = "#ueben";
  };
  for (const id of ["#lobby-bewegung", "#m-bewegung"]) neigung.erlaubnisKnopf($(id));
  $("#lobby-schliessen").onclick = () => { qrOffen = false; zeichnen(); };
  $("#lobby-andere").onclick = async () => {
    if (stand.phase !== "ende" && await fragen("Neue Partie mit anderen?", "Die laufende geht verloren.",
      [["ja", "Zur Lobby", "haupt"], ["nein", "Abbrechen"]]) !== "ja") return;
    zurLobby();
  };
  $("#lobby-teilen").onclick = linkTeilen;
  beiTun($("#lobby-plaetze"), i => vomIpad("platzFreigeben", { person: Number(i) }));
  for (const id of ["#lobby-seiten", "#m-seiten"]) {
    $(id).onclick = () => { menue.close(); vomIpad("einstellen", { name: "seitenTauschen", wert: !stand.einstellungen.seitenTauschen }); };
  }

  $("#m-qr").onclick = () => { menue.close(); if (stand.offline) codeOffen = true; else qrOffen = true; zeichnen(); };
  $("#m-sichern").onclick = () => { menue.close(); dateiSichern(); };
  $("#m-laden").onclick = () => { menue.close(); $("#datei").click(); };
  $("#m-neu").onclick = () => { menue.close(); neuFragen(); };
  $("#m-beenden").onclick = async () => {
    menue.close();
    const wahl = await fragen("Partie beenden?", spieltAllein(stand) ? "Danach geht es zurück in die Lobby." : "Die übrigen Steine werden abgezogen.",
      [["ja", "Beenden", "haupt"], ["nein", "Weiterspielen"]]);
    if (wahl !== "ja") return;
    if (spieltAllein(stand)) zurLobby(); else vomIpad("beenden");
  };
  menue.addEventListener("change", e => {
    const name = e.target.dataset.einstellung;
    if (name) vomIpad("einstellen", { name, wert: e.target.checked });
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

// Leere Lobby im selben Raum: Verbundene Handys bleiben dran und werden neu nach dem Namen gefragt.
function zurLobby() {
  const { raum, vermittlerToken, einstellungen } = stand;
  const neu = neuerStand({ raum, vermittlerToken, einstellungen });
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
  neigung.wiederErlauben();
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

async function neuFragen() {
  const [a, b] = stand.spieler;
  const laeuft = stand.phase !== "ende";
  const wahl = await fragen("Neue Partie?", laeuft ? "Die laufende geht verloren." : "",
    [["gleich", spieltAllein(stand) ? "Wieder allein" : `Mit ${a.name} und ${b.name}`, "haupt"], ["andere", "Mit anderen Personen"], ["nein", "Abbrechen"]]);
  if (wahl === "andere") zurLobby();
  if (wahl === "gleich") { neuePartie(); qrOffen = false; zeichnen(); }
}

async function linkTeilen() {
  const url = einladung({ raum: stand.raum, vermittler });
  try {
    if (navigator.share) await navigator.share({ url });
    else { await navigator.clipboard.writeText(url); melden("Link kopiert"); }
  } catch (e) { if (e.name !== "AbortError") melden("Teilen hat nicht geklappt"); }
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
  auftritt = null;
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
