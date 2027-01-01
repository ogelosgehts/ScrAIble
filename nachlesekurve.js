// Erste Seite der Nachlese: Wer hatte wann wie viele Punkte, und wo wurde es spannend?
// Jede Person hat eine Linie in ihrer Farbe, die mit ihren Punkten steigt. Wer oben ist, liegt vorn.

import { el, punkteText, wessen } from "./hilfen.js";
import { teil, muster, knopf, stein, rede, beiGroesse } from "./nachleseteile.js";
import { vorsprung, vorsprungSatz, hauptwort } from "./verlauf.js";
import { IN_DER_KURVE } from "./rundenlese.js";
import { punktestaende, rueckstaende, rennenSatz } from "./rechnen.js";

const ZAHLWORT = ["", "Eine Stelle", "Zwei Stellen", "Drei Stellen", "Vier Stellen", "Fünf Stellen", "Sechs Stellen", "Sieben Stellen", "Acht Stellen"];
const MINDESTENS = 20; // Punkte über die ganze Höhe, auch wenn kaum jemand gelegt hat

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
const mitVorzeichen = n => n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "±0";
const zugText = (z, namen) => `${namen[z.wer]} ${z.art === "gelegt" ? `${wortVon(z)} ${z.punkte}` : { nichts: "–", getauscht: "tauscht", gepasst: "passt", abgelehnt: `${wortVon(z)} 0` }[z.art]}`;

// Der Buntstift einer Person, fest nach ihrem Platz. Die sechs Farben sind auch bei Farbschwäche auseinanderzuhalten.
const farbe = wer => `--farbe:var(--person-${wer})`;

export function kurve({ buch, gehe }) {
  // „Alle gleichzeitig“: höchstens sechs Linien, und am Ende wird nichts mehr abgerechnet.
  const gleichzeitig = Boolean(buch.einzeln), zuege = buch.einzeln ?? buch.zuege, namen = gleichzeitig ? buch.namen.slice(0, IN_DER_KURVE) : buch.namen, abrechnung = buch.abrechnung.slice(0, namen.length), viele = namen.length > 2;
  const verlauf = punktestaende(zuege, abrechnung, buch.raus), runden = verlauf.runden.length, letzter = runden + !gleichzeitig;
  if (gleichzeitig) for (const r of verlauf.reihen) r.werte = r.werte.slice(0, letzter + 1);
  const satz = viele ? rennenSatz(namen, rueckstaende(zuege, abrechnung, buch.raus)) : vorsprungSatz(namen, vorsprung(zuege, abrechnung));
  const flaeche = el("div", { klasse: "n-diagramm" }), kopf = el("div", { klasse: "n-kopf" });
  const los = knopf("Zeig mal", () => gehe(buch.stellen?.length ? { nr: buch.stellen[0].nr } : { nr: 0, frei: true }), "haupt");
  const glanz = namen.map((_, wer) => zuege.filter(z => z.wer === wer && z.art === "gelegt").reduce((a, z) => !a || z.punkte > a.punkte ? z : a, null)).filter(Boolean);
  const blatt = el("section", { klasse: `n-blatt n-kurve kommt${viele ? " viele" : ""}` }, kopf, el("div", { klasse: "n-verlauf" }, el("p", {}, satz), flaeche),
    el("div", { klasse: "n-glanz" }, viele ? el("p", {}, "Eure teuersten Züge") : null, ...glanz.map(z => {
      const wort = wortVon(z), buchstaben = [...hauptwort(z)];
      return el("button", { type: "button", "aria-label": `${wessen(namen[z.wer])} teuerster Zug: ${wort}, ${punkteText(z.punkte)}`, onclick: () => gehe({ nr: z.nr, frei: !buch.stellen?.some(s => s.nr === z.nr) }) },
        el("small", { style: farbe(z.wer) }, el("i", { klasse: "n-farbe" }), el("span", {}, viele ? namen[z.wer] : `${wessen(namen[z.wer])} teuerster Zug`)),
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

  // Jede Person hat ihre Linie. Nach rechts die Runden, nach oben die Punkte, am Ende steht, was auf dem Zettel steht.
  function zeichnen() {
    const b = flaeche.clientWidth, h = flaeche.clientHeight;
    if (!b || !h) return;
    const gross = b > 640, schrift = gross ? 25 : 20, zeile = schrift + 4, klein = gross ? 16 : 13, steinMass = gross ? 32 : 24;
    const text = (inhalt, x, y, mehr = {}) => { const t = teil("text", { x, y, ...mehr }); t.textContent = inhalt; return t; };
    const svg = teil("svg", { "aria-hidden": "true" }, muster()), breite = t => { svg.append(t); const w = t.getComputedTextLength(); t.remove(); return w; };
    flaeche.replaceChildren(svg);

    const reihen = verlauf.reihen.filter(r => r.werte.length > 1), alle = reihen.flatMap(r => r.werte); // wer nie gelegt hat, hat keine Linie
    const hoch = Math.max(MINDESTENS, ...alle), tief = Math.min(0, ...alle);
    const schritt = [10, 20, 50, 100, 200, 500].find(s => hoch / s <= (h < 200 ? 2.5 : 4.5)) ?? 1000;
    const marken = Array.from({ length: Math.floor(hoch / schritt) + 1 }, (_, i) => i * schritt);

    // Rechts die Namen mit dem Endstand, wo Platz ist untereinander. Lange werden kürzer, ganz stehen sie unten bei den Zügen.
    const amEnde = reihen.filter(r => !r.raus).sort((p, q) => q.werte[letzter] - p.werte[letzter]), sieg = amEnde[0].werte[letzter], hochkant = amEnde.length * zeile * 1.8 <= h - 60, schilder = amEnde.map(r => {
      const mehr = r.werte[letzter] === sieg ? { class: "schluss" } : {}, zahl = String(r.werte[letzter]).replace("-", "−"), dazu = hochkant ? "" : ` ${zahl}`, platz = hochkant ? Math.max(66, b * .2) : Math.max(112, b * .34);
      const name = text(passend(namen[r.wer], n => breite(text(n + dazu, 0, 0, hochkant ? {} : mehr)) <= platz) + dazu, 0, 0, hochkant ? {} : mehr), texte = hochkant ? [name, text(zahl, 0, 0, mehr)] : [name];
      return { r, texte, lang: Math.max(...texte.map(breite)) };
    });
    const anlauf = gross ? 30 : 18, links = Math.max(...marken.map(m => breite(text(String(m), 0, 0, { class: "achse" })))) + 9, rechts = Math.max(...schilder.map(s => s.lang)) + anlauf + 2;
    const oben = Math.max(schrift * .7, klein + 8), unten = h - klein - 10, hub = (unten - oben) / (hoch - tief);
    const x = i => links + (b - links - rechts) * i / letzter, y = p => unten - hub * (p - tief);
    const punkte = new Map(reihen.map(r => [r.wer, r.werte.map((p, i) => [x(i), y(p)])])), pfad = orte => orte.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`).join("");

    for (const m of marken) svg.append(teil("path", { class: m ? "hilfe" : "hilfe null", d: `M${links} ${y(m)}H${x(letzter)}` }), text(String(m), links - 6, y(m) + klein * .35, { class: "achse", "text-anchor": "end" }));
    svg.append(text("Punkte", 0, klein - 2, { class: "achse" }));
    // Unten die Runden. Was „Runde 1“ oder „Ende“ zu nahe kommt, fällt weg.
    const unter = (inhalt, i, anker) => svg.append(text(inhalt, x(i), h - 3, { class: "achse", "text-anchor": anker }));
    const erste = breite(text("Runde 1", 0, 0, { class: "achse" })), takt = [2, 5, 10, 20].find(n => x(n) - x(0) >= (gross ? 60 : 40)) ?? 50;
    unter("Runde 1", 1, "middle"); if (letzter > 1) unter("Ende", letzter, "middle");
    for (let i = takt; i <= runden; i += takt) if (x(i) - x(1) > erste / 2 + 16 && x(letzter) - x(i) > klein * 2.4) unter(String(i), i, "middle");

    if (!viele) for (const [wer, ecken] of vorsprungFlaechen(punkte.get(0), punkte.get(1))) svg.append(teil("path", { class: "flaeche", style: farbe(wer), d: `${pfad(ecken)}Z` }));
    // Erst wer ausgestiegen ist, dann von hinten nach vorn. So bleibt die Linie ganz, die gewonnen hat.
    for (const r of [...reihen.filter(r => r.raus), ...[...amEnde].reverse()]) {
      const d = pfad(punkte.get(r.wer));
      svg.append(teil("path", { class: "rand", d }), teil("path", { class: "linie bunt", style: farbe(r.wer), d }));
    }

    // Liegen Namen zu dicht, rücken sie auseinander. Ein Strich in der Farbe der Linie führt hin.
    const hoehen = verteilen(schilder.map(s => punkte.get(s.r.wer)[letzter][1]), zeile * (hochkant ? 1.8 : 1), schrift * (hochkant ? .9 : .6), unten - schrift * (hochkant ? .7 : .3));
    for (const [i, { r, texte }] of schilder.entries()) {
      const [ex, ey] = punkte.get(r.wer)[letzter], lx = ex + anlauf, ly = hoehen[i];
      svg.append(teil("path", { class: "weiser bunt", style: farbe(r.wer), d: `M${ex} ${ey}C${ex + anlauf * .5} ${ey} ${lx - anlauf * .5} ${ly} ${lx - 4} ${ly}` }), teil("circle", { class: "bunt", style: farbe(r.wer), cx: ex, cy: ey, r: 5 }));
      for (const [n, t] of texte.entries()) { t.setAttribute("x", lx); t.setAttribute("y", ly + schrift * (hochkant ? n ? .95 : -.1 : .32)); svg.append(t); }
    }

    // Sucht rund um einen Punkt freien Platz für etwas: möglichst nah, möglichst wenig Linie darunter, nie auf etwas anderem.
    const belegt = [[0, 0, breite(text("Punkte", 0, 0, { class: "achse" })) + 4, klein + 2]];
    const proben = [...punkte.values()].flatMap(linie => linie.slice(1).flatMap(([qx, qy], i) => Array.from({ length: 8 }, (_, n) => n / 8).map(a => [linie[i][0] * (1 - a) + qx * a, linie[i][1] * (1 - a) + qy * a])));
    function freierPlatz([px, py], lang, dick, zurNot = true) {
      let beste = null, preis = Infinity;
      for (let l = links; l <= x(letzter) - lang; l += 4) for (let o = 0; o <= unten - dick; o += 4) {
        const re = l + lang, u = o + dick, weit = Math.hypot(Math.max(l - px, px - re, 0), Math.max(o - py, py - u, 0)) + Math.hypot(l + lang / 2 - px, o + dick / 2 - py) * .5;
        if (weit >= preis || belegt.some(([bl, bo, br, bu]) => br > l && bl < re && bu > o && bo < u)) continue;
        const p = weit + 14 * proben.filter(([qx, qy]) => qx > l - 3 && qx < re + 3 && qy > o - 3 && qy < u + 3).length;
        if (p < preis) { preis = p; beste = [l, o]; }
      }
      if (!beste && !zurNot) return null;
      beste ??= [Math.max(links, Math.min(x(letzter) - lang, px - lang / 2)), Math.max(0, Math.min(unten - dick, py - dick - 6))];
      belegt.push([beste[0], beste[1], beste[0] + lang, beste[1] + dick]);
      return beste;
    }

    // Die Stellen, die der Otter zeigt: ein Stein mit Nummer gleich neben dem Punkt, um den es geht.
    const stellen = (buch.stellen ?? []).map(s => ({ ...s, punkt: punkte.get(s.wer)[verlauf.runden.findIndex(runde => runde.some(z => z.nr === s.nr)) + 1] }));
    for (const s of stellen) belegt.push([s.punkt[0] - 5, s.punkt[1] - 5, s.punkt[0] + 5, s.punkt[1] + 5]);
    for (const s of stellen) {
      const [l, o] = freierPlatz(s.punkt, steinMass + 4, steinMass + 4), halb = steinMass / 2 + 2;
      s.ort = [l + halb, o + halb];
      svg.append(teil("path", { class: "faden", d: `M${s.punkt}L${s.ort}` }));
    }
    for (const s of stellen) svg.append(teil("circle", { class: "bunt", style: farbe(s.wer), cx: s.punkt[0], cy: s.punkt[1], r: 5 }));

    // Wo jemand aufgehört hat, endet die Linie mit einem offenen Punkt. Vor dem Namen steht ein Strich in ihrer Farbe.
    for (const r of reihen.filter(r => r.raus)) {
      const p = punkte.get(r.wer).at(-1), t = text(`${passend(namen[r.wer], n => breite(text(n, 0, 0)) <= b * .3)} hört auf`, 0, 0), platz = freierPlatz(p, breite(t) + 20, schrift, false);
      svg.append(teil("circle", { class: "bunt offen", style: farbe(r.wer), cx: p[0], cy: p[1], r: 5 }));
      if (!platz) continue; // der offene Punkt bleibt, die Farbe steht auch unten bei den Zügen
      const tx = platz[0], ty = platz[1] + schrift * .8;
      t.setAttribute("x", tx + 18); t.setAttribute("y", ty);
      svg.append(teil("path", { class: "linie bunt", style: farbe(r.wer), d: `M${tx + 2} ${ty - schrift * .3}h11` }), t);
    }

    bedienen({ b, h, x, oben, unten, svg, reihen, punkte, stellen });
  }

  // Zu zweit ist der Streifen zwischen den Linien in der Farbe der Person getönt, die gerade vorn liegt.
  function vorsprungFlaechen(eine, andere) {
    const flaechen = [], oberhalb = i => Math.sign(andere[i][1] - eine[i][1]); // im Bild ist oben klein
    for (let i = 1; i < eine.length; i++) {
      const [a, b, c, d] = [eine[i - 1], eine[i], andere[i], andere[i - 1]], von = oberhalb(i - 1), bis = oberhalb(i);
      if (!von && !bis) continue;
      if (von * bis >= 0) { flaechen.push([(von || bis) > 0 ? 0 : 1, [a, b, c, d]]); continue; }
      const vorher = Math.abs(d[1] - a[1]), anteil = vorher / (vorher + Math.abs(c[1] - b[1])), kreuz = [a[0] + (b[0] - a[0]) * anteil, a[1] + (b[1] - a[1]) * anteil];
      flaechen.push([von > 0 ? 0 : 1, [a, kreuz, d]], [bis > 0 ? 0 : 1, [kreuz, b, c]]);
    }
    return flaechen;
  }

  // Die Steine für die Stellen, dazu mit der Maus oder dem Finger entlang: Was war in dieser Runde? Antippen öffnet ihren ersten Zug.
  function bedienen({ b, h, x, oben, unten, svg, reihen, punkte, stellen }) {
    const fahne = el("div", { klasse: "n-fahne", hidden: true }), lot = teil("path", { class: "lot" }), da = reihen.map(r => teil("circle", { class: "bunt", style: farbe(r.wer), r: 6, cx: -50, cy: -50 }));
    svg.append(lot, ...da);
    flaeche.append(...stellen.map((s, i) => el("button", {
      type: "button", klasse: "n-marke", "aria-label": `Stelle ${i + 1}: ${gleichzeitig ? `Runde ${s.nr + 1}` : `Zug ${s.nr + 1} von ${namen[s.wer]}`}`, style: `left:${s.ort[0]}px;top:${s.ort[1]}px;--nr:${i}`, onclick: () => gehe({ nr: s.nr })
    }, el("span", { klasse: "stein", style: `--m:${i * 5 + 2}` }, el("b", {}, String(i + 1))))), fahne);

    const punktBei = e => Math.max(1, Math.min(letzter, Math.round((e.clientX - flaeche.getBoundingClientRect().left - x(0)) / (x(letzter) - x(0)) * letzter)));
    const verstecken = () => { fahne.hidden = true; lot.setAttribute("d", ""); for (const c of da) c.setAttribute("cx", -50); };
    flaeche.onpointermove = e => {
      if (e.target.closest(".n-marke")) return verstecken();
      const i = punktBei(e), stand = wer => verlauf.reihen[wer].werte[i], kurz = namen.map(kurzerName);
      fahne.hidden = false;
      lot.setAttribute("d", `M${x(i)} ${oben}V${unten}`);
      reihen.forEach((r, n) => { const [cx, cy] = punkte.get(r.wer)[i] ?? [-50, -50]; da[n].setAttribute("cx", cx); da[n].setAttribute("cy", cy); });
      const ende = i === letzter && !gleichzeitig, zeilen = ende ? reihen.filter(r => !r.raus).map(r => [r.wer, `${kurz[r.wer]} ${mitVorzeichen(abrechnung[r.wer])}`]) : verlauf.runden[i - 1].map(z => [z.wer, zugText(z, kurz)]);
      fahne.replaceChildren(el("small", {}, ende ? "Ende: übrige Steine" : `Runde ${i}`), ...zeilen.sort(([p], [q]) => stand(q) - stand(p)).flatMap(([wer, was]) => [
        el("i", { klasse: "n-farbe", style: farbe(wer) }), el("span", { klasse: "was" }, was), el("span", { klasse: "stand" }, String(stand(wer)).replace("-", "−"))]));
      const halb = fahne.offsetWidth / 2, daneben = x(i) + 14 + 2 * halb < b ? x(i) + 14 + halb : x(i) - 14 - halb;
      fahne.style.left = `${Math.max(halb, Math.min(b - halb, daneben))}px`; fahne.style.top = `${Math.max(fahne.offsetHeight, (h + fahne.offsetHeight) / 2)}px`;
    };
    flaeche.onpointerleave = verstecken;
    flaeche.onclick = e => {
      if (e.target.closest("button")) return;
      const nr = verlauf.runden[Math.min(runden, punktBei(e)) - 1][0].nr;
      gehe({ nr, frei: !stellen.some(s => s.nr === nr) });
    };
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

  flaeche.setAttribute("role", "group");
  flaeche.setAttribute("aria-label", `${satz} Endstand: ${namen.map((n, i) => `${n} ${buch.ende[i]}`).join(", ")}.`);
  reden();
  let aufhoeren = null, gezeichnet = false;
  return {
    blatt,
    eingehaengt() { zeichnen(); aufhoeren = beiGroesse(flaeche, zeichnen); gezeichnet = Boolean(buch.stellen); document.fonts?.ready.then(() => { if (blatt.isConnected) zeichnen(); }); },
    neues() { if (!gezeichnet && (buch.stellen || buch.fehler)) { gezeichnet = true; reden(); zeichnen(); } },
    abbauen() { aufhoeren?.(); }
  };
}
