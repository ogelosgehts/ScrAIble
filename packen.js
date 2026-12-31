// Spielstände so klein packen, dass sie in einen gut lesbaren QR-Code passen. Reine Funktionen, getestet in tests.js.
// Zwei Codes: "WO:B1:" zeigt das iPad (Beutel und beide Bänkchen), "WO:Z1:" geht von Handy zu Handy (der ganze Stand).
// Ein Stein braucht 7 Bit. Da jeder der 102 Steine genau einmal vorkommt, bleibt der Code die ganze Partie gleich groß.

import { BAENKCHEN, ANZAHL_STEINE, JOKER_BUCHSTABEN, steinInfo, istJoker, feldName, feldPos, werteEntwurf, schlussabrechnung } from "./regeln.js";
import { KENNUNG, neuerStand, pruefeStand, saubererName, ausgezaehlt } from "./partie.js";
import { verlaufNachCode } from "./verlauf.js";

const BEUTEL = "WO:B1:", ZUG = "WO:Z1:";

// ---------- Text aus Bits ----------

// Base45 nach RFC 9285: genau die Zeichen, die ein QR-Code am dichtesten speichert.
const ZEICHEN = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";

function base45(bytes) {
  let text = "";
  for (let i = 0; i < bytes.length; i += 2) {
    const paar = i + 1 < bytes.length;
    let n = paar ? bytes[i] * 256 + bytes[i + 1] : bytes[i];
    for (let k = paar ? 3 : 2; k; k--) { text += ZEICHEN[n % 45]; n = Math.floor(n / 45); }
  }
  return text;
}

function vonBase45(text) {
  const bytes = [];
  for (let i = 0; i < text.length; i += 3) {
    const teil = [...text.slice(i, i + 3)].map(z => ZEICHEN.indexOf(z));
    const n = teil.reduceRight((summe, wert) => summe * 45 + wert, 0);
    if (teil.includes(-1) || teil.length === 1 || n > (teil.length === 3 ? 65535 : 255)) throw new Error("kein Base45");
    if (teil.length === 3) bytes.push(n >> 8);
    bytes.push(n & 255);
  }
  return bytes;
}

function schreiber() {
  const bits = [];
  const zahl = (n, breite) => {
    if (!Number.isInteger(n) || n < 0 || n >= 2 ** breite) throw new Error(`${n} passt nicht in ${breite} Bit`);
    for (let i = breite - 1; i >= 0; i--) bits.push(Math.floor(n / 2 ** i) % 2);
  };
  return {
    zahl,
    // Mit Vorzeichen, für Punkte
    ganz(n, breite) { zahl(n + 2 ** (breite - 1), breite); },
    text(t) { const b = new TextEncoder().encode(t); zahl(b.length, 7); for (const x of b) zahl(x, 8); },
    kennung(k) { for (const z of k) zahl(parseInt(z, 16), 4); },
    steine(liste, breite = 3) { zahl(liste.length, breite); for (const nr of liste) zahl(nr, 7); },
    fertig() {
      const bytes = [];
      for (let i = 0; i < bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8).join("").padEnd(8, "0"), 2));
      return base45(bytes);
    }
  };
}

function leser(text) {
  const bytes = vonBase45(text);
  let ort = 0;
  const zahl = breite => {
    if (ort + breite > bytes.length * 8) throw new Error("zu kurz");
    let n = 0;
    for (let i = 0; i < breite; i++, ort++) n = n * 2 + (bytes[ort >> 3] >> (7 - (ort & 7)) & 1);
    return n;
  };
  return {
    zahl,
    ganz: breite => zahl(breite) - 2 ** (breite - 1),
    text: () => new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from({ length: zahl(7) }, () => zahl(8))),
    kennung: () => Array.from({ length: 14 }, () => zahl(4).toString(16)).join(""),
    steine: (breite = 3) => Array.from({ length: zahl(breite) }, () => zahl(7)),
    zuEnde() { const uebrig = bytes.length * 8 - ort; if (uebrig >= 8 || zahl(uebrig)) throw new Error("zu lang"); }
  };
}

// Welche Sorte Code ist das? "beutel", "zug", "neuer" (von einer anderen Fassung) oder null
export const codeArt = text => String(text ?? "").startsWith(BEUTEL) ? "beutel" : String(text ?? "").startsWith(ZUG) ? "zug"
  : /^WO:[A-Z]\d+:/.test(String(text ?? "")) ? "neuer" : null;

// Liefert null statt eines Fehlers, wenn der Text nicht passt.
function versuchen(text, vorsatz, tun) {
  if (!String(text ?? "").startsWith(vorsatz)) return null;
  try {
    const l = leser(text.slice(vorsatz.length)), ergebnis = tun(l);
    l.zuEnde();
    return ergebnis;
  } catch { return null; }
}

// ---------- Code auf dem iPad ----------

export function beutelPacken(stand) {
  const s = schreiber(), entwurf = stand.entwurf.map(e => e.stein);
  s.kennung(stand.offline.kennung);
  s.zahl(stand.offline.nr, 12);
  stand.spieler.forEach((p, i) => { s.text(p.name); s.steine(i === stand.amZug ? [...p.steine, ...entwurf] : p.steine); });
  s.steine(stand.beutel, 7);
  return BEUTEL + s.fertig();
}

// { kennung, nr, namen, baenke, beutel } oder null
export const beutelAuspacken = text => versuchen(text, BEUTEL, l => {
  const kennung = l.kennung(), nr = l.zahl(12), leute = [0, 1].map(() => ({ name: l.text(), steine: l.steine() })), beutel = l.steine(7);
  const alle = [...leute.flatMap(p => p.steine), ...beutel];
  if (new Set(alle).size !== alle.length || alle.some(n => n < 1 || n > ANZAHL_STEINE)) throw new Error("Steine doppelt");
  if (leute.some(p => p.name !== saubererName(p.name) || !p.name)) throw new Error("Name");
  return { kennung, nr, namen: leute.map(p => p.name), baenke: leute.map(p => p.steine), beutel };
});

// ---------- Code von Handy zu Handy ----------

const ARTEN = [null, "gelegt", "getauscht", "gepasst", "abgelehnt"];
const URTEILE = [null, "gilt", "giltNicht"];
const AUFGEGEBEN = 5; // Zu zweit ist nach viermal Passen Schluss. 5 und 6 heißen deshalb: Person 0 oder 1 hat aufgegeben.
const FELDER = Array.from({ length: 225 }, (_, i) => feldName(i % 15, Math.floor(i / 15)));
const feldNr = feld => { const { x, y } = feldPos(feld); return y * 15 + x; };

// Was beim Weitergeben übrig bleibt: kein Entwurf, kein Verlauf (den schreibt jedes Handy selbst), keine Einstellungen außer der Strafe.
// Wer den Code zeigt, spielt selbst mit genau diesem Stand weiter, damit beide Handys dasselbe wissen.
// paket: { kennung, nr, von: Person, die den Code zeigt, urteil: über das Wort davor, stand }
export function zugPacken({ kennung, nr, von, urteil = null, stand }) {
  if (!["legen", "ende"].includes(stand.phase) || stand.entwurf.length) throw new Error("Mitten im Zug");
  const s = schreiber(), z = stand.letzterZug;
  s.kennung(kennung);
  s.zahl(nr, 12);
  s.zahl(von, 1);
  s.zahl(URTEILE.indexOf(urteil), 2);
  s.zahl(stand.phase === "ende" ? 1 : 0, 1);
  s.zahl(stand.zugNr, 12);
  s.zahl(stand.amZug, 1);
  const aufgegeben = stand.spieler.findIndex(p => p.aufgegeben);
  s.zahl(aufgegeben < 0 ? stand.passenInFolge : AUFGEGEBEN + aufgegeben, 3);
  s.zahl(stand.einstellungen.strafeAnzweifeln ? 1 : 0, 1);
  s.steine(stand.auslosung ?? [], 2);
  for (const p of stand.spieler) { s.text(p.name); s.ganz(p.punkte, 13); s.steine(p.steine); }
  s.steine(stand.beutel, 7);
  const belegt = Object.keys(stand.brett).sort((a, b) => feldNr(a) - feldNr(b));
  for (const feld of FELDER) s.zahl(stand.brett[feld] ? 1 : 0, 1);
  for (const feld of belegt) {
    const { stein, buchstabe } = stand.brett[feld];
    s.zahl(stein, 7);
    if (istJoker(stein)) s.zahl(JOKER_BUCHSTABEN.indexOf(buchstabe), 5);
  }
  s.zahl(ARTEN.indexOf(z?.art ?? null), 3);
  if (z) s.zahl(z.wer, 1);
  if (z?.art === "getauscht") s.zahl(z.anzahl, 3);
  if (z?.art === "gelegt") {
    s.zahl(stand.offen ? 1 : 0, 1);
    s.zahl(z.geprueft ? 1 : 0, 1);
    s.zahl(z.strafe, 4);
    s.zahl(z.felder.length, 3);
    for (const feld of z.felder) s.zahl(feldNr(feld), 8);
  }
  return ZUG + s.fertig();
}

// { kennung, nr, von, urteil, stand } oder null. Der Stand ist geprüft wie eine geladene Datei.
export const zugAuspacken = text => versuchen(text, ZUG, l => {
  const kennung = l.kennung(), nr = l.zahl(12), von = l.zahl(1), urteil = URTEILE[l.zahl(2)];
  if (urteil === undefined || !KENNUNG.test(kennung)) throw new Error("unbekannt");
  const stand = neuerStand({ raum: "ohne", vermittlerToken: "ohne" });
  const ende = l.zahl(1);
  stand.phase = ende ? "ende" : "legen";
  stand.zugNr = l.zahl(12);
  stand.amZug = l.zahl(1);
  const gepasst = l.zahl(3), aufgegeben = ende && gepasst >= AUFGEGEBEN ? gepasst - AUFGEGEBEN : -1;
  if (gepasst > AUFGEGEBEN + 1 || (gepasst >= AUFGEGEBEN && !ende)) throw new Error("unbekannt");
  stand.passenInFolge = aufgegeben < 0 ? gepasst : 0;
  stand.einstellungen.strafeAnzweifeln = Boolean(l.zahl(1));
  const lose = l.steine(2);
  stand.auslosung = lose.length === 2 && lose.every(steinInfo) ? lose : null;
  stand.spieler = [0, 1].map(i => {
    const name = l.text(), punkte = l.ganz(13);
    if (!name || name !== saubererName(name)) throw new Error("Name");
    return { token: `platz-${i}`, name, steine: l.steine(), punkte };
  });
  stand.beutel = l.steine(7);
  const belegt = FELDER.filter(() => l.zahl(1));
  for (const feld of belegt) {
    const stein = l.zahl(7);
    stand.brett[feld] = { stein, buchstabe: istJoker(stein) ? JOKER_BUCHSTABEN[l.zahl(5)] : steinInfo(stein)?.buchstabe };
  }
  const art = ARTEN[l.zahl(3)];
  if (art === undefined) throw new Error("unbekannt");
  if (art) stand.letzterZug = { wer: l.zahl(1), art, punkte: 0 };
  if (art === "getauscht") stand.letzterZug.anzahl = l.zahl(3);
  if (art === "gelegt") {
    const offen = l.zahl(1), geprueft = l.zahl(1), strafe = l.zahl(4);
    const felder = Array.from({ length: l.zahl(3) }, () => FELDER[l.zahl(8)]);
    // Wörter und Punkte ergeben sich aus dem Brett.
    const brett = { ...stand.brett }, steine = felder.map(feld => ({ stein: brett[feld].stein, feld, buchstabe: brett[feld].buchstabe }));
    for (const feld of felder) delete brett[feld];
    const w = werteEntwurf(brett, steine);
    const zug = { punkte: w.punkte, woerter: w.woerter.map(({ wort, punkte, felder: f }) => ({ wort, punkte, steine: f.map(x => [x.buchstabe, x.wert]) })), extra: w.extra };
    Object.assign(stand.letzterZug, zug, { strafe, felder }, geprueft ? { geprueft: true } : {});
    if (offen) stand.offen = { wer: stand.letzterZug.wer, ...zug, steine };
  }
  if (aufgegeben >= 0) {
    stand.spieler[aufgegeben].aufgegeben = true;
    stand.abrechnung = [0, 0];
  } else if (ende) {
    const fertig = stand.beutel.length ? -1 : stand.spieler.findIndex(p => !p.steine.length);
    stand.abrechnung = schlussabrechnung(stand.spieler.map(p => p.steine), fertig < 0 ? null : fertig);
    if (ausgezaehlt(stand)) stand.ausgezaehlt = stand.amZug; // das geht nur im eigenen Zug, deshalb steht es nicht extra im Code
  }
  if (stand.spieler.some(p => p.steine.length > BAENKCHEN) || pruefeStand(stand)) throw new Error("Stand");
  return { kennung, nr, von, urteil, stand };
});

// Packt den eigenen Zug. stand ist genau das, was auch das andere Handy bekommt, nur der eigene Verlauf bleibt dabei.
export function zugAbschicken(paket) {
  const text = zugPacken({ ...paket, stand: { ...paket.stand, marke: null } });
  return { text, stand: { ...zugAuspacken(text).stand, verlauf: paket.stand.verlauf } };
}

// Nimmt das Handy den Zug an? h: { kennung, nr, ich, stand } oder null. Liefert { h, urteil }, { fehler } oder { frage: true },
// wenn dafür eine laufende Partie verschwinden müsste. sicher: Die Frage ist schon beantwortet.
export function zugAnnehmen(h, paket, sicher = false) {
  const verlauf = verlaufNachCode(h?.kennung === paket.kennung ? h.stand : null, paket);
  const neu = { kennung: paket.kennung, nr: paket.nr, ich: 1 - paket.von, stand: { ...paket.stand, verlauf } };
  if (!h) return { h: neu, urteil: paket.urteil };
  if (h.kennung === paket.kennung) {
    if (paket.von === h.ich) return { fehler: "Das ist ein Code von dir selbst. Scanne den vom anderen Handy." };
    if (paket.nr === h.nr) return { fehler: "Diesen Code hast du schon gescannt." };
    if (paket.nr < h.nr) return { fehler: "Das ist ein alter Code. Scanne den, der gerade auf dem anderen Handy steht." };
    return { h: neu, urteil: paket.urteil };
  }
  // Eine jüngere Partie löst eine beendete einfach ab. Sonst lieber fragen: Die Uhren zweier Handys gehen nicht gleich,
  // eine scheinbar ältere Partie kann also die richtige sein.
  return sicher || (h.stand.phase === "ende" && paket.kennung > h.kennung) ? { h: neu, urteil: paket.urteil } : { frage: true };
}
