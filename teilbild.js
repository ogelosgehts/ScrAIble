// Das Bild zum Teilen: ein gelöstes Rätsel als Plakat, 4 zu 5. So zeigen es Signal, WhatsApp und Instagram ganz, längere
// Bilder beschneiden sie. Selbst ein Quadrat aus der Mitte enthält noch Punkte und Brett.
// Ohne Erlaubnis steht nirgends, was gelegt wurde, denn am selben Tag knobeln alle am selben Rätsel.

import { STEINE, bonusAuf, feldName, feldPos } from "./regeln.js";
import { el, istIOS, lesen, schreiben, melden, danebenSchliesst, schliessKnopf, schief } from "./hilfen.js";
import { knopf } from "./uebteile.js";
import { bildText, teilText } from "./uebstand.js";

const BREIT = 1080, HOCH = 1350, RAND = 64;
const DUNKEL = "#29251F", HELL = "#FFF5DF";
// Die vier Farben der Bonusfelder: Grund, zwei Wellen, Schrift
const FARBEN = [["#C83232", "#AB2424", "#DE5145", HELL], ["#ADD8E6", "#8AC6DA", "#CBE8F1", DUNKEL], ["#245A9A", "#1B477C", "#3A76BA", HELL], ["#E8A0B5", "#DB829D", "#F3BECD", DUNKEL]];
const BONUS = { d: ["#ADD8E6", "2B"], t: ["#245A9A", "3B"], D: ["#E8A0B5", "2W"], T: ["#C83232", "3W"] };

// Jeder Otter hat seinen Platz am Rand: Mitte unten (x, y), Höhe, Drehung. hinten: schaut hinter dem Brett hervor
const OTTER = {
  jubelt: { x: 800, y: 690, h: 350, hinten: true }, kopfstand: { x: 890, y: 318, h: 380, grad: 4 }, muschel: { x: 850, y: 558, h: 240 }, klatscht: { x: 940, y: 1400, h: 340, grad: -5 },
  winkt: { x: 800, y: 700, h: 350, hinten: true }, stein: { x: 930, y: 1372, h: 320 }, staunt: { x: 800, y: 700, h: 350, hinten: true }, beutel: { x: 930, y: 1366, h: 310, grad: -3 }, heft: { x: 940, y: 1390, h: 340, grad: -4 },
  gruebelt: { x: 800, y: 700, h: 350, hinten: true }, denker: { x: 930, y: 1366, h: 350 }, lupe: { x: 930, y: 1372, h: 320 }, tang: { x: 850, y: 552, h: 210 }, stift: { x: 930, y: 1390, h: 340, grad: -4 }
};
const FROH = ["jubelt", "muschel", "stein", "kopfstand", "winkt", "beutel", "staunt", "klatscht", "heft"], NACHDENKLICH = ["gruebelt", "tang", "lupe", "denker", "stift"];

const geladen = new Map();
const bild = pfad => {
  if (!geladen.has(pfad)) {
    const b = new Image();
    b.src = pfad;
    geladen.set(pfad, b.decode().then(() => b).catch(e => { geladen.delete(pfad); throw e; }));
  }
  return geladen.get(pfad);
};

const RUND = "ui-rounded, 'SF Pro Rounded', Nunito, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

// m: Aufgabe aus daten/aufgaben.js. text: aus bildText(). gelegt: der eigene Zug, oder [] und er bleibt geheim
async function malen(m, { text, gelegt, otter, farbe }) {
  const [birke, nuss, holz, figur] = await Promise.all([...["birke", "nuss", "stein"].map(n => bild(`bilder/${n}.webp`)), bild(`bilder/otter/${otter}.webp`), document.fonts.load("700 60px Handschrift", "Und du?").catch(() => {})]);
  const flaeche = el("canvas", { width: BREIT, height: HOCH }), c = flaeche.getContext("2d"), [grund, tief, hoch, schrift] = FARBEN[farbe];
  const gedreht = (x, y, grad, tun) => { c.save(); c.translate(x, y); c.rotate(grad * Math.PI / 180); tun(); c.restore(); };
  const eckig = (x, y, b, h, r) => { c.beginPath(); c.roundRect(x, y, b, h, r); };
  const schatten = (farbe, weich, y) => { c.shadowColor = farbe; c.shadowBlur = weich; c.shadowOffsetY = y; };
  const ohneSchatten = () => schatten("transparent", 0, 0);
  // Schreibt eine Zeile und macht sie kleiner, bis sie passt. Liefert ihre Breite.
  const zeile = (worte, x, y, groesse, { dick = 800, breite = BREIT - 2 * RAND, art = RUND, wo = "left" } = {}) => {
    const setzen = g => { c.font = `${dick} ${g}px ${art}`; return c.measureText(worte).width; };
    let g = groesse, b = setzen(g);
    if (b > breite) b = setzen(g = Math.floor(g * breite / b));
    c.textAlign = wo;
    c.textBaseline = "alphabetic";
    c.fillText(worte, x, y);
    return b;
  };
  // Alle Schatten rechnet die Zeichenfläche in Bildpunkten, unabhängig von der Drehung.
  const stein = (b, x, y, mass, { nr = 1, neu = false } = {}) => {
    schatten("rgb(41 28 12 / .5)", mass * .1, mass * .05);
    c.fillStyle = "#E7D2A6";
    eckig(x, y, mass, mass, mass * .1);
    c.fill();
    ohneSchatten();
    c.save();
    c.clip();
    c.drawImage(holz, nr * 137 % (holz.width - 200), nr * 83 % (holz.height - 200), 200, 200, x, y, mass, mass);
    if (neu) { c.fillStyle = "rgb(255 253 244 / .72)"; c.fillRect(x, y, mass, mass); }
    c.fillStyle = "rgb(150 120 74 / .55)";
    c.fillRect(x, y + mass * .935, mass, mass * .065);
    c.restore();
    c.lineWidth = neu ? mass * .06 : mass * .025;
    c.strokeStyle = neu ? DUNKEL : "#B99F70";
    c.stroke();
    const joker = b === "_" || b !== b.toUpperCase();
    c.fillStyle = joker && b !== "_" ? "#9A2B4F" : DUNKEL; // wie auf dem Brett
    if (b !== "_") zeile(b.toUpperCase(), x + mass * (joker ? .5 : .46), y + mass * .73, mass * .66, { dick: 700, wo: "center" });
    else zeile("Joker", x + mass / 2, y + mass * .58, mass * .26, { dick: 700, wo: "center" });
    if (!joker && mass > 50) zeile(String(STEINE[b][1]), x + mass * .92, y + mass * .88, mass * .22, { dick: 700, wo: "right" });
  };

  // ---------- Wellen ----------

  c.fillStyle = grund;
  c.fillRect(0, 0, BREIT, HOCH);
  for (let i = 0; i < 6; i++) {
    const y0 = 560 + i * 150;
    c.fillStyle = [hoch, grund, tief][i % 3];
    c.beginPath();
    c.moveTo(0, HOCH);
    for (let x = 0; x <= BREIT; x += 12) c.lineTo(x, y0 - x * .34 + Math.sin(x / 172 + i * .55) * 62);
    c.lineTo(BREIT, HOCH);
    c.fill();
  }

  // ---------- Punkte ----------

  c.fillStyle = schrift;
  zeile(text.oben, RAND, 104, 34, { dick: 700, breite: 600 });
  zeile(text.kopf, RAND, 206, 92, { breite: 640 });
  const breite = zeile(text.zahl, RAND - 8, 440, 270, { dick: 900, breite: 370 });
  zeile(text.einheit, RAND + breite + 14, 440, 62);
  zeile(text.satz, RAND, 502, 34, { dick: 700, breite: 590 });

  // ---------- Brett und Otter ----------

  const platz = OTTER[otter], b = platz.h * figur.width / figur.height;
  const otterMalen = () => gedreht(platz.x, platz.y, platz.grad ?? 0, () => {
    schatten("rgb(30 18 6 / .4)", 22, 10);
    c.drawImage(figur, -b / 2, -platz.h, b, platz.h);
    ohneSchatten();
  });
  if (platz.hinten) otterMalen();
  const FELD = 38, SEITE = 15 * FELD, LEISTE = 17;
  gedreht(600, 846, -3, () => {
    const o = -SEITE / 2;
    schatten("rgb(20 10 2 / .5)", 46, 22);
    c.fillStyle = "#66543D";
    eckig(o - LEISTE, o - LEISTE, SEITE + 2 * LEISTE, SEITE + 2 * LEISTE, 8);
    c.fill();
    ohneSchatten();
    c.save();
    c.clip();
    c.drawImage(nuss, o - LEISTE, o - LEISTE, SEITE + 2 * LEISTE, SEITE + 2 * LEISTE);
    c.restore();
    c.drawImage(birke, 0, 0, 900, 900, o, o, SEITE, SEITE);
    for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) {
      const [fuellung, name] = BONUS[bonusAuf(feldName(x, y))] ?? [];
      if (!fuellung) continue;
      c.fillStyle = fuellung;
      c.fillRect(o + x * FELD, o + y * FELD, FELD, FELD);
      c.fillStyle = /3/.test(name) ? "#fff" : DUNKEL;
      zeile(name, o + (x + .5) * FELD, o + (y + .65) * FELD, 15, { dick: 700, wo: "center" });
    }
    c.fillStyle = "#8B7655";
    for (let i = 0; i <= 15; i++) { c.fillRect(o + i * FELD - 1, o, 2, SEITE); c.fillRect(o, o + i * FELD - 1, SEITE, 2); }
    const legen = (zeichen, x, y, neu) => stein(zeichen, o + x * FELD + 1, o + y * FELD + 1, FELD - 2, { nr: y * 15 + x + 1, neu });
    m.brett.forEach((reihe, y) => [...reihe].forEach((zeichen, x) => { if (zeichen !== ".") legen(zeichen, x, y, false); }));
    for (const g of gelegt) { const { x, y } = feldPos(g.slice(0, -1)); legen(g.at(-1), x, y, true); }
  });

  // ---------- Das Bänkchen: Und du? ----------

  c.fillStyle = schrift;
  gedreht(RAND, 1212, -3, () => zeile("Und du?", 0, 0, 62, { dick: 700, art: "Handschrift, cursive" }));
  const MASS = 72;
  schatten("rgb(20 10 2 / .45)", 20, 9);
  c.fillStyle = "#6B4F33";
  eckig(RAND, 1228, 7 * (MASS + 6) + 14, 66, 10);
  c.fill();
  ohneSchatten();
  c.save();
  c.clip();
  c.drawImage(nuss, RAND, 1228, 7 * (MASS + 6) + 14, 66);
  c.restore();
  [...m.bank].forEach((zeichen, i) => gedreht(RAND + 10 + i * (MASS + 6) + MASS / 2, 1206 + MASS / 2 + 8, schief(i + m.nr, 1.8), () => stein(zeichen, -MASS / 2, -MASS / 2, MASS, { nr: i * 7 + m.nr })));
  c.fillStyle = schrift;
  zeile(text.adresse, RAND, 1326, 24, { dick: 700, breite: 640 });
  if (!platz.hinten) otterMalen();

  return new Promise((ja, nein) => flaeche.toBlob(b => b ? ja(b) : nein(new Error("Kein Bild")), "image/jpeg", .93));
}

// ---------- Der Dialog ----------

// zug: { punkte, gelegt, art, gut, platz, versuch, tipps } aus zug.js. tag: Datum, wenn es das Rätsel des Tages war
export function bildTeilen(m, tag, zug) {
  const url = `${location.origin}${location.pathname}#zug-${m.nr}`, name = `wortotter-raetsel-${m.nr}.jpg`;
  const text = { ...bildText(m, tag, zug), adresse: `${location.host}${location.pathname}`.replace(/(index\.html)?$/, "").replace(/\/$/, "") };
  // Jedes Mal ein anderer Otter. Erst die, die zum Ergebnis passen, „Anderer Otter“ geht alle durch.
  const passend = zug.gut ? FROH : NACHDENKLICH, zaehler = (lesen("teilotter") ?? -1) + 1, start = zaehler % passend.length;
  const reihe = [...passend.slice(start), ...passend.slice(0, start), ...(zug.gut ? NACHDENKLICH : FROH)];
  schreiben("teilotter", zaehler);
  let nr = 0, zeigen = false, lauf = 0, datei = null, adresse = null;

  const vorschau = el("img", { klasse: "u-plakat", width: BREIT, height: HOCH, alt: "" });
  const tausch = knopf("Anderer Otter", () => { nr++; zeichnen(); });
  const offen = knopf("Meinen Zug zeigen", () => { zeigen = !zeigen; offen.setAttribute("aria-pressed", String(zeigen)); zeichnen(); }, { "aria-pressed": "false" });
  const kannBild = (() => { try { return Boolean(navigator.canShare?.({ files: [new File(["x"], name, { type: "image/jpeg" })] })); } catch { return false; } })();

  // Nur das Bild, ohne Text dazu: Sonst fehlt auf dem iPhone „Bild sichern“, und manche Apps schicken bloß den Text.
  const teilen = knopf(istIOS ? "Teilen oder sichern" : "Teilen", async () => {
    try { await navigator.share({ files: [datei] }); }
    catch (e) { if (e.name !== "AbortError") melden("Teilen hat nicht geklappt"); }
  }, { klasse: "haupt", aus: true });
  const sichern = knopf("Bild speichern", () => el("a", { href: adresse, download: name }).click(), { klasse: kannBild ? "" : "haupt", aus: true });
  const nurLink = knopf("Nur den Link", async () => {
    const worte = teilText(m.nr, tag, zug.punkte);
    try {
      if (navigator.share) await navigator.share({ text: worte, url });
      else { await navigator.clipboard.writeText(`${worte}\n${url}`); nurLink.firstChild.textContent = "Kopiert"; }
    } catch (e) { if (e.name !== "AbortError") melden("Teilen hat nicht geklappt"); }
  }, { klasse: "leise" });

  // Das Bild muss vor dem Tipp auf „Teilen“ fertig sein, sonst lässt der Browser das Teilen nicht mehr zu.
  async function zeichnen() {
    const meiner = ++lauf, i = nr % reihe.length;
    teilen.disabled = sichern.disabled = true;
    try {
      const blob = await malen(m, { text, gelegt: zeigen ? zug.gelegt : [], otter: reihe[i], farbe: (zaehler + nr + Math.floor(nr / reihe.length)) % FARBEN.length });
      if (meiner !== lauf || !d.isConnected) return;
      if (adresse) URL.revokeObjectURL(adresse);
      datei = new File([blob], name, { type: "image/jpeg" });
      vorschau.src = adresse = URL.createObjectURL(blob);
      vorschau.alt = `${text.oben}. ${text.kopf}: ${text.zahl} ${text.einheit}. ${text.satz}`;
      teilen.disabled = sichern.disabled = false;
    } catch { if (meiner === lauf && d.isConnected) melden("Das Bild hat nicht geklappt. Den Link kannst du trotzdem teilen."); }
  }

  const d = el("dialog", { klasse: "u-auswahl u-teilen", "aria-label": "Teilen" },
    el("div", { klasse: "u-auswahlkopf" }, el("h2", {}, "Teilen"), schliessKnopf(() => d.close())),
    vorschau,
    el("div", { klasse: "u-zwei" }, tausch, offen),
    // Auf dem iPhone kommt „Bild sichern“ im Teilen-Menü und landet dann bei den Fotos, ein Download dagegen bei den Dateien.
    ...kannBild ? [teilen] : [], ...kannBild && istIOS ? [] : [sichern], nurLink);
  d.addEventListener("close", () => { d.remove(); if (adresse) URL.revokeObjectURL(adresse); });
  danebenSchliesst(d);
  document.body.append(d);
  d.showModal();
  zeichnen();
}
