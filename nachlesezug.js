// Ein Zug in der Nachlese: das Brett von damals auf Karopapier. Echte Steine sind, was wirklich lag.
// Buntstift ist, was auch gegangen wäre. Erst stehen nur leere Kästchen da, zum Raten. Der Stift schreibt das Wort hin.

import { BRETT, STEINE, feldName, feldPos } from "./regeln.js";
import { el, $, ruhig, punkteText, steineText, steinBild } from "./hilfen.js";
import { teil, muster, bild, knopf, stein, rede, satzEinpassen, beiGroesse } from "./nachleseteile.js";
import { striche } from "./buchstaben.js";
import { hauptwort } from "./verlauf.js";
import { momentVon } from "./otterbot.js";
import { notiz } from "./nachleseschluss.js";
import * as ton from "./ton.js";

const ARTEN = { rot: "Mehr Punkte", blau: "Mehr übrig", gruen: "Anderer Platz", muschel: "Otters Fundstück" };
const FARBE = { eigen: "--graphit", rot: "--rot", blau: "--blau", gruen: "--gruen", muschel: "--graphit" }; // der Otter schreibt mit seinem eigenen Bleistift
const STERN = "M50 8L62 38L94 40L69 60L78 92L50 74L22 92L31 60L6 40L38 38Z", KRINGEL = "M44 -2C16 -6 -4 18 0 52C4 88 18 108 38 106C60 102 68 74 64 44C61 18 48 -4 26 0";
const TEMPO = 1.5; // Einheiten je Millisekunde

const istJoker = b => b !== b.toUpperCase();
const nummer = feld => { const { x, y } = feldPos(feld); return y * 15 + x; }; // so liegt jeder Stein überall gleich schief

// Bei „Alle gleichzeitig“ hatten mehrere dieselben Steine. Dann steht über den Zeilen ein Streifen mit allen Wörtern.
// person: wessen Wort daliegt, als Stelle in leute. 0 ist das beste
export function zug({ buch, gehe }, { nr, frei = false, person = 0, still = false, weit = 0 }) {
  const { namen, zuege } = buch, { leute = null } = zuege[nr], z = person ? { ...zuege[nr], ...leute[person] } : zuege[nr], stellen = frei ? [] : buch.stellen ?? [], stelle = stellen.findIndex(s => s.nr === nr);
  const wort = hauptwort(z).toUpperCase(), kopf = el("div", { klasse: "n-kopf" }), platz = el("div", { klasse: "n-platz" });

  // ---------- Brett ----------

  const brett = el("div", { klasse: "n-brett", role: "img", "aria-label": `Das Brett ${leute ? "in Runde" : "bei Zug"} ${nr + 1}${wort ? `, gelegt ist ${wort}` : ""}` }), felder = new Map();
  for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) {
    const feld = feldName(x, y), b = z.brett[y][x], bonus = BRETT[y][x], f = el("div", { klasse: "n-feld", style: `--mx:${-x * 23}px;--my:${-y * 31}px` });
    if (b !== ".") f.append(stein(b, y * 15 + x));
    else if (feld === "H8") f.append(teil("svg", { viewBox: "0 0 100 100", class: "stern" }, teil("path", { d: STERN })));
    else if (bonus !== ".") f.dataset.bonus = bonus;
    felder.set(feld, f);
    brett.append(f);
  }
  for (const g of z.gelegt) {
    const feld = g.slice(0, -1), f = felder.get(feld);
    f.classList.add("deins");
    f.classList.toggle("zurueck", z.art === "abgelehnt");
    f.replaceChildren(stein(g.at(-1), nummer(feld)));
  }
  brett.append(teil("svg", { class: "rahmen", viewBox: "0 0 100 100", preserveAspectRatio: "none" }, muster(), teil("path", { d: "M.2 .8C30 .2 70 1.2 99.6 .6C99.2 30 100 70 99.5 99.4C70 99.2 30 100 .5 99.3C.9 70 .1 30 .6 .2" })));
  platz.append(brett);

  // Die Kästchen vom Papier sind die Felder vom Brett, deshalb richtet sich das ganze Blatt danach. Große Felder sind zwei Karos breit.
  function einpassen() {
    const k = Math.floor(Math.min(platz.clientWidth - 12, platz.clientHeight - 12) / 15);
    if (k < 1) return;
    satzEinpassen(kopf);
    brett.classList.toggle("klein", k < 34);
    brett.style.left = `${Math.round((platz.clientWidth - 15 * k) / 2)}px`;
    brett.style.top = `${Math.round((platz.clientHeight - 15 * k) / 2)}px`;
    for (const [name, wert] of Object.entries({ k, karo: k >= 30 ? k / 2 : k, ox: platz.offsetLeft + brett.offsetLeft, oy: platz.offsetTop + brett.offsetTop })) blatt.style.setProperty(`--${name}`, `${wert}px`);
  }

  // ---------- Bänkchen und Stifte ----------

  const steine = [...z.bank], bank = el("div", { klasse: "n-bank", role: "group", "aria-label": `${leute ? "Die Steine für alle" : `Das Bänkchen von ${namen[z.wer]}`}: ${steine.map(b => b === "_" ? "Joker" : b).join(", ")}` },
    ...steine.map((b, i) => el("span", {}, steinBild(b, b === "_" ? 0 : STEINE[b][1], i * 7 + nr))));
  const zeilen = el("div", { klasse: "n-zeilen", role: "group", "aria-label": "Was lag und was auch ging" });
  const andere = () => buch.fertig[nr]?.andere.filter(a => !leute || a.art !== "gruen") ?? [], schluessel = art => `${nr}-${art}`;

  const eigeneZeile = {
    nichts: ["–", "Niemand fand etwas", "Niemand fand etwas"],
    gelegt: [wort, leute ? namen[z.wer] : z.bonus ? `Otter +${z.bonus}` : "Gelegt", `${wort}, gelegt, ${punkteText(z.punkte)}`],
    abgelehnt: [wort, "Zurückgenommen", `${wort}, zurückgenommen, 0 Punkte`],
    getauscht: ["Getauscht", steineText(z.anzahl ?? 0), `Getauscht, ${steineText(z.anzahl ?? 0)}`],
    gepasst: ["Gepasst", "", "Gepasst"]
  }[z.art];

  function zeile(art, text, klein, punkte, vorlesen) {
    const verraten = typeof text === "string", laenge = verraten ? text.length : text;
    return el("button", { type: "button", klasse: `n-zeile ${art === "eigen" ? z.art : ""}`, "data-art": art, "aria-pressed": "false", "aria-label": vorlesen, style: `--farbe:var(${FARBE[art]});--anzahl:${laenge}`, onclick: () => waehlen(art) },
      el("span", { klasse: "n-spitze" }, art === "muschel" ? bild("muschel-klein", "muschel") : bild(`stift-${art === "eigen" ? "grau" : art}`)),
      el("b", {}, ...verraten ? [text] : Array.from({ length: laenge }, () => el("i"))), el("small", {}, klein), el("span", { klasse: "punkte" }, String(punkte)));
  }
  const andereZeile = a => buch.aufgedeckt.has(schluessel(a.art)) ? zeile(a.art, a.wort, ARTEN[a.art], a.punkte, `${a.wort}, ${ARTEN[a.art]}, ${punkteText(a.punkte)}`)
    : zeile(a.art, a.wort.length, ARTEN[a.art], a.punkte, `${ARTEN[a.art]}: ein Wort mit ${a.wort.length} Buchstaben, ${punkteText(a.punkte)}. Antippen zeigt es`);
  const zeilenBauen = () => zeilen.replaceChildren(zeile("eigen", eigeneZeile[0], eigeneZeile[1], z.punkte, eigeneZeile[2]), ...andere().map(andereZeile));

  const streifen = leute?.length > 1 ? el("div", { klasse: "n-leute", role: "group", "aria-label": "Was alle gelegt haben" }, ...leute.map((l, i) =>
    el("button", { type: "button", "aria-pressed": String(i === person), "aria-label": `${namen[l.wer]}: ${l.wort}, ${punkteText(l.punkte)}`, onclick: () => i !== person && gehe({ nr, frei, person: i, still: true, weit: streifen.scrollLeft }) },
      el("small", {}, namen[l.wer]), el("b", {}, l.wort), ` ${l.punkte}`))) : null;

  // ---------- Unten: weiter und zurück ----------

  const unten = el("div", { klasse: "n-unten" });
  if (stelle >= 0) {
    const vor = stellen[stelle - 1], nach = stellen[stelle + 1];
    unten.append(knopf("‹", () => gehe(vor ? { nr: vor.nr } : { kurve: true }), "", { "aria-label": vor ? "Vorige Stelle" : "Zur Kurve" }),
      el("div", { klasse: "n-spur", role: "img", "aria-label": `Stelle ${stelle + 1} von ${stellen.length}` }, ...stellen.map((_, i) => el("i", { klasse: i <= stelle ? "da" : "" }))),
      knopf(nach ? "Weiter" : "Zum Schluss", () => gehe(nach ? { nr: nach.nr } : { schluss: true }), "haupt"));
  } else {
    unten.classList.add("frei");
    unten.append(knopf("‹", () => gehe({ nr: nr - 1, frei: true }), "", { "aria-label": leute ? "Vorige Runde" : "Voriger Zug", disabled: nr === 0 }), el("span", {}, `${leute ? "Runde" : "Zug"} ${nr + 1} von ${zuege.length}`),
      knopf("›", () => gehe({ nr: nr + 1, frei: true }), "", { "aria-label": leute ? "Nächste Runde" : "Nächster Zug", disabled: nr === zuege.length - 1 }), knopf("Zur Kurve", () => gehe({ kurve: true }), "haupt"));
  }
  const blatt = el("section", { klasse: `n-blatt n-zug ${still ? "" : "kommt"} ${leute ? "runde" : ""}` }, kopf, platz, bank, streifen, zeilen, unten);

  // ---------- Auswählen und Schreiben ----------

  let lauf = 0, gewaehlt = "eigen";
  function waehlen(art) {
    const e = buch.fertig[nr], a = andere().find(x => x.art === art), meiner = ++lauf;
    gewaehlt = art;
    const ort = leute ? `Runde ${nr + 1}${z.art === "gelegt" ? `, ${namen[z.wer]}` : ""}` : `Zug ${nr + 1}, ${namen[z.wer]}`;
    merkzettel?.remove();
    if (e) {
      // Nur zum besten Wort der Runde hat der Otter gerechnet. Zu denen der anderen sagt er etwas Eigenes.
      const nebenher = person && art === "eigen", moment = nebenher ? ["auch", { w: wort, p: z.punkte, P: punkteText(z.punkte), n: namen[z.wer] }] : momentVon(z, e, art, stellen[stelle]?.art === "muschel");
      const { haltung, satz } = buch.spruch(nebenher ? `${nr}-auch-${z.wer}` : schluessel(art), ...moment), merken = nebenher ? null : (a ?? e).merken[0];
      kopf.replaceChildren(rede(haltung, merken ? [ort, " ", el("button", { type: "button", klasse: "n-merken", "aria-expanded": "false", onclick: k => merkenZeigen(k.currentTarget, merken, art) }, `Was heißt ${merken}?`)] : ort, satz));
    } else kopf.replaceChildren(rede("heft", ort, buch.fehler ? "Ich find mein Heft nicht. Hier liegt, was ihr gelegt habt." : "Moment, ich blättere."));
    if (blatt.isConnected) satzEinpassen(kopf);
    if (a && !buch.aufgedeckt.has(schluessel(art))) {
      buch.aufgedeckt.add(schluessel(art));
      if (art === "muschel") buch.muschelMerken(a.wort);
      const alt = $(`[data-art="${art}"]`, zeilen), neu = andereZeile(a);
      // Der Knopf selbst bleibt stehen, damit er den Fokus behält und kein zweiter Tipp ins Leere geht.
      alt.setAttribute("aria-label", neu.getAttribute("aria-label"));
      $("b", alt).replaceWith($("b", neu));
    }
    for (const k of zeilen.children) k.setAttribute("aria-pressed", String(k.dataset.art === art));

    const braucht = (a ?? z).gelegt.map(g => istJoker(g.at(-1)) ? "_" : g.at(-1));
    [...bank.children].forEach((s, i) => { const j = braucht.indexOf(steine[i]); s.classList.toggle("weg", j >= 0); if (j >= 0) braucht.splice(j, 1); });
    brett.querySelectorAll(".n-buntfeld, .n-stift").forEach(e => e.remove());
    brett.classList.toggle("anders", Boolean(a));
    for (const f of felder.values()) f.classList.remove("ueberdeckt");
    if (a) malen(a, () => meiner === lauf && blatt.isConnected);
  }

  // Klebt den Merkzettel aufs Blatt oder nimmt ihn wieder weg. Das neue Wort und seine Zeile bleiben frei:
  // Er versucht es der Reihe nach über dem Bänkchen, oben auf dem Brett und an den Seiten. Quer ist oft unter den Zeilen Platz.
  let merkzettel = null;
  function merkenZeigen(schalter, wort, art) {
    const war = merkzettel?.isConnected;
    merkzettel?.remove();
    schalter.setAttribute("aria-expanded", String(!war));
    if (war) return;
    buch.angesehen.add(wort);
    merkzettel = notiz(wort);
    blatt.append(merkzettel);
    const wichtig = [...brett.querySelectorAll(art === "eigen" ? ".deins" : ".n-buntfeld"), $(`[data-art="${art}"]`, zeilen), kopf];
    const trifft = platz => {
      merkzettel.dataset.platz = platz;
      const m = merkzettel.getBoundingClientRect();
      return [...wichtig, ...platz === "unten" ? zeilen.children : []].map(f => f.getBoundingClientRect()).filter(r => r.right > m.left && r.left < m.right && r.bottom > m.top - 8 && r.top < m.bottom).length;
    };
    const plaetze = [...innerWidth > innerHeight ? ["unten"] : [], "bank", "oben", "links", "rechts"], treffer = plaetze.map(trifft);
    merkzettel.dataset.platz = plaetze[treffer.indexOf(Math.min(...treffer))];
  }

  // Der Buntstift schreibt Buchstabe für Buchstabe in die Kästchen. Um einen Joker kommt ein Kringel.
  async function malen(a, nochDa) {
    const pfade = [];
    for (const g of a.gelegt) {
      const f = felder.get(g.slice(0, -1)), b = g.at(-1), { klein, striche: s, punkte } = striche(b.toUpperCase());
      const svg = teil("svg", { viewBox: "0 -4 60 108" }, teil("g", klein ? { transform: "translate(5 21) scale(.8)" } : {}, ...s.map(d => teil("path", { d }))), ...punkte.map(d => teil("path", { d })));
      if (istJoker(b)) svg.append(teil("path", { class: "kringel", d: KRINGEL }));
      f.classList.add("ueberdeckt");
      f.append(el("span", { klasse: `n-buntfeld ${istJoker(b) ? "joker" : ""}`, style: `--farbe:var(${FARBE[a.art]})` }, svg));
      pfade.push(...svg.querySelectorAll("path"));
    }
    if (ruhig() || document.hidden) return;
    const stift = bild(`stift-${a.art === "muschel" ? "grau" : a.art}`, "n-stift");
    brett.append(stift);
    const wege = pfade.map(p => ({ p, laenge: p.getTotalLength() }));
    for (const { p, laenge } of wege) { p.style.strokeDasharray = `${laenge} ${laenge + 20}`; p.style.strokeDashoffset = laenge; p.style.opacity = 0; }
    for (const { p, laenge } of wege) {
      const dauer = Math.max(50, laenge / TEMPO), beginn = performance.now();
      p.style.opacity = "";
      ton.kratzen(dauer / 1000, 0.5);
      await new Promise(fertig => {
        const schritt = jetzt => {
          if (!nochDa()) return fertig();
          const t = document.hidden ? 1 : Math.min(1, Math.max(0, (jetzt - beginn) / dauer)), r = brett.getBoundingClientRect(), o = p.getPointAtLength(laenge * t).matrixTransform(p.getScreenCTM());
          p.style.strokeDashoffset = laenge * (1 - t);
          stift.style.translate = `${o.x - r.left}px ${o.y - r.top}px`;
          if (t < 1) requestAnimationFrame(schritt); else fertig();
        };
        requestAnimationFrame(schritt);
      });
      if (!nochDa()) return;
    }
    stift.animate([{ opacity: 1 }, { opacity: 0, transform: "translate(-30px, -20px)" }], { duration: 260, fill: "both" }).finished.then(() => stift.remove(), () => {});
  }

  zeilenBauen();
  waehlen("eigen");
  let aufhoeren = null, gerechnet = Boolean(buch.fertig[nr]) || buch.fehler;
  return {
    blatt,
    eingehaengt() { if (streifen) streifen.scrollLeft = weit; einpassen(); aufhoeren = beiGroesse(platz, einpassen); },
    // Diesen Zug hatte der Otter beim Aufschlagen noch nicht gerechnet
    neues() { if (!gerechnet && (buch.fertig[nr] || buch.fehler)) { gerechnet = true; zeilenBauen(); waehlen(gewaehlt); } },
    abbauen() { lauf++; aufhoeren?.(); }
  };
}
