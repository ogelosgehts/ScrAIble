// Was man an einem echten Tisch hört: Holz auf Pappe, Steine im Stoffbeutel, Bleistift auf Papier.
// Alles wird beim ersten Ton im Browser errechnet, es gibt keine Klangdateien. Abschaltbar im Menü auf dem iPad.
// "ambient": folgt dem Stummschalter und unterbricht keine Musik, die nebenbei läuft.

const RATE = 44100;
let klang = null, an = true, raum = null;

export const toeneSchalten = wert => { an = wert; };

// Ton gibt es erst nach dem ersten Fingertipp, vorher sperrt ihn der Browser.
function bereit() {
  if (!an) return null;
  try {
    if (!klang) {
      if (navigator.audioSession) navigator.audioSession.type = "ambient";
      klang = new (window.AudioContext || window.webkitAudioContext)();
      raum = zimmer(klang);
    }
    if (klang.state !== "running") klang.resume().catch(() => {});
    return klang.state === "running" ? klang : null;
  } catch { return null; }
}
for (const e of ["pointerdown", "pointerup"]) document.addEventListener(e, bereit);

// ---------- Klänge errechnen ----------

const zufall = (von, bis) => von + Math.random() * (bis - von);
const eines = liste => liste[Math.floor(Math.random() * liste.length)];

// Ein Schlag regt ein paar Eigentöne an, die unterschiedlich schnell verklingen, dazu ein kurzes Aufsetzgeräusch.
// toene: [Frequenz in Hz, Ausklang in ms, Stärke]
function schlag(ziel, rate, ab, staerke, toene, aufsetzen) {
  const i0 = Math.floor(ab * rate);
  for (const [f, ms, a] of toene) {
    const w = 2 * Math.PI * f / rate, ausklang = ms / 1000 * rate, phase = zufall(-0.4, 0.4);
    for (let i = 0; i < ausklang * 6 && i0 + i < ziel.length; i++) ziel[i0 + i] += staerke * a * Math.exp(-i / ausklang) * Math.sin(w * i + phase);
  }
  const kurz = 0.0012 * rate;
  for (let i = 0; i < kurz * 5 && i0 + i < ziel.length; i++) ziel[i0 + i] += staerke * aufsetzen * Math.exp(-i / kurz) * zufall(-1, 1);
}

const rauschen = n => Float32Array.from({ length: n }, () => zufall(-1, 1));

// Einfache Filter mit 6 dB je Oktave, zweimal angewandt werden sie steiler.
function tief(x, rate, grenze, mal = 1) {
  const k = 1 - Math.exp(-2 * Math.PI * grenze / rate);
  for (; mal > 0; mal--) for (let i = 0, y = 0; i < x.length; i++) x[i] = y += k * (x[i] - y);
  return x;
}
function hoch(x, rate, grenze, mal = 1) {
  for (; mal > 0; mal--) {
    const unten = tief(Float32Array.from(x), rate, grenze);
    for (let i = 0; i < x.length; i++) x[i] -= unten[i];
  }
  return x;
}
function aussteuern(x, spitze = 1) {
  const hoechste = x.reduce((m, w) => Math.max(m, Math.abs(w)), 1e-6);
  return x.map(w => w / hoechste * spitze);
}

const ahorn = (h = zufall(0.88, 1.14)) => [[205 * h, 24, 0.3], [430 * h, 16, 0.3], [990 * h, 10, 0.45], [1780 * h, 7, 0.6], [2950 * h, 4.5, 0.4], [4400 * h, 2.5, 0.2]];

// Je Klang [Anzahl der Spielarten, Bauplan]
const WERKSTATT = (rate => {
  const leer = sekunden => new Float32Array(Math.ceil(sekunden * rate));

  // Ein Stein setzt erst mit einer Kante auf und legt sich dann flach. Daher der Doppelschlag.
  const klack = () => {
    const x = leer(0.2), toene = ahorn();
    schlag(x, rate, 0, 1, toene, 0.5);
    schlag(x, rate, zufall(0.022, 0.042), zufall(0.22, 0.4), toene, 0.3);
    return aussteuern(x);
  };
  const tupf = () => { // Fingerkuppe auf einem liegenden Stein
    const x = leer(0.12), h = zufall(0.92, 1.1);
    schlag(x, rate, 0, 1, [[240 * h, 20, 0.7], [560 * h, 11, 0.4], [1300 * h, 5, 0.22]], 0.12);
    return aussteuern(x);
  };
  const klopf = () => { // Knöchel auf der Tischplatte
    const x = leer(0.3), h = zufall(0.94, 1.06);
    schlag(x, rate, 0, 1, [[118 * h, 46, 0.7], [225 * h, 30, 0.7], [430 * h, 15, 0.4], [900 * h, 6, 0.2]], 0.1);
    return aussteuern(x);
  };
  const stoffRauschen = sekunden => {
    const x = hoch(tief(rauschen(sekunden * rate), rate, 1900, 2), rate, 260), falten = tief(rauschen(x.length), rate, 14, 2);
    const mass = falten.reduce((m, w) => Math.max(m, Math.abs(w)), 1e-6);
    return aussteuern(x.map((w, i) => w * Math.max(0, 0.25 + falten[i] / mass) * Math.sin(Math.PI * i / x.length)));
  };
  const rascheln = () => stoffRauschen(zufall(0.22, 0.34));
  // Viele kleine Stöße Stein an Stein, vom Stoff gedämpft.
  const rasseln = () => {
    const dauer = 0.42, x = leer(dauer + 0.08);
    for (let i = 0; i < 26; i++) {
      const wann = dauer * (zufall(0, 1) + zufall(0, 1)) / 2, h = zufall(0.8, 1.25);
      schlag(x, rate, wann, zufall(0.1, 1) ** 2, [[640 * h, 7, 0.4], [1650 * h, 5, 0.6], [2700 * h, 3.5, 0.5], [3900 * h, 2, 0.25]], 0.35);
    }
    const stoff = stoffRauschen(dauer);
    tief(x, rate, 3400);
    return aussteuern(aussteuern(x).map((w, i) => w + 0.22 * (stoff[i] ?? 0)));
  };
  const gleiten = () => { // Holz schiebt sich über Pappe
    const x = hoch(tief(rauschen(0.22 * rate), rate, 1500, 2), rate, 420), rau = tief(rauschen(x.length), rate, 70);
    const mass = rau.reduce((m, w) => Math.max(m, Math.abs(w)), 1e-6);
    return aussteuern(x.map((w, i) => w * (0.5 + 0.7 * Math.abs(rau[i] / mass)) * Math.sin(Math.PI * i / x.length) ** 0.7));
  };
  const graphit = () => { // Bleistift: das Papierkorn zerhackt das Kratzen
    const x = hoch(tief(rauschen(1.5 * rate), rate, 3800, 2), rate, 1300, 2), korn = tief(rauschen(x.length), rate, 260);
    const mass = korn.reduce((m, w) => Math.max(m, Math.abs(w)), 1e-6), tisch = tief(rauschen(x.length), rate, 420, 2);
    return aussteuern(x.map((w, i) => w * (0.25 + Math.abs(korn[i] / mass)) + tisch[i] * 0.35));
  };
  const blatt = () => { // ein Blatt rutscht ein Stück
    const x = hoch(tief(rauschen(0.2 * rate), rate, 2600, 2), rate, 700);
    return aussteuern(x.map((w, i) => w * Math.sin(Math.PI * i / x.length) ** 2));
  };

  return {
    klack: [7, klack], tupf: [4, tupf], klopf: [3, klopf], rascheln: [3, rascheln],
    rasseln: [5, rasseln], gleiten: [3, gleiten], graphit: [1, graphit], blatt: [2, blatt]
  };
})(RATE);

const proben = {};
const probenVon = art => proben[art] ??= Array.from({ length: WERKSTATT[art][0] }, WERKSTATT[art][1]);
// Vorab und einzeln, damit der erste Fingertipp nicht hakt.
(function vorarbeiten([art, ...rest]) {
  if (art) setTimeout(() => { probenVon(art); vorarbeiten(rest); }, 60);
})(Object.keys(WERKSTATT));

// Ein Hauch Zimmer. Ohne ihn klingt jeder Schlag wie im Kopfhörer.
function zimmer(k) {
  const laenge = Math.ceil(k.sampleRate * 0.2), antwort = k.createBuffer(2, laenge, k.sampleRate);
  for (const seite of [0, 1]) {
    const x = tief(rauschen(laenge), k.sampleRate, 2600);
    antwort.copyToChannel(x.map((w, i) => w * Math.exp(-i / (0.034 * k.sampleRate)) * (i < 0.004 * k.sampleRate ? 0 : 1)), seite);
  }
  const hall = k.createConvolver(), menge = k.createGain();
  hall.buffer = antwort;
  menge.gain.value = 0.5;
  hall.connect(menge).connect(k.destination);
  return hall;
}

// ---------- Abspielen ----------

const puffer = new WeakMap();

// wann: Sekunden ab jetzt. ort: -1 links bis 1 rechts auf dem Brett. ab, dauer: nur ein Ausschnitt.
function spielen(art, laut, { wann = 0, ort = 0, tempo = zufall(0.95, 1.06), ab = 0, dauer = null } = {}) {
  const k = bereit();
  if (!k || document.hidden || laut < 0.004) return;
  const probe = eines(probenVon(art));
  if (!puffer.has(probe)) {
    const b = k.createBuffer(1, probe.length, RATE);
    b.copyToChannel(probe, 0);
    puffer.set(probe, b);
  }
  const quelle = k.createBufferSource(), staerke = k.createGain(), t = k.currentTime + wann;
  quelle.buffer = puffer.get(probe);
  quelle.playbackRate.value = tempo;
  staerke.gain.value = laut;
  if (dauer !== null) { // weich an- und absetzen, sonst knackt der Schnitt
    staerke.gain.setValueAtTime(0, t);
    staerke.gain.linearRampToValueAtTime(laut, t + Math.min(0.012, dauer / 3));
    staerke.gain.setValueAtTime(laut, t + dauer * 0.7);
    staerke.gain.linearRampToValueAtTime(0, t + dauer);
  }
  let ende = quelle.connect(staerke);
  if (ort && k.createStereoPanner) {
    const seite = k.createStereoPanner();
    seite.pan.value = Math.max(-1, Math.min(1, ort)) * 0.55;
    ende = ende.connect(seite);
  }
  ende.connect(k.destination);
  ende.connect(raum);
  if (dauer === null) quelle.start(t, ab); else quelle.start(t, ab, dauer * tempo + 0.02);
}

export const klack = (laut = 1, mehr) => spielen("klack", 0.34 * laut, mehr);
export const tupfen = (laut = 1, mehr) => spielen("tupf", 0.17 * laut, mehr);
export const klopfen = (laut = 1, mehr) => spielen("klopf", 0.3 * laut, mehr);
export const gleiten = (laut = 1, mehr) => spielen("gleiten", 0.07 * laut, mehr);
export const rascheln = (laut = 1, mehr) => spielen("rascheln", 0.1 * laut, mehr);
export const rasseln = (laut = 1, mehr) => spielen("rasseln", 0.2 * laut, mehr);
export const blatt = (laut = 1, mehr) => spielen("blatt", 0.045 * laut, mehr);
// Ein Strich mit dem Bleistift, so lang, wie er gezogen wird.
export const kratzen = (dauer, laut = 1, mehr) => spielen("graphit", 0.05 * laut, { ab: zufall(0, 0.9), dauer, tempo: zufall(0.85, 1.15), ...mehr });
