// Erste Seite der Nachlese: Eine Bleistiftkurve erzählt die Partie nach. Wer lag wann vorn, und wo wurde es spannend?

import { el, punkteText, schief, wessen } from "./hilfen.js";
import { teil, muster, knopf, stein, rede, beiGroesse } from "./nachleseteile.js";
import { vorsprung, vorsprungSatz, hauptwort } from "./verlauf.js";

const ZAHLWORT = ["", "Eine Stelle", "Zwei Stellen", "Drei Stellen", "Vier Stellen", "Fünf Stellen", "Sechs Stellen"];
const MINDESTENS = 12; // Punkte über die ganze Höhe, sonst sieht ein Kopf-an-Kopf-Rennen aus wie ein Gebirge

const wortVon = z => hauptwort(z).toUpperCase(), rundeVon = nr => (nr >> 1) + 1;
const zugText = (z, namen) => `${namen[z.wer]} ${z.art === "gelegt" ? `${wortVon(z)} ${z.punkte}` : { getauscht: "tauscht", gepasst: "passt", abgelehnt: `${wortVon(z)} 0` }[z.art]}`;

export function kurve({ buch, gehe, schliessen }) {
  const { namen, zuege, abrechnung } = buch, werte = vorsprung(zuege, abrechnung), letzter = werte.length - 1, runden = letzter - 1;
  const flaeche = el("div", { klasse: "n-diagramm" }), kopf = el("div", { klasse: "n-kopf" });
  const los = knopf("Zeig mal", () => gehe(buch.stellen?.length ? { nr: buch.stellen[0].nr } : { nr: 0, frei: true }), "haupt");
  const glanz = [0, 1].map(wer => zuege.filter(z => z.wer === wer && z.art === "gelegt").reduce((a, z) => !a || z.punkte > a.punkte ? z : a, null)).filter(Boolean);
  const blatt = el("section", { klasse: "n-blatt n-kurve kommt" }, kopf, flaeche,
    el("div", { klasse: "n-glanz" }, ...glanz.map(z => {
      const wort = wortVon(z), buchstaben = [...hauptwort(z)];
      return el("button", { type: "button", "aria-label": `${wessen(namen[z.wer])} teuerster Zug: ${wort}, ${punkteText(z.punkte)}`, onclick: () => gehe({ nr: z.nr, frei: !buch.stellen?.some(s => s.nr === z.nr) }) },
        el("small", {}, `${wessen(namen[z.wer])} teuerster Zug`),
        el("span", { klasse: "n-wort", style: `--anzahl:${buchstaben.length}` }, ...buchstaben.map((b, i) => stein(b, i + z.nr)), el("b", {}, String(z.punkte))));
    })),
    el("div", { klasse: "n-unten" }, knopf("Zettel", schliessen), el("span"), los));

  function reden() {
    const fertig = Boolean(buch.stellen), anzahl = buch.stellen?.length ?? 0;
    los.disabled = !fertig && !buch.fehler;
    los.textContent = anzahl || !fertig && !buch.fehler ? "Zeig mal" : "Alle Züge";
    kopf.replaceChildren(rede(fertig ? "stift" : "heft", "Nachlese mit dem Otterbot",
      buch.fehler ? "Ich find mein Heft nicht. Eure Züge zeig ich euch trotzdem." : !fertig ? "Moment, ich blättere."
      : anzahl ? `Ich hab mitgeschrieben. ${ZAHLWORT[anzahl]} fand ich spannend.` : "Ich hab mitgeschrieben. Tippt auf die Kurve, dann seht ihr jeden Zug.", "weit"));
  }

  function zeichnen() {
    const b = flaeche.clientWidth, h = flaeche.clientHeight;
    if (!b || !h) return;
    const gross = b > 640, knapp = h < 260, schrift = gross ? 25 : 20, zeile = schrift + 4, spur = gross && !knapp ? 64 : 54;
    const text = (inhalt, x, y, mehr = {}) => { const t = teil("text", { x, y, ...mehr }); t.textContent = inhalt; return t; };
    const svg = teil("svg", { "aria-hidden": "true" }, muster()), breite = t => { svg.append(t); const w = t.getComputedTextLength(); t.remove(); return w; };
    flaeche.replaceChildren(svg);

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

    const fahne = el("div", { klasse: "n-fahne", hidden: true }), da = svg.querySelector(".da");
    flaeche.append(...stellen.map((s, i) => el("button", {
      type: "button", klasse: "n-marke", "aria-label": `Stelle ${i + 1}: Zug ${s.nr + 1} von ${namen[s.wer]}`, style: `left:${ort(i)}px;top:${h - 24}px;--nr:${i}`, onclick: () => gehe({ nr: s.nr })
    }, el("span", { klasse: "stein", style: `--m:${i * 5 + 2}` }, el("b", {}, String(i + 1))))), fahne);

    // Mit der Maus oder dem Finger entlang: Was war in dieser Runde? Antippen öffnet ihren ersten Zug.
    const rundeBei = e => Math.max(1, Math.min(runden, Math.round((e.clientX - flaeche.getBoundingClientRect().left - links) / (b - links - rechts) * letzter)));
    flaeche.onpointermove = e => {
      if (fahne.hidden = Boolean(e.target.closest(".n-marke"))) return;
      const i = rundeBei(e), [cx, cy] = punkte[i];
      da.setAttribute("cx", cx); da.setAttribute("cy", cy);
      fahne.textContent = zuege.slice(2 * i - 2, 2 * i).map(z => zugText(z, namen)).join(", ");
      const halb = fahne.offsetWidth / 2;
      fahne.style.left = `${Math.max(halb, Math.min(b - halb, cx))}px`; fahne.style.top = `${Math.max(34, cy - 16)}px`;
    };
    flaeche.onpointerleave = () => { fahne.hidden = true; da.setAttribute("cx", -50); };
    flaeche.onclick = e => {
      if (e.target.closest("button")) return;
      const nr = 2 * rundeBei(e) - 2;
      gehe({ nr, frei: !stellen.some(s => s.nr === nr) });
    };
  }

  flaeche.setAttribute("role", "group");
  flaeche.setAttribute("aria-label", vorsprungSatz(namen, werte));
  reden();
  let aufhoeren = null, gezeichnet = false;
  return {
    blatt,
    eingehaengt() { zeichnen(); aufhoeren = beiGroesse(flaeche, zeichnen); gezeichnet = Boolean(buch.stellen); document.fonts?.ready.then(() => { if (blatt.isConnected) zeichnen(); }); },
    neues() { if (!gezeichnet && (buch.stellen || buch.fehler)) { gezeichnet = true; reden(); zeichnen(); } },
    abbauen() { aufhoeren?.(); }
  };
}
