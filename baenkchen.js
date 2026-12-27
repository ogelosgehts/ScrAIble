// Das Smartphone: zeigt die eigenen Steine und schickt Wünsche an das iPad.
// Es rechnet nichts selbst aus, maßgeblich ist immer der letzte Stand vom iPad.

import { JOKER_BUCHSTABEN, mischen } from "./regeln.js";
import { handyseite, einladung, zufallsId } from "./verbindung.js";
import {
  $, el, lesen, schreiben, melden, fragen, einsetzen, beiTun, steinBild,
  punkteText, steineText, zahl, vorzeichen, zugText, wortListe
} from "./hilfen.js";

const ZIEHEN_AB = 10;       // Pixel Bewegung, darunter ist es ein Tipp
const HINWEIS_NACH = 10000;

let netz, raum, stand = null, verbunden = false, ansicht = "verbinden";
let getrenntSeit = Date.now(), grund = null, hinweisZeit = null;
let auswahl = null;         // Set beim Tauschen, sonst null
let ziehen = null;          // laufendes Verschieben
let wartet = false, wartetEnde = null;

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
    $("#wer-text").textContent = "Dieses Gerät ist neu in der Partie. Wähle deinen Namen und bestätige danach auf dem iPad.";
    einsetzen($("#wer-namen"), ...n.namen.map(name => el("button", { type: "button", "data-tun": name }, name)));
  } else {
    if (n.version !== 1) return melden("Das iPad nutzt eine andere Version. Bitte beide Seiten neu laden.", 8000);
    stand = n;
    ansicht = n.phase === "lobby" ? "warten" : "spiel";
    if (auswahl) {
      if (n.phase !== "legen" || !n.duBistDran || !n.tauschenErlaubt) auswahl = null;
      else auswahl = new Set([...auswahl].filter(nr => n.steine.some(s => s.stein === nr)));
    }
    if ((n.phase !== "legen" || !n.duBistDran) && $("#joker").open) $("#joker").close();
  }
  zeichnen();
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
  $("#bank-status").textContent = verbunden ? "Verbunden" : ansicht === "ersetzt" ? "Getrennt" : "Verbinde neu …";
  $("#bank-status").className = `status ${verbunden ? "gut" : "schlecht"}`;
  $("#bank-anderes").hidden = sicht === "spiel" && verbunden;

  const lange = !verbunden && Date.now() - getrenntSeit >= HINWEIS_NACH;
  if (sicht === "verbinden") {
    $("#verbinden-titel").textContent = lange ? "Keine Verbindung zum iPad" : "Verbinde mit dem iPad …";
    $("#verbinden-text").textContent = lange ? rat() : "";
    $("#verbinden-nochmal").hidden = !lange;
  }
  if (sicht === "warten" && stand) {
    $("#warten-titel").textContent = `Hallo ${stand.name}`;
    $("#warten-text").textContent = stand.andere
      ? `${stand.andere.name} ist auch da. Tippt auf dem iPad auf „Partie starten“.`
      : "Du bist dabei. Jetzt fehlt noch das zweite Smartphone.";
  }
  if (sicht === "spiel" && stand) spielZeichnen(lange);
}

function rat() {
  if (grund === "vermittler") return "Der Vermittlungsdienst ist nicht erreichbar. Prüfe, ob dieses Smartphone Internet hat. Es wird weiter versucht.";
  if (grund === "brettWeg") return "Das iPad meldet sich nicht. Ist es entsperrt und das Brett geöffnet? Sonst dort im Menü den QR-Code zeigen und neu scannen.";
  return "Sind beide Geräte im selben WLAN? Gastnetze blockieren die Verbindung oft. Schalte ein VPN aus und nutze notfalls den Hotspot eines Smartphones.";
}

const knopf = (tun, text, { klasse = "", aus = false } = {}) =>
  el("button", { type: "button", "data-tun": tun, klasse, disabled: aus || !verbunden || wartet }, text);

function spielZeichnen(lange) {
  const s = stand, andere = s.andere.name;
  const legen = s.phase === "legen" && s.duBistDran;
  einsetzen($("#spiel-punkte"),
    el("span", { klasse: s.duBistDran ? "dran" : "" }, el("i", {}, s.name), el("b", {}, zahl(s.punkte.ich))),
    el("span", { klasse: !s.duBistDran && s.phase !== "ende" ? "dran" : "" }, el("i", {}, andere), el("b", {}, zahl(s.punkte.andere))),
    el("span", { klasse: "beutel" }, el("i", {}, "Beutel"), el("b", {}, String(s.beutel))));

  const lage = [], knoepfe = [];
  const titel = text => lage.push(el("h1", {}, text));
  const satz = (text, klasse = "") => lage.push(el("p", { klasse }, text));
  const woerter = () => lage.push(el("ul", { klasse: "woerter" }, ...s.pruefung.woerter.map(w =>
    el("li", {}, el("b", {}, w.wort), ` ${punkteText(w.punkte)}`)), s.pruefung.extra ? el("li", {}, el("b", {}, "Alle 7 Steine"), ` ${punkteText(s.pruefung.extra)}`) : null));

  if (!verbunden) satz(lange ? rat() : "Verbindung wird wiederhergestellt. Deine Steine sind sicher.", "warnung");

  if (auswahl) {
    titel("Welche Steine tauschen?");
    satz("Dein Zug ist danach vorbei und bringt 0 Punkte.");
    const n = auswahl.size;
    knoepfe.push(knopf("tauschen-ja", n ? `${steineText(n)} tauschen` : "Steine antippen", { klasse: "haupt breit", aus: !n }),
      knopf("tauschen-alle", n === s.steine.length ? "Keine" : "Alle"), knopf("tauschen-nein", "Abbrechen"));
  } else if (legen) {
    titel("Du bist dran");
    const inHand = s.steine.find(x => x.stein === s.inHand);
    if (s.entwurf.gueltig) satz(`Dein Wort bringt ${punkteText(s.entwurf.punkte)}.`, "gut");
    else if (s.imEntwurf.length) satz(s.entwurf.grund, "warnung");
    if (inHand) satz("Tippe auf dem iPad auf das Feld für deinen Stein.");
    else if (s.marke) satz(`Der nächste Stein kommt auf ${s.marke.feld}, dann geht es ${s.marke.richtung} weiter.`);
    else if (!s.imEntwurf.length) {
      satz("Tippe einen Stein an und dann ein Feld auf dem iPad. Oder tippe zuerst das Startfeld an und dann deine Steine der Reihe nach.");
      letzterZug();
    }
    knoepfe.push(
      knopf("zugLegen", s.entwurf.gueltig ? `Zug legen, ${punkteText(s.entwurf.punkte)}` : "Zug legen", { klasse: "haupt breit", aus: !s.entwurf.gueltig }),
      knopf("mischen", "Mischen"),
      knopf("zurueckholen", "Zurückholen", { aus: !s.imEntwurf.length && !s.marke }),
      knopf("tauschen", s.tauschenErlaubt ? "Tauschen" : "Tauschen gesperrt", { aus: !s.tauschenErlaubt }),
      knopf("passen", "Passen"));
    if (!s.tauschenErlaubt) knoepfe.push(el("p", { klasse: "breit klein" }, `Tauschen geht nur mit mindestens 7 Steinen im Beutel, es sind noch ${s.beutel}.`));
  } else if (s.phase === "legen") {
    titel(`${andere} ist dran`);
    letzterZug();
    if (!s.andere.verbunden) satz(`Das Smartphone von ${andere} ist gerade getrennt.`);
    knoepfe.push(knopf("mischen", "Mischen", { klasse: "breit" }));
  } else if (s.phase === "pruefen") {
    titel(s.duBistDran ? `${andere} prüft dein Wort` : `${andere} legt ${punkteText(s.pruefung.punkte)}`);
    woerter();
    if (!s.duBistDran) {
      knoepfe.push(knopf("akzeptieren", "Akzeptieren", { klasse: "haupt breit" }), knopf("anzweifeln", "Anzweifeln", { klasse: "breit" }));
      if (s.strafe) knoepfe.push(el("p", { klasse: "breit klein" }, `Ist das Wort doch gültig, kostet Anzweifeln ${s.strafe} Punkte.`));
    }
  } else if (s.phase === "nachschlagen") {
    titel("Gilt das Wort?");
    satz("Schlagt es nach und tippt das Ergebnis auf dem iPad an.");
    lage.push(el("div", { klasse: "stapel" }, ...s.pruefung.woerter.map(w => el("a", {
      klasse: "knopf", target: "_blank", rel: "noopener noreferrer",
      href: `https://www.duden.de/suchen/dudenonline/${encodeURIComponent(w.wort.toLowerCase())}`
    }, `${w.wort} im Duden suchen`))));
  } else if (s.phase === "ende") {
    const { ich, andere: gegner } = s.punkte;
    titel(ich === gegner ? "Unentschieden" : ich > gegner ? "Du hast gewonnen" : `${andere} hat gewonnen`);
    if (s.abrechnung) satz(`Abrechnung der Reststeine: du ${vorzeichen(s.abrechnung.ich)}, ${andere} ${vorzeichen(s.abrechnung.andere)}.`);
  }

  function letzterZug() {
    const z = s.letzterZug;
    if (z) satz(zugText(z.ich ? "Du" : andere, z, z.ich ? andere : "dich"), "letzte");
  }

  einsetzen($("#spiel-lage"), ...lage);
  einsetzen($("#spiel-knoepfe"), ...knoepfe);
  einsetzen($("#spiel-brettsteine"), s.imEntwurf.length ? `${steineText(s.imEntwurf.length)} auf dem Brett` : "");
  einsetzen($("#reihe"), ...s.steine.map(x => {
    const gewaehlt = auswahl ? auswahl.has(x.stein) : x.stein === s.inHand;
    const b = steinBild(x.buchstabe, x.punkte);
    return el("button", {
      type: "button", klasse: `platz ${gewaehlt ? "gewaehlt" : ""}`, "data-stein": x.stein, "aria-pressed": String(gewaehlt),
      "aria-label": x.buchstabe === "_" ? "Joker" : `${x.buchstabe}, ${punkteText(x.punkte)}`
    }, b);
  }));
}

// ---------- Steine antippen und verschieben ----------

function steinTippen(nr) {
  const stein = stand?.steine.find(s => s.stein === nr);
  if (!stein || !verbunden) return;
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

function neuOrdnen(nummern) {
  stand.steine = nummern.map(nr => stand.steine.find(s => s.stein === nr));
  senden("sortieren", { steine: nummern });
}

function reiheAnschliessen() {
  const reihe = $("#reihe");
  reihe.addEventListener("pointerdown", e => {
    const platz = e.target.closest(".platz");
    if (!platz || ziehen || e.button > 0) return;
    const alle = [...reihe.children];
    ziehen = {
      platz, alle, zeiger: e.pointerId, x: e.clientX, y: e.clientY, von: alle.indexOf(platz), nach: alle.indexOf(platz),
      mitten: alle.map(p => { const r = p.getBoundingClientRect(); return r.left + r.width / 2; }), laeuft: false
    };
    try { reihe.setPointerCapture(e.pointerId); } catch { /* Zeiger schon wieder weg */ }
  });
  reihe.addEventListener("pointermove", e => {
    if (!ziehen || e.pointerId !== ziehen.zeiger) return;
    const dx = e.clientX - ziehen.x, dy = e.clientY - ziehen.y;
    if (!ziehen.laeuft) {
      if (Math.hypot(dx, dy) < ZIEHEN_AB || !verbunden) return;
      ziehen.laeuft = true;
      reihe.classList.add("in-bewegung");
      ziehen.platz.classList.add("gezogen");
    }
    const { platz, alle, von, mitten } = ziehen;
    const mitte = mitten[von] + dx, breite = mitten.length > 1 ? mitten[1] - mitten[0] : 0;
    const nach = ziehen.nach = mitten.filter((m, i) => i !== von && m < mitte).length;
    platz.style.transform = `translate(${dx}px, ${Math.max(-60, Math.min(30, dy))}px)`;
    alle.forEach((p, i) => {
      if (i === von) return;
      const schub = i > von && i <= nach ? -breite : i < von && i >= nach ? breite : 0;
      p.style.transform = schub ? `translateX(${schub}px)` : "";
    });
  });
  const loslassen = e => {
    if (!ziehen || e.pointerId !== ziehen.zeiger) return;
    const { platz, alle, von, nach, laeuft } = ziehen;
    ziehen = null;
    reihe.classList.remove("in-bewegung");
    platz.classList.remove("gezogen");
    for (const p of alle) p.style.transform = "";
    if (laeuft) {
      // Zwischenzeitlich kann ein neuer Stand gekommen sein, dann zählt nur, was noch da ist.
      const nummern = alle.map(p => Number(p.dataset.stein));
      nummern.splice(nach, 0, nummern.splice(von, 1)[0]);
      const da = stand?.steine.map(s => s.stein) ?? [];
      if (e.type === "pointerup" && nach !== von && da.length === nummern.length && nummern.every(nr => da.includes(nr))) neuOrdnen(nummern);
    } else if (e.type === "pointerup") steinTippen(Number(platz.dataset.stein));
    zeichnen();
  };
  reihe.addEventListener("pointerup", loslassen);
  reihe.addEventListener("pointercancel", loslassen);
  // Tastatur und Bedienhilfen lösen einen Klick ohne Zeiger aus.
  reihe.addEventListener("click", e => {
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

  beiTun($("#spiel-knoepfe"), async tun => {
    if (tun === "mischen") { neuOrdnen(mischen(stand.steine.map(s => s.stein))); return zeichnen(); }
    if (tun === "tauschen") {
      if (stand.imEntwurf.length || stand.inHand || stand.marke) senden("zurueckholen");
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
    if (tun === "passen") {
      const zug = stand.zugNr;
      const wahl = await fragen("Wirklich passen?", "Dein Zug ist dann vorbei und bringt 0 Punkte.", [["ja", "Passen", "haupt"], ["nein", "Weiterspielen"]]);
      if (wahl === "ja" && stand?.zugNr === zug) sendenEinmal("passen");
      return;
    }
    sendenEinmal(tun); // zugLegen, zurueckholen, akzeptieren, anzweifeln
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
    if (!netz.senden({ typ: "beitreten", geraet: geraet(), name })) melden("Gerade keine Verbindung. Gleich noch einmal tippen.");
    $("#name-feld").blur();
  });
  beiTun($("#wer-namen"), name => {
    netz.senden({ typ: "platzWaehlen", geraet: geraet(), name });
    $("#wer-text").textContent = `Bitte jetzt auf dem iPad bestätigen, dass du ${name} bist.`;
  });
  $("#verbinden-nochmal").onclick = () => { getrenntSeit = Date.now(); netz.sofort(); };
  $("#ersetzt-hier").onclick = () => { ansicht = "verbinden"; getrenntSeit = Date.now(); verbinden(); };
  $("#bank-anderes").onclick = () => { location.hash = "#start"; };
}
