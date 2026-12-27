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
export function mischen(liste, zufall = zufallszahl) {
  const neu = [...liste];
  for (let i = neu.length - 1; i > 0; i--) {
    const j = zufall(i + 1);
    [neu[i], neu[j]] = [neu[j], neu[i]];
  }
  return neu;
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
      for (; auf(x, y); x += dx, y += dy) {
        const name = feldName(x, y);
        const { stein, buchstabe } = auf(x, y);
        let punkte = LISTE[stein].punkte;
        if (neu.has(name)) {
          neue++;
          const bonus = bonusAuf(name);
          if (bonus === "d") punkte *= 2;
          if (bonus === "t") punkte *= 3;
          if (bonus === "D") faktor *= 2;
          if (bonus === "T") faktor *= 3;
        }
        wort += buchstabe;
        summe += punkte;
      }
      if (wort.length >= 2) woerter.set(schluessel, { wort, punkte: summe * faktor, neue });
    }
  }

  const liste = [...woerter.values()]
    .sort((a, b) => b.neue - a.neue)
    .map(({ wort, punkte }) => ({ wort, punkte }));
  const extra = entwurf.length === BAENKCHEN ? BONUS_ALLE_STEINE : 0;
  return { woerter: liste, extra, punkte: liste.reduce((s, w) => s + w.punkte, extra) };
}

// ---------- Platzierung ----------

export function pruefeEntwurf(brett, entwurf) {
  const nein = (code, grund) => ({ gueltig: false, code, grund, punkte: 0, extra: 0, woerter: [] });
  if (!entwurf.length) return nein("leer", "Noch kein Stein gelegt");

  const neu = new Set();
  for (const { feld } of entwurf) {
    if (brett[feld] || neu.has(feld)) return nein("belegt", `Feld ${feld} ist belegt`);
    neu.add(feld);
  }

  const orte = entwurf.map(e => feldPos(e.feld));
  const xs = orte.map(o => o.x), ys = orte.map(o => o.y);
  const waagerecht = ys.every(y => y === ys[0]);
  if (!waagerecht && !xs.every(x => x === xs[0])) {
    return nein("reihe", "Die Steine liegen nicht in einer Reihe");
  }

  const [dx, dy] = waagerecht ? [1, 0] : [0, 1];
  let x = Math.min(...xs), y = Math.min(...ys);
  const endeX = Math.max(...xs), endeY = Math.max(...ys);
  for (; x <= endeX && y <= endeY; x += dx, y += dy) {
    const feld = feldName(x, y);
    if (!neu.has(feld) && !brett[feld]) return nein("luecke", `Lücke auf ${feld}`);
  }

  if (Object.keys(brett).length === 0) {
    if (!neu.has(MITTE)) return nein("mitte", `Das erste Wort muss über die Mitte ${MITTE} gehen`);
    if (entwurf.length < 2) return nein("zukurz", "Das erste Wort braucht mindestens 2 Buchstaben");
  } else {
    const beruehrt = orte.some(o => [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .some(([ax, ay]) => imBrett(o.x + ax, o.y + ay) && brett[feldName(o.x + ax, o.y + ay)]));
    if (!beruehrt) return nein("beruehrung", "Das Wort berührt keinen liegenden Stein");
  }

  return { gueltig: true, code: null, grund: null, ...werteEntwurf(brett, entwurf) };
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
