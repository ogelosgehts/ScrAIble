// Partien ohne iPad. Das Handy hält den Stand selbst und zeigt Brett und Bänkchen zusammen. Drei Wege, ein Spiel:
//   reihum: ein Handy, das ihr herumreicht
//   code:   zwei Handys, nach jedem Zug scannt das andere einen QR-Code
//   netz:   zwei Handys übers Internet, siehe post.js und briefkasten.js
// Bänkchen, Ziehen und Tauschen kommen aus baenkchen.js. Regeln und Ablauf bleiben in partie.js.

import { JOKER_BUCHSTABEN, steinInfo, pruefeEntwurf, istJoker } from "./regeln.js";
import { neuerStand, ausfuehren, fuerSmartphone, neueKennung, pruefeStand, saubererName } from "./partie.js";
import { $, el, istKlein, mitMaus, TIPPE, PFEIL_DREHEN, GERAET, lesen, schreiben, melden, fragen, punkteText, steineText, aufzaehlen, dudenAdresse, otterBild, ticken } from "./hilfen.js";
import { zufallsId } from "./verbindung.js";
import { bankMit, knopf } from "./baenkchen.js";
import { kleinesBrett } from "./kleinbrett.js";
import { zugAbschicken, zugAnnehmen } from "./packen.js";
import { qrBild } from "./qrbild.js";
import { scannen } from "./scanner.js";
import { verstehen } from "./start.js";
import { partieLesen, partieSichern, zuletztMerken, aufheben } from "./wege.js";
import * as ecke from "./ecke.js";
import * as post from "./post.js";
import * as briefkasten from "./briefkasten.js";
import * as ton from "./ton.js";
import { hilfeZeigen } from "./spielhilfe.js";

let weg, bank, brett;
let stand = null;         // was dieses Handy gerade zeigt, samt eigenem Entwurf
let ich = null;           // reihum: null, sonst Index der Person an diesem Handy
let zu = false;           // reihum: Die Steine liegen verdeckt, bis die richtige Person tippt
let gerade = false;       // reihum: Eben wurde gezogen, jetzt das Handy weitergeben
let frisch = false;       // Partie hat gerade angefangen, alle Steine kommen aus dem Beutel
let letzteAblage = { feld: null, zeit: 0 };

// Nur für code
let code = null;          // { kennung, nr, zeigen: Text des letzten eigenen Codes oder null, urteil }
let brettStattCode = false, codeBild = { text: null, bild: null };
// Nur für netz
let netz = null;          // { raum, schluessel, ich, fach }
let leitung = null, imNetz = false, gesendet = null, wartend = null;

const name = i => stand.spieler[i].name;
const wer = () => ich ?? (stand.phase === "ende" && stand.offen ? 1 - stand.offen.wer : stand.amZug);
const binDran = () => stand.phase === "legen" && stand.amZug === wer() && !zu && !codeOffen();
const codeOffen = () => weg === "code" && Boolean(code.zeigen);

// ---------- Start ----------

export async function handpartieStarten(derWeg, { inhalt = null, neu = false } = {}) {
  weg = derWeg;
  if (location.hash !== `#${weg}`) history.replaceState(null, "", `#${weg}`); // der Schlüssel aus der Einladung bleibt nicht in der Adresse stehen
  if (!$("link[href='hand.css']")) document.head.append(el("link", { rel: "stylesheet", href: "hand.css" }));
  brett = kleinesBrett({ tippen: feldTippen, aufZoom: nah => { $("#ganzes-brett").hidden = !nah; } });
  bank = bankMit({ klasse: "hand", empfangen, ansicht, tun, brett: { feldAn: brett.feldAn, ueberFeld: brett.ueberFeld, zielZeigen, legen: steinLegen } });
  $("#spiel-brett").replaceChildren(brett.bild, el("button", { id: "ganzes-brett", type: "button", hidden: true, onclick: brett.weit }, "Ganzes Brett"));
  window.addEventListener("keydown", tasteDruecken);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && weg === "reihum" && stand && stand.phase === "legen" && !zu) { zu = true; gerade = false; zeigen(); }
  });
  if (weg === "netz") return netzStarten(inhalt, neu);

  const alt = neu ? null : partieLesen(weg);
  if (alt && !pruefeStand(alt.stand)) ({ stand } = alt);
  if (weg === "code") {
    if (stand) { ({ ich, code } = alt); }
    if (inhalt) await zugEinlesen(inhalt);
  }
  zu = weg === "reihum";
  if (!stand) return namenFragen();
  zuletztMerken(weg);
  zeigen();
}

function sichern() {
  const wert = weg === "reihum" ? { stand } : weg === "code" ? { stand, ich, code } : netz;
  if (!partieSichern(weg, wert)) melden("Die Partie wird hier nicht gespeichert. Ist der Browser im privaten Modus?", 8000);
}

const zumStart = () => { location.hash = "#start"; };

function namenFragen() {
  const eins = el("input", { klasse: "feldtext", maxlength: "16", autocomplete: "off", autocapitalize: "words", required: true, "aria-label": weg === "code" ? "Dein Name" : "Name der ersten Person", placeholder: weg === "code" ? "Dein Name" : "Name der ersten Person", value: lesen("name") ?? "" });
  const zwei = el("input", { klasse: "feldtext", maxlength: "16", autocomplete: "off", autocapitalize: "words", required: true, "aria-label": weg === "code" ? "Name der anderen Person" : "Name der zweiten Person", placeholder: weg === "code" ? "Name der anderen Person" : "Name der zweiten Person", value: lesen("mitspieler") ?? "" });
  const strafe = strafeSchalter();
  const form = el("form", { klasse: "stapel" }, eins, zwei, strafe, el("button", { klasse: "haupt" }, "Partie starten"));
  form.addEventListener("submit", e => {
    e.preventDefault();
    const namen = [eins.value, zwei.value], leer = neuerStand({ raum: "ohne", vermittlerToken: "ohne", einstellungen: { strafeAnzweifeln: strafe.firstChild.checked } });
    const start = ausfuehren(leer, { typ: "zuZweitStarten", wer: "ipad", namen });
    if (!start.ok) return melden(start.fehler);
    schreiben("name", saubererName(namen[0]));
    schreiben("mitspieler", saubererName(namen[1]));
    document.activeElement?.blur();
    beginnen(start.stand);
  });
  bank.zeigen({ typ: "blatt", otter: weg === "code" ? "paar" : "reicht", inhalt: [
    el("h1", {}, weg === "code" ? "Zwei Handys ohne Internet" : istKlein ? "Ein Handy herumreichen" : "Zusammen an diesem Gerät"),
    el("p", {}, weg === "code" ? "Nach jedem Zug zeigt dein Handy einen QR-Code. Das andere scannt ihn und ist dran. Starte die Partie nur auf einem der beiden Handys."
      : `Brett und Steine sind auf diesem ${GERAET}. Nach jedem Zug sind die Steine verdeckt, bis die nächste Person tippt.`),
    el("p", {}, "Ob ein Wort gilt, entscheidet ihr. Wer es nicht glaubt, zweifelt es an."),
    form, el("button", { type: "button", klasse: "leise", "data-tun": "start" }, "Zurück")
  ] });
}

const strafeSchalter = () => el("label", { klasse: "schalter" }, el("input", { type: "checkbox", checked: true }), el("span", {}, "Falsches Anzweifeln kostet 5 Punkte"));

function beginnen(neuer) {
  stand = neuer;
  frisch = true;
  brett.weit();
  if (weg === "reihum") { zu = true; gerade = false; }
  else { ich = 0; code = { kennung: neueKennung(), nr: 0, zeigen: null, urteil: null }; codeMachen(); }
  zuletztMerken(weg);
  sichern();
  zeigen();
}

// ---------- Aktionen ----------

const LOKAL = ["steinWaehlen", "feldTippen", "zurueckholen", "sortieren"]; // davon erfährt das andere Handy nichts
const fehler = text => bank.zeigen({ typ: "fehler", text: text ?? "Das geht gerade nicht" });

// Vom Bänkchen kommen dieselben Nachrichten, die sonst ans iPad gingen.
function empfangen(n) {
  if (n.typ === "beitreten") return netzName(n.name);
  if (n.typ === "platzWaehlen") return netzPlatz(n.name);
  if (!stand || zu || codeOffen()) return zeigen();
  handeln({ typ: n.typ, wer: wer(), stein: n.stein ?? null, buchstabe: n.buchstabe, steine: n.steine });
}

function handeln(aktion) {
  if (weg === "netz" && !LOKAL.includes(aktion.typ)) return netzHandeln(aktion);
  const vorher = stand, e = ausfuehren(stand, aktion);
  if (!e.ok) { if (e.fehler) fehler(e.fehler); else zeigen(); return false; }
  stand = e.stand;
  aufheben(vorher, stand);
  klingen(vorher, stand);
  if (!LOKAL.includes(aktion.typ)) nachZug(vorher, aktion);
  if (aktion.typ === "steinWaehlen" && stand.marke) brett.mitnehmen(stand.marke.feld);
  if (weg !== "netz") sichern();
  zeigen();
  return true;
}

function klingen(vorher, jetzt) {
  if (jetzt.entwurf.length > vorher.entwurf.length) ton.klack(0.8);
  if (jetzt.phase === "ende" && vorher.phase !== "ende") ton.klopfen(0.9);
}

// Nach allem, was über den eigenen Entwurf hinausgeht
function nachZug(vorher, aktion) {
  brett.weit();
  const gewechselt = stand.zugNr !== vorher.zugNr, neu = aktion.typ === "neuePartie";
  if (neu) frisch = true;
  if (weg === "reihum" && stand.phase === "legen" && (gewechselt || neu || vorher.phase === "nachschlagen")) { zu = true; gerade = gewechselt && !neu; }
  if (weg === "code") {
    if (vorher.phase === "nachschlagen" && aktion.typ === "urteil") code.urteil = aktion.gueltig ? "gilt" : "giltNicht";
    if (neu) code = { ...code, kennung: neueKennung(), nr: 0, urteil: null };
    // Weitergegeben wird erst, wenn die andere Person etwas tun kann oder die Partie zu Ende ist.
    if ((stand.phase === "ende" && !["zweifelZurueckziehen", "annehmen"].includes(aktion.typ)) || neu || (stand.phase === "legen" && stand.amZug !== ich)) codeMachen();
  }
}

function feldTippen(feld, { nah, heran }) {
  if (!stand || !binDran()) return heran();
  if (stand.brett[feld] && !stand.inHand) return heran();
  if (stand.inHand && !nah) { heran(); if (brett.istNah()) return; } // erst zielen, dann legen
  // Ein versehentlicher Doppeltipp soll den gerade gelegten Stein nicht gleich zurückschicken.
  if (letzteAblage.feld === feld && Date.now() - letzteAblage.zeit < 400) return;
  const vorher = stand.entwurf.length;
  ticken();
  if (!handeln({ typ: "feldTippen", wer: "ipad", feld })) return;
  if (stand.entwurf.length > vorher) letzteAblage = { feld, zeit: Date.now() };
  if (stand.marke || stand.entwurf.length) heran(); else brett.weit();
}

// Mit Tastatur: Feld anklicken, Wort schreiben. Die Eingabetaste legt, die Rücktaste nimmt den letzten Stein zurück.
function tasteDruecken(e) {
  if (!stand || !binDran() || bank.waehltAus() || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open], #nachlese") || e.target.closest?.("input")) return;
  const zeichen = e.key.length === 1 ? e.key.toUpperCase() : e.key, richtung = { ArrowRight: "waagerecht", ArrowDown: "senkrecht" }[zeichen];
  const { marke, entwurf } = stand, setzen = neu => { stand = { ...stand, inHand: null, inHandBuchstabe: null, marke: neu }; };
  if (zeichen === "Enter") {
    if (e.target !== document.body && !$("#spiel-brett").contains(e.target)) return; // ein Knopf oder Stein
    e.preventDefault();
    if (pruefeEntwurf(stand.brett, entwurf).gueltig) handeln({ typ: "zugLegen", wer: wer() });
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
  const frei = feld && binDran() && !stand.brett[feld] && !stand.entwurf.some(e => e.feld === feld) ? feld : null;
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
  const sitz = wer(), verdeckt = zu || codeOffen() || (weg !== "netz" && stand.phase === "nachschlagen");
  const sicht = fuerSmartphone(stand, sitz);
  brettZeichnen();
  bank.zeigen({ ...sicht, toene: lesen("toene") ?? true, verdeckt, frisch: frisch && !verdeckt, ...verdeckt ? { steine: [], imEntwurf: [] } : {} });
  // Beide Bänkchen sind neu, aber nur das offene ist schon gezeigt.
  if (!verdeckt) frisch = false;
}

function brettZeichnen() {
  const steine = new Map(), letzte = new Set(stand.letzterZug?.art === "gelegt" ? stand.letzterZug.felder : []);
  const legt = stand.phase === "legen" && stand.amZug === wer() && !zu && !codeOffen(), pruefung = pruefeEntwurf(stand.brett, stand.entwurf);
  const dazu = (feld, { stein, buchstabe }, klasse) => steine.set(feld, { buchstabe, punkte: steinInfo(stein).punkte, nr: stein, klasse });
  for (const [feld, f] of Object.entries(stand.brett)) dazu(feld, f, letzte.has(feld) ? "letzter" : "");
  if (legt) for (const e of stand.entwurf) dazu(e.feld, e, pruefung.code === "reihe" ? "neu falsch" : "neu");
  brett.zeichnen(steine, legt ? stand.marke : null, new Set(legt && pruefung.code === "luecke" ? pruefung.felder : []));
}

const zahl = n => String(n).replace("-", "−");
const kopf = () => el("div", { klasse: "k-kopf" },
  ...stand.spieler.map((p, i) => el("span", { klasse: stand.phase !== "ende" && stand.amZug === i ? "dran" : "" }, el("b", {}, p.name), ` ${zahl(p.punkte)}`)),
  el("span", { klasse: "im-beutel" }, stand.beutel.length ? `${stand.beutel.length} im Beutel` : "Beutel leer"),
  el("button", { type: "button", "data-tun": "menue", klasse: "leise", "aria-label": "Menü" }, "Menü"));

const woerterText = z => `${aufzaehlen(z.woerter.map(w => w.wort))}, ${punkteText(z.punkte)}`;
const eins = z => z.woerter.length === 1;

// Was zuletzt geschah, in einem Satz
function letzterSatz() {
  const z = stand.letzterZug;
  if (!z) return "";
  const n = name(z.wer);
  if (z.art === "gelegt") return z.geprueft ? `${eins(z) ? `${z.woerter[0].wort} gilt` : "Alle Wörter gelten"}${z.strafe ? `, ${name(1 - z.wer)} verliert ${punkteText(z.strafe)}` : ""}.` : `${n}: ${woerterText(z)}`;
  if (z.art === "getauscht") return `${n} hat ${steineText(z.anzahl)} getauscht.`;
  if (z.art === "gepasst") return `${n} hat gepasst.`;
  return `${z.woerter ? (eins(z) ? `${z.woerter[0].wort} gilt nicht.` : "Eins der Wörter gilt nicht.") : "Das Wort gilt nicht."} Die Steine sind zurück im Beutel.`;
}

const los = i => istJoker(stand.auslosung[i]) ? "den Joker" : steinInfo(stand.auslosung[i]).buchstabe;
const auslosungsSatz = () => stand.auslosung ? `${name(0)} zieht ${los(0)}, ${name(1)} zieht ${los(1)}. ${name(stand.amZug)} fängt an.` : `${name(stand.amZug)} fängt an.`;

// Liefert, was über, neben und unter den Steinen steht. Das Brett bleibt an seinem Platz.
function ansicht({ auswahl }) {
  const seite = ansichtWaehlen(auswahl);
  $("#spiel-brett").hidden = Boolean(seite.ohneBrett);
  $("#bank-spiel").classList.toggle("ohne-brett", Boolean(seite.ohneBrett));
  // Neben dem Brett bleibt das leere Bänkchen stehen, sonst rutscht alles. Am Ende liegt dort der Zettel mit dem Ergebnis.
  $("#steine").hidden = Boolean(seite.ohneBrett || seite.papier);
  ecke.papierZeigen($("#spiel-papier"), seite.papier ?? null, nachlesen);
  return { ...seite, lage: [kopf(), ...seite.lage] };
}

const titel = text => el("h1", {}, text), satz = (text, klasse = "") => el("p", { klasse }, text);

function ansichtWaehlen(auswahl) {
  if (stand.phase === "nachschlagen") return nachschlagen();
  if (codeOffen()) return codeAnsicht();
  if (stand.phase === "ende") return ende();
  const dran = name(stand.amZug), meldung = netzSatz();

  if (zu) return {
    lage: [titel(gerade && istKlein ? `Gib das Handy an ${dran}` : `${dran} ist dran`), satz(stand.zugNr === 1 ? auslosungsSatz() : letzterSatz())],
    haupt: knopf("aufdecken", `Ich bin ${dran}`, { klasse: "haupt" })
  };
  if (stand.amZug !== wer()) return {
    lage: [titel(`${dran} ist dran`), satz(meldung ?? (stand.zugNr === 1 ? auslosungsSatz() : letzterSatz()))],
    neben: [knopf("mischen", "Mischen")], haupt: weg === "code" ? knopf("scannen", "Code scannen", { klasse: "haupt" }) : null
  };
  if (auswahl) {
    const n = auswahl.size;
    return {
      lage: [titel("Welche Steine tauschen?"), satz(`Danach ist ${name(1 - stand.amZug)} dran.`)],
      neben: [knopf("tauschen-nein", "Zurück"), knopf("tauschen-alle", n === stand.spieler[wer()].steine.length ? "Keine" : "Alle"), knopf("passen", "Passen")],
      haupt: knopf("tauschen-ja", n ? `${n} tauschen` : "Tauschen", { klasse: "haupt", aus: !n })
    };
  }

  const liegt = stand.entwurf.length > 0, pruefung = pruefeEntwurf(stand.brett, stand.entwurf), lage = [];
  const zweifel = stand.offen && stand.offen.wer !== wer();
  lage.push(titel(stand.zugNr === 1 ? (ich === null ? `${dran} fängt an` : "Du fängst an") : ich === null ? `${dran} ist dran` : "Du bist dran"));
  if (liegt) lage.push(satz(pruefung.gueltig ? woerterText(pruefung) : pruefung.grund, pruefung.gueltig ? "vorschau" : "grund"));
  else {
    if (meldung) lage.push(satz(meldung));
    else if (stand.zugNr > 1) lage.push(el("div", { klasse: "k-zuletzt" }, satz(vorigesUrteil() + letzterSatz()), zweifel ? knopf("anzweifeln", "Anzweifeln") : null));
    if (!stand.inHand && !zweifel && stand.zugNr < 4) lage.push(satz(stand.marke ? PFEIL_DREHEN : mitMaus ? "Zieh Steine aufs Brett. Oder klicke auf ein Feld und schreib dein Wort." : "Zieh Steine aufs Brett. Oder tippe auf ein Feld, dann auf die Steine.", "hinweis"));
    if (stand.inHand) lage.push(satz(brett.istNah() ? "Jetzt das Feld antippen." : `${TIPPE} dorthin, wo der Stein liegen soll.`, "hinweis"));
  }
  return {
    lage,
    neben: [liegt || stand.marke ? knopf("zurueckholen", "Zurückholen") : knopf("mischen", "Mischen"),
      stand.beutel.length >= 7 ? knopf("tauschen", "Tauschen", { aus: liegt }) : knopf("passen", "Passen", { aus: liegt })],
    haupt: knopf("zugLegen", "Legen", { klasse: "haupt", aus: !liegt || !pruefung.gueltig })
  };
}

function nachschlagen() {
  const z = stand.offen, n = name(z.wer), zweifler = name(1 - z.wer), einzeln = eins(z);
  const lage = [otterBild("lupe", "prueft"), titel(`${einzeln ? "Gilt" : "Gelten"} ${aufzaehlen(z.woerter.map(w => w.wort))}?`),
    satz(ich === null ? `${zweifler} zweifelt den Zug von ${n} an.` : z.wer === ich ? `${zweifler} zweifelt deinen Zug an.` : `Du zweifelst den Zug von ${n} an.`),
    el("div", { klasse: "stapel" }, ...z.woerter.map(w => el("a", { klasse: "knopf", target: "_blank", rel: "noopener noreferrer",
      href: dudenAdresse(w.wort) }, `${w.wort} im Duden nachschlagen`)))];
  const ja = einzeln ? "Gilt" : "Alle gelten", nein = einzeln ? "Gilt nicht" : "Eins gilt nicht", meine = weg === "netz" ? stand.stimmen?.[ich] ?? null : null;
  if (weg === "netz") {
    const andere = stand.stimmen?.[1 - ich] ?? null, meldung = netzSatz();
    lage.push(satz(andere !== null && meine !== null ? `Ihr seid euch nicht einig. ${name(1 - ich)} sagt: ${andere ? ja : nein}.`
      : andere !== null ? `${name(1 - ich)} sagt: ${andere ? ja : nein}.` : meine !== null ? `Warte auf ${name(1 - ich)} …` : "Entscheidet beide. Das Urteil gilt, wenn ihr euch einig seid."));
    if (meldung) lage.push(satz(meldung));
  } else lage.push(satz("Entscheidet zusammen. Gilt es nicht, kommen die Steine zurück in den Beutel."));
  if (ich === null || z.wer !== ich) lage.push(knopf("zweifelZurueckziehen", "Doch nicht anzweifeln", { klasse: "leise" }));
  const wahl = (tun, text, an) => { const k = knopf(tun, text, { klasse: an ? "gewaehlt" : weg === "netz" ? "" : "haupt" }); k.setAttribute("aria-pressed", String(an)); return k; };
  return {
    lage, ohneBrett: true,
    neben: [wahl("gilt", ja, meine === true), wahl("giltNicht", nein, meine === false)]
  };
}

function ende() {
  const [a, b] = stand.spieler, [x, y] = stand.abrechnung, vorzeichen = n => n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "±0";
  const vorn = a.punkte > b.punkte ? 0 : 1, gleich = a.punkte === b.punkte, zweifel = stand.offen && stand.offen.wer !== wer();
  // Das eigene letzte Wort muss die andere Person erst sehen und anzweifeln können. Deshalb startet sie die Revanche.
  const wartet = weg !== "reihum" && stand.offen?.wer === ich;
  return {
    papier: ecke.nachzulesen(stand),
    lage: [titel(gleich ? "Unentschieden" : ich === null ? `${name(vorn)} gewinnt` : vorn === ich ? "Gewonnen" : "Gut gespielt"),
      el("div", { klasse: "k-zuletzt" }, satz(netzSatz() ?? `${vorigesUrteil() + letzterSatz().replace(/[^.]$/, "$&.")} Übrige Steine: ${a.name} ${vorzeichen(x)}, ${b.name} ${vorzeichen(y)}.${wartet ? ` Die Revanche startet ${name(1 - ich)}.` : ""}`), zweifel ? knopf("anzweifeln", "Anzweifeln") : null)],
    neben: [knopf("start", "Zum Start"), ...weg === "code" && !wartet ? [knopf("scannen", "Code scannen")] : []],
    haupt: !wartet ? knopf("revanche", "Revanche", { klasse: "haupt" }) : weg === "code" ? knopf("scannen", "Code scannen", { klasse: "haupt" }) : null
  };
}

// ---------- Nachlese ----------

let nachlese = null, wortfrage = null; // offene Nachlese, offene Frage nach dem letzten Wort

async function nachlesen() {
  if (nachlese || wortfrage) return;
  const { zugNr } = stand, nochDa = () => stand?.phase === "ende" && stand.zugNr === zugNr;
  if (stand.offen) {
    wortfrage = new AbortController();
    const ja = await ecke.wortAnnehmen(stand, { ich, fern: weg === "netz", abbruch: wortfrage.signal });
    wortfrage = null;
    if (!ja || !nochDa()) return;
    if (stand.offen && !handeln({ typ: "annehmen", wer: weg === "netz" ? ich : "ipad" })) return;
  }
  const partie = ecke.nachzulesen(stand);
  if (!partie) return;
  nachlese = await ecke.nachleseOeffnen(partie, { revanche, zu() { nachlese = null; } }) ?? null;
  if (!nochDa()) nachleseAufraeumen();
}
const revanche = () => { if (stand.phase === "ende") handeln({ typ: "neuePartie", wer: weg === "netz" ? ich : "ipad" }); };

// Geht die Partie weiter oder fängt eine neue an, bleibt von der alten nichts stehen. Nur wer übers Internet gerade noch
// blättert, während die andere Person die Revanche startet, darf in Ruhe zu Ende lesen.
function nachleseAufraeumen() {
  if (stand?.phase === "ende") return;
  wortfrage?.abort();
  if (weg === "netz" && stand?.phase === "legen") nachlese?.revancheLaeuft(stand.amZug === ich); else nachlese?.schliessen();
}

// ---------- Mit Codes ----------

function codeMachen() {
  code.nr++;
  let text;
  ({ text, stand } = zugAbschicken({ kennung: code.kennung, nr: code.nr, von: ich, urteil: code.urteil, stand })); // ab jetzt genau der Stand, den auch das andere Handy bekommt
  code = { ...code, zeigen: text, letzter: text, urteil: null, gehoert: null };
  brettStattCode = false;
}

const vorigesUrteil = () => weg === "code" && code.gehoert ? (code.gehoert === "gilt" ? "Dein Wort davor gilt. " : "Dein Wort davor gilt nicht, die Steine sind zurück im Beutel. ") : "";

function codeAnsicht() {
  const andere = name(1 - ich), neben = [knopf("brettStattCode", brettStattCode ? "Code zeigen" : "Brett zeigen")];
  if (codeBild.text !== code.zeigen) {
    codeBild = { text: code.zeigen, bild: el("div", { klasse: "k-code", role: "img", "aria-label": "QR-Code mit deinem Zug" }) };
    const { bild, text } = codeBild;
    qrBild(text, { dicht: true }).then(svg => { bild.replaceChildren(svg); if (codeBild.bild === bild) bank.zeichnen(); }, () => melden("Der Code ließ sich nicht zeichnen. Lade die Seite neu."));
  }
  const wieder = stand.phase === "ende" ? knopf("codeFertig", "Ergebnis", { klasse: "haupt" }) : stand.amZug === ich ? knopf("codeFertig", "Du fängst an", { klasse: "haupt" }) : knopf("scannen", "Code scannen", { klasse: "haupt" });
  return {
    lage: [titel(`${andere} scannt diesen Code`), satz(stand.phase === "ende" ? "Dann seht ihr beide das Ergebnis." : stand.zugNr === 1 ? auslosungsSatz() : `${letzterSatz().replace(/[^.]$/, "$&.")} Danach ist ${name(stand.amZug)} dran.`),
      ...brettStattCode ? [] : [codeBild.bild.cloneNode(true)]],
    ohneBrett: !brettStattCode, neben, haupt: wieder
  };
}

async function codeScannen() {
  const wert = await scannen(`Scanne den Code von ${name(1 - ich)}`, text => {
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
  let e = zugAnnehmen(h, paket);
  if (e.frage && await fragen("Neue Partie anfangen?", "Der Code gehört zu einer anderen Partie. Die laufende geht verloren.", [["ja", "Neue Partie", "haupt"], ["nein", "Abbrechen"]]) === "ja") e = zugAnnehmen(h, paket, true);
  if (e.fehler) melden(e.fehler, 5000);
  if (!e.h) return;
  if (!h || h.kennung !== e.h.kennung) frisch = true;
  aufheben(stand, e.h.stand);
  ({ ich, stand } = e.h);
  code = { kennung: e.h.kennung, nr: e.h.nr, zeigen: null, letzter: null, urteil: null, gehoert: e.urteil };
  brett.weit();
  ton.klopfen(0.6);
  sichern();
}

// ---------- Übers Internet ----------

function netzStarten(einladung, neu) {
  const { weg: _, ...alles } = (!neu && partieLesen("netz")) || {}, alt = alles.raum ? alles : null;
  if (einladung && alt?.raum !== einladung.raum) {
    // Eine andere laufende Partie wird nicht still ersetzt.
    if (alt?.ich !== undefined && alt.ich !== null && post.aktuell(alt.fach)?.phase !== "ende") {
      return fragen("Einladung annehmen?", `Deine laufende Partie übers Internet geht auf diesem ${GERAET} verloren.`, [["ja", "Annehmen", "haupt"], ["nein", "Bei der alten bleiben"]])
        .then(wahl => netzOeffnen(wahl === "ja" ? { ...einladung, ich: null, fach: post.neuesFach() } : alt));
    }
    return netzOeffnen({ ...einladung, ich: null, fach: post.neuesFach() });
  }
  if (alt) return netzOeffnen(alt);
  if (!briefkasten.erreichbar()) return zumStart();
  bank.zeigen({ typ: "nameFehlt", text: "Danach bekommst du einen Link für die andere Person.", knopf: "Weiter" });
}

function netzOeffnen(fach) {
  if (!briefkasten.erreichbar()) { melden("Partien übers Internet sind hier noch nicht eingerichtet.", 6000); return bank.zeigen({ typ: "blatt", inhalt: [titel("Das geht hier noch nicht"), el("button", { type: "button", "data-tun": "start" }, "Zum Start")] }); }
  netz = fach;
  ich = netz.ich;
  zuletztMerken("netz");
  sichern();
  leitung = briefkasten.leitung({
    raum: netz.raum, schluessel: netz.schluessel,
    aufStatus(offen) { imNetz = offen; if (!offen) gesendet = null; netzZeigen(); },
    aufAngenommen(nr) {
      const vorher = netz.fach;
      netz.fach = post.bestaetigt(netz.fach, nr);
      if (vorher !== netz.fach) { gesendet = null; sichern(); }
      netzZeigen();
    },
    aufPost: netzPost
  });
  netzZeigen();
}

function netzPost(p) {
  if (p.fehler) return netzFehler(p.fehler);
  // Der Server weiß weniger als wir: Die Frist ist um, oder die Einladung stimmt nicht.
  if (p.nr < netz.fach.nr || (!p.nr && !netz.fach.offen)) return netzFehler("weg");
  const { stand: vorher, offen: vorherOffen } = netz.fach, e = post.zugestellt(netz.fach, p);
  netz.fach = e.fach;
  if (e.verworfen) {
    if (vorherOffen.aktion.typ === "beitreten") { ich = netz.ich = null; stand = null; } // jemand anderes hat den Platz bekommen
    melden("Das andere Handy war schneller. Schau noch mal.");
  }
  gesendet = null;
  sichern();
  const jetzt = netz.fach.stand;
  aufheben(vorher, jetzt);
  if (vorher && jetzt !== vorher && jetzt?.phase === "legen" && jetzt.amZug === ich && jetzt.zugNr !== vorher.zugNr) { ton.klopfen(0.9); ticken(30); }
  netzZeigen();
}

let netzStoerung = null;
function netzFehler(art) {
  netzStoerung = art;
  // Eine gelöschte Partie soll sich nicht bei jedem Öffnen wieder vordrängen.
  if (art === "weg") { netz.weg = true; sichern(); }
  netzZeigen();
}

// Bringt den Stand aus dem Fach auf den Bildschirm. Ein eigener Entwurf bleibt liegen, solange er noch passt.
function netzUebernehmen() {
  const neu = post.aktuell(netz.fach);
  if (!neu || neu.spieler.length < 2) { stand = null; return; }
  const passt = stand && stand.zugNr === neu.zugNr && stand.phase === "legen" && neu.phase === "legen" && neu.amZug === ich
    && JSON.stringify([stand.spieler[ich].steine, stand.entwurf.map(e => e.stein)].flat().sort()) === JSON.stringify([...neu.spieler[ich].steine].sort());
  if (passt) return;
  if (!stand || (neu.zugNr === 1 && stand.zugNr !== 1)) frisch = neu.zugNr === 1;
  if (stand && stand.zugNr !== neu.zugNr) brett.weit();
  stand = structuredClone(neu);
}

function netzZeigen() {
  if (netzStoerung) {
    leitung?.beenden();
    const alles = { neuer: ["Lade Wortotter neu", "Auf dem anderen Handy läuft eine neuere Fassung. Deine Partie bleibt erhalten."],
      kaputt: ["Das lässt sich nicht lesen", "Der Link passt nicht zu dieser Partie. Lass ihn dir noch einmal schicken."],
      weg: ["Diese Partie gibt es nicht mehr", "Partien ohne Zug werden nach 30 Tagen gelöscht."] }[netzStoerung];
    return bank.zeigen({ typ: "blatt", inhalt: [titel(alles[0]), satz(alles[1]),
      ...netzStoerung === "neuer" ? [el("button", { type: "button", klasse: "haupt", "data-tun": "neuLaden" }, "Neu laden")] : [], el("button", { type: "button", "data-tun": "start" }, "Zum Start")] });
  }
  netzAbschicken();
  netzUebernehmen();
  const da = post.aktuell(netz.fach);
  if (stand && ich !== null) return zeigen();
  if (!da) return bank.zeigen({ typ: "blatt", otter: "tang", inhalt: [titel(imNetz ? "Einen Moment …" : "Verbinde …"), ...imNetz ? [] : [satz("Dafür brauchst du Internet.")], el("button", { type: "button", klasse: "leise", "data-tun": "start" }, "Zum Start")] });
  if (ich === null) {
    // Neues Handy: entweder ist noch ein Platz frei, oder jemand wechselt das Gerät.
    if (da.phase === "lobby") return bank.zeigen({ typ: "nameFehlt", text: `${da.spieler[0].name} lädt dich zu einer Partie ein.` });
    return bank.zeigen({ typ: "werBistDu", namen: da.spieler.map(p => p.name) });
  }
  einladungZeigen(da);
}

function einladungZeigen(da) {
  const url = briefkasten.netzEinladung(netz);
  if (codeBild.text !== url) {
    codeBild = { text: url, bild: el("div", { klasse: "k-code", role: "img", "aria-label": "QR-Code mit der Einladung" }) };
    const { bild } = codeBild;
    qrBild(url).then(svg => { bild.replaceChildren(svg); if (codeBild.bild === bild) netzZeigen(); }, () => {});
  }
  // Vor der Bestätigung führt die Einladung noch ins Leere.
  if (netz.fach.offen) return bank.zeigen({ typ: "blatt", otter: "flasche", inhalt: [titel("Lade jemanden ein"), satz(imNetz ? "Die Einladung wird vorbereitet …" : "Warte auf Internet …"),
    el("button", { type: "button", klasse: "leise", "data-tun": "start" }, "Zum Start")] });
  bank.zeigen({ typ: "blatt", otter: "flasche", inhalt: [titel("Lade jemanden ein"), satz("Schick den Link oder lass den Code in der App scannen. Es geht los, sobald jemand beitritt."),
    codeBild.bild.cloneNode(true),
    el("button", { type: "button", klasse: "haupt", "data-tun": "einladen" }, "Link teilen"),
    satz("Wer den Link hat, kann mitspielen und alles mitlesen.", "hinweis"),
    el("button", { type: "button", klasse: "leise", "data-tun": "start" }, "Zum Start")] });
}

function netzAbschicken() {
  const { offen } = netz.fach;
  if (!offen || !imNetz || gesendet === offen) return;
  gesendet = offen;
  clearTimeout(wartend);
  // Kommt keine Antwort, holt eine frische Leitung den Stand und schickt noch einmal.
  wartend = setTimeout(() => { if (netz.fach.offen === offen) leitung.sofort(); }, 6000);
  leitung.senden(offen);
}

function netzEinwerfen(aktion) {
  const e = post.einwerfen(netz.fach, { id: zufallsId(16), zugNr: post.aktuell(netz.fach)?.zugNr ?? 0, ...aktion });
  if (!e.ok) { fehler(e.fehler); return false; }
  aufheben(post.aktuell(netz.fach), post.aktuell(e.fach));
  netz.fach = e.fach;
  sichern();
  return true;
}

function netzHandeln({ typ, wer: person, steine, gueltig }) {
  const vorher = stand, wort = typ === "zugLegen";
  if (!netzEinwerfen({ typ: wort ? "wort" : typ, wer: person, steine: wort ? stand.entwurf : steine, gueltig })) return false;
  stand = null;
  netzUebernehmen();
  if (typ === "neuePartie") frisch = true;
  klingen(vorher, stand);
  brett.weit();
  netzZeigen();
  return true;
}

function netzName(eingabe) {
  const sauber = saubererName(eingabe);
  if (!sauber) return;
  if (!netz) {
    const e = post.einwerfen(post.neuesFach(), { id: zufallsId(16), typ: "eroeffnen", name: sauber });
    return netzOeffnen({ ...briefkasten.neueEinladung(), ich: 0, fach: e.fach });
  }
  if (post.aktuell(netz.fach)?.spieler.some(p => p.name.toLowerCase() === sauber.toLowerCase())) return fehler("Den Namen gibt es hier schon");
  if (!netzEinwerfen({ typ: "beitreten", wer: 1, name: sauber })) return;
  // Den Platz gibt es erst sicher, wenn der Server zugestimmt hat. War jemand schneller, fragt netzZeigen() neu.
  ich = netz.ich = 1;
  sichern();
  netzZeigen();
}

function netzPlatz(gewaehlt) {
  const i = post.aktuell(netz.fach)?.spieler.findIndex(p => p.name === gewaehlt) ?? -1;
  if (i < 0) return;
  ich = netz.ich = i;
  sichern();
  netzZeigen();
}

// Klar anzeigen, ob der eigene Zug schon angekommen ist
function netzSatz() {
  if (weg !== "netz") return null;
  if (netz.fach.offen) return imNetz ? "Wird gesendet …" : "Kein Internet. Dein Zug ist gespeichert und geht raus, sobald es wieder klappt. Lass die App dafür offen.";
  if (!imNetz) return "Verbinde … Vielleicht ist das nicht der neueste Stand.";
  return stand.phase === "legen" && stand.amZug !== ich && stand.letzterZug?.wer === ich && stand.letzterZug.art !== "abgelehnt" ? `Angekommen. ${letzterSatz()}` : null;
}

// ---------- Knöpfe ----------

// true: erledigt. Alles andere macht baenkchen.js wie gewohnt.
function tun(was) {
  const taten = {
    start: zumStart,
    menue: menueZeigen,
    aufdecken() { zu = gerade = false; zeigen(); },
    gilt: () => urteilen(true),
    giltNicht: () => urteilen(false),
    revanche,
    scannen: codeScannen,
    brettStattCode() { brettStattCode = !brettStattCode; zeigen(); },
    codeFertig() { code.zeigen = null; sichern(); zeigen(); },
    codeZeigen() { code.zeigen = code.letzter; sichern(); zeigen(); },
    einladen: einladungTeilen,
    async neuLaden() { await (await import("./fassung.js")).neueFassungHolen(); location.reload(); }
  };
  if (!Object.hasOwn(taten, was)) return false;
  taten[was]();
  return true;
}

let urteilAb = 0;
function urteilen(gueltig) {
  if (Date.now() < urteilAb) return;
  urteilAb = Date.now() + 500; // das Urteil lässt sich nicht zurücknehmen
  handeln(weg === "netz" ? { typ: "stimmen", wer: ich, gueltig } : { typ: "urteil", wer: "ipad", gueltig });
}

async function einladungTeilen() {
  const url = briefkasten.netzEinladung(netz);
  try {
    if (navigator.share) await navigator.share({ title: "Wortotter", text: "Spiel mit mir Wortotter. In der App auf dem Home-Bildschirm: „Link einfügen“.", url });
    else { await navigator.clipboard.writeText(url); melden("Link kopiert"); }
  } catch (e) { if (e.name !== "AbortError") melden("Teilen hat nicht geklappt"); }
}

async function menueZeigen() {
  const toene = lesen("toene") ?? true, darfBeenden = stand.phase === "legen" && (weg !== "code" || (stand.amZug === ich && !codeOffen()));
  const wahl = await fragen("Menü", "", [
    ["zu", "Weiterspielen", "haupt"],
    ...weg === "code" && code.letzter && !code.zeigen ? [["code", "Letzten Code zeigen"]] : [],
    ...weg === "netz" ? [["einladen", "Einladung noch einmal teilen"]] : [],
    ["hilfe", "So geht’s"],
    ["toene", toene ? "Töne ausschalten" : "Töne einschalten"],
    ...darfBeenden ? [["beenden", "Partie beenden"]] : [],
    ["start", "Zum Start"]
  ]);
  if (wahl === "hilfe") hilfeZeigen();
  if (wahl === "code") tun("codeZeigen");
  if (wahl === "einladen") einladungTeilen();
  if (wahl === "toene") { schreiben("toene", !toene); zeigen(); }
  if (wahl === "start") zumStart();
  if (wahl === "beenden" && await fragen("Partie beenden?", "Die übrigen Steine werden abgezogen.", [["ja", "Beenden", "haupt"], ["nein", "Weiterspielen"]]) === "ja") handeln({ typ: "beenden", wer: "ipad" });
}
