// Leise Holz- und Klangstabtöne, direkt im Browser erzeugt. Abschaltbar im Menü auf dem iPad.
// "ambient": folgt dem Stummschalter und unterbricht keine Musik, die nebenbei läuft.

const LEITER = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51]; // C-Dur-Pentatonik
let klang = null, an = true;

export const toeneSchalten = wert => { an = wert; };

// Ton gibt es erst nach dem ersten Fingertipp, vorher sperrt ihn der Browser.
function bereit() {
  if (!an) return null;
  try {
    if (!klang) {
      if (navigator.audioSession) navigator.audioSession.type = "ambient";
      klang = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (klang.state !== "running") klang.resume().catch(() => {});
    return klang.state === "running" ? klang : null;
  } catch { return null; }
}
document.addEventListener("pointerdown", bereit);

function huelle(k, laut, dauer, wann) {
  const h = k.createGain(), t = k.currentTime + wann;
  h.gain.setValueAtTime(0.0001, t);
  h.gain.exponentialRampToValueAtTime(laut, t + 0.004);
  h.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
  h.connect(k.destination);
  return { h, t };
}

function schwingen(frequenz, laut, dauer, wann = 0, art = "sine") {
  const k = bereit();
  if (!k) return;
  const { h, t } = huelle(k, laut, dauer, wann), o = k.createOscillator();
  o.type = art;
  o.frequency.value = frequenz;
  o.connect(h);
  o.start(t);
  o.stop(t + dauer);
}

function rauschen(von, bis, laut, dauer, wann = 0) {
  const k = bereit();
  if (!k) return;
  const { h, t } = huelle(k, laut, dauer, wann);
  const puffer = k.createBuffer(1, Math.ceil(k.sampleRate * dauer), k.sampleRate), werte = puffer.getChannelData(0);
  for (let i = 0; i < werte.length; i++) werte[i] = Math.random() * 2 - 1;
  const quelle = k.createBufferSource(), filter = k.createBiquadFilter();
  quelle.buffer = puffer;
  filter.type = "bandpass";
  filter.Q.value = 1.4;
  filter.frequency.setValueAtTime(von, t);
  filter.frequency.exponentialRampToValueAtTime(bis, t + dauer);
  quelle.connect(filter).connect(h);
  quelle.start(t);
}

const stab = (stufe, laut = 0.07, wann = 0) => {
  const f = LEITER[Math.min(stufe, LEITER.length - 1)];
  schwingen(f, laut, 0.32, wann);
  schwingen(f * 4, laut * 0.18, 0.09, wann);
};

// Holz auf Holz, jedes Mal ein wenig anders.
export function klack(laut = 1) {
  const hoehe = 0.9 + Math.random() * 0.25;
  rauschen(2100 * hoehe, 900 * hoehe, 0.22 * laut, 0.045);
  schwingen(210 * hoehe, 0.16 * laut, 0.07);
}
// Ein leiser Tupfer je Stein, die Tonhöhe steigt mit der Länge des Worts.
export const zaehlen = stufe => { rauschen(1500 + stufe * 170, 900, 0.07, 0.03); schwingen(260 + stufe * 34, 0.05, 0.06); };
// So viele Schläge, wie der Bonus vervielfacht.
export const bonus = {
  d() { [5, 5].forEach((s, i) => stab(s, 0.05, i * 0.12)); },
  t() { [3, 5, 7].forEach((s, i) => stab(s, 0.05, i * 0.09)); },
  D() { [0, 2].forEach((s, i) => { stab(s, 0.07, i * 0.19); stab(s + 2, 0.05, i * 0.19); }); },
  T() { [0, 2, 4].forEach((s, i) => { schwingen(82 + i * 16, 0.22, 0.24, i * 0.17); stab(s, 0.06, i * 0.17); stab(s + 3, 0.05, i * 0.17); }); }
};
export const alleSteine = () => LEITER.forEach((_, i) => stab(i, 0.045, i * 0.05));
export function abheben() { rauschen(500, 5200, 0.04, 0.4); stab(5, 0.04, 0.05); }
export function stempel() { schwingen(120, 0.24, 0.14); rauschen(900, 300, 0.12, 0.06); }
