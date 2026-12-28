// Steine aus Holz auf einer Unterlage, von oben gesehen. Reine Rechnung, ohne Bild und Ton.
//
// Entscheidend ist die Reibung: Ein Stein liegt fest, bis etwas stärker an ihm zieht, als er haftet. Dann rutscht er
// ruckartig los, wird unterwegs gebremst und bleibt hart stehen. Er kriecht und schwebt nie. Jeder haftet verschieden gut.
// Weit kommt er nicht: Entweder liegt ein anderer Stein im Weg oder die Kante seines Felds.
//
// Längen in Feldern, Winkel in Grad, Zeit in Sekunden. Kräfte als Vielfaches der Erdanziehung.

const SCHWERE = 60;        // Felder/s². Ein Zehntel der echten: Sonst wäre alles nach einem einzigen Bild vorbei.
const GLEITEN = 0.7;       // rutschend hält ein Stein weniger fest als liegend
const DREHBREMSE = 900;    // Grad/s²
const FEDERN = 0.25;       // Holz auf Holz prallt kaum ab
const HOERBAR = 0.22;      // Felder/s. Sanftere Berührungen machen kein Geräusch
const SCHRITT = 1 / 240, SCHRAEG = 4;

const grenze = (n, weit) => Math.max(-weit, Math.min(weit, n));
const streuung = weit => (Math.random() * 2 - 1) * weit;

export const neuerStein = (haftung, lage = {}) => ({ x: 0, y: 0, grad: 0, vx: 0, vy: 0, vg: 0, haftung, ...lage });

// steine: Map Name → Stein. nachbarn(name): [Name, Achse] rechts daneben ("x") und darunter ("y").
// weit: so viel Luft hat ein Stein im Feld zu jeder Seite. kante: seine Länge in Feldern.
export function steinwelt({ steine, nachbarn, weit, kante }) {
  let kraft = { x: 0, y: 0, z: 1 }, still = Infinity, ruhekraft = kraft, rest = 0;
  const platz = s => kante / 2 * (1 + Math.abs(Math.sin(s.grad * Math.PI / 180)));

  // Steine können nicht ineinander liegen. Wo es eng wird, weichen beide aus und geben sich ihren Schwung weiter.
  function trennen(melden) {
    for (const [name, a] of steine) for (const [anderer, achse] of nachbarn(name)) {
      const b = steine.get(anderer);
      if (!b) continue;
      const enge = platz(a) + platz(b) - (1 + b[achse] - a[achse]);
      if (enge <= 0) continue;
      a[achse] = grenze(a[achse] - enge / 2, weit);
      b[achse] = grenze(b[achse] + enge / 2, weit);
      a.grad *= 0.97;
      b.grad *= 0.97;
      const v = `v${achse}`, prall = a[v] - b[v], mitte = (a[v] + b[v]) / 2;
      if (prall <= 0) continue;
      a[v] = mitte - prall * FEDERN / 2;
      b[v] = mitte + prall * FEDERN / 2;
      if (prall > HOERBAR) melden(name, prall);
    }
  }

  function bewegen(name, s, melden) {
    let fx = kraft.x, fy = kraft.y;
    // Wer schon an der Kante lehnt, wird von ihr gehalten.
    if (Math.abs(s.x) >= weit && fx * s.x > 0) fx = 0;
    if (Math.abs(s.y) >= weit && fy * s.y > 0) fy = 0;
    const halt = s.haftung * Math.max(0.1, Math.abs(kraft.z)), liegt = !s.vx && !s.vy;
    if (!liegt || Math.hypot(fx, fy) > halt) {
      if (liegt) s.vg += streuung(22); // er löst sich nie überall zugleich
      s.vx += fx * SCHWERE * SCHRITT;
      s.vy += fy * SCHWERE * SCHRITT;
      const tempo = Math.hypot(s.vx, s.vy), bremse = halt * GLEITEN * SCHWERE * SCHRITT, bleibt = tempo > bremse ? 1 - bremse / tempo : 0;
      s.vx *= bleibt;
      s.vy *= bleibt;
      s.x += s.vx * SCHRITT;
      s.y += s.vy * SCHRITT;
      for (const [achse, v] of [["x", "vx"], ["y", "vy"]]) {
        if (Math.abs(s[achse]) < weit) continue;
        const prall = Math.abs(s[v]);
        s[achse] = grenze(s[achse], weit);
        s[v] = prall > HOERBAR ? -s[v] * FEDERN : 0;
        if (prall > HOERBAR) { melden(name, prall); s.grad *= 0.6; s.vg = 0; } // legt sich an der Kante gerade
      }
    }
    if (s.vg) {
      s.grad = grenze(s.grad + s.vg * SCHRITT, SCHRAEG);
      s.vg = Math.abs(s.vg) > DREHBREMSE * SCHRITT ? s.vg - Math.sign(s.vg) * DREHBREMSE * SCHRITT : 0;
    }
  }

  return {
    // Neue Kraft. Liefert true, wenn sich dadurch etwas rühren könnte. Alles andere kostet so gut wie nichts.
    ziehen(k) {
      kraft = k;
      if (still < 0.05) return true;
      const zug = Math.hypot(k.x, k.y), haelt = Math.max(0.1, Math.abs(k.z));
      if (Math.hypot(k.x - ruhekraft.x, k.y - ruhekraft.y) < 0.06) return false;
      for (const s of steine.values()) if (zug > s.haftung * haelt) { still = 0; return true; }
      return false;
    },
    // Ein Schubs von außen, in Feldern/s und Grad/s.
    schubsen(name, vx, vy, vg = 0) {
      const s = steine.get(name);
      if (!s) return;
      s.vx += vx;
      s.vy += vy;
      s.vg += vg;
      still = 0;
    },
    // Rechnet dt Sekunden weiter. stoesse: Name → Wucht. ruht: Es hat sich länger nichts gerührt, bis zum nächsten Anlass ist Pause.
    weiter(dt) {
      const stoesse = new Map(), melden = (name, wucht) => stoesse.set(name, Math.max(wucht, stoesse.get(name) ?? 0));
      const vorher = [...steine.values()].map(s => [s, s.x, s.y, s.grad]);
      for (rest = Math.min(0.05, rest + dt); rest >= SCHRITT; rest -= SCHRITT) {
        for (const [name, s] of steine) bewegen(name, s, melden);
        trennen(melden);
      }
      const geruehrt = vorher.some(([s, x, y, grad]) => Math.abs(s.x - x) + Math.abs(s.y - y) > 0.0004 || Math.abs(s.grad - grad) > 0.02);
      still = geruehrt ? 0 : still + dt;
      const ruht = still >= 0.05;
      if (ruht) { ruhekraft = kraft; rest = 0; for (const s of steine.values()) s.vx = s.vy = s.vg = 0; }
      return { stoesse, ruht };
    },
    entzerren() { for (let i = 0; i < 4; i++) trennen(() => {}); }
  };
}

// Lässt eine Welt laufen, solange sich darin etwas rührt, und keinen Augenblick länger.
export function antrieb(welt, zeigen) {
  let bild = 0, zuletzt = 0;
  const lauf = jetzt => {
    const { stoesse, ruht } = welt.weiter(Math.max(0, jetzt - zuletzt) / 1000);
    zuletzt = jetzt;
    bild = ruht ? 0 : requestAnimationFrame(lauf);
    zeigen(stoesse, ruht);
  };
  return () => {
    if (bild) return;
    zuletzt = performance.now();
    bild = requestAnimationFrame(lauf);
  };
}
