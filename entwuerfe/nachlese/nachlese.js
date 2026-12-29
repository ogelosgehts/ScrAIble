// Klickbarer Entwurf der Nachlese mit einer erfundenen Partie. Gerechnet wird hier nichts, das steht fertig in beispiel.js.
// Direkt anspringen: #ende, #kurve, #zug-7, #zug-7-muschel, #ernte

import { BRETT, STEINE, feldName, feldPos } from "../../regeln.js";
import { ZWEIER, GRUPPEN, alsSatz } from "../../daten/zweier.js";
import { BEDEUTUNGEN } from "../../daten/bedeutungen.js";
import { rest } from "../../aufgabe.js";
import { el, $, steinBild, schief, ruhig, punkteText, dudenAdresse } from "../../hilfen.js";
import * as zettel from "../../zettel.js";
import { striche } from "../../buchstaben.js";
import { LEER, brettDanach } from "../../verlauf.js";
import { NAMEN, ZUEGE, STATIONEN } from "./beispiel.js";

const SVG = "http://www.w3.org/2000/svg", BILDER = "bilder/nachlese/", OTTER = ["stift", "gruebelt", "zeigt", "kopfstand", "muschel", "staunt", "heft"], seite = $("#nachlese");
const teil = (art, eigenschaften, ...kinder) => { const t = document.createElementNS(SVG, art); for (const [n, w] of Object.entries(eigenschaften)) t.setAttribute(n, w); t.append(...kinder); return t; };
const bild = (name, klasse = "otter") => el("img", { klasse, src: `${OTTER.includes(name) ? "bilder/otter/" : BILDER}${name}.webp`, alt: "", draggable: "false" });
const knopf = (text, tun, klasse = "") => el("button", { type: "button", klasse: `n-knopf ${klasse}`, onclick: tun }, text);
const gehe = ziel => { location.hash = ziel; };
const rede = (otter, klein, text, klasse = "") => el("header", { klasse: `n-rede ${klasse}` }, bild(otter), el("p", { klasse: "n-spricht", "aria-live": "polite" }, klein ? el("small", {}, klein) : null, text));

// Punkte nach jedem Zug und die Abrechnung am Ende: Ada behält V und M, Ben ist fertig.
const STAND = [[0, 0]];
for (const z of ZUEGE) { const s = [...STAND.at(-1)]; s[z.wer] += z.punkte; STAND.push(s); }
const ABRECHNUNG = [-9, 9], ENDSTAND = STAND.at(-1).map((p, i) => p + ABRECHNUNG[i]);

// ---------- 1. Ende ----------

function ende() {
  const blatt = el("section", { id: "zettel", role: "button", tabindex: "0", "aria-label": "Punktezettel. Antippen: Nachlese mit dem Otterbot", onclick: () => gehe("kurve") });
  const lugt = bild("stift", "otter n-lugt");
  seite.replaceChildren(el("div", { klasse: "n-ende" }, el("div", { klasse: "n-stapel" }, lugt, blatt,
    el("div", { klasse: "n-ohr", "aria-hidden": "true" }, el("span", {}, el("b", {}, "Nachlese"), "mit dem Otterbot"))),
    el("div", { klasse: "n-unten" }, el("button", { type: "button" }, "Zur Lobby"), el("button", { type: "button", klasse: "haupt" }, "Revanche"))));
  zettel.aufbauen();
  $(".n-ohr").append(teil("svg", { viewBox: "0 0 46 30" }, teil("path", { d: "M3 8C16 4 30 8 38 22M38 22L29 19M38 22L41 12" })));
  for (const wer of [0, 1]) {
    const zeilen = []; let summe = 0;
    for (const z of ZUEGE.filter(z => z.wer === wer)) { summe += z.punkte; if (zeilen.length) zeilen.push({ art: "posten", wert: z.punkte }); zeilen.push({ art: "summe", wert: summe }); }
    zeilen.push({ art: "posten", wert: ABRECHNUNG[wer] }, { art: "summe", wert: ENDSTAND[wer] });
    zettel.beschriften(wer, { name: NAMEN[wer], dran: wer === 1, punkte: ENDSTAND[wer] });
    zettel.schreiben(wer, zeilen);
  }
}

// ---------- 2. Kurve ----------

const naechste = nr => STATIONEN.find(s => s.nr > nr), vorige = nr => STATIONEN.findLast(s => s.nr < nr);

// Der Vorsprung nach jeder Runde. Nach jedem einzelnen Zug gezeichnet, zackt die Kurve nur hin und her.
// Über null liegt Ada vorn, darunter Ben. Der letzte Wert ist nach der Abrechnung.
const vorsprung = STAND.filter((_, i) => i % 2 === 0).map(([a, b]) => a - b).concat(ENDSTAND[0] - ENDSTAND[1]), rundeVon = nr => (nr >> 1) + 1;
const vornText = d => d ? `${NAMEN[d > 0 ? 0 : 1]} +${Math.abs(d)}` : "gleichauf";

function kurve() {
  const flaeche = el("div", { klasse: "n-diagramm", role: "group", "aria-label": `Wer vorn lag, Runde für Runde. Am Ende ${vornText(vorsprung.at(-1))}.` });
  const glanz = [0, 1].map(wer => ZUEGE.filter(z => z.wer === wer).reduce((a, z) => z.punkte > a.punkte ? z : a));
  const blatt = el("section", { klasse: "n-blatt n-kurve kommt" },
    rede("stift", "Nachlese mit dem Otterbot", "Ich hab mitgeschrieben. Sechs Stellen fand ich spannend.", "weit"), flaeche,
    el("div", { klasse: "n-glanz" }, ...glanz.map(z => el("button", { type: "button", onclick: () => gehe(`zug-${z.nr}`) }, el("small", {}, `${NAMEN[z.wer]}s teuerster Zug`),
      el("span", { klasse: "n-wort", role: "img", "aria-label": `${wortVon(z)}, ${punkteText(z.punkte)}` }, ...[...wortVon(z)].map((b, i) => stein(b, i + z.nr)), el("b", {}, String(z.punkte)))))),
    el("div", { klasse: "n-unten" }, knopf("Zettel", () => gehe("ende")), el("span"), knopf("Zeig mal", () => gehe(`zug-${STATIONEN[0].nr}`), "haupt")));
  seite.style.setProperty("--karo", "22px");
  seite.replaceChildren(blatt);
  const zeichnen = () => {
    const b = flaeche.clientWidth, h = flaeche.clientHeight, breit = b > 640, links = 6, rechts = breit ? 104 : 86, oben = 30, spur = breit ? 62 : 52;
    const weit = Math.max(...vorsprung.map(Math.abs)), null_ = oben + (h - oben - spur) * .5, hub = (h - oben - spur) * .5 - 12;
    const x = i => links + (b - links - rechts) * i / (vorsprung.length - 1), y = d => null_ - hub * d / weit;
    const text = (inhalt, mehr) => { const t = teil("text", mehr); t.textContent = inhalt; return t; };
    const linie = vorsprung.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${(y(d) + schief(i * 5, 1.2)).toFixed(1)}`).join("");
    const svg = teil("svg", { "aria-hidden": "true" }, teil("defs", {},
      teil("pattern", { id: "graphit", width: 64, height: 64, patternUnits: "userSpaceOnUse", patternTransform: "rotate(28)" }, teil("image", { href: "bilder/graphit.webp", width: 64, height: 64 })),
      teil("pattern", { id: "schraffur", width: 170, height: 170, patternUnits: "userSpaceOnUse" }, teil("image", { href: `${BILDER}schraffur.webp`, width: 170, height: 170 }))),
      teil("path", { class: "flaeche", d: `${linie}L${x(vorsprung.length - 1)} ${null_}L${x(0)} ${null_}Z` }),
      teil("path", { class: "hilfe", d: `M${links} ${null_}C${b * .3} ${null_ - 1.5} ${b * .6} ${null_ + 1.5} ${b - rechts + 6} ${null_}` }),
      teil("path", { class: "linie", d: linie }),
      text(`${NAMEN[0]} vorn`, { x: links + 2, y: oben + 4 }), text(`${NAMEN[1]} vorn`, { x: links + 2, y: h - spur - 6 }),
      text(vornText(vorsprung.at(-1)), { class: "schluss", x: b - rechts + 12, y: y(vorsprung.at(-1)) + 8 }));
    for (const sucht of [Math.max, Math.min]) { // der größte Vorsprung auf jeder Seite, damit die Höhe etwas bedeutet
      const d = sucht(...vorsprung), i = vorsprung.indexOf(d);
      if (i < vorsprung.length - 1 && Math.abs(d) >= 8) svg.append(text(`+${Math.abs(d)}`, { class: "zahl", x: x(i), y: y(d) + (d > 0 ? -9 : 22), "text-anchor": "middle" }));
    }
    const ort = i => links + (b - links - 8) * (i + .5) / STATIONEN.length;
    const marken = STATIONEN.map((s, i) => {
      svg.querySelector("text").before(teil("path", { class: "faden", d: `M${x(rundeVon(s.nr))} ${y(vorsprung[rundeVon(s.nr)]) + 6}C${x(rundeVon(s.nr))} ${h - spur} ${ort(i)} ${h - spur - 8} ${ort(i)} ${h - spur + 14}` }));
      svg.append(teil("circle", { cx: x(rundeVon(s.nr)), cy: y(vorsprung[rundeVon(s.nr)]), r: 5 }));
      return el("button", { type: "button", klasse: "n-marke", "aria-label": `Station ${i + 1}: Zug ${s.nr + 1} von ${NAMEN[s.wer]}`, style: `left:${ort(i)}px;top:${h - 24}px;--nr:${i}`, onclick: () => gehe(`zug-${s.nr}`) }, el("span", { klasse: "stein", style: `--m:${i * 5 + 2}` }, el("b", {}, String(i + 1))));
    });
    const fahne = el("div", { klasse: "n-fahne", hidden: true }), da = teil("circle", { class: "da", r: 6, cx: -50, cy: -50 });
    svg.append(da);
    flaeche.replaceChildren(svg, ...marken, fahne);
    const runden = ZUEGE.length + 1 >> 1, rundeBei = e => Math.max(1, Math.min(runden, Math.round((e.clientX - flaeche.getBoundingClientRect().left - links) / (b - links - rechts) * (vorsprung.length - 1))));
    flaeche.onpointermove = e => {
      if (fahne.hidden = Boolean(e.target.closest(".n-marke"))) return;
      const i = rundeBei(e);
      da.setAttribute("cx", x(i)); da.setAttribute("cy", y(vorsprung[i]));
      fahne.textContent = ZUEGE.slice(2 * i - 2, 2 * i).map(z => `${NAMEN[z.wer]} ${wortVon(z)} ${z.punkte}`).join(", ");
      fahne.style.left = `${Math.max(120, Math.min(b - 120, x(i)))}px`; fahne.style.top = `${Math.max(34, y(vorsprung[i]) - 16)}px`;
    };
    flaeche.onpointerleave = () => { fahne.hidden = true; da.setAttribute("cx", -50); };
    flaeche.onclick = e => { if (!e.target.closest("button")) gehe(`zug-${2 * rundeBei(e) - 2}`); };
  };
  zeichnen();
  beobachten(flaeche, zeichnen);
}

// ---------- 3. Ein Zug ----------

const ARTEN = { rot: "Mehr Punkte", blau: "Mehr übrig", gruen: "Anderer Platz", muschel: "Otters Liebling" };
const FARBE = { eigen: "--graphit", rot: "--rot", blau: "--blau", gruen: "--gruen", muschel: "--graphit" }; // der Otter schreibt mit seinem eigenen Bleistift
const wortVon = z => WOERTER[z.nr];
const WOERTER = ZUEGE.map((z, i) => { // das Hauptwort steht nicht in den Daten, es ergibt sich aus dem Brett danach
  const brett = brettDanach(ZUEGE.slice(0, i).reduce((b, v) => brettDanach(b, v.gelegt), LEER), z.gelegt), orte = z.gelegt.map(g => feldPos(g.slice(0, -1)));
  const lesen = (dx, dy) => { let { x, y } = orte[0], w = ""; while ((brett[y - dy]?.[x - dx] ?? ".") !== ".") { x -= dx; y -= dy; } for (; (brett[y]?.[x] ?? ".") !== "."; x += dx, y += dy) w += brett[y][x]; return w; };
  const quer = lesen(1, 0), hoch = lesen(0, 1);
  return (orte.length === 1 ? (quer.length >= hoch.length ? quer : hoch) : orte.every(o => o.y === orte[0].y) ? quer : hoch).toUpperCase();
});

// Was der Otter sagt. In der App braucht jede Art mehrere Sätze, damit er sich nicht wiederholt.
function satzVon(z, art) {
  const w = wortVon(z), a = z.andere.find(x => x.art === art), uebrig = a && rest([...z.bank], a.gelegt);
  if (art === "eigen") {
    const station = STATIONEN.find(s => s.nr === z.nr)?.art;
    if (station === "treffer" || !z.andere.length) return ["staunt", `${w} für ${z.punkte}! Mehr hab ich mit Wörtern, die ich kenne, nicht gefunden.`];
    return ["gruebelt", station === "muschel" ? `${w}, ${punkteText(z.punkte)}. Moment. Da liegt was auf dem Bänkchen …` : `${w}, ${punkteText(z.punkte)}. Tipp auf einen Stift, dann mal ich, was auch ging.`];
  }
  if (art === "rot") return ["zeigt", a.gelegt.length === 7 ? `${a.wort}! Alle sieben auf einmal, das sind ${a.punkte}.` : `${a.wort} hätte hier ${punkteText(a.punkte)} gebracht.`];
  if (art === "blau") return ["zeigt", uebrig.includes("_") && !rest([...z.bank], z.gelegt).includes("_") ? `${a.wort} bringt ${a.punkte}. Dafür bleibt der Joker auf dem Bänkchen.` : `${a.wort} bringt ${a.punkte}. Und es bleiben ${uebrig.join(", ")}. Damit kann man was anfangen.`];
  if (art === "gruen") return ["kopfstand", `Dasselbe ${a.wort}, nur woanders: ${a.punkte} statt ${z.punkte}.`];
  return ["muschel", `${a.wort}! ${punkteText(a.punkte)}, mir ganz egal. Lecker.`];
}

const bedeutung = w => {
  const sinn = ZWEIER[w] ?? BEDEUTUNGEN[w]?.[0], gruppe = GRUPPEN.find(g => g.w.includes(w) && g.satz && g.w.length < 6);
  return el("div", { klasse: "n-notiz" }, el("b", {}, w), sinn ? alsSatz(sinn) : "Schau im Duden nach.", gruppe ? ` ${gruppe.satz}` : "", " ", el("a", { href: dudenAdresse(w), target: "_blank", rel: "noopener noreferrer" }, "Im Duden"));
};

function zug(nr, start = "eigen") {
  const z = ZUEGE[nr], station = STATIONEN.findIndex(s => s.nr === nr), vorher = ZUEGE.slice(0, nr).reduce((b, v) => brettDanach(b, v.gelegt), LEER);
  const kopf = el("div"), platz = el("div", { klasse: "n-platz" }), bank = el("div", { klasse: "n-bank", role: "group", "aria-label": `Das Bänkchen von ${NAMEN[z.wer]}` });
  const nehmen = [...z.bank], imZug = g => g.at(-1) === g.at(-1).toUpperCase() ? g.at(-1) : "_";
  bank.append(...nehmen.map((b, i) => el("span", {}, steinBild(b, b === "_" ? 0 : STEINE[b][1], i * 7 + nr))));

  // Brett: gezeichnet auf den Kästchen, belegt mit echten Steinen
  const brett = el("div", { klasse: "n-brett" }), felder = new Map();
  for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) {
    const feld = feldName(x, y), b = vorher[y][x], bonus = BRETT[y][x], f = el("div", { klasse: "n-feld", style: `--mx:${-x * 23}px;--my:${-y * 31}px` });
    if (b !== ".") f.append(stein(b, y * 15 + x)); else if (feld === "H8") f.append(teil("svg", { viewBox: "0 0 100 100", class: "stern" }, teil("path", { d: "M50 8L62 38L94 40L69 60L78 92L50 74L22 92L31 60L6 40L38 38Z" }))); else if (bonus !== ".") f.dataset.bonus = bonus;
    felder.set(feld, f); brett.append(f);
  }
  for (const g of z.gelegt) { const f = felder.get(g.slice(0, -1)); f.classList.add("deins"); f.replaceChildren(stein(g.at(-1), feldPos(g.slice(0, -1)).y * 15 + feldPos(g.slice(0, -1)).x)); }
  brett.append(teil("svg", { class: "rahmen", viewBox: "0 0 100 100", preserveAspectRatio: "none" }, teil("path", { d: "M.2 .8C30 .2 70 1.2 99.6 .6C99.2 30 100 70 99.5 99.4C70 99.2 30 100 .5 99.3C.9 70 .1 30 .6 .2" })));
  platz.append(brett);

  // Erst nur leere Kästchen: So kann man raten. Das Wort steht da, sobald sein Stift geschrieben hat.
  const zeile = (art, wort, klein, punkte) => el("button", { type: "button", klasse: "n-zeile", "data-art": art, "aria-pressed": "false", style: `--farbe:var(${FARBE[art]})`, onclick: () => waehlen(art) },
    el("span", { klasse: "n-spitze" }, art === "muschel" ? bild("muschel-klein", "muschel") : bild(`stift-${art === "eigen" ? "grau" : art}`, "")), el("b", { "aria-label": art === "eigen" ? wort : `${wort.length} Buchstaben` }, ...art === "eigen" ? [wort] : [...wort].map(() => el("i"))),
    el("small", {}, klein), el("span", { klasse: "punkte" }, String(punkte)));
  const zeilen = el("div", { klasse: "n-zeilen", role: "group", "aria-label": "Was lag und was auch ging" }, zeile("eigen", wortVon(z), "Gelegt", z.punkte), ...z.andere.map(a => zeile(a.art, a.wort, ARTEN[a.art], a.punkte)));
  const spur = el("div", { klasse: "n-spur", role: "img", "aria-label": station >= 0 ? `Station ${station + 1} von ${STATIONEN.length}` : `Zug ${nr + 1}` }, ...station >= 0 ? STATIONEN.map((_, i) => el("i", { klasse: i <= station ? "da" : "" })) : []);
  const vor = vorige(nr), nach = naechste(nr);
  const blatt = el("section", { klasse: "n-blatt n-zug kommt" }, kopf, platz, bank, zeilen,
    el("div", { klasse: "n-unten" }, knopf("‹", () => gehe(vor && station >= 0 ? `zug-${vor.nr}` : "kurve")), spur, knopf(station < 0 ? "Zur Kurve" : nach ? "Weiter" : "Zum Schluss", () => gehe(station < 0 ? "kurve" : nach ? `zug-${nach.nr}` : "ernte"), "haupt")));
  seite.replaceChildren(blatt);

  function einpassen() {
    const k = Math.floor(Math.min(platz.clientWidth - 12, platz.clientHeight - 12) / 15);
    seite.style.setProperty("--k", `${k}px`); seite.style.setProperty("--karo", `${k >= 30 ? k / 2 : k}px`);
    brett.classList.toggle("klein", k < 34);
    brett.style.left = `${Math.round((platz.clientWidth - 15 * k) / 2)}px`; brett.style.top = `${Math.round((platz.clientHeight - 15 * k) / 2)}px`;
    seite.style.setProperty("--ox", `${platz.offsetLeft + brett.offsetLeft}px`); seite.style.setProperty("--oy", `${platz.offsetTop + brett.offsetTop}px`);
  }
  function merkenZeigen(w) { $(".n-notiz", blatt)?.remove(); const n = bedeutung(w); n.addEventListener("click", e => { if (e.target.tagName !== "A") n.remove(); }); blatt.append(n); }

  let lauf = 0;
  function waehlen(art) {
    const [otter, text] = satzVon(z, art), a = z.andere.find(x => x.art === art), meiner = ++lauf;
    $(".n-notiz", blatt)?.remove();
    kopf.replaceChildren(...rede(otter, `Zug ${nr + 1}, ${NAMEN[z.wer]}`, text).childNodes); kopf.className = "n-rede";
    if (a?.merken.length) $("small", kopf).append(el("button", { type: "button", klasse: "n-merken", onclick: () => merkenZeigen(a.merken[0]) }, `Was heißt ${a.merken[0]}?`));
    if (a) { const b = $(`[data-art="${art}"] b`, zeilen); b.textContent = a.wort; b.removeAttribute("aria-label"); }
    for (const k of zeilen.children) k.setAttribute("aria-pressed", String(k.dataset.art === art));
    const weg = (a ?? z).gelegt.map(imZug);
    [...bank.children].forEach((s, i) => { const j = weg.indexOf(nehmen[i]); s.classList.toggle("weg", j >= 0); if (j >= 0) weg.splice(j, 1); });
    brett.querySelectorAll(".n-buntfeld, .n-stift").forEach(e => e.remove());
    brett.classList.toggle("anders", Boolean(a));
    for (const f of felder.values()) f.classList.remove("ueberdeckt");
    if (a) malen(a, () => meiner === lauf);
  }

  // Der Buntstift schreibt Buchstabe für Buchstabe in die Kästchen.
  async function malen(a, nochDa) {
    const wege = [];
    for (const g of a.gelegt) {
      const f = felder.get(g.slice(0, -1)), { klein, striche: s, punkte } = striche(g.at(-1).toUpperCase());
      const svg = teil("svg", { viewBox: "0 -4 60 108" }, teil("g", klein ? { transform: "translate(5 21) scale(.8)" } : {}, ...s.map(d => teil("path", { d }))), ...punkte.map(d => teil("path", { d })));
      f.classList.add("ueberdeckt");
      f.append(el("span", { klasse: "n-buntfeld", style: `--farbe:var(${FARBE[a.art]})` }, svg));
      wege.push(...[...svg.querySelectorAll("path")].map(p => ({ p, svg })));
    }
    if (ruhig() || document.hidden) return;
    const stift = bild(`stift-${a.art === "muschel" ? "grau" : a.art}`, "n-stift"), r = brett.getBoundingClientRect();
    brett.append(stift);
    for (const { p } of wege) { const l = p.getTotalLength(); p.style.strokeDasharray = `${l} ${l + 20}`; p.style.strokeDashoffset = l; }
    for (const { p } of wege) {
      const l = p.getTotalLength(), m = p.getScreenCTM(), beginn = performance.now(), dauer = Math.max(50, l / 1.5);
      await new Promise(fertig => { const schritt = jetzt => {
        if (!nochDa()) return fertig();
        const t = Math.min(1, Math.max(0, (jetzt - beginn) / dauer)), o = p.getPointAtLength(l * t).matrixTransform(m);
        p.style.strokeDashoffset = l * (1 - t); stift.style.translate = `${o.x - r.left}px ${o.y - r.top}px`;
        if (t < 1) requestAnimationFrame(schritt); else fertig();
      }; requestAnimationFrame(schritt); });
      if (!nochDa()) return;
    }
    stift.animate([{ opacity: 1 }, { opacity: 0, transform: "translate(-30px, -20px)" }], { duration: 260, fill: "both" }).finished.then(() => stift.remove(), () => {});
  }

  einpassen();
  waehlen("eigen");
  einpassen();
  beobachten(platz, einpassen);
  if (start !== "eigen") waehlen(start);
}

const stein = (b, nr) => { const s = steinBild(b.toUpperCase(), b === b.toUpperCase() ? STEINE[b][1] : 0, nr); s.style.rotate = `${schief(nr, 1.2, 3)}deg`; return s; };

// ---------- 4. Zum Mitnehmen ----------

function ernte() {
  const merken = ["QI", "SÄ"], sieben = ZUEGE.flatMap(z => z.andere).find(a => a.gelegt.length === 7);
  seite.style.setProperty("--karo", "22px");
  seite.replaceChildren(el("section", { klasse: "n-blatt n-ernte kommt" },
    rede("muschel", null, "Was besser war, entscheidet ihr. Ich bin für AUSTERN.", "weit"),
    el("div", { klasse: "n-notizen" }, ...merken.map(bedeutung), el("div", { klasse: "n-notiz" }, el("b", {}, sieben.wort), `Vergangenheit von dienen. Alle sieben Steine, ${punkteText(sieben.punkte)}.`)),
    el("div", { klasse: "n-unten" }, knopf("Zettel", () => gehe("ende")), knopf("Revanche", () => gehe("ende"), "haupt")), bild("spaene", "spaene")));
}

// ---------- Wechseln ----------

let waechter = null;
function beobachten(ziel, tun) { let erste = true; waechter = new ResizeObserver(() => { if (erste) { erste = false; return; } tun(); }); waechter.observe(ziel); }
function zeigen() {
  waechter?.disconnect();
  const [wo, nr, art] = location.hash.slice(1).split("-");
  const zettelblatt = $(".n-ende");
  if (wo === "kurve") kurve(); else if (wo === "ernte") ernte(); else if (wo === "zug" && ZUEGE[nr]) zug(Number(nr), art); else return ende();
  // Der Punktezettel bleibt versteckt liegen: zettel.js schreibt vielleicht noch und sucht sein Blatt.
  if (zettelblatt) { zettelblatt.hidden = true; seite.append(zettelblatt); }
}
addEventListener("hashchange", zeigen);
zeigen();
