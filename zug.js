// Ein Turnierzug: selbst legen, mit dem besten vergleichen, weiter. Die Auswertung steht in aufgabe.js.
// Das Brett sieht aus wie das auf dem iPad, zeigt aber nur an und meldet Tipps.

import { BAENKCHEN, JOKER_BUCHSTABEN, STEINE, feldName, feldPos, naechstesFreiesFeld, mischen, umlegen } from "./regeln.js";
import { brettVon, pruefen, urteil, endstand, platzUnter, schluessel, gegend, woerterDurch } from "./aufgabe.js";
import { $, el, ruhig, ticken, tastfeld, punkteText, aufzaehlen } from "./hilfen.js";
import { knopf, stein, titel, wortImText } from "./uebteile.js";
import { kleinesBrett } from "./kleinbrett.js";
import * as woerterbuch from "./woerterbuch.js";
import * as ton from "./ton.js";

const ZIEHEN_AB = 10; // ab so vielen Pixeln wird ein Stein verschoben statt gelegt

// Kleinbuchstabe oder "_" ist ein Joker, wie in daten/aufgaben.js.
function brettBauen(zeilen, tippen) {
  const nr = feld => feldPos(feld).y * 15 + feldPos(feld).x;
  const alsStein = (b, feld, klasse) => ({ buchstabe: b.toUpperCase(), punkte: b === b.toUpperCase() ? STEINE[b][1] : 0, nr: nr(feld), klasse });
  const fest = new Map(zeilen.flatMap((zeile, y) => [...zeile].flatMap((b, x) => b === "." ? [] : [[feldName(x, y), alsStein(b, feldName(x, y), "")]])));
  const brett = kleinesBrett({ tippen, zoomen: false });
  // neu: Feld → Buchstabe. marke: { feld, senkrecht } oder null
  const zeichnen = (neu, marke) => brett.zeichnen(new Map([...fest, ...[...neu].map(([feld, b]) => [feld, alsStein(b, feld, "neu")])]),
    marke && { feld: marke.feld, richtung: marke.senkrecht ? "senkrecht" : "waagerecht" });
  zeichnen(new Map(), null);
  return { bild: brett.bild, flaeche: brett.flaeche, zeichnen };
}

// Rahmen auf dem Brett um einen Bereich
const rechteck = (klasse, { x, y, bisX, bisY }) => el("div", { klasse, style: `grid-area:${y + 1}/${x + 1}/${bisY + 2}/${bisX + 2}` });

// Fragt mit demselben Dialog wie in der Partie, wofür der Joker steht. null: abgebrochen
function jokerFragen() {
  const dialog = $("#joker");
  return new Promise(fertig => {
    dialog.returnValue = "";
    $("#joker-buchstaben").replaceChildren(...JOKER_BUCHSTABEN.map(b => el("button", { type: "button", onclick: () => dialog.close(b) }, b)));
    $("#joker-abbrechen").onclick = () => dialog.close("");
    dialog.addEventListener("close", () => fertig(dialog.returnValue || null), { once: true });
    dialog.showModal();
  });
}

const lageText = m => m.th === "endspiel"
  ? `Du liegst ${punkteText(m.rueckstand)} zurück. Gegenüber ${m.gegner.length > 1 ? "liegen" : "liegt"} noch ${aufzaehlen([...m.gegner])}. Welcher Zug gewinnt?`
  : "Tippe auf ein Feld, dann auf deine Steine, oder auf ein Wort zum Nachschlagen.";

// "A, B und C", jedes Wort zum Antippen
const antippbar = (woerter, tun) => woerter.flatMap((w, i) => [...(i ? [i === woerter.length - 1 ? " und " : ", "] : []), wortImText(w, tun)]);

// geloest(nr): der Zug war gut. weiter(): nächste Aufgabe. teilen(nr, punkte): den eigenen Zug verschicken.
export function zug(z, m, mehr) {
  const { geloest, weiter, teilen } = mehr;
  const nochDa = z.beginnen(), belegt = brettVon(m.brett), brett = brettBauen(m.brett, feldTippen);
  let gelegt = [];      // { platz, feld, b } in der Reihenfolge des Legens
  let marke = null, satz = null, tipps = 0, zu = false;
  let liegt = new Map(Object.entries(belegt).map(([feld, s]) => [feld, s.buchstabe])); // was sich nachschlagen lässt: Feld → Buchstabe

  woerterbuch.laden().catch(() => {}); // schon mal holen, gebraucht wird es erst beim Legen

  // ---------- Legen ----------

  // Alles bleibt stehen und ändert nur seinen Zustand, sonst geht beim schnellen Tippen ein Stein verloren.
  const plaetze = [...m.bank].map((b, i) => el("button", { type: "button", klasse: "u-platz", "aria-label": b === "_" ? "Joker" : b, onclick: () => steinTippen(i, b) }, stein(b, i * 7 + b.codePointAt(0)), tastfeld()));
  const bank = el("div", { klasse: "u-bank", role: "group", "aria-label": "Dein Bänkchen" }, ...plaetze);
  const links = knopf("Mischen", () => gelegt.length || marke ? zurueckholen() : durchmischen());
  const hilfe = knopf("Tipp", tippGeben);
  const legen = knopf("Legen", festlegen, { klasse: "haupt" });
  const beschriften = (k, text) => { k.firstChild.textContent = text; };

  function wortTippen(feld) {
    const woerter = woerterDurch(liegt, feld);
    ticken();
    z.nachschlagen([...new Set(woerter.map(w => w.wort))], () => brett.flaeche.querySelectorAll(".u-gesucht").forEach(r => r.remove()));
    brett.flaeche.append(...woerter.map(w => rechteck("u-gesucht", w)));
  }

  function feldTippen(feld) {
    if (liegt.has(feld)) return wortTippen(feld);
    z.zuklappen();
    if (zu) return;
    const schonDa = gelegt.findIndex(g => g.feld === feld), senkrecht = marke?.senkrecht ?? false;
    satz = null;
    ticken();
    if (schonDa >= 0) { gelegt.splice(schonDa, 1); marke = { feld, senkrecht }; ton.tupfen(0.7); }
    else marke = { feld, senkrecht: marke?.feld === feld ? !senkrecht : senkrecht };
    zeichnen();
  }

  async function steinTippen(platz, zeichen) {
    if (zu || gelegt.some(g => g.platz === platz)) return;
    ticken();
    if (!marke) { satz = "Tippe zuerst auf ein Feld."; return zeichnen(); }
    let b = zeichen;
    if (zeichen === "_") {
      b = (await jokerFragen())?.toLowerCase();
      if (!b || !nochDa() || zu || !marke) return;
    }
    gelegt.push({ platz, feld: marke.feld, b });
    const naechstes = naechstesFreiesFeld(f => belegt[f] || gelegt.some(g => g.feld === f), marke.feld, marke.senkrecht ? "senkrecht" : "waagerecht");
    ton.klack(0.8, { ort: (feldPos(marke.feld).x - 7) / 7 });
    marke = naechstes && { feld: naechstes, senkrecht: marke.senkrecht };
    satz = null;
    zeichnen();
  }

  function zurueckholen() {
    if (gelegt.length) ton.tupfen();
    gelegt = [];
    marke = satz = null;
    zeichnen();
  }

  function durchmischen() {
    if (ziehen) return;
    umordnen(mischen(plaetze), 240);
    ton.gleiten();
  }

  // ---------- Verschieben ----------

  // Die Reihenfolge auf dem Bänkchen steht nur im Dokument. Gelegte Steine halten dort ihre Lücke frei.
  let ziehen = null, geschoben = -Infinity;

  // Jeder Stein gleitet von da, wo er gerade zu sehen ist, an seinen neuen Platz.
  function umordnen(neu, dauer) {
    const vorher = new Map(plaetze.map(p => [p, p.getBoundingClientRect()]));
    bank.classList.remove("in-bewegung");
    for (const p of plaetze) { p.classList.remove("gezogen"); p.style.transform = ""; }
    if (neu.some((p, i) => p !== bank.children[i])) bank.replaceChildren(...neu);
    if (ruhig()) return;
    for (const [p, alt] of vorher) {
      const r = p.getBoundingClientRect(), dx = alt.left - r.left, dy = alt.top - r.top;
      if (dx || dy) p.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: dauer, easing: "ease-in-out" });
    }
  }

  // Wie auf dem Bänkchen in der Partie: In eine Lücke gelegt bleibt alles andere liegen, sonst rücken die Steine auf.
  function verschoben(von, nach) {
    const reihe = [...bank.children], luecken = reihe.filter(p => p.disabled);
    return umlegen(reihe.map(p => p.disabled ? null : p), von, nach).map(p => p ?? luecken.shift());
  }

  bank.addEventListener("pointerdown", e => {
    const platz = e.target.closest(".u-platz");
    if (!platz || platz.disabled || ziehen || e.button > 0) return;
    const reihe = [...bank.children], von = reihe.indexOf(platz);
    ziehen = { platz, von, nach: von, zeiger: e.pointerId, x: e.clientX, y: e.clientY, orte: reihe.map(p => p.offsetLeft), laeuft: false, ende: new AbortController() };
    // Am Fenster, denn eine Maus kann das Bänkchen verlassen, bevor das Ziehen beginnt.
    const { signal } = ziehen.ende;
    window.addEventListener("pointermove", bewegen, { signal });
    window.addEventListener("pointerup", loslassen, { signal });
    window.addEventListener("pointercancel", loslassen, { signal });
  });
  const bewegen = e => {
    if (e.pointerId !== ziehen?.zeiger) return;
    const { platz, von, orte } = ziehen, dx = e.clientX - ziehen.x, dy = e.clientY - ziehen.y;
    if (!ziehen.laeuft) {
      if (Math.hypot(dx, dy) < ZIEHEN_AB) return;
      ziehen.laeuft = true;
      try { bank.setPointerCapture(e.pointerId); } catch { /* Zeiger schon wieder weg */ }
      ticken();
      ton.tupfen(0.5);
      bank.classList.add("in-bewegung");
      platz.classList.add("gezogen");
    }
    platz.style.transform = `translate(${dx}px, ${Math.max(-30, Math.min(30, dy))}px)`;
    const abstand = i => Math.abs(orte[i] - orte[von] - dx);
    const nach = orte.reduce((nah, _, i) => abstand(i) < abstand(nah) ? i : nah, 0);
    if (nach !== ziehen.nach) ticken(4);
    ziehen.nach = nach;
    // Die anderen Steine zeigen schon, wohin sie ausweichen würden.
    const neu = verschoben(von, nach);
    [...bank.children].forEach((p, i) => { if (p !== platz) p.style.transform = `translateX(${orte[neu.indexOf(p)] - orte[i]}px)`; });
  };
  const loslassen = e => {
    if (e.pointerId !== ziehen?.zeiger) return;
    const { von, nach, laeuft, ende } = ziehen;
    ende.abort();
    ziehen = null;
    if (!laeuft) return; // ein Tipp, den Rest erledigt der Klick
    geschoben = e.timeStamp;
    umordnen(e.type === "pointerup" ? verschoben(von, nach) : [...bank.children], 140);
    ton.klack(0.45, { wann: 0.1, ort: (nach - 3) / 3 });
    ticken(10);
  };
  // Sonst hält Chrome schwungvolles Loslassen für Wischen mit Nachlauf und verschluckt den nächsten Tipp.
  bank.addEventListener("touchmove", e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  // Nach dem Verschieben kommt je nach Browser noch ein Klick. Der soll den Stein nicht legen.
  bank.addEventListener("click", e => {
    if (e.timeStamp - geschoben > 80) return;
    e.stopPropagation();
    e.preventDefault();
  }, true);

  function tippGeben() {
    tipps++;
    if (tipps === 1) satz = m.teuer ? `Der teuerste Zug bringt ${punkteText(m.teuer.p)} und verliert.`
      : m.gier ? `Für ${punkteText(m.gier.p)} gibt es einen Zug. Aber was bleibt dir dann?` : `Der beste Zug bringt ${punkteText(m.p)}.`;
    else if (tipps === 2) {
      brett.flaeche.append(rechteck("u-gegend", gegend(m)));
      satz = "Schau in diese Gegend.";
    } else return aufloesen(null);
    zeichnen();
  }

  const felder = () => gelegt.map(g => g.feld + g.b);

  function zeichnen() {
    const p = gelegt.length ? pruefen(m, felder()) : null;
    brett.zeichnen(new Map(gelegt.map(g => [g.feld, g.b])), marke);
    plaetze.forEach((platz, i) => { const weg = gelegt.some(g => g.platz === i); platz.disabled = weg; platz.classList.toggle("weg", weg); });
    beschriften(links, gelegt.length || marke ? "Zurückholen" : "Mischen");
    beschriften(hilfe, tipps < 2 ? "Tipp" : "Auflösen");
    legen.disabled = zu || !p?.gueltig;
    const text = satz ?? (p ? p.gueltig ? `${p.woerter.map(w => w.wort).join(", ")}: ${punkteText(p.punkte)}` : p.grund
      : marke && m.th !== "endspiel" ? "Noch ein Tipp aufs Feld dreht den Pfeil." : lageText(m));
    z.zeigen({ oben: titel(m.th === "endspiel" ? "Der Beutel ist leer" : "Was legst du?", text) });
  }

  // ---------- Vergleichen ----------

  async function festlegen() {
    if (zu) return;
    const mein = felder(), { woerter, punkte } = pruefen(m, mein);
    zu = true;
    satz = "Schlage nach …";
    const warten = setTimeout(zeichnen, 200); // meistens ist die Antwort schneller
    let ungueltig, alle;
    try {
      const gelten = await Promise.all(woerter.map(w => woerterbuch.gilt(w.wort)));
      ungueltig = [...new Set(woerter.filter((_, i) => !gelten[i]).map(w => w.wort))];
      if (!ungueltig.length) alle = await woerterbuch.zuege(m.brett, m.bank);
    } catch {
      clearTimeout(warten);
      if (!nochDa()) return;
      zu = false;
      satz = "Das Wörterbuch lädt gerade nicht. Auflösen geht trotzdem.";
      tipps = Math.max(tipps, 2);
      return zeichnen();
    }
    clearTimeout(warten);
    if (!nochDa()) return;
    if (ungueltig.length) {
      zu = false;
      satz = [...antippbar(ungueltig, z.nachschlagen), ` ${ungueltig.length > 1 ? "stehen" : "steht"} nicht im Wörterbuch.`];
      return zeichnen();
    }
    aufloesen({ gelegt: mein, punkte, platz: platzUnter(alle, punkte) });
  }

  // du: { gelegt, punkte, platz } oder null, wenn ohne eigenen Zug aufgelöst wird
  function aufloesen(du) {
    zu = true;
    marke = null;
    brett.flaeche.querySelector(".u-gegend")?.remove();
    const u = du && urteil(m, du.gelegt), loesung = m.ent.split(","), teuerster = m.gier ?? m.teuer;
    if (u?.gut) geloest(m.nr);
    const reihen = [[u?.genau ? "Du" : "Lösung", loesung]];
    if (du && !u.genau) reihen.unshift(["Du", du.gelegt]);
    if (teuerster && !(du && schluessel(du.gelegt) === schluessel(teuerster.ent.split(",")))) reihen.push(["Teuerster", teuerster.ent.split(",")]);

    const zusatz = gelegt => {
      if (m.th === "endspiel") {
        const ende = endstand(m, gelegt);
        return ende === null ? "Ende offen" : `Ende ${ende > 0 ? "+" : ende < 0 ? "−" : "±"}${Math.abs(ende)}`;
      }
      return du && gelegt === du.gelegt ? `Platz ${du.platz}` : null;
    };
    const kopf = u?.kopf ?? "Die Lösung";
    const danach = m.sim?.[2] > m.sim?.[3] ? ` Danach bringt der nächste Zug im Schnitt ${m.sim[2]} statt ${m.sim[3]} Punkte.` : "";

    const waehlen = an => {
      const gelegt = reihen[an][1], p = pruefen(m, gelegt);
      const neu = new Map(gelegt.map(g => [g.slice(0, -1), g.at(-1)]));
      brett.zeichnen(neu, null);
      liegt = new Map([...Object.entries(belegt).map(([feld, s]) => [feld, s.buchstabe]), ...neu]);
      vergleich.childNodes.forEach((k, i) => k.setAttribute("aria-pressed", String(i === an)));
      z.zeigen({ oben: [...titel(kopf), el("p", { klasse: "u-rechnung" }, ...p.woerter.flatMap((w, i) => [i ? " · " : "", wortImText(w.wort, z.nachschlagen), ` ${w.punkte}`]), p.extra ? ` · alle ${BAENKCHEN} Steine ${p.extra}` : ""), el("p", {}, m.satz + danach)] });
    };
    const vergleich = el("div", { klasse: "u-vergleich" }, ...reihen.map(([wer, gelegt], i) => {
      const p = pruefen(m, gelegt), z = zusatz(gelegt);
      return knopf(el("span", {}, el("small", {}, wer), el("b", {}, p.woerter[0].wort), el("small", {}, [`${p.punkte} P.`, z].filter(Boolean).join(" · "))), () => waehlen(i));
    }));
    z.zeigen({ unten: [vergleich, el("div", { klasse: "u-knoepfe" },
      knopf("Noch einmal", () => zug(z, m, mehr)),
      ...(du ? [knopf("Teilen", () => teilen(m.nr, du.punkte))] : []),
      knopf("Nächster Zug", weiter, { klasse: "haupt" }))] });
    waehlen(0);
    if (u?.gut) ton.klopfen(0.8);
  }

  z.zeigen({ mitte: [brett.bild], unten: [bank, el("div", { klasse: "u-knoepfe" }, links, hilfe, legen)] });
  zeichnen();
}
