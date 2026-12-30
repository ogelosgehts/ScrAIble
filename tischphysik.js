// Steine, die frei auf dem Tisch liegen, von oben gesehen: Sie stoßen mit ihren Ecken an, drehen sich und bleiben liegen.
// Reine Rechnung, ohne Bild und Ton. Anders als in physik.js hat hier kein Stein ein eigenes Feld.
//
// Längen in Steinbreiten, Winkel im Bogenmaß im Uhrzeigersinn, Zeit in Sekunden. Jeder Stein wiegt 1.

const REIBUNG = 24;        // Steinbreiten/s². So stark bremst der Tisch
const DREHBREMSE = 42;     // 1/s²
const FEDERN = 0.34;       // Holz auf Holz prallt kaum ab
const STREIFEN = 0.3;      // Reibung zwischen zwei Steinen. Deshalb drehen sie sich, wenn man sie schräg trifft
const HOERBAR = 1.2;       // sanftere Berührungen macht niemand zum Geräusch
const FOLGEN = 45;         // 1/s. So eng folgt ein Stein dem Finger
const ZUGKRAFT = 1500;     // mehr zieht kein Finger, sonst drückte er Steine durch die Wand
const TEMPO = 55;          // schneller wird nichts, sonst spränge ein Stein über den anderen
const DREHTEMPO = 30;
const SPIEL = 0.004;       // so weit dürfen sich zwei Steine überlappen, ohne dass etwas geschieht
const SCHRITT = 1 / 240, RUNDEN = 10;

export const KANTE = 0.98; // etwas weniger als ganz, die Ecken sind rund
const deckeln = (n, weit) => Math.max(-weit, Math.min(weit, n));

export const freierStein = (x, y, w = 0) => ({ x, y, w, vx: 0, vy: 0, vw: 0, hx: KANTE / 2, hy: KANTE / 2, im: 1, ii: 6 / KANTE ** 2 });
// Etwas, das sich nicht schieben lässt. breit, hoch: ganze Maße
export const festes = (x, y, breit, hoch, w = 0) => ({ x, y, w, vx: 0, vy: 0, vw: 0, hx: breit / 2, hy: hoch / 2, im: 0, ii: 0 });

// Die zwei Achsen eines Kastens: Richtung, halbe Länge darin und halbe Länge quer dazu
function achsen({ w, hx, hy }) {
  const c = Math.cos(w), s = Math.sin(w);
  return [[c, s, hx, hy], [-s, c, hy, hx]];
}

// Berühren sich zwei Kästen? Dann { nx, ny, punkte: [{ x, y, tiefe }] }, n zeigt von a nach b. Sonst null.
export function beruehrung(a, b) {
  if (Math.hypot(a.hx, a.hy) + Math.hypot(b.hx, b.hy) < Math.hypot(b.x - a.x, b.y - a.y)) return null;
  // Gesucht ist die Achse, auf der sie sich am wenigsten überlappen. Liegt auf einer davon Luft dazwischen, berühren sie sich nicht.
  let enge = null;
  for (const [von, zu] of [[a, b], [b, a]]) for (const [nx, ny, halb, quer] of achsen(von)) {
    const weg = (zu.x - von.x) * nx + (zu.y - von.y) * ny;
    const tiefe = halb + achsen(zu).reduce((summe, [mx, my, h]) => summe + Math.abs(nx * mx + ny * my) * h, 0) - Math.abs(weg);
    if (tiefe <= 0) return null;
    const v = weg < 0 ? -1 : 1;
    if (!enge || tiefe < enge.tiefe - 1e-4) enge = { tiefe, von, zu, nx: nx * v, ny: ny * v, halb, quer };
  }
  // Die Kante gegenüber, zurechtgeschnitten auf die Breite der eigenen. Ihre Enden sind die Berührpunkte.
  const { von, zu, nx, ny, halb, quer } = enge;
  const [mx, my, h, laenge] = achsen(zu).flatMap(([x, y, h, q]) => [[x, y, h, q], [-x, -y, h, q]]).reduce((x, y) => y[0] * nx + y[1] * ny < x[0] * nx + x[1] * ny ? y : x);
  const enden = [-laenge, laenge].map(l => [zu.x + mx * h - my * l, zu.y + my * h + mx * l]);
  const daneben = ([x, y]) => (x - von.x) * -ny + (y - von.y) * nx;
  const [s0, s1] = enden.map(daneben), bei = s => s1 === s0 ? 0 : (deckeln(s, quer) - s0) / (s1 - s0);
  const punkte = [s0, s1].map(bei).map(t => {
    const x = enden[0][0] + (enden[1][0] - enden[0][0]) * t, y = enden[0][1] + (enden[1][1] - enden[0][1]) * t;
    return { x, y, tiefe: halb - (x - von.x) * nx - (y - von.y) * ny };
  }).filter(p => p.tiefe > 0);
  const v = von === a ? 1 : -1;
  return punkte.length ? { nx: nx * v, ny: ny * v, punkte } : null;
}

// Ein Stoß (px, py) am Punkt, der um (rx, ry) neben der Mitte liegt
function stossen(k, px, py, rx, ry) {
  k.vx += px * k.im;
  k.vy += py * k.im;
  k.vw += (rx * py - ry * px) * k.ii;
}
const traegheit = (k, rx, ry, nx, ny) => k.im + (rx * ny - ry * nx) ** 2 * k.ii;

// steine: Map Name → freierStein(). hindernisse(): Map Name → festes(). Beide dürfen sich ändern, während alles ruht.
export function tischwelt(steine, hindernisse) {
  const griffe = new Map(); // wer gerade zieht → { stein, lx, ly: wo er ihn gefasst hat, x, y: wo er ihn haben will }
  let still = Infinity, rest = 0, fest = new Map();

  function ziehen(g) {
    const { stein: k, lx, ly, x, y } = g, c = Math.cos(k.w), s = Math.sin(k.w), rx = c * lx - s * ly, ry = s * lx + c * ly;
    let wx = (x - k.x - rx) * FOLGEN, wy = (y - k.y - ry) * FOLGEN;
    const zuSchnell = Math.max(1, Math.hypot(wx, wy) / TEMPO);
    wx = wx / zuSchnell - (k.vx - k.vw * ry);
    wy = wy / zuSchnell - (k.vy + k.vw * rx);
    // Welcher Stoß gibt genau diesem Punkt das gewünschte Tempo?
    const a = k.im + ry * ry * k.ii, b = -rx * ry * k.ii, d = k.im + rx * rx * k.ii, det = a * d - b * b;
    const px = g.px + (d * wx - b * wy) / det, py = g.py + (a * wy - b * wx) / det, zuStark = Math.max(1, Math.hypot(px, py) / (ZUGKRAFT * SCHRITT));
    stossen(k, px / zuStark - g.px, py / zuStark - g.py, rx, ry);
    g.px = px / zuStark;
    g.py = py / zuStark;
  }

  function schritt(melden) {
    for (const k of steine.values()) {
      const v = Math.hypot(k.vx, k.vy), bleibt = Math.min(TEMPO, Math.max(0, v - REIBUNG * SCHRITT)) / (v || 1);
      k.vx *= bleibt;
      k.vy *= bleibt;
      k.vw = deckeln(Math.sign(k.vw) * Math.max(0, Math.abs(k.vw) - DREHBREMSE * SCHRITT), DREHTEMPO);
    }
    const alle = [...steine], kontakte = [];
    alle.forEach(([name, a], i) => {
      for (const [anderer, b] of [...alle.slice(i + 1), ...fest]) {
        const k = beruehrung(a, b);
        if (!k) continue;
        let wucht = 0;
        for (const p of k.punkte) {
          Object.assign(p, { a, b, nx: k.nx, ny: k.ny, ax: p.x - a.x, ay: p.y - a.y, bx: p.x - b.x, by: p.y - b.y, n: 0, t: 0 });
          const prall = -tempo(p, p.nx, p.ny);
          p.zurueck = prall > HOERBAR ? prall * FEDERN : 0;
          wucht = Math.max(wucht, prall);
          kontakte.push(p);
        }
        if (wucht > HOERBAR) { melden(name, wucht); melden(anderer, wucht); }
      }
    });
    for (const g of griffe.values()) g.px = g.py = 0;
    for (let i = 0; i < RUNDEN; i++) {
      for (const g of griffe.values()) ziehen(g);
      for (const p of kontakte) abprallen(p);
    }
    for (const k of steine.values()) {
      k.x += k.vx * SCHRITT;
      k.y += k.vy * SCHRITT;
      k.w += k.vw * SCHRITT;
    }
    // Wo es trotzdem noch eng ist, rücken beide ein Stück auseinander.
    for (const { a, b, nx, ny, tiefe } of kontakte) {
      const weg = Math.max(0, tiefe - SPIEL) * 0.3 / (a.im + b.im);
      a.x -= nx * weg * a.im; a.y -= ny * weg * a.im;
      b.x += nx * weg * b.im; b.y += ny * weg * b.im;
    }
  }

  // Wie schnell entfernt sich b am Berührpunkt von a, gemessen in Richtung (x, y)?
  const tempo = ({ a, b, ax, ay, bx, by }, x, y) => (b.vx - b.vw * by - a.vx + a.vw * ay) * x + (b.vy + b.vw * bx - a.vy - a.vw * ax) * y;

  function abprallen(p) {
    const { a, b, ax, ay, bx, by, nx, ny } = p;
    const druecken = (x, y, menge) => { stossen(a, -x * menge, -y * menge, ax, ay); stossen(b, x * menge, y * menge, bx, by); };
    const masse = (x, y) => traegheit(a, ax, ay, x, y) + traegheit(b, bx, by, x, y);
    const n = Math.max(0, p.n + (p.zurueck - tempo(p, nx, ny)) / masse(nx, ny));
    druecken(nx, ny, n - p.n);
    p.n = n;
    const t = deckeln(p.t - tempo(p, -ny, nx) / masse(-ny, nx), STREIFEN * p.n);
    druecken(-ny, nx, t - p.t);
    p.t = t;
  }

  return {
    // Ein Finger fasst einen Stein am Punkt (x, y) an. Bis zum Loslassen folgt ihm genau dieser Punkt.
    anfassen(finger, name, x, y) {
      const k = steine.get(name), c = Math.cos(k.w), s = Math.sin(k.w), dx = x - k.x, dy = y - k.y;
      griffe.set(finger, { stein: k, lx: c * dx + s * dy, ly: c * dy - s * dx, x, y, px: 0, py: 0 });
      still = 0;
    },
    mitnehmen(finger, x, y) { Object.assign(griffe.get(finger) ?? {}, { x, y }); },
    // Der Stein behält sein Tempo und schlittert weiter.
    loslassen(finger) { griffe.delete(finger); },
    schubsen(name, vx, vy, vw = 0) {
      const k = steine.get(name);
      k.vx += vx;
      k.vy += vy;
      k.vw += vw;
      still = 0;
    },
    // Rechnet dt Sekunden weiter, wie in physik.js: stoesse: Name → Wucht. ruht: Bis zum nächsten Anlass ist Pause.
    weiter(dt) {
      const stoesse = new Map(), melden = (name, wucht) => stoesse.set(name, Math.max(wucht, stoesse.get(name) ?? 0));
      fest = hindernisse();
      for (rest = Math.min(0.05, rest + dt); rest >= SCHRITT; rest -= SCHRITT) schritt(melden);
      const ruehrt = griffe.size || [...steine.values()].some(k => k.vx || k.vy || k.vw);
      still = ruehrt ? 0 : still + dt;
      return { stoesse, ruht: still >= 0.1 };
    }
  };
}
