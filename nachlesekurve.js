// Erste Seite der Nachlese: Eine Bleistiftkurve erzählt die Partie nach. Wer lag wann vorn, und wo wurde es spannend?
// Zu zweit ist es eine Kurve um die Mitte. Ab drei Personen hat jede ihre eigene, sie hängt von der Linie „vorn“ herab.

import { el, punkteText, schief, wessen } from "./hilfen.js";
import { teil, muster, knopf, stein, rede, beiGroesse } from "./nachleseteile.js";
import { vorsprung, vorsprungSatz, hauptwort } from "./verlauf.js";
import { rueckstaende, rennenSatz } from "./rechnen.js";

const ZAHLWORT = ["", "Eine Stelle", "Zwei Stellen", "Drei Stellen", "Vier Stellen", "Fünf Stellen", "Sechs Stellen", "Sieben Stellen", "Acht Stellen"];
const MINDESTENS = 12; // Punkte über die ganze Höhe, sonst sieht ein Kopf-an-Kopf-Rennen aus wie ein Gebirge

// Rückt Höhen so weit auseinander, dass zwischen zweien mindestens abstand liegt, und jede so wenig wie möglich.
// hoehen: von oben nach unten sortiert. Was sich ins Gehege kommt, verteilt sich um die gemeinsame Mitte.
function verteilen(hoehen, abstand, von, bis) {
  const gruppen = [], start = g => Math.max(von, Math.min(bis - (g.length - 1) * abstand, g.reduce((s, y) => s + y, 0) / g.length - (g.length - 1) * abstand / 2));
  for (const y of hoehen) {
    let g = [y];
    while (gruppen.length && start(gruppen.at(-1)) + gruppen.at(-1).length * abstand > start(g)) g = [...gruppen.pop(), ...g];
    gruppen.push(g);
  }
  return gruppen.flatMap(g => g.map((_, i) => start(g) + i * abstand));
}

const wortVon = z => hauptwort(z).toUpperCase();
const rundeVon = nr => (nr >> 1) + 1; // nur zu zweit
const zugText = (z, namen) => `${namen[z.wer]} ${z.art === "gelegt" ? `${wortVon(z)} ${z.punkte}` : { getauscht: "tauscht", gepasst: "passt", abgelehnt: `${wortVon(z)} 0` }[z.art]}`;

// Der Buntstift einer Person, fest nach ihrem Platz. Die sechs Farben sind auch bei Farbschwäche auseinanderzuhalten.
const farbe = wer => `--farbe:var(--person-${wer})`;

export function kurve({ buch, gehe }) {
  const { namen, zuege, abrechnung } = buch, viele = namen.length > 2;
  const rennen = viele && rueckstaende(zuege, abrechnung, buch.raus), werte = viele ? null : vorsprung(zuege, abrechnung);
  const letzter = viele ? rennen.runden.length + 1 : werte.length - 1, runden = letzter - 1;
  const flaeche = el("div", { klasse: "n-diagramm" }), kopf = el("div", { klasse: "n-kopf" });
  const los = knopf("Zeig mal", () => gehe(buch.stellen?.length ? { nr: buch.stellen[0].nr } : { nr: 0, frei: true }), "haupt");
  const glanz = namen.map((_, wer) => zuege.filter(z => z.wer === wer && z.art === "gelegt").reduce((a, z) => !a || z.punkte > a.punkte ? z : a, null)).filter(Boolean);
  const blatt = el("section", { klasse: `n-blatt n-kurve kommt${viele ? " viele" : ""}` }, kopf, flaeche,
    el("div", { klasse: "n-glanz" }, viele ? el("p", {}, "Eure teuersten Züge") : null, ...glanz.map(z => {
      const wort = wortVon(z), buchstaben = [...hauptwort(z)];
      return el("button", { type: "button", "aria-label": `${wessen(namen[z.wer])} teuerster Zug: ${wort}, ${punkteText(z.punkte)}`, onclick: () => gehe({ nr: z.nr, frei: !buch.stellen?.some(s => s.nr === z.nr) }) },
        viele ? el("small", { style: farbe(z.wer) }, el("i", { klasse: "n-farbe" }), el("span", {}, namen[z.wer])) : el("small", {}, `${wessen(namen[z.wer])} teuerster Zug`),
        el("span", { klasse: "n-wort", style: `--anzahl:${buchstaben.length}` }, ...buchstaben.map((b, i) => stein(b, i + z.nr)), el("b", {}, String(z.punkte))));
    })),
    // Links bleibt es leer: Wer schnell zurückblättert, tippt dort sonst einmal zu oft und trifft, was unter der Nachlese liegt.
    el("div", { klasse: "n-unten" }, el("span"), el("span"), los));

  function reden() {
    const fertig = Boolean(buch.stellen), anzahl = buch.stellen?.length ?? 0;
    los.disabled = !fertig && !buch.fehler;
    los.textContent = anzahl || !fertig && !buch.fehler ? "Zeig mal" : "Alle Züge";
    const { haltung, satz } = fertig ? buch.spruch("gruss", anzahl ? "gruss" : "grussOhne", { n: ZAHLWORT[anzahl] })
      : { haltung: "heft", satz: buch.fehler ? "Ich find mein Heft nicht. Eure Züge zeig ich euch trotzdem." : "Moment, ich blättere." };
    kopf.replaceChildren(rede(haltung, "Nachlese mit dem Otterbot", satz, "weit"));
  }

  function zeichnen() {
    const b = flaeche.clientWidth, h = flaeche.clientHeight;
    if (!b || !h) return;
    const gross = b > 640, knapp = h < 260, schrift = gross ? 25 : 20, zeile = schrift + 4, spur = gross && !knapp ? 64 : 54;
    const text = (inhalt, x, y, mehr = {}) => { const t = teil("text", { x, y, ...mehr }); t.textContent = inhalt; return t; };
    const svg = teil("svg", { "aria-hidden": "true" }, muster()), breite = t => { svg.append(t); const w = t.getComputedTextLength(); t.remove(); return w; };
    flaeche.replaceChildren(svg);
    (viele ? rennenZeichnen : zuZweitZeichnen)({ b, h, gross, knapp, schrift, zeile, spur, text, svg, breite });
  }

  function zuZweitZeichnen({ b, h, gross, knapp, schrift, zeile, spur, text, svg, breite }) {

    // Rechts steht der Endstand, wenn der Name kurz genug ist. Sonst kommt er über oder unter den letzten Punkt.
    const ende = werte[letzter], endText = ende ? `${namen[ende > 0 ? 0 : 1]} +${Math.abs(ende)}` : "gleichauf", endBreit = breite(text(endText, 0, 0, { class: "schluss" }));
    const daneben = endBreit < b * .3, links = 6, rechts = daneben ? endBreit + 16 : 12;
    // Oben und unten je eine Zeile für den Namen und eine für die Zahl, so kommen sie sich nie in die Quere.
    // Auf dem Handy quer müssen beide in eine Zeile, der Name weicht dann der Zahl aus.
    const hoch = Math.max(0, ...werte), tief = Math.max(0, ...werte.map(d => -d)), platz = seite => seite ? (knapp ? 1 : 2) * zeile : 14;
    const oben = platz(hoch), unten = h - spur - platz(tief), hub = (unten - oben) / Math.max(MINDESTENS, hoch + tief);
    const mitte = hoch + tief ? oben + (unten - oben) * (hoch / (hoch + tief)) : (oben + unten) / 2;
    const x = i => links + (b - links - rechts) * i / letzter, y = d => mitte - hub * d;
    const punkte = werte.map((d, i) => [x(i), y(d) + (i && i < letzter ? schief(i * 5, 1.2) : 0)]), pfad = punkte.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`).join("");

    svg.append(teil("path", { class: "flaeche", d: `${pfad}L${x(letzter)} ${mitte}L${x(0)} ${mitte}Z` }),
      teil("path", { class: "hilfe", d: `M${links} ${mitte}C${b * .3} ${mitte - 1.5} ${b * .6} ${mitte + 1.5} ${x(letzter) + 6} ${mitte}` }),
      teil("path", { class: "linie", d: pfad }));
    const stellen = buch.stellen ?? [], ort = i => links + (b - links - 8) * (i + .5) / stellen.length;
    for (const [i, s] of stellen.entries()) {
      const [px, py] = punkte[rundeVon(s.nr)];
      svg.append(teil("path", { class: "faden", d: `M${px} ${py + 6}C${px} ${h - spur} ${ort(i)} ${h - spur - 8} ${ort(i)} ${h - spur + 12}` }));
    }
    for (const s of stellen) { const [cx, cy] = punkte[rundeVon(s.nr)]; svg.append(teil("circle", { cx, cy, r: 5 })); }

    // Der größte Vorsprung auf jeder Seite, damit die Höhe etwas bedeutet. Ist es der letzte Punkt, steht die Zahl schon dort.
    const belegt = [];
    for (const [wer, d] of [[0, hoch], [1, -tief]]) {
      if (!d) continue;
      const i = werte.indexOf(d), [px, py] = punkte[i], zahl = Math.abs(d) >= 5 && i !== letzter;
      const tx = Math.max(24, Math.min(b - 24, px)), ty = py + (wer ? schrift + 2 : -9), vorn = text(`${namen[wer]} vorn`, 0, wer ? h - spur - (knapp ? 0 : 6) : schrift), lang = breite(vorn);
      vorn.setAttribute("x", knapp && zahl && tx - 24 < links + 8 + lang ? tx + 28 : links + 2);
      svg.append(vorn);
      const vx = Number(vorn.getAttribute("x")), vy = Number(vorn.getAttribute("y"));
      belegt.push([vx, vy - schrift * .8, vx + lang, vy + 4]);
      if (!zahl) continue;
      svg.append(text(`+${Math.abs(d)}`, tx, ty, { class: "zahl", "text-anchor": "middle" }));
      belegt.push([tx - 24, ty - schrift, tx + 24, ty + 4]);
    }
    const [ex, ey] = punkte[letzter];
    svg.append(daneben ? text(endText, ex + 11, ey + 8, { class: "schluss" }) : text(endText, b - 4, freieZeile(), { class: "schluss", "text-anchor": "end" }));
    svg.append(teil("circle", { class: "da", r: 6, cx: -50, cy: -50 }));

    // Sucht über und unter dem letzten Punkt die nächste Höhe, auf der die Schrift weder Kurve noch Zahlen trifft.
    function freieZeile() {
      const gr = gross ? 34 : 25, von = b - 4 - endBreit;
      const trifft = ty => {
        const a = ty - gr * .8, z = ty + gr * .25;
        if (belegt.some(([l, o, r, u]) => r > von && u > a && o < z)) return true;
        return punkte.some(([px, py], i) => {
          if (!i || px < von) return false;
          const [qx, qy] = punkte[i - 1], start = qx < von ? py + (qy - py) * (px - von) / (px - qx) : qy;
          return Math.max(py, start) > a - 3 && Math.min(py, start) < z + 3;
        });
      };
      const hoehen = [];
      for (let ty = gr * .8; ty < h - spur - 4; ty += 3) hoehen.push(ty);
      hoehen.sort((p, q) => Math.abs(p - gr * .3 - ey) - Math.abs(q - gr * .3 - ey));
      return hoehen.find(ty => !trifft(ty)) ?? (ey > mitte ? ey - 12 : ey + gr);
    }

    const da = svg.querySelector(".da");
    bedienen({
      b, h, links, rechts, stellen, ort, ersterZug: i => 2 * i - 2,
      zeigen(fahne, i) {
        const [cx, cy] = punkte[i];
        da.setAttribute("cx", cx); da.setAttribute("cy", cy);
        fahne.textContent = zuege.slice(2 * i - 2, 2 * i).map(z => zugText(z, namen)).join(", ");
        const halb = fahne.offsetWidth / 2;
        fahne.style.left = `${Math.max(halb, Math.min(b - halb, cx))}px`; fahne.style.top = `${Math.max(34, cy - 16)}px`;
      },
      verstecken() { da.setAttribute("cx", -50); }
    });
  }

  // Jede Person hat ihre Linie. Oben liegt die Spitze, der Abstand nach unten ist der Rückstand in Punkten.
  function rennenZeichnen({ b, h, gross, knapp, schrift, zeile, spur, text, svg, breite }) {
    const reihen = rennen.reihen.filter(r => r.werte.length > 1), tiefste = reihen.reduce((a, r) => Math.min(...r.werte) < Math.min(...a.werte) ? r : a); // wer nie gelegt hat, hat keine Linie
    const tief = -Math.min(...tiefste.werte), tiefBei = tiefste.werte.indexOf(-tief), zahl = tief >= 5 && tiefBei !== letzter;
    const links = 6, oben = schrift + 12, unten = h - spur - (zahl ? zeile : 8), hub = (unten - oben) / Math.max(MINDESTENS, tief);

    // Rechts die Namen. Lange werden kürzer, ganz stehen sie unten bei den Zügen.
    const amEnde = reihen.filter(r => !r.raus).sort((p, q) => q.werte[letzter] - p.werte[letzter]), schilder = amEnde.map(r => {
      const d = r.werte[letzter], mehr = d ? {} : { class: "schluss" }, dazu = d ? ` −${-d}` : "";
      const t = text(passend(namen[r.wer], n => breite(text(n + dazu, 0, 0, mehr)) <= Math.max(118, b * .36)) + dazu, 0, 0, mehr);
      return { r, t, lang: breite(t) };
    });
    const anlauf = gross ? 34 : 22, rechts = Math.max(...schilder.map(s => s.lang)) + anlauf + 4;
    const x = i => links + (b - links - rechts) * i / letzter, y = d => oben - hub * d;
    const punkte = new Map(reihen.map(r => [r.wer, r.werte.map((d, i) => [x(i), y(d) + (i && i < letzter ? schief(i * 5 + r.wer, 1.2) : 0)])]));

    svg.append(teil("path", { class: "hilfe", d: `M${links} ${oben}C${b * .3} ${oben - 1.5} ${b * .6} ${oben + 1.5} ${x(letzter) + 6} ${oben}` }));
    // Erst wer ausgestiegen ist, dann von hinten nach vorn. So bleibt die Linie ganz, die gewonnen hat.
    for (const r of [...reihen.filter(r => r.raus), ...[...amEnde].reverse()]) {
      const d = punkte.get(r.wer).map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`).join("");
      svg.append(teil("path", { class: "rand", d }), teil("path", { class: "linie bunt", style: farbe(r.wer), d }));
    }
    const stellen = buch.stellen ?? [], ort = i => links + (b - links - 8) * (i + .5) / stellen.length, punktVon = s => punkte.get(s.wer)[rennen.runden.findIndex(runde => runde.some(z => z.nr === s.nr)) + 1];
    for (const [i, s] of stellen.entries()) {
      const [px, py] = punktVon(s);
      svg.append(teil("path", { class: "faden", d: `M${px} ${py + 6}C${px} ${h - spur} ${ort(i)} ${h - spur - 8} ${ort(i)} ${h - spur + 12}` }));
    }
    for (const s of stellen) { const [cx, cy] = punktVon(s); svg.append(teil("circle", { class: "bunt", style: farbe(s.wer), cx, cy, r: 5 })); }

    const vorn = text("vorn", links + 2, oben - 9), belegt = [[links, 0, links + 2 + breite(vorn), oben]];
    svg.append(vorn);
    if (zahl) {
      const [px, py] = punkte.get(tiefste.wer)[tiefBei], tx = Math.max(24, px);
      svg.append(text(`−${tief}`, tx, py + schrift + 2, { class: "zahl", "text-anchor": "middle" }));
      belegt.push([tx - 24, py + 4, tx + 24, py + schrift + 6]);
    }
    // Liegen Namen zu dicht, rücken sie auseinander. Ein Strich in der Farbe der Linie führt hin.
    const hoehen = verteilen(schilder.map(s => punkte.get(s.r.wer)[letzter][1]), zeile, oben, h - spur - 8);
    for (const [i, { r, t }] of schilder.entries()) {
      const [ex, ey] = punkte.get(r.wer)[letzter], lx = ex + anlauf, ly = hoehen[i];
      svg.append(teil("path", { class: "weiser bunt", style: farbe(r.wer), d: `M${ex} ${ey}C${ex + anlauf * .5} ${ey} ${lx - anlauf * .5} ${ly} ${lx - 5} ${ly}` }));
      t.setAttribute("x", lx); t.setAttribute("y", ly + schrift * .32);
      svg.append(t);
    }
    // Wo jemand aufgehört hat, endet die Linie mit einem offenen Punkt. Vor dem Namen steht ein Strich in ihrer Farbe.
    const raus = reihen.filter(r => r.raus);
    for (const r of raus) { const [px, py] = punkte.get(r.wer).at(-1); belegt.push([px - 7, py - 7, px + 7, py + 7]); }
    for (const r of raus) {
      const p = punkte.get(r.wer).at(-1), t = text(`${passend(namen[r.wer], n => breite(text(n, 0, 0)) <= b * .3)} hört auf`, 0, 0), lang = breite(t) + 18, [tx, ty] = freierPlatz(p, lang);
      t.setAttribute("x", tx + 18); t.setAttribute("y", ty);
      belegt.push([tx, ty - schrift * .8, tx + lang, ty + 4]);
      svg.append(teil("path", { class: "rand", d: `M${tx + 2} ${ty - schrift * .3}h11` }), teil("path", { class: "linie bunt", style: farbe(r.wer), d: `M${tx + 2} ${ty - schrift * .3}h11` }),
        teil("circle", { class: "bunt offen", style: farbe(r.wer), cx: p[0], cy: p[1], r: 5 }), t);
    }

    // Sucht rund um einen Punkt eine Stelle für die Schrift: möglichst nah, möglichst wenig Linie darunter, nie auf anderer Schrift.
    function freierPlatz([px, py], lang) {
      const orte = [];
      for (const dx of [10, -lang / 2, -lang - 10]) for (let ty = schrift; ty < h - spur - 4; ty += 4) orte.push([Math.max(links, Math.min(b - rechts - lang, px + dx)), ty]);
      const preis = ([tx, ty]) => {
        const l = tx - 4, o = ty - schrift * .8, re = tx + lang + 4, u = ty + 5;
        if (belegt.some(([bl, bo, br, bu]) => br > l && bl < re && bu > o && bo < u)) return Infinity;
        const drunter = [...punkte.values()].flatMap(linie => linie.slice(1).flatMap(([qx, qy], i) => Array.from({ length: 8 }, (_, n) => n / 8).map(a => [linie[i][0] * (1 - a) + qx * a, linie[i][1] * (1 - a) + qy * a])));
        return Math.hypot(tx + lang / 2 - px, (ty - schrift * .3 - py) * 1.6) + 12 * drunter.filter(([qx, qy]) => qx > l && qx < re && qy > o && qy < u).length;
      };
      return orte.map(o => [preis(o), o]).reduce((a, o) => o[0] < a[0] ? o : a)[1];
    }

    const lot = teil("path", { class: "lot" }), da = reihen.map(r => teil("circle", { class: "da bunt", style: farbe(r.wer), r: 6, cx: -50, cy: -50 }));
    svg.append(lot, ...da);
    bedienen({
      b, h, links, rechts, stellen, ort, ersterZug: i => rennen.runden[i - 1][0].nr,
      zeigen(fahne, i) {
        lot.setAttribute("d", `M${x(i)} ${oben}V${h - spur}`);
        reihen.forEach((r, n) => { const [cx, cy] = punkte.get(r.wer)[i] ?? [-50, -50]; da[n].setAttribute("cx", cx); da[n].setAttribute("cy", cy); });
        const stand = z => rennen.reihen[z.wer].werte[i] ?? -Infinity;
        fahne.replaceChildren(...[...rennen.runden[i - 1]].sort((p, q) => stand(q) - stand(p)).flatMap(z => [
          el("i", { klasse: "n-farbe", style: farbe(z.wer) }), el("span", { klasse: "was" }, zugText(z, namen.map(kurzerName))), el("span", { klasse: "stand" }, stand(z) ? `−${-stand(z)}` : "vorn")]));
        const halb = fahne.offsetWidth / 2, daneben = x(i) + 14 + 2 * halb < b ? x(i) + 14 + halb : x(i) - 14 - halb;
        fahne.style.left = `${Math.max(halb, Math.min(b - halb, daneben))}px`; fahne.style.top = `${Math.max(fahne.offsetHeight, (oben + h - spur + fahne.offsetHeight) / 2)}px`;
      },
      verstecken() { lot.setAttribute("d", ""); for (const c of da) c.setAttribute("cx", -50); }
    });
  }

  // Nur das erste Wort, wenn niemand sonst so anfängt
  const kurzerName = name => { const vorn = n => n.split(" ")[0]; return namen.filter(n => vorn(n) === vorn(name)).length === 1 ? vorn(name) : name; };
  // Der ganze Name, sonst der kurze, sonst abgeschnitten
  function passend(name, passt) {
    if (passt(name)) return name;
    const kurz = kurzerName(name), zeichen = [...kurz];
    if (passt(kurz)) return kurz;
    while (zeichen.length > 2 && !passt(`${zeichen.join("").trim()}…`)) zeichen.pop();
    return `${zeichen.join("").trim()}…`;
  }

  // Die Knöpfe für die Stellen, dazu mit der Maus oder dem Finger entlang: Was war in dieser Runde? Antippen öffnet ihren ersten Zug.
  // zeigen(fahne, runde) füllt die Fahne und stellt sie hin, verstecken() räumt den Rest weg.
  function bedienen({ b, h, links, rechts, stellen, ort, ersterZug, zeigen, verstecken }) {
    const fahne = el("div", { klasse: "n-fahne", hidden: true }), eng = (b - links - 8) / stellen.length;
    flaeche.append(...stellen.map((s, i) => el("button", {
      type: "button", klasse: "n-marke", "aria-label": `Stelle ${i + 1}: Zug ${s.nr + 1} von ${namen[s.wer]}`, style: `left:${ort(i)}px;top:${h - 24}px;--nr:${i};--eng:${eng}px`, onclick: () => gehe({ nr: s.nr })
    }, el("span", { klasse: "stein", style: `--m:${i * 5 + 2}` }, el("b", {}, String(i + 1))))), fahne);

    const rundeBei = e => Math.max(1, Math.min(runden, Math.round((e.clientX - flaeche.getBoundingClientRect().left - links) / (b - links - rechts) * letzter)));
    flaeche.onpointermove = e => {
      if (fahne.hidden = Boolean(e.target.closest(".n-marke"))) return;
      zeigen(fahne, rundeBei(e));
    };
    flaeche.onpointerleave = () => { fahne.hidden = true; verstecken(); };
    flaeche.onclick = e => {
      if (e.target.closest("button")) return;
      const nr = ersterZug(rundeBei(e));
      gehe({ nr, frei: !stellen.some(s => s.nr === nr) });
    };
  }

  flaeche.setAttribute("role", "group");
  flaeche.setAttribute("aria-label", viele ? `${rennenSatz(namen, rennen)} Endstand: ${namen.map((n, i) => `${n} ${buch.ende[i]}`).join(", ")}.` : vorsprungSatz(namen, werte));
  reden();
  let aufhoeren = null, gezeichnet = false;
  return {
    blatt,
    eingehaengt() { zeichnen(); aufhoeren = beiGroesse(flaeche, zeichnen); gezeichnet = Boolean(buch.stellen); document.fonts?.ready.then(() => { if (blatt.isConnected) zeichnen(); }); },
    neues() { if (!gezeichnet && (buch.stellen || buch.fehler)) { gezeichnet = true; reden(); zeichnen(); } },
    abbauen() { aufhoeren?.(); }
  };
}
