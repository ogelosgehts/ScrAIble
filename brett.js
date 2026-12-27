// Das iPad: hält die Partie, zeigt das Brett und ist die einzige Stelle, die den Spielstand ändert.

import { bonusAuf, feldName, steinInfo, pruefeEntwurf, istJoker } from "./regeln.js";
import { neuerStand, ausfuehren, fuerSmartphone, pruefeStand, alsDatei, ausDatei } from "./partie.js";
import { brettseite, einladung, vermittlerOptionen, zufallsId } from "./verbindung.js";
import {
  $, el, lesen, schreiben, melden, fragen, einsetzen, beiTun, skriptLaden, steinBild,
  punkteText, vorzeichen, zahl, zugText, wortListe
} from "./hilfen.js";

const BONUS = { T: ["3W", "Dreifacher Wortwert"], D: ["2W", "Doppelter Wortwert"], t: ["3B", "Dreifacher Buchstabenwert"], d: ["2B", "Doppelter Buchstabenwert"] };
const VERMITTLER = { verbinde: "verbindet …", verbunden: "verbunden", belegt: "alte Anmeldung läuft noch aus", gestoert: "nicht erreichbar, neuer Versuch läuft" };
const VOM_HANDY = ["steinWaehlen", "zugLegen", "zurueckholen", "passen", "tauschen", "akzeptieren", "anzweifeln", "sortieren"];
const AUFFRISCHEN_MS = 45000;

let stand, netz, vermittler = lesen("vermittler") ?? "", vermittlerStatus = "verbinde";
let qrOffen = false, schlussOffen = true, qrInhalt = "", letzteAblage = { feld: null, zeit: 0 }, gespeichert = true;
const aktiv = new Map();       // Gerätekennung → neueste Leitung
const leitungen = new Set();   // alle Leitungen, die sich gemeldet haben, auch ohne Platz
const erledigt = new Set();    // Kennungen verarbeiteter Nachrichten

const frischerStand = (mehr = {}) => neuerStand({ raum: zufallsId(), vermittlerToken: zufallsId(), ...mehr });
const verbunden = i => Boolean(stand.spieler[i]) && aktiv.has(stand.spieler[i].token);
const personVon = leitung => stand.spieler.findIndex(p => p.token === leitung.geraet && aktiv.get(p.token) === leitung);

// ---------- Start ----------

// Nur ein Tab darf das Brett sein, sonst überschreiben sich zwei Partien.
export async function brettStarten() {
  if (navigator.locks && !(await sperreHolen())) {
    await fragen("Das Brett ist schon offen", "In einem anderen Tab läuft bereits ein Brett.", [["hier", "Hier weiterspielen", "haupt"]]);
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
    el("h1", {}, "In einem anderen Tab geöffnet"),
    el("p", {}, "Das Brett läuft jetzt dort weiter."),
    el("button", { klasse: "haupt", onclick: () => location.reload() }, "Hier weiterspielen")));
}

function starten() {
  const alt = lesen("partie");
  const brauchbar = alt && !pruefeStand(alt) && alt.raum && alt.vermittlerToken;
  stand = brauchbar ? alt : frischerStand();
  if (alt && !brauchbar) melden("Der gespeicherte Spielstand war unbrauchbar. Eine neue Partie ist bereit.", 6000);
  navigator.storage?.persist?.().catch(() => {});

  $("#brettseite").hidden = false;
  brettAufbauen();
  bedienungAnschliessen();
  sichern();
  verbindungStarten();
  zeichnen();

  if (stand.phase !== "lobby") {
    const [a, b] = stand.spieler;
    fragen("Partie fortsetzen?", `${a.name} ${zahl(a.punkte)} : ${zahl(b.punkte)} ${b.name}, Zug ${stand.zugNr}`,
      [["weiter", "Fortsetzen", "haupt"], ["neu", "Neue Partie"]]).then(wahl => { if (wahl === "neu") neuFragen(); });
  }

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
  aktiv.clear();
  leitungen.clear();
  netz = brettseite({
    raum: stand.raum, token: stand.vermittlerToken, vermittler,
    aufNachricht: empfangen,
    aufGetrennt(leitung) {
      leitungen.delete(leitung);
      leitung.frage?.abort();
      if (aktiv.get(leitung.geraet) !== leitung) return;
      const person = personVon(leitung);
      aktiv.delete(leitung.geraet);
      if (person >= 0) protokollieren(`${stand.spieler[person].name} getrennt`);
      verteilen();
      zeichnen();
    },
    aufVermittler(status) {
      if (status !== vermittlerStatus && status !== "verbinde") protokollieren(`Vermittler: ${VERMITTLER[status]}`);
      vermittlerStatus = status;
      zeichnen();
    },
    aufRaumVerloren() {
      neuerRaum();
      protokollieren("Neue Raumnummer nötig");
      melden("Die alte Raumnummer ist nicht mehr erreichbar. Beide Smartphones müssen neu scannen.", 10000);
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
  if (!ok && gespeichert) melden("Dieser Browser speichert die Partie nicht. Nutze „Spielstand sichern“ im Menü.", 8000);
  gespeichert = ok;
}

// Einziger Weg, auf dem sich der Spielstand ändert. Liefert { ok, fehler }.
function handeln(aktion) {
  const ergebnis = ausfuehren(stand, aktion);
  if (ergebnis.ok) uebernehmen(ergebnis.stand);
  return ergebnis;
}

function uebernehmen(neu) {
  const plaetze = s => JSON.stringify([s.phase === "lobby", s.spieler.map(p => p.token)]);
  const andereLeute = plaetze(neu) !== plaetze(stand);
  if (neu.phase !== stand.phase) schlussOffen = true;
  stand = neu;
  sichern();
  if (andereLeute) for (const l of leitungen) begruessen(l); else verteilen();
  zeichnen();
}

const vomIpad = (typ, mehr = {}) => {
  const e = handeln({ typ, wer: "ipad", ...mehr });
  if (!e.ok && e.fehler) melden(e.fehler);
  return e.ok;
};

// ---------- Nachrichten ----------

function verteilen() {
  stand.spieler.forEach((p, i) => aktiv.get(p.token)?.senden(fuerSmartphone(stand, i, [verbunden(0), verbunden(1)])));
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
    const { name } = stand.spieler[person];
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
  const wahl = await fragen(`Neues Gerät für ${name}?`,
    `Ein Smartphone möchte als ${name} weiterspielen und bekommt dann die Steine von ${name}.`,
    [["ja", "Erlauben", "haupt"], ["nein", "Ablehnen"]], leitung.frage.signal);
  leitung.frage = null;
  if (!leitungen.has(leitung)) return;
  if (wahl !== "ja") { leitung.senden({ typ: "fehler", text: "Auf dem iPad abgelehnt" }); return begruessen(leitung); }
  const jetzt = stand.spieler.findIndex(p => p.token === token);
  if (jetzt < 0) return;
  ersetzen(token);
  vomIpad("geraetErsetzen", { person: jetzt, geraet: leitung.geraet });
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

function brettAufbauen() {
  const brett = $("#brett");
  const spalten = klasse => [el("span", {}), ...Array.from({ length: 15 }, (_, x) => el("span", { klasse: `achse ${klasse}` }, feldName(x, 0)[0])), el("span", {})];
  brett.append(...spalten("oben"));
  for (let y = 0; y < 15; y++) {
    brett.append(el("span", { klasse: "achse links" }, String(y + 1)));
    for (let x = 0; x < 15; x++) {
      const feld = feldName(x, y), art = bonusAuf(feld);
      const zelle = el("button", { klasse: `feld ${art ? `bonus-${art}` : ""}`, "data-feld": feld, type: "button" });
      zellen.set(feld, zelle);
      brett.append(zelle);
    }
    brett.append(el("span", { klasse: "achse rechts" }, String(y + 1)));
  }
  brett.append(...spalten("unten"));
}

function brettZeichnen(pruefung) {
  const entwurf = new Map(stand.entwurf.map(e => [e.feld, e]));
  const letzte = new Set(stand.letzterZug?.art === "gelegt" ? stand.letzterZug.felder : []);
  // "Zu kurz" oder "Mitte fehlt" ist beim Aufbau eines Worts normal, deshalb dort kein Rot.
  const falsch = !pruefung.gueltig && ["reihe", "luecke"].includes(pruefung.code);
  for (const [feld, zelle] of zellen) {
    const fest = stand.brett[feld], neu = entwurf.get(feld), marke = stand.marke?.feld === feld ? stand.marke.richtung : "";
    const klasse = neu ? `neu ${falsch ? "falsch" : ""} ${stand.phase === "legen" ? "" : "fest"}` : letzte.has(feld) ? "letzter" : "";
    const stein = fest ?? neu;
    const bild = stein ? `${stein.stein}${stein.buchstabe}${klasse}` : marke;
    if (zelle.dataset.bild === bild) continue;
    zelle.dataset.bild = bild;
    const art = bonusAuf(feld);
    if (stein) {
      zelle.replaceChildren(steinBild(stein.buchstabe, istJoker(stein.stein) ? 0 : steinInfo(stein.stein).punkte, klasse));
      zelle.setAttribute("aria-label", `${feld}: ${stein.buchstabe}`);
    } else {
      zelle.replaceChildren(marke
        ? el("span", { klasse: `marke ${marke}` })
        : el("span", { klasse: "kuerzel" }, feld === "H8" ? "★" : art ? BONUS[art][0] : ""));
      zelle.setAttribute("aria-label", art ? `${feld}: ${BONUS[art][1]}` : feld);
    }
  }
}

// ---------- Tafeln am Rand ----------

// Jede Person hat eine eigene Tafel. Sitzen sich beide gegenüber, steht die zweite auf dem Kopf.
function tafelZeichnen(ich, pruefung) {
  const [du, gegner] = [stand.spieler[ich], stand.spieler[1 - ich]];
  if (!du || !gegner) return einsetzen($(`#tafel-${ich}`));
  const dran = stand.amZug === ich;
  const punkt = i => el("span", { klasse: `lampe ${verbunden(i) ? "an" : "aus"}`, title: verbunden(i) ? "verbunden" : "getrennt" });
  const knopf = (tun, text, klasse = "") => el("button", { "data-tun": tun, klasse, type: "button" }, text);
  const z = stand.letzterZug;
  const mitte = [];

  if (stand.phase === "legen") {
    mitte.push(el("h2", {}, dran ? "Du bist dran" : `${gegner.name} ist dran`));
    if (stand.inHand) {
      mitte.push(el("div", { klasse: "hand" }, steinBild(stand.inHandBuchstabe, steinInfo(stand.inHand).punkte), el("span", {}, "in der Hand")));
    }
    if (stand.entwurf.length) {
      mitte.push(pruefung.gueltig
        ? el("p", { klasse: "vorschau" }, el("b", {}, punkteText(pruefung.punkte)), el("span", {}, wortListe(pruefung.woerter)))
        : el("p", { klasse: "grund" }, pruefung.grund));
    } else if (dran && !verbunden(ich)) mitte.push(el("p", { klasse: "grund" }, "Dein Smartphone ist getrennt. Entsperren genügt meistens."));
  }
  if (stand.phase === "pruefen" || stand.phase === "nachschlagen") {
    mitte.push(el("h2", {}, stand.phase === "nachschlagen" ? "Gilt das Wort?" : dran ? `${gegner.name} prüft` : "Einverstanden?"));
    mitte.push(el("p", { klasse: "vorschau" }, el("b", {}, punkteText(pruefung.punkte)), el("span", {}, wortListe(pruefung.woerter))));
    if (stand.phase === "nachschlagen") {
      mitte.push(el("p", {}, "Auf einem Smartphone nachschlagen, Ergebnis hier antippen."));
      mitte.push(knopf("gueltig", "Wort gültig"), knopf("ungueltig", "Wort ungültig"));
    } else if (!dran && !verbunden(ich)) {
      mitte.push(knopf("akzeptieren", "Akzeptieren"), knopf("anzweifeln", "Anzweifeln"));
    }
  }
  if (stand.phase === "ende") mitte.push(el("h2", {}, "Partie beendet"), knopf("ergebnis", "Ergebnis zeigen"), knopf("neu", "Neue Partie"));

  let letzte = null;
  if (z) letzte = zugText(z.wer === ich ? "Du" : stand.spieler[z.wer].name, z, z.wer === ich ? gegner.name : "dich");
  else if (stand.auslosung) {
    const [a, b] = stand.auslosung.map(nr => istJoker(nr) ? "Joker" : steinInfo(nr).buchstabe);
    letzte = `Auslosung: ${stand.spieler[0].name} zog ${a}, ${stand.spieler[1].name} zog ${b}`;
  }

  einsetzen($(`#tafel-${ich}`),
    el("div", { klasse: "stand-ich" }, el("span", { klasse: "wer" }, punkt(ich), du.name), el("b", {}, zahl(du.punkte))),
    el("div", { klasse: "stand-gegner" }, el("span", { klasse: "wer" }, punkt(1 - ich), gegner.name), el("b", {}, zahl(gegner.punkte))),
    el("div", { klasse: `lage ${dran && stand.phase === "legen" ? "dran" : ""}` }, ...mitte),
    letzte ? el("p", { klasse: "letzte" }, letzte) : null,
    el("div", { klasse: "fuss" },
      el("span", {}, `${stand.beutel.length} im Beutel`),
      vermittlerStatus === "verbunden" ? null : el("span", { klasse: "grund" }, "Vermittler getrennt"),
      knopf("menue", "Menü", "leise")));
}

// ---------- Lobby und Schluss ----------

function lobbyZeichnen() {
  const lobby = stand.phase === "lobby";
  $("#lobby").hidden = !(lobby || qrOffen);
  if ($("#lobby").hidden) return;
  $("#lobby-titel").textContent = lobby ? "Querwort" : "Smartphones verbinden";
  $("#lobby-hinweis").textContent = lobby
    ? "Scannt den Code mit beiden Smartphones. Alle drei Geräte brauchen dasselbe WLAN."
    : "Scanne den Code, um dein Bänkchen wieder zu öffnen. Deine Steine sind noch da.";
  einsetzen($("#lobby-plaetze"), ...[0, 1].map(i => {
    const p = stand.spieler[i];
    if (!p) return el("li", { klasse: "leer" }, "Noch frei");
    return el("li", {}, el("span", { klasse: `lampe ${verbunden(i) ? "an" : "aus"}` }), el("b", {}, p.name),
      el("span", {}, verbunden(i) ? "verbunden" : "getrennt"),
      lobby ? el("button", { klasse: "leise", type: "button", "data-tun": String(i) }, "Entfernen") : null);
  }));
  $("#lobby-vermittler").textContent = `Vermittler: ${VERMITTLER[vermittlerStatus]}`;
  $("#lobby-vermittler").className = `status ${vermittlerStatus === "verbunden" ? "gut" : "schlecht"}`;
  $("#lobby-starten").hidden = !lobby;
  $("#lobby-starten").disabled = stand.spieler.length < 2;
  $("#lobby-schliessen").hidden = lobby;
  qrZeichnen(einladung({ raum: stand.raum, vermittler }));
}

async function qrZeichnen(inhalt) {
  if (qrInhalt === inhalt) return;
  qrInhalt = inhalt;
  if (!window.qrcode) await skriptLaden("lib/qrcode-generator-2.0.4.js");
  const code = window.qrcode(0, "M");
  code.addData(inhalt);
  code.make();
  const n = code.getModuleCount(), rand = 4;
  let pfad = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (code.isDark(y, x)) pfad += `M${x + rand} ${y + rand}h1v1h-1z`;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${n + 2 * rand} ${n + 2 * rand}`);
  svg.setAttribute("shape-rendering", "crispEdges");
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", pfad);
  svg.append(p);
  $("#qr").replaceChildren(svg);
}

function schlussZeichnen() {
  const zeigen = stand.phase === "ende" && schlussOffen;
  $("#schluss").hidden = !zeigen;
  if (!zeigen) return;
  const [a, b] = stand.spieler;
  const titel = a.punkte === b.punkte ? "Unentschieden" : `${(a.punkte > b.punkte ? a : b).name} gewinnt`;
  einsetzen($("#schluss"), el("div", { klasse: "schluss-innen" },
    el("h1", {}, titel),
    el("table", {},
      el("tr", {}, el("th", {}, ""), el("th", {}, "Punkte"), el("th", {}, "Reststeine"), el("th", {}, "Ergebnis")),
      ...stand.spieler.map((p, i) => el("tr", {},
        el("th", {}, p.name), el("td", {}, zahl(p.punkte - stand.abrechnung[i])), el("td", {}, vorzeichen(stand.abrechnung[i])), el("td", {}, el("b", {}, zahl(p.punkte)))))),
    el("div", { klasse: "knoepfe" },
      el("button", { "data-tun": "neu", klasse: "haupt", type: "button" }, "Neue Partie"),
      el("button", { "data-tun": "brett", type: "button" }, "Brett ansehen"))));
}

function zeichnen() {
  const { gegenueber, drehen } = stand.einstellungen;
  const pruefung = pruefeEntwurf(stand.brett, stand.entwurf);
  $("#brettseite").classList.toggle("gegenueber", gegenueber);
  $("#brett").classList.toggle("gedreht", gegenueber && drehen && stand.amZug === 1 && stand.phase !== "ende");
  brettZeichnen(pruefung);
  tafelZeichnen(0, pruefung);
  tafelZeichnen(1, pruefung);
  lobbyZeichnen();
  schlussZeichnen();
  $("#m-qr").hidden = stand.phase === "lobby";
  $("#m-sichern").disabled = stand.phase === "lobby";
  $("#m-beenden").disabled = stand.phase !== "legen";
  $("#m-neu").disabled = stand.phase === "lobby";
  for (const s of document.querySelectorAll("[data-einstellung]")) s.checked = stand.einstellungen[s.dataset.einstellung];
}

// ---------- Bedienung ----------

function bedienungAnschliessen() {
  beiTafel(0);
  beiTafel(1);

  $("#brett").addEventListener("click", e => {
    const feld = e.target.closest("[data-feld]")?.dataset.feld;
    if (!feld || stand.phase !== "legen") return;
    // Ein versehentlicher Doppeltipp soll den gerade gelegten Stein nicht gleich zurückschicken.
    if (letzteAblage.feld === feld && Date.now() - letzteAblage.zeit < 400) return;
    const vorher = stand.entwurf.length;
    vomIpad("feldTippen", { feld });
    if (stand.entwurf.length > vorher) letzteAblage = { feld, zeit: Date.now() };
  });

  const menue = $("#menue");
  $("#menue-zu").onclick = () => menue.close();
  $("#lobby-menue").onclick = menueOeffnen;
  $("#lobby-starten").onclick = () => vomIpad("starten");
  $("#lobby-schliessen").onclick = () => { qrOffen = false; zeichnen(); };
  $("#lobby-teilen").onclick = linkTeilen;
  beiTun($("#lobby-plaetze"), i => vomIpad("platzFreigeben", { person: Number(i) }));
  beiTun($("#schluss"), tun => {
    if (tun === "neu") neuFragen();
    else { schlussOffen = false; zeichnen(); }
  });

  $("#m-qr").onclick = () => { menue.close(); qrOffen = true; zeichnen(); };
  $("#m-sichern").onclick = () => { menue.close(); dateiSichern(); };
  $("#m-laden").onclick = () => { menue.close(); $("#datei").click(); };
  $("#m-neu").onclick = () => { menue.close(); neuFragen(); };
  $("#m-beenden").onclick = async () => {
    menue.close();
    const wahl = await fragen("Partie beenden?", "Reststeine werden abgezogen, danach steht das Ergebnis fest.",
      [["ja", "Partie beenden", "haupt"], ["nein", "Weiterspielen"]]);
    if (wahl === "ja") vomIpad("beenden");
  };
  menue.addEventListener("change", e => {
    const name = e.target.dataset.einstellung;
    if (name) vomIpad("einstellen", { name, wert: e.target.checked });
  });
  $("#m-protokoll").addEventListener("toggle", protokollZeigen);
  $("#protokoll-leeren").onclick = () => { schreiben("protokoll", []); protokollZeigen(); };
  $("#m-vermittler").addEventListener("submit", e => { e.preventDefault(); vermittlerAendern(); });
  $("#datei").addEventListener("change", e => {
    const [datei] = e.target.files;
    e.target.value = "";
    if (datei) dateiLaden(datei);
  });
}

function beiTafel(ich) {
  beiTun($(`#tafel-${ich}`), tun => {
    if (tun === "menue") menueOeffnen();
    else if (tun === "neu") neuFragen();
    else if (tun === "ergebnis") { schlussOffen = true; zeichnen(); }
    else if (tun === "gueltig" || tun === "ungueltig") vomIpad("urteil", { gueltig: tun === "gueltig" });
    else vomIpad(tun);
  });
}

function menueOeffnen() {
  $("#vermittler-feld").value = vermittler;
  protokollZeigen();
  $("#menue").showModal();
}

async function neuFragen() {
  const [a, b] = stand.spieler;
  const laeuft = stand.phase !== "ende";
  const wahl = await fragen("Neue Partie", laeuft ? "Die laufende Partie geht dabei verloren." : "",
    [["gleich", `Mit ${a.name} und ${b.name}`, "haupt"], ["andere", "Mit anderen Personen"], ["nein", "Abbrechen"]]);
  if (wahl === "gleich") vomIpad("neuePartie");
  if (wahl === "andere") {
    const { raum, vermittlerToken, einstellungen } = stand;
    uebernehmen(neuerStand({ raum, vermittlerToken, einstellungen }));
  }
  if (wahl === "gleich" || wahl === "andere") { qrOffen = false; zeichnen(); }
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
  if (datei.size > 1e6) return melden("Diese Datei ist kein Spielstand.");
  const { stand: neu, fehler } = ausDatei(await datei.text(), { raum: zufallsId(), vermittlerToken: zufallsId() });
  if (fehler) return melden(fehler, 6000);
  if (stand.phase !== "lobby" && stand.phase !== "ende") {
    const wahl = await fragen("Laufende Partie ersetzen?", "Die Partie auf diesem iPad geht dabei verloren.",
      [["ja", "Ersetzen", "haupt"], ["nein", "Abbrechen"]]);
    if (wahl !== "ja") return;
  }
  stand = neu;
  qrOffen = schlussOffen = true;
  sichern();
  verbindungStarten();
  zeichnen();
  melden("Spielstand geladen. Beide Smartphones bitte einmal neu scannen.", 6000);
}

function vermittlerAendern() {
  const neu = $("#vermittler-feld").value.trim();
  try { vermittlerOptionen(neu); } catch { return melden("Das ist keine gültige https-Adresse"); }
  vermittler = neu;
  schreiben("vermittler", neu);
  $("#menue").close();
  neuerRaum();
}
