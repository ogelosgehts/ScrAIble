// Das Handy: zeigt die eigenen Steine und schickt Wünsche an das iPad.
// Es rechnet nichts selbst aus, maßgeblich ist immer der letzte Stand vom iPad.
// Punktestand und Beutel stehen nur auf dem iPad, denn sie gehen beide an.

import { BAENKCHEN, JOKER_BUCHSTABEN, mischen, umlegen } from "./regeln.js";
import { PROTOKOLL } from "./partie.js";
import { handyseite, einladung, zufallsId } from "./verbindung.js";
import {
  $, el, lesen, schreiben, melden, fragen, einsetzen, beiTun, steinBild,
  steineText, punkteText, vorzeichen, aufzaehlen, ruhig
} from "./hilfen.js";
import * as ton from "./ton.js";

const ZIEHEN_AB = 10;       // Pixel Bewegung, darunter ist es ein Tipp
const HINWEIS_NACH = 10000;
const ZIEHEN_SPAETESTENS = 8000; // falls das Zeichen vom iPad ausbleibt

let netz, raum, stand = null, verbunden = false, ansicht = "verbinden";
let getrenntSeit = Date.now(), grund = null, hinweisZeit = null;
let auswahl = null;         // Set beim Tauschen, sonst null
let ziehen = null;          // laufendes Verschieben
let wartet = false, wartetEnde = null;
let geuebt = lesen("geuebt") ?? {}; // welche Handgriffe schon einmal geklappt haben

export function bankStarten(ziel) {
  raum = ziel;
  schreiben("raum", ziel);
  history.replaceState(null, "", einladung(ziel));
  $("#bank").hidden = false;
  anschliessen();
  verbinden();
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
  if (n.typ === "landung") return landen(n.punkte);
  if (n.typ === "ziehen") return aufdecken();
  if (!["stand", "nameFehlt", "werBistDu", "fehler", "ersetzt"].includes(n.typ)) return;
  if (n.typ === "ersetzt") {
    netz.beenden();
    verbunden = false;
    ansicht = "ersetzt";
    return zeichnen();
  }
  verbunden = true;
  freigeben();
  if (n.typ === "fehler") return melden(String(n.text));
  if (n.typ === "nameFehlt") {
    stand = null;
    if (ansicht !== "name") $("#name-feld").value = lesen("name") ?? "";
    ansicht = "name";
  } else if (n.typ === "werBistDu") {
    stand = null;
    ansicht = "wer";
    $("#wer-text").textContent = "";
    einsetzen($("#wer-namen"), ...n.namen.map(name => el("button", { type: "button", "data-tun": name }, name)));
  } else {
    if (n.version !== PROTOKOLL) return melden("Schließe Querwort auf iPad und Handy und öffne es neu.", 8000);
    const vorher = stand;
    stand = n;
    ansicht = n.phase === "lobby" ? "warten" : "spiel";
    ton.toeneSchalten(n.toene);
    const gewendet = bankWechseln(vorher);
    plaetzeAbgleichen(vorher, gewendet);
    ueben(vorher);
    if (auswahl) {
      if (n.phase !== "legen" || !n.duBistDran || !n.tauschenErlaubt) auswahl = null;
      else auswahl = new Set([...auswahl].filter(nr => n.steine.some(s => s.stein === nr)));
    }
    if ((n.phase !== "legen" || !n.duBistDran) && $("#joker").open) $("#joker").close();
  }
  zeichnen();
  if (rutschen) gleiten(rutschen);
  rutschen = null;
}

// Merkt sich, was schon einmal geklappt hat. Danach verschwindet die Erklärung dazu.
function ueben(vorher) {
  if (!vorher?.duBistDran) return;
  const legte = stand.imEntwurf.length > vorher.imEntwurf.length;
  const neu = { ...geuebt, stein: geuebt.stein || (legte && !vorher.marke), reihe: geuebt.reihe || (legte && Boolean(vorher.marke)) };
  if (vorher.zugNr !== stand.zugNr && geuebt.stein) neu.tipp = true;
  if (JSON.stringify(neu) !== JSON.stringify(geuebt)) schreiben("geuebt", geuebt = neu);
}

// Jede Spielnachricht trägt Zugnummer und eigene Kennung, damit das iPad Doppeltes verwirft.
function senden(typ, mehr = {}) {
  if (!verbunden || !stand) return false;
  return netz.senden({ typ, id: zufallsId(16), zugNr: stand.zugNr, ...mehr });
}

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
  const sicht = ansicht === "verbinden" || (!verbunden && ansicht !== "spiel" && ansicht !== "ersetzt" && ansicht !== "name") ? "verbinden" : ansicht;
  for (const name of ["verbinden", "name", "wer", "warten", "ersetzt", "spiel"]) $(`#bank-${name}`).hidden = name !== sicht;
  // Hell heißt: Du bist dran. Das sieht man auch aus dem Augenwinkel.
  $("#bank").classList.toggle("dran", sicht === "spiel" && verbunden && stand.duBistDran && stand.phase === "legen");

  const lange = !verbunden && Date.now() - getrenntSeit >= HINWEIS_NACH;
  if (sicht === "verbinden") {
    $("#verbinden-titel").textContent = lange ? "Keine Verbindung zum iPad" : "Verbinde mit dem iPad …";
    $("#verbinden-text").textContent = lange ? rat() : "";
    $("#verbinden-knoepfe").hidden = !lange;
  }
  if (sicht === "warten" && stand) {
    $("#warten-titel").textContent = `Hallo ${stand.name}`;
    $("#warten-text").textContent = stand.andere
      ? `${stand.andere.name} ist auch da. Startet die Partie auf dem iPad.`
      : "Jetzt fehlt noch das zweite Handy. Oder tippe auf dem iPad auf „Allein spielen“.";
  }
  if (sicht === "spiel" && stand) spielZeichnen(lange);
}

function rat() {
  if (grund === "vermittler") return "Hat dieses Handy Internet?";
  if (grund === "brettWeg") return "Ist das iPad entsperrt und Querwort dort offen? Sonst dort im Menü „Handy verbinden“ antippen und neu scannen.";
  return "Sind iPad und Handy im selben WLAN? Gastnetze und VPN stören oft. Zur Not hilft ein Hotspot.";
}

const knopf = (tun, text, { klasse = "", aus = false } = {}) =>
  el("button", { type: "button", "data-tun": tun, klasse, disabled: aus || !verbunden || wartet }, text);
const luft = () => el("span", {});

// Ein Wort als Reihe kleiner Steine. Passt sich in der Größe an die Länge an.
const wortBild = (w, klasse = "") => el("div", { klasse: `wort ${klasse}`, role: "img", "aria-label": w.wort, style: `--anzahl:${w.steine.length}` },
  ...w.steine.map(([buchstabe, wert]) => steinBild(buchstabe, wert)));

// Feste Zonen, damit nichts unter dem Finger verrutscht: oben die Lage, dann die Steine,
// darunter drei harmlose Knöpfe und ganz unten der eine, der den Zug beendet.
function spielZeichnen(lange) {
  const s = stand, andere = s.andere.name, z = s.letzterZug;
  const legen = s.phase === "legen" && s.duBistDran, liegt = s.imEntwurf.length > 0;
  const lage = [];
  const titel = text => lage.push(el("h1", {}, text));
  const satz = (text, klasse = "") => lage.push(el("p", { klasse }, text));
  let neben = [knopf("mischen", "Mischen"), luft(), luft()], haupt = null;

  if (!verbunden) {
    titel("Verbinde neu …");
    if (lange) satz(rat());
    if (lange) lage.push(el("button", { type: "button", "data-tun": "neuScannen" }, "Neu scannen"));
  } else if (auswahl) {
    const n = auswahl.size;
    titel("Welche Steine tauschen?");
    satz(`Danach ist ${andere} dran.`);
    neben = [knopf("tauschen-nein", "Abbrechen"), knopf("tauschen-alle", n === s.steine.length ? "Keine" : "Alle"), knopf("passen", "Passen")];
    haupt = knopf("tauschen-ja", n ? `${steineText(n)} tauschen` : "Tauschen", { klasse: "haupt", aus: !n });
  } else if (legen) {
    if (s.allein) titel(s.zugNr === 1 ? `${s.name} fängt an` : `${s.name} ist dran`);
    else titel(s.zugNr === 1 ? "Du fängst an" : "Du bist dran");
    letzterZug();
    if (s.marke) { if (!geuebt.reihe) satz("Tippe deine Steine der Reihe nach an. Noch mal aufs Feld tippen dreht den Pfeil.", "hinweis"); }
    else if (!geuebt.stein) satz(s.inHand ? "Jetzt ein Feld auf dem iPad antippen." : "Tippe einen Stein an, dann ein Feld auf dem iPad.", "hinweis");
    else if (!geuebt.tipp && !liegt && !s.inHand) satz("Geht auch andersrum: erst das Feld, dann die Steine.", "hinweis");
    neben = [knopf("mischen", "Mischen"),
      knopf("zurueckholen", "Zurückholen", { aus: !liegt && !s.marke }),
      s.tauschenErlaubt ? knopf("tauschen", "Tauschen", { aus: liegt }) : knopf("passen", "Passen", { aus: liegt })];
    haupt = liegt && !s.entwurf.gueltig ? el("p", { klasse: "grund" }, s.entwurf.grund) : knopf("zugLegen", "Legen", { klasse: "haupt", aus: !liegt });
  } else if (s.phase === "legen") {
    titel(s.zugNr === 1 ? `${andere} fängt an` : `${andere} ist dran`);
    if (z?.ich && z.art === "abgelehnt") { satz(giltNicht()); satz("Deine Steine sind wieder da."); }
    else if (z?.ich && z.geprueft) satz(gilt());
  } else if (s.phase === "nachschlagen") {
    const { woerter } = z;
    titel(`${woerter.length === 1 ? "Gilt" : "Gelten"} ${aufzaehlen(woerter.map(w => w.wort))}?`);
    lage.push(el("div", { klasse: "stapel" }, ...woerter.map(w => el("a", {
      klasse: "knopf", target: "_blank", rel: "noopener noreferrer",
      href: `https://www.duden.de/suchen/dudenonline/${encodeURIComponent(w.wort.toLowerCase())}`
    }, `${w.wort} im Duden nachschlagen`))));
    satz(s.allein ? "Entscheide dann auf dem iPad." : "Entscheidet dann auf dem iPad.");
    if (s.duBistDran) haupt = knopf("zweifelZurueckziehen", s.allein ? "Doch nicht nachschlagen" : "Doch nicht anzweifeln");
  } else if (s.phase === "ende") {
    const { ich, andere: gegner } = s.punkte;
    if (s.allein && ich !== gegner) titel(`${ich > gegner ? s.name : andere} gewinnt`);
    else titel(ich === gegner ? "Unentschieden" : ich > gegner ? "Gewonnen" : "Gut gespielt");
    if (s.anzweifelbar) letzterZug();
  }

  function gilt() { return z.woerter.length === 1 ? `${z.woerter[0].wort} gilt` : "Alle Wörter gelten"; }
  function giltNicht() { return z.woerter.length === 1 ? `${z.woerter[0].wort} gilt nicht.` : "Eins der Wörter gilt nicht."; }

  // Das Wichtigste am letzten Zug ist das Wort, denn nur das lässt sich anzweifeln.
  function letzterZug() {
    if (!z || z.ich) return;
    if (z.art === "gepasst") satz(`${andere} hat gepasst`);
    if (z.art === "getauscht") satz(`${andere} hat ${steineText(z.anzahl)} getauscht`);
    if (z.art === "abgelehnt") satz(giltNicht());
    if (z.art !== "gelegt") return;
    if (z.geprueft) return satz(gilt());
    satz(`Von ${andere}`, "von");
    const [erstes, ...weitere] = z.woerter;
    lage.push(wortBild(erstes));
    if (weitere.length) lage.push(el("div", { klasse: "weitere" }, ...weitere.map(w => wortBild(w, "klein"))));
    if (s.anzweifelbar) lage.push(knopf("anzweifeln", s.allein ? "Nachschlagen" : "Anzweifeln", { klasse: "leise" }));
  }

  einsetzen($("#spiel-lage"), ...lage);
  einsetzen($("#spiel-neben"), ...(s.phase === "ende" ? [] : neben));
  einsetzen($("#spiel-haupt"), haupt);
  reiheZeichnen();
}

// ---------- Bänkchen und Tisch: je sieben feste Plätze ----------

// Ein gelegter Stein hinterlässt eine Lücke, nichts rückt nach. Kommt er zurück, liegt er wieder dort.
// Der Tisch über dem Bänkchen ist zum Ausprobieren, auch im Zug der anderen Person. Das iPad weiß davon nichts.
const LEER = Array(BAENKCHEN * 2).fill(null);
let plaetze = [...LEER];
let mulden = [];              // je Platz ein festes Element, der Stein liegt darin
let rutschen = null;          // Lage der Steine, bevor der Tisch abgeräumt wurde
const heimat = new Map();     // Stein → Platz, auf dem er zuletzt lag
let bekannt = null;           // Steine, die hier schon offen lagen. null = Seite frisch geladen
const verdeckt = new Set();   // liegen schon da, aber mit der Rückseite nach oben
const unterwegs = new Set();  // gezogen, aber noch nicht angekommen
let ziehenAb = null, ziehenLauf = 0;
// Wer allein spielt, hat zwei Bänkchen auf einem Handy. Das andere wartet hier, bis es wieder dran ist.
let sitz = null, baenke = [0, 1].map(() => ({ plaetze: [...LEER], bekannt: null }));

const pause = ms => new Promise(ja => setTimeout(ja, ms));

// Zeigt das iPad jetzt das andere Bänkchen, dreht sich dieses um und auf der Rückseite liegen die anderen Steine.
function bankWechseln(vorher) {
  const alt = sitz;
  sitz = stand.sitz;
  if (alt === null || alt === sitz) return false;
  if (vorher && vorher.phase !== "lobby") wenden(sitz ? 1 : -1);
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
  const neuePartie = stand.phase === "lobby" || (stand.zugNr === 1 && vorher && vorher.zugNr !== 1);
  if (neuePartie) {
    plaetze = [...LEER];
    heimat.clear();
    verdeckt.clear();
    unterwegs.clear();
    bekannt = new Set();
    baenke = [0, 1].map(() => ({ plaetze: [...LEER], bekannt: new Set() }));
  }
  plaetze.forEach((nr, i) => {
    if (nr === null || da.includes(nr)) return;
    heimat.set(nr, i);
    plaetze[i] = null;
    verdeckt.delete(nr);
    unterwegs.delete(nr);
  });
  // Der eigene Zug ist vorbei oder wurde zurückgenommen: Der Tisch wird frei, bevor neue Steine kommen.
  if ((vorher?.duBistDran && !stand.duBistDran) || (z?.ich && z.art === "abgelehnt" && vorher?.phase === "nachschlagen")) abraeumen();
  // Nach Tauschen oder "gilt nicht" sind manche Steine zurück im Beutel und beim nächsten Mal wieder neu.
  if (z?.ich && ["getauscht", "abgelehnt"].includes(z.art) && bekannt) {
    bekannt = new Set([...bekannt].filter(nr => da.includes(nr) || stand.imEntwurf.includes(nr) || (z.art === "abgelehnt" && heimat.has(nr) && da.includes(nr))));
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

// Neue Steine warten auf das Zeichen vom iPad: erst die Punkte, dann der Griff in den Beutel.
// Nach dem Wenden gibt es kein Zeichen, dann liegt der Griff in den Beutel schon einen Zug zurück.
function nachziehen(gezogen, z, gewendet) {
  if (ruhig() || document.hidden) return;
  gezogen.sort((a, b) => plaetze.indexOf(a) - plaetze.indexOf(b));
  for (const nr of gezogen) unterwegs.add(nr);
  clearTimeout(ziehenAb);
  ziehenAb = setTimeout(aufdecken, gewendet ? 600 : z?.ich && z.art === "getauscht" ? 350 : ZIEHEN_SPAETESTENS);
}

// Die Steine kommen verdeckt an und drehen sich einer nach dem anderen um. Der letzte lässt am längsten
// auf sich warten. Wer nicht warten mag, tippt einen Stein an und dreht ihn selbst um.
async function aufdecken() {
  clearTimeout(ziehenAb);
  if (!unterwegs.size) return;
  const lauf = ++ziehenLauf, steine = [...unterwegs];
  for (const nr of steine) {
    if (!unterwegs.delete(nr)) continue;
    verdeckt.add(nr);
    zeichnen();
    platzVon(nr)?.animate([{ transform: "translateY(-10px) scale(1.7)", opacity: 0 }, { transform: "scale(.96)", opacity: 1, offset: 0.75 }, { transform: "none" }], { duration: 230, easing: "ease-in" });
    ton.klack(0.35);
    await pause(110);
  }
  await pause(450);
  for (const [i, nr] of steine.entries()) {
    if (lauf !== ziehenLauf) break; // ein neuer Griff in den Beutel deckt den Rest gleich mit auf
    if (!verdeckt.has(nr)) continue;
    const letzter = i === steine.length - 1 && steine.length > 1;
    const zoegern = letzter ? 620 : 260;
    platzVon(nr)?.animate([{ transform: "none" }, { transform: "translateY(-7px) rotate(-2deg)", offset: 0.3 }, { transform: "translateY(-7px) rotate(2deg)", offset: 0.7 }, { transform: "none" }],
      { duration: zoegern + 200, easing: "ease-in-out" });
    await pause(zoegern);
    umdrehen(nr);
    await pause(steine.length > 5 ? 170 : 260);
  }
  if (lauf !== ziehenLauf) for (const nr of steine) umdrehen(nr);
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
  ton.klack(0.5);
  // Seltene Steine machen einen Schein mehr, ob das nun Glück ist oder ein Q.
  if (stein.punkte === 0 || stein.punkte >= 6) {
    const schein = el("span", { klasse: "schein" });
    platz.append(schein);
    schein.animate([{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, offset: 0.35 }, { opacity: 0, transform: "scale(1.9)" }], { duration: 800, delay: 200, fill: "both" })
      .finished.then(() => schein.remove(), () => schein.remove());
  }
}

function platzBild(nr) {
  const x = nr !== null && !unterwegs.has(nr) && stand.steine.find(s => s.stein === nr);
  if (!x) return null;
  const zu = verdeckt.has(nr), gewaehlt = auswahl ? auswahl.has(nr) : nr === stand.inHand;
  const joker = x.buchstabe === "_" && nr === stand.inHand ? stand.inHandBuchstabe : null;
  return el("button", {
    type: "button", klasse: ["platz", gewaehlt && "gewaehlt", zu && "verdeckt"].filter(Boolean).join(" "), "data-stein": nr, "aria-pressed": String(gewaehlt),
    "aria-label": zu ? "Verdeckter Stein" : steinText(x)
  }, el("span", { klasse: "wendestein" }, el("span", { klasse: "stein rueckseite" }), steinBild(joker ?? x.buchstabe, x.punkte)));
}

function reiheZeichnen() {
  plaetze.forEach((nr, i) => {
    const neu = platzBild(nr), alt = mulden[i].firstElementChild;
    if (alt === neu || alt?.isEqualNode(neu)) return;
    // Verlässt ein Stein das Handy, hebt er ab. Landen wird er auf dem iPad.
    if (alt && !stand.steine.some(s => s.stein === Number(alt.dataset.stein))) abheben(alt);
    mulden[i].replaceChildren(...neu ? [neu] : []);
  });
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

function abheben(platz) {
  if (ruhig()) return;
  const r = platz.getBoundingClientRect(), bild = platz.cloneNode(true);
  bild.className = "platz abbild";
  bild.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  $("#bank").append(bild);
  bild.animate([{ transform: "none", opacity: 1 }, { transform: "scale(1.6)", opacity: 0 }], { duration: 200, easing: "ease-in", fill: "both" })
    .finished.then(() => bild.remove(), () => bild.remove());
}

// Die Punkte kommen aus derselben Achse an, in der sie das iPad verlassen haben: von oben auf den Tisch.
function landen(punkte) {
  if (!Number.isInteger(punkte) || document.hidden) return aufdecken();
  const zahl = el("b", {}, vorzeichen(punkte));
  $("#landung").replaceChildren(zahl);
  if (ruhig()) setTimeout(() => zahl.remove(), 2000);
  else {
    zahl.animate([{ transform: "scale(3)", opacity: 0, filter: "blur(8px)" }, { transform: "scale(1)", opacity: 1, filter: "blur(0)" }], { duration: 240, easing: "ease-in" });
    // Der Aufprall läuft von der Mitte durch die eigenen Steine.
    if (punkte > 0) mulden.slice(0, BAENKCHEN).forEach((m, i) => m.firstElementChild?.animate(
      [{ transform: "none" }, { transform: "translateY(-7px)" }, { transform: "none" }], { duration: 260, delay: 220 + Math.abs(i - 3) * 45, easing: "ease-out" }));
    zahl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, delay: 1500, fill: "forwards" }).finished.then(() => zahl.remove(), () => {});
  }
  if (punkte > 0) setTimeout(aufdecken, 750);
}

// ---------- Steine antippen und verschieben ----------

function steinTippen(nr) {
  const stein = stand?.steine.find(s => s.stein === nr);
  if (!stein || !verbunden) return;
  if (verdeckt.has(nr)) return umdrehen(nr);
  if (auswahl) {
    if (!auswahl.delete(nr)) auswahl.add(nr);
    return zeichnen();
  }
  if (stand.phase !== "legen" || !stand.duBistDran) return;
  if (stand.inHand === nr) senden("steinWaehlen", { stein: null });
  else if (stein.buchstabe === "_") jokerFragen(nr);
  else senden("steinWaehlen", { stein: nr });
}

function jokerFragen(nr) {
  $("#joker").dataset.stein = nr;
  $("#joker").showModal();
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

  steine.addEventListener("pointerdown", e => {
    const platz = e.target.closest(".platz");
    if (!platz || ziehen || e.button > 0) return;
    const von = mulden.indexOf(platz.parentElement);
    ziehen = { platz, von, nach: von, zeiger: e.pointerId, x: e.clientX, y: e.clientY, orte: mulden.map(mitte), laeuft: false };
    try { steine.setPointerCapture(e.pointerId); } catch { /* Zeiger schon wieder weg */ }
  });
  steine.addEventListener("pointermove", e => {
    if (!ziehen || e.pointerId !== ziehen.zeiger) return;
    const { platz, von, orte } = ziehen, dx = e.clientX - ziehen.x;
    let dy = e.clientY - ziehen.y;
    if (!ziehen.laeuft) {
      if (Math.hypot(dx, dy) < ZIEHEN_AB || !verbunden) return;
      ziehen.laeuft = true;
      steine.classList.add("in-bewegung");
      platz.classList.add("gezogen");
    }
    // Quer auf dem Handy ist kein Platz für den Tisch, dann gibt es nur das Bänkchen.
    const unten = orte[0].y, oben = $("#tisch").offsetParent ? orte[BAENKCHEN].y : unten;
    dy = Math.max(oben - 30, Math.min(unten + 30, orte[von].y + dy)) - orte[von].y;
    platz.style.transform = `translate(${dx}px, ${dy}px)`;
    const spalte = orte.slice(0, BAENKCHEN).reduce((nah, o, i) => Math.abs(o.x - orte[von].x - dx) < Math.abs(orte[nah].x - orte[von].x - dx) ? i : nah, 0);
    const aufTisch = oben < unten && orte[von].y + dy < (oben + unten) / 2;
    ziehen.nach = spalte + (aufTisch ? BAENKCHEN : 0);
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
    const { platz, von, nach, laeuft } = ziehen, nr = Number(platz.dataset.stein), vorher = lagen();
    ziehen = null;
    steine.classList.remove("in-bewegung");
    platz.classList.remove("gezogen");
    for (const m of mulden) { m.classList.remove("ziel"); if (m.firstElementChild) m.firstElementChild.style.transform = ""; }
    // Zwischenzeitlich kann ein neuer Stand gekommen sein, dann bleibt alles, wie es ist.
    const umgelegt = laeuft && e.type === "pointerup" && nach !== von && plaetze[von] === nr;
    if (umgelegt) { neuOrdnen(umlegen(plaetze, von, nach)); ton.klack(0.25); }
    if (!laeuft && e.type === "pointerup") steinTippen(nr);
    zeichnen();
    if (laeuft) gleiten(vorher, { dauer: 140 });
  };
  steine.addEventListener("pointerup", loslassen);
  steine.addEventListener("pointercancel", loslassen);
  // Tastatur und Bedienhilfen lösen einen Klick ohne Zeiger aus.
  steine.addEventListener("click", e => {
    const platz = e.target.closest(".platz");
    if (platz && e.detail === 0) steinTippen(Number(platz.dataset.stein));
  });
}

// ---------- Bedienung ----------

function anschliessen() {
  reiheAnschliessen();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !verbunden) { getrenntSeit = Date.now(); hinweisPlanen(); zeichnen(); }
  });

  for (const zone of ["#spiel-lage", "#spiel-neben", "#spiel-haupt"]) beiTun($(zone), async tun => {
    if (tun === "neuScannen") { location.hash = "#start"; return; }
    if (tun === "mischen") return durchmischen();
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
    const zug = stand.zugNr, { strafe, andere, letzterZug: z } = stand;
    if (tun === "passen") {
      const text = stand.passenBeendet ? `Dann ${stand.allein ? "haben beide Seiten" : "habt ihr beide"} zweimal gepasst und die Partie ist zu Ende.` : `Danach ist ${andere.name} dran.`;
      const wahl = await fragen("Passen?", text, [["ja", "Passen", "haupt"], ["nein", "Abbrechen"]]);
      if (wahl === "ja" && stand?.zugNr === zug) { auswahl = null; sendenEinmal("passen"); }
      return;
    }
    if (tun === "anzweifeln" && strafe) {
      const woerter = z.woerter.map(w => w.wort), eins = woerter.length === 1;
      const wahl = await fragen(eins ? `${woerter[0]} anzweifeln?` : "Wörter anzweifeln?",
        eins ? `Gilt es doch, verlierst du ${strafe} Punkte.` : `${aufzaehlen(woerter)}. Gelten alle, verlierst du ${strafe} Punkte.`,
        [["ja", "Anzweifeln", "haupt"], ["nein", "Abbrechen"]]);
      if (wahl !== "ja" || stand?.zugNr !== zug || !stand.anzweifelbar) return;
    }
    sendenEinmal(tun); // zugLegen, zurueckholen, anzweifeln, zweifelZurueckziehen
  });

  $("#joker-buchstaben").append(...JOKER_BUCHSTABEN.map(b => el("button", { type: "button", "data-tun": b }, b)));
  beiTun($("#joker-buchstaben"), buchstabe => {
    $("#joker").close();
    senden("steinWaehlen", { stein: Number($("#joker").dataset.stein), buchstabe });
  });
  $("#joker-abbrechen").onclick = () => $("#joker").close();

  $("#bank-name").addEventListener("submit", e => {
    e.preventDefault();
    const name = $("#name-feld").value.trim();
    if (!name) return;
    schreiben("name", name);
    if (!netz.senden({ typ: "beitreten", geraet: geraet(), name })) melden("Gerade keine Verbindung. Tippe gleich noch mal.");
    $("#name-feld").blur();
  });
  beiTun($("#wer-namen"), name => {
    netz.senden({ typ: "platzWaehlen", geraet: geraet(), name });
    $("#wer-text").textContent = "Jetzt auf dem iPad erlauben.";
  });
  $("#verbinden-nochmal").onclick = () => { getrenntSeit = Date.now(); netz.sofort(); };
  $("#ersetzt-hier").onclick = () => { ansicht = "verbinden"; getrenntSeit = Date.now(); verbinden(); };
  $("#verbinden-scannen").onclick = () => { location.hash = "#start"; };
}
