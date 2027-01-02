// Regelkern: reine Funktionen ohne Oberfläche, Netz oder Speicher.
// Getestet in tests.js (im Browser über tests.html, sonst mit "node tests.js").

export const STEINSATZ = "de-102-v1";

// Je Buchstabe [Anzahl, Punkte]. Die Reihenfolge bestimmt die Steinnummern 1 bis 102.
// Wer sie ändert, muss STEINSATZ umbenennen.
export const STEINE = {
  "_":[2,0],
  E:[15,1], N:[9,1], S:[7,1], I:[6,1], R:[6,1], T:[6,1], U:[6,1], A:[5,1], D:[4,1],
  H:[4,2], G:[3,2], L:[3,2], O:[3,2],
  M:[4,3], B:[2,3], W:[1,3], Z:[1,3],
  C:[2,4], F:[2,4], K:[2,4], P:[1,4],
  "Ä":[1,6], J:[1,6], "Ü":[1,6], V:[1,6],
  "Ö":[1,8], X:[1,8],
  Q:[1,10], Y:[1,10]
};

// T/D = dreifacher/doppelter Wortwert, t/d = dreifacher/doppelter Buchstabenwert
export const BRETT = [
  "T..d...T...d..T",
  ".D...t...t...D.",
  "..D...d.d...D..",
  "d..D...d...D..d",
  "....D.....D....",
  ".t...t...t...t.",
  "..d...d.d...d..",
  "T..d...D...d..T",
  "..d...d.d...d..",
  ".t...t...t...t.",
  "....D.....D....",
  "d..D...d...D..d",
  "..D...d.d...D..",
  ".D...t...t...D.",
  "T..d...T...d..T"
];

export const MITTE = "H8";
export const BAENKCHEN = 7;
export const BONUS_ALLE_STEINE = 50;
export const STRAFE_ANZWEIFELN = 5;
export const PERSONEN_BIS = 6;

const ALPHABET = "AÄBCDEFGHIJKLMNOÖPQRSTUÜVWXYZ";
export const JOKER_BUCHSTABEN = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ"];

// ---------- Steine ----------

const LISTE = [null];
for (const [buchstabe, [anzahl, punkte]] of Object.entries(STEINE)) {
  for (let i = 0; i < anzahl; i++) LISTE.push({ buchstabe, punkte });
}
export const ANZAHL_STEINE = LISTE.length - 1;

export const steinInfo = nummer => LISTE[nummer];
export const istJoker = nummer => LISTE[nummer]?.buchstabe === "_";
export const alleSteine = () => Array.from({ length: ANZAHL_STEINE }, (_, i) => i + 1);
export const wertVon = steine => steine.reduce((summe, nr) => summe + LISTE[nr].punkte, 0);

// ---------- Zufall ----------

// Gleichverteilte ganze Zahl von 0 bis n-1.
export function zufallszahl(n) {
  const grenze = Math.floor(2 ** 32 / n) * n;
  const puffer = new Uint32Array(1);
  do crypto.getRandomValues(puffer); while (puffer[0] >= grenze);
  return puffer[0] % n;
}

// Fisher-Yates, liefert eine neue Liste.
// Private Ablage auf dem Handy: Plätze 0–6 sind das Bänkchen, 7–13 der Tisch darüber.
// Auf einen freien Platz gelegt bleibt alles andere liegen. Sonst rückt das Bänkchen auf, auf dem Tisch tauschen beide.
export function umlegen(plaetze, von, nach) {
  const neu = [...plaetze], stein = neu[von];
  neu[von] = null;
  if (neu[nach] === null) neu[nach] = stein;
  else if (nach >= BAENKCHEN) [neu[von], neu[nach]] = [neu[nach], stein];
  else {
    const luecken = neu.flatMap((nr, i) => nr === null && i < BAENKCHEN ? [i] : []);
    const luecke = von < BAENKCHEN ? von : luecken.sort((a, b) => Math.abs(a - nach) - Math.abs(b - nach))[0];
    neu.splice(luecke, 1);
    neu.splice(nach, 0, stein);
  }
  return neu;
}

export function mischen(liste, zufall = zufallszahl) {
  const neu = [...liste];
  for (let i = neu.length - 1; i > 0; i--) {
    const j = zufall(i + 1);
    [neu[i], neu[j]] = [neu[j], neu[i]];
  }
  return neu;
}

// Zieht bis zu `anzahl` Steine, hinten oder vorn. Ohne Verbindung zieht eine Person vorn und eine hinten,
// so wissen Brett und Handys auch ohne Nachricht, wer was bekommt.
export function ziehen(beutel, anzahl, vorn = false) {
  const n = Math.min(anzahl, beutel.length), hier = beutel.length - n;
  return vorn ? { gezogen: beutel.slice(0, n), rest: beutel.slice(n) }
    : { gezogen: beutel.slice(hier).reverse(), rest: beutel.slice(0, hier) };
}

// ---------- Felder ----------

export const feldName = (x, y) => String.fromCharCode(65 + x) + (y + 1);

export function feldPos(feld) {
  const treffer = /^([A-O])([1-9]|1[0-5])$/.exec(feld);
  return treffer && { x: treffer[1].charCodeAt(0) - 65, y: Number(treffer[2]) - 1 };
}

const imBrett = (x, y) => x >= 0 && x < 15 && y >= 0 && y < 15;

export function bonusAuf(feld) {
  const { x, y } = feldPos(feld);
  return BRETT[y][x] === "." ? null : BRETT[y][x];
}

// Nächstes unbelegtes Feld nach `feld` in Schreibrichtung oder null am Rand.
export function naechstesFreiesFeld(istBelegt, feld, richtung) {
  let { x, y } = feldPos(feld);
  do {
    if (richtung === "waagerecht") x++; else y++;
    if (!imBrett(x, y)) return null;
  } while (istBelegt(feldName(x, y)));
  return feldName(x, y);
}

// ---------- Wertung ----------

// Rechnet nur die Punkte aus und prüft nicht, ob die Platzierung erlaubt ist.
// brett: { H8: { stein, buchstabe } }, entwurf: [{ stein, feld, buchstabe }]
// Jedes Wort nennt seine Felder in Leserichtung: wert = aufgedruckt, punkte = mit Buchstabenbonus,
// bonus = nur bei neu gelegten Steinen, denn nur dann zählt er.
export function werteEntwurf(brett, entwurf) {
  const neu = new Map(entwurf.map(e => [e.feld, e]));
  const auf = (x, y) => imBrett(x, y) ? neu.get(feldName(x, y)) ?? brett[feldName(x, y)] : undefined;
  const woerter = new Map();

  for (const { feld } of entwurf) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      let { x, y } = feldPos(feld);
      while (auf(x - dx, y - dy)) { x -= dx; y -= dy; }
      const schluessel = `${feldName(x, y)}/${dx}`;
      if (woerter.has(schluessel)) continue;

      let wort = "", summe = 0, faktor = 1, neue = 0;
      const felder = [];
      for (; auf(x, y); x += dx, y += dy) {
        const name = feldName(x, y);
        const { stein, buchstabe } = auf(x, y);
        let punkte = LISTE[stein].punkte;
        const bonus = neu.has(name) ? bonusAuf(name) : null;
        const wert = punkte;
        if (neu.has(name)) {
          neue++;
          if (bonus === "d") punkte *= 2;
          if (bonus === "t") punkte *= 3;
          if (bonus === "D") faktor *= 2;
          if (bonus === "T") faktor *= 3;
        }
        wort += buchstabe;
        summe += punkte;
        felder.push({ feld: name, buchstabe, wert, punkte, bonus, neu: neu.has(name) });
      }
      if (wort.length >= 2) woerter.set(schluessel, { wort, punkte: summe * faktor, faktor, felder, neue });
    }
  }

  const liste = [...woerter.values()]
    .sort((a, b) => b.neue - a.neue)
    .map(({ neue, ...wort }) => wort);
  const extra = entwurf.length === BAENKCHEN ? BONUS_ALLE_STEINE : 0;
  return { woerter: liste, extra, punkte: liste.reduce((s, w) => s + w.punkte, extra) };
}

// ---------- Platzierung ----------

export function pruefeEntwurf(brett, entwurf) {
  // felder: worauf sich der Grund bezieht, das Brett hebt sie hervor.
  const nein = (code, grund, felder = []) => ({ gueltig: false, code, grund, felder, punkte: 0, extra: 0, woerter: [] });
  if (!entwurf.length) return nein("leer", "Noch kein Stein gelegt");

  const neu = new Set();
  for (const { feld } of entwurf) {
    if (brett[feld] || neu.has(feld)) return nein("belegt", "Da liegt schon ein Stein", [feld]);
    neu.add(feld);
  }

  const orte = entwurf.map(e => feldPos(e.feld));
  const xs = orte.map(o => o.x), ys = orte.map(o => o.y);
  const waagerecht = ys.every(y => y === ys[0]);
  if (!waagerecht && !xs.every(x => x === xs[0])) {
    return nein("reihe", "Alle Steine müssen in einer Linie liegen");
  }

  const [dx, dy] = waagerecht ? [1, 0] : [0, 1];
  let x = Math.min(...xs), y = Math.min(...ys);
  const endeX = Math.max(...xs), endeY = Math.max(...ys);
  const luecken = [];
  for (; x <= endeX && y <= endeY; x += dx, y += dy) {
    const feld = feldName(x, y);
    if (!neu.has(feld) && !brett[feld]) luecken.push(feld);
  }
  if (luecken.length) return nein("luecke", "Da ist noch eine Lücke", luecken);

  if (Object.keys(brett).length === 0) {
    if (!neu.has(MITTE)) return nein("mitte", "Das erste Wort geht über den Stern", [MITTE]);
    if (entwurf.length < 2) return nein("zukurz", "Ein Buchstabe ist noch kein Wort");
  } else {
    const beruehrt = orte.some(o => [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .some(([ax, ay]) => imBrett(o.x + ax, o.y + ay) && brett[feldName(o.x + ax, o.y + ay)]));
    if (!beruehrt) return nein("beruehrung", "Dein Wort muss ein anderes berühren");
  }

  return { gueltig: true, code: null, grund: null, felder: [], ...werteEntwurf(brett, entwurf) };
}

// ---------- Auslosung und Schlussabrechnung ----------

// Kleiner beginnt: Joker vor A, Umlaute direkt nach ihrem Grundbuchstaben.
export const losRang = nummer => istJoker(nummer) ? -1 : ALPHABET.indexOf(LISTE[nummer].buchstabe);

// reste: Reststeine je Person. fertig: Index der Person, die alles gelegt hat, sonst null.
export function schlussabrechnung(reste, fertig = null) {
  const werte = reste.map(wertVon);
  const alle = werte.reduce((a, b) => a + b, 0);
  return werte.map((wert, i) => (i === fertig ? alle : 0) - wert);
}

// Wer vorn liegt: alle mit der höchsten Punktzahl, als Liste von Plätzen. Wer ausgestiegen ist oder aufgegeben hat, zählt nicht mit.
// leute: [{ punkte, raus, aufgegeben }]
export function sieger(leute) {
  const zaehlt = p => !p.raus && !p.aufgegeben, hoechste = Math.max(...leute.filter(zaehlt).map(p => p.punkte));
  return leute.flatMap((p, i) => zaehlt(p) && p.punkte === hoechste ? [i] : []);
}

// Für schmale Kopfzeilen: Fangen zwei Namen gleich an, sähen sie abgeschnitten gleich aus. Dann zählt das Ende.
// ["Anna-Lena", "Anna-Maria", "Max"] → ["A…Lena", "A…Maria", "Max"]
// Bei Teams steht „Team“ vor jedem, das kann weg.
export const kurzeNamen = namen => namen.every(n => /^Team ./.test(n)) ? namen.map(n => n.slice(5)) : namen.map((name, i) => {
  const gleich = andere => { let n = 0; while (n < name.length && name[n] === andere[n]) n++; return n; };
  const weg = Math.max(...namen.map((andere, j) => i === j ? 0 : gleich(andere)));
  return weg < 4 || weg === name.length ? name : `${[...name][0]}…${name.slice(weg)}`;
});

export const punkteText = n => `${n} ${Math.abs(n) === 1 ? "Punkt" : "Punkte"}`;

// Immer dieselben Zahlen zu demselben Text, damit es beim Neuzeichnen, Neuladen und auf jedem Gerät gleich ausgeht
export function wuerfel(text) {
  let h = 2166136261;
  for (const z of text) h = Math.imul(h ^ z.codePointAt(0), 16777619);
  return n => { h = Math.imul(h ^ h >>> 15, 2246822519) + 1831565813 | 0; return ((h ^ h >>> 13) >>> 0) % n; };
}
