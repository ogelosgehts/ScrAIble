// Ein Turnierzug: selbst legen, weitersuchen, so oft man will, auflösen. Die Auswertung steht in aufgabe.js.
// Das Brett sieht aus wie das auf dem iPad, zeigt aber nur an und meldet Tipps.

import { BAENKCHEN, JOKER_BUCHSTABEN, STEINE, bonusAuf, feldName, feldPos, naechstesFreiesFeld, weitergedreht, mischen, umlegen } from "./regeln.js";
import { THEMEN, brettVon, pruefen, urteil, rueckmeldung, warumFrage, endstand, platzUnter, schluessel, gegend, woerterDurch } from "./aufgabe.js";
import { $, el, ruhig, fragen, ticken, tastfeld, mitMaus, TIPPE, PFEIL_DREHEN, PFEILTASTEN, punkteText, aufzaehlen, dudenAdresse } from "./hilfen.js";
import { knopf, stein, titel, wortImText, istEigen, eigenesWort } from "./uebteile.js";
import { kleinesBrett, FELDNAME, UEBER_DEM_FINGER } from "./kleinbrett.js";
import * as woerterbuch from "./woerterbuch.js";
import * as ton from "./ton.js";

const TIPPS = 3;        // Punkte, Denkanstoß, Gegend. Danach heißt der Knopf „Lösung zeigen“.
const ZIEHEN_AB = 10; // ab so vielen Pixeln wird ein Stein verschoben statt gelegt

// Kleinbuchstabe oder "_" ist ein Joker, wie in daten/aufgaben.js.
function brettBauen(zeilen, tippen, versetzen) {
  const nr = feld => feldPos(feld).y * 15 + feldPos(feld).x;
  const alsStein = (b, feld, klasse) => ({ buchstabe: b.toUpperCase(), punkte: b === b.toUpperCase() ? STEINE[b][1] : 0, nr: nr(feld), klasse });
  const fest = new Map(zeilen.flatMap((zeile, y) => [...zeile].flatMap((b, x) => b === "." ? [] : [[feldName(x, y), alsStein(b, feldName(x, y), "")]])));
  const brett = kleinesBrett({ tippen, versetzen });
  // neu: Feld → Buchstabe. marke: { feld, richtung } oder null
  const zeichnen = (neu, marke) => brett.zeichnen(new Map([...fest, ...[...neu].map(([feld, b]) => [feld, alsStein(b, feld, "neu")])]), marke);
  zeichnen(new Map(), null);
  return { ...brett, zeichnen };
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
  ? `Du liegst ${punkteText(m.rueckstand)} zurück. Dein Gegenüber hat noch ${aufzaehlen([...m.gegner])}. Welcher Zug gewinnt?`
  : `Meist zählen nur die Punkte. Zieh Steine aufs Brett oder ${mitMaus ? "klicke auf ein Feld und schreib" : "tippe auf Feld und Steine"}.`;

// "A, B und C", jedes Wort zum Antippen
const antippbar = (woerter, tun) => woerter.flatMap((w, i) => [...(i ? [i === woerter.length - 1 ? " und " : ", "] : []), wortImText(w, tun)]);

// geloest(nr): der Zug war gut. aufgeloest(nr): Die Lösung war zu sehen. weiter(): nächste Aufgabe.
// teilen(zug): den eigenen Zug verschicken, siehe bildTeilen(). punkte: erster Versuch und dieser, oder nur dieser. vorEinerWoche(): nur beim Zug des Tages
export function zug(z, m, mehr) {
  const { geloest, aufgeloest, weiter, teilen, vorEinerWoche } = mehr;
  const nochDa = z.beginnen(), belegt = brettVon(m.brett), brett = brettBauen(m.brett, feldTippen, { darf: feld => !zu && gelegt.some(g => g.feld === feld), frei: feld => !belegt[feld], schieben: steinSchieben, herunter: steinHerunter });
  let gelegt = [];      // { platz, feld, b } in der Reihenfolge des Legens
  let marke = null;     // hier kommt der nächste angetippte Stein hin
  let gewaehlt = null;  // andersherum: Platz des Steins, der schon angetippt ist und noch sein Feld sucht
  let satz = null, tipps = 0, zu = false;
  const versuche = [];  // jeder andere gelegte Zug: { gelegt, punkte, platz, gut, eigen }
  let du = null;        // der Versuch, der neben der Lösung stehen wird: der letzte, aber ein guter bleibt
  let aufgedeckt = false; // Die Lösung liegt da. Auflösen geht auch, während noch nachgeschlagen wird.
  let antwort = null;   // die Rückmeldung oder die Frage nach einem Wort, solange sie dasteht. Wer etwas anfasst, sucht weiter.
  let liegt = new Map(Object.entries(belegt).map(([feld, s]) => [feld, s.buchstabe])); // was sich nachschlagen lässt: Feld → Buchstabe

  woerterbuch.laden().catch(() => {}); // schon mal holen, gebraucht wird es erst beim Legen

  // ---------- Legen ----------

  // Alles bleibt stehen und ändert nur seinen Zustand, sonst geht beim schnellen Tippen ein Stein verloren.
  const plaetze = [...m.bank].map((b, i) => el("button", { type: "button", klasse: "u-platz", "aria-label": b === "_" ? "Joker" : b, onclick: () => steinTippen(i, b) }, stein(b, i * 7 + b.codePointAt(0)), tastfeld()));
  const bank = el("div", { klasse: "u-bank", role: "group", "aria-label": "Dein Bänkchen" }, ...plaetze);
  const links = knopf("Mischen", () => gelegt.length || marke || gewaehlt !== null ? zurueckholen() : durchmischen());
  const hilfe = knopf("Tipp", tippGeben);
  const legen = knopf("Prüfen", festlegen, { klasse: "haupt" });
  const knoepfe = el("div", { klasse: "u-knoepfe" }, links, hilfe, legen);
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
    if (antwort) weiterSuchen();
    const schonDa = gelegt.findIndex(g => g.feld === feld), richtung = marke?.richtung ?? "waagerecht";
    satz = null;
    ticken();
    if (schonDa >= 0) gelegt.splice(schonDa, 1);
    if (gewaehlt !== null) return ablegen(gewaehlt, feld);
    marke = { feld, richtung: schonDa < 0 && marke?.feld === feld ? weitergedreht(richtung) ?? "waagerecht" : richtung };
    zeichnen();
  }

  const istVoll = f => Boolean(belegt[f]) || gelegt.some(g => g.feld === f);
  // Rückt die Marke aus dem Weg, wenn auf ihrem Feld jetzt ein Stein liegt.
  function markeWeiter(feld) {
    const naechstes = naechstesFreiesFeld(istVoll, feld, marke.richtung);
    marke = naechstes ? { ...marke, feld: naechstes } : null;
  }

  // Vom Brett aus gezogen: auf ein anderes Feld, auf einen eigenen Stein, dann tauschen die beiden, oder daneben
  function anfassen() {
    z.zuklappen();
    if (antwort) weiterSuchen();
    satz = null;
  }
  function steinSchieben(von, nach) {
    anfassen();
    const stein = gelegt.find(g => g.feld === von), dort = gelegt.find(g => g.feld === nach);
    if (dort) dort.feld = von;
    stein.feld = nach;
    if (marke?.feld === nach) markeWeiter(nach);
    ton.klack(0.8, { ort: (feldPos(nach).x - 7) / 7 });
    zeichnen();
  }
  function steinHerunter(feld) {
    anfassen();
    gelegt = gelegt.filter(g => g.feld !== feld);
    zeichnen();
  }

  async function steinTippen(platz, zeichen) {
    if (zu || gelegt.some(g => g.platz === platz)) return;
    ticken();
    if (antwort) weiterSuchen();
    satz = null;
    if (marke) return ablegen(platz, marke.feld);
    gewaehlt = gewaehlt === platz ? null : platz;
    zeichnen();
  }

  // Legt einen Stein auf ein Feld. Lag dort die Marke, rückt sie weiter. Wer jeden Stein selbst ablegt, bekommt keine.
  // joker: Buchstabe, falls er schon feststeht
  async function ablegen(platz, feld, joker = null) {
    let b = m.bank[platz];
    gewaehlt = null;
    if (b === "_") {
      zeichnen();
      b = joker ?? (await jokerFragen())?.toLowerCase();
      if (!b || !steht() || zu) return;
    }
    if (belegt[feld] || gelegt.some(g => g.platz === platz || g.feld === feld)) return zeichnen();
    gelegt.push({ platz, feld, b });
    ton.klack(0.8, { ort: (feldPos(feld).x - 7) / 7 });
    if (marke?.feld === feld) markeWeiter(feld); else marke = null;
    satz = null;
    zeichnen();
  }

  // ---------- Tastatur ----------

  const steht = () => nochDa() && brett.bild.isConnected;
  const tasten = new AbortController();
  window.addEventListener("keydown", e => {
    if (!steht()) return tasten.abort();
    if (zu || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]") || e.target.closest?.("input")) return;
    const zeichen = e.key.length === 1 ? e.key.toUpperCase() : e.key, pfeil = PFEILTASTEN[zeichen];
    if (zeichen === "Enter") {
      // Auf einem Knopf gilt die Eingabetaste dem Knopf. Nach einem Klick aufs Brett meint sie den ganzen Zug.
      if (e.target !== document.body && !brett.bild.contains(e.target)) return;
      e.preventDefault();
      if (!antwort && !legen.disabled) festlegen(); // sonst steht schon da, was noch fehlt
      return;
    }
    if (zeichen === "Backspace" ? !gelegt.length : pfeil ? !marke : !JOKER_BUCHSTABEN.includes(zeichen)) return;
    e.preventDefault();
    z.zuklappen();
    if (antwort) weiterSuchen();
    satz = null;
    if (zeichen === "Backspace") marke = { feld: gelegt.pop().feld, richtung: marke?.richtung ?? "waagerecht" };
    else if (pfeil) marke = { ...marke, richtung: pfeil };
    else if (!marke) satz = "Klicke zuerst auf das Feld, auf dem dein Wort anfängt.";
    else {
      const frei = b => [...m.bank].findIndex((x, i) => x === b && !gelegt.some(g => g.platz === i)), platz = frei(zeichen), joker = frei("_");
      if (platz >= 0) return ablegen(platz, marke.feld);
      if (joker >= 0) return ablegen(joker, marke.feld, zeichen.toLowerCase());
      satz = `${zeichen} liegt nicht mehr auf deinem Bänkchen.`;
    }
    zeichnen();
  }, { signal: tasten.signal });

  function zurueckholen() {
    if (zu) return;
    gelegt = [];
    marke = satz = gewaehlt = null;
    zeichnen();
  }

  function durchmischen() {
    if (ziehen) return;
    umordnen(mischen(plaetze), 240);
    ton.rasseln(0.4);
  }

  // ---------- Verschieben und aufs Brett ziehen ----------

  // Die Reihenfolge auf dem Bänkchen steht nur im Dokument. Gelegte Steine halten dort ihre Lücke frei.
  let ziehen = null, geschoben = -Infinity;

  // Jeder Stein gleitet von da, wo er gerade zu sehen ist, an seinen neuen Platz.
  function umordnen(neu, dauer) {
    const vorher = new Map(plaetze.map(p => [p, p.getBoundingClientRect()]));
    bank.classList.remove("in-bewegung");
    for (const p of plaetze) { p.classList.remove("gezogen"); p.style.transform = ""; }
    if (neu.some((p, i) => p !== bank.children[i])) bank.replaceChildren(...neu);
    if (ruhig() || !dauer) return;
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

  const mitteVon = platz => { const r = platz.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };

  bank.addEventListener("pointerdown", e => {
    const platz = e.target.closest(".u-platz");
    if (ziehen && e.isPrimary) loslassen({ type: "pointercancel", pointerId: ziehen.zeiger, timeStamp: e.timeStamp }); // das Loslassen ging verloren
    if (!platz || platz.disabled || ziehen || e.button > 0) return;
    const reihe = [...bank.children], von = reihe.indexOf(platz);
    ziehen = { platz, von, nach: von, ziel: null, zeiger: e.pointerId, x: e.clientX, y: e.clientY, orte: reihe.map(p => p.offsetLeft), mitte: mitteVon(platz), laeuft: false, ende: new AbortController() };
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
      bank.classList.add("in-bewegung");
      platz.classList.add("gezogen");
    }
    const hoeher = e.pointerType === "mouse" ? 0 : UEBER_DEM_FINGER, feld = zu ? null : brett.feldAn(e.clientX, e.clientY - hoeher);
    ziehen.ziel = feld && !belegt[feld] && !gelegt.some(g => g.feld === feld) ? feld : null;
    brett.zielZeigen(ziehen.ziel);
    if (feld) {
      // Über einem freien Feld rastet er ein, sonst schwebt er. Die anderen bleiben liegen.
      platz.style.transform = brett.ueberFeld(ziehen.ziel, { x: e.clientX, y: e.clientY - hoeher }, ziehen.mitte, platz.offsetWidth);
      ziehen.nach = von;
      for (const p of bank.children) if (p !== platz) p.style.transform = "";
      return;
    }
    platz.style.transform = `translate(${dx}px, ${zu ? Math.max(-30, Math.min(30, dy)) : dy}px)`;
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
    const { platz, von, nach, ziel, laeuft, ende } = ziehen;
    ende.abort();
    ziehen = null;
    if (!laeuft) return; // ein Tipp, den Rest erledigt der Klick
    geschoben = e.timeStamp;
    brett.zielZeigen(null);
    if (ziel && e.type === "pointerup" && !zu) {
      umordnen([...bank.children], 0);
      z.zuklappen();
      if (antwort) weiterSuchen();
      if (marke?.feld !== ziel) marke = null;
      return ablegen(plaetze.indexOf(platz), ziel);
    }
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

  // Wer noch einen Tipp erwartet und schnell weitertippt, soll nicht aus Versehen die Lösung sehen.
  async function loesungFragen() {
    const ja = await fragen("Lösung zeigen?", "", [["nein", "Weiter knobeln", "haupt"], ["ja", "Lösung zeigen"]]) === "ja";
    if (ja && steht() && !aufgedeckt) aufloesen();
  }

  function tippGeben() {
    if (tipps === TIPPS) return loesungFragen();
    if (zu) return;
    tipps++;
    if (tipps === 1) satz = m.teuer ? `Der teuerste Zug bringt ${punkteText(m.teuer.p)} und verliert.`
      : m.gier ? `Für ${punkteText(m.gier.p)} gibt es einen Zug. Aber was bleibt dir dann?` : `Der beste Zug bringt ${punkteText(m.p)}.`;
    else if (tipps === 2) satz = THEMEN[m.th][2];
    else {
      brett.flaeche.append(rechteck("u-gegend", gegend(m)));
      satz = "Schau in diese Gegend.";
    }
    zeichnen();
  }

  const felder = () => gelegt.map(g => g.feld + g.b);

  const markeText = () => `${bonusAuf(marke.feld) ? `${FELDNAME[bonusAuf(marke.feld)]}. ` : ""}${PFEIL_DREHEN}`;

  function zeichnen() {
    const p = gelegt.length ? pruefen(m, felder()) : null;
    brett.zeichnen(new Map(gelegt.map(g => [g.feld, g.b])), marke);
    plaetze.forEach((platz, i) => { const weg = gelegt.some(g => g.platz === i); platz.disabled = weg; platz.classList.toggle("weg", weg); platz.classList.toggle("gewaehlt", gewaehlt === i); });
    beschriften(links, gelegt.length || marke || gewaehlt !== null ? "Zurückholen" : "Mischen");
    beschriften(hilfe, tipps < TIPPS ? "Tipp" : "Lösung zeigen");
    legen.disabled = zu || !p?.gueltig;
    if (antwort) return z.zeigen({ oben: titel(antwort.kopf, antwort.satz) });
    const text = satz ?? (gewaehlt !== null ? `Wohin damit? ${TIPPE} auf ein Feld.` : p ? p.gueltig ? `${p.woerter.map(w => w.wort).join(", ")} ${p.woerter.length > 1 ? "brächten" : "brächte"} ${punkteText(p.punkte)}.` : p.grund
      : marke ? markeText() : lageText(m));
    z.zeigen({ oben: titel(m.th === "endspiel" ? "Der Beutel ist leer" : "Was ist der beste Zug?", text) });
  }

  // ---------- Rückmeldung ----------

  async function festlegen() {
    if (zu) return;
    const mein = felder(), { woerter, punkte } = pruefen(m, mein);
    zu = true;
    satz = "Schlage nach …";
    const warten = setTimeout(zeichnen, 200); // meistens ist die Antwort schneller
    let niemals, eigene, offen, alle;
    try {
      const was = await Promise.all(woerter.map(w => woerterbuch.auskunft(w.wort))), sind = art => [...new Set(woerter.filter((_, i) => was[i] === art).map(w => w.wort))];
      niemals = sind("niemals");
      eigene = sind("fehlt").filter(istEigen);
      offen = sind("fehlt").filter(w => !istEigen(w));
      if (!niemals.length && !offen.length) alle = await woerterbuch.zuege(m.brett, m.bank);
    } catch {
      clearTimeout(warten);
      if (!nochDa() || aufgedeckt) return;
      zu = false;
      satz = "Das Wörterbuch lädt gerade nicht. Die Lösung kannst du dir trotzdem ansehen.";
      tipps = TIPPS;
      return zeichnen();
    }
    clearTimeout(warten);
    if (!nochDa() || aufgedeckt) return;
    if (niemals.length) {
      zu = false;
      satz = [...antippbar(niemals, z.nachschlagen), ` ${niemals.length > 1 ? "gelten" : "gilt"} nicht.${niemals.some(w => w.length <= 3) ? " Kurze Wörter kennen wir alle." : ""}`];
      return zeichnen();
    }
    if (offen.length) return entscheiden(offen);
    const platz = platzUnter(alle, punkte), r = rueckmeldung(m, mein, platz), gleich = v => [...v.gelegt].sort().join() === [...mein].sort().join();
    let versuch = versuche.find(gleich); // Derselbe Zug noch einmal ist kein neuer Versuch.
    if (!versuch) versuche.push(versuch = { gelegt: mein, punkte, platz, gut: r.gut, eigen: eigene.length > 0 });
    if (r.gut || !du?.gut) du = versuch;
    if (r.gut) { geloest(m.nr); ton.klopfen(0.8); }
    if (r.art === "genau") return aufloesen();
    zu = false;
    satz = null;
    antwort = eigene.length ? { ...r, satz: [`${r.satz} `, ...antippbar(eigene, z.nachschlagen), ` ${eigene.length > 1 ? "gelten" : "gilt"}, weil du es sagst.`] } : r;
    // Die Plätze der Knöpfe bleiben gleich, nur der wichtigere wechselt. Links war eben noch „Zurückholen“, dort darf nichts verraten werden.
    const lieberAufloesen = r.gut || versuche.filter(v => !v.gut).length > 1;
    z.zeigen({ unten: [bank, el("div", { klasse: "u-knoepfe" },
      knopf("Weiter suchen", () => { weiterSuchen(); zeichnen(); }, { klasse: lieberAufloesen ? "" : "haupt" }),
      knopf("Lösung zeigen", aufloesen, { klasse: lieberAufloesen ? "haupt" : "" }))] });
    zeichnen();
  }

  // Das Wort fehlt nur in unserer Liste. Wie in der Partie entscheidet man selbst mit dem Duden, mit denselben Worten wie dort.
  // Der Duden liegt da, wo eben noch „Prüfen“ stand: Ein Tipp zu viel lässt so nichts aus Versehen gelten.
  function entscheiden(offen) {
    const eins = offen.length === 1;
    zu = false;
    satz = null;
    antwort = { kopf: `${eins ? "Gilt" : "Gelten"} ${aufzaehlen(offen)}?`,
      satz: `${eins ? "Das Wort fehlt" : "Diese Wörter fehlen"} in unserer Liste, aber die hat Lücken. Schau im Duden nach und entscheide selbst. Namen zählen nicht.` };
    z.zeigen({ unten: [bank, el("div", { klasse: "u-knoepfe" },
      knopf(eins ? "Gilt" : "Alle gelten", () => { for (const w of offen) eigenesWort(w, true); weiterSuchen(); festlegen(); }),
      knopf(eins ? "Gilt nicht" : "Eins gilt nicht", () => { weiterSuchen(); satz = "Dann such weiter. Deine Steine liegen noch da."; zeichnen(); }),
      eins ? el("a", { klasse: "knopf haupt", target: "_blank", rel: "noopener noreferrer", href: dudenAdresse(offen[0]) }, "Im Duden") : knopf("Im Duden", () => z.nachschlagen(offen), { klasse: "haupt" }))] });
    zeichnen();
  }

  function weiterSuchen() {
    antwort = null;
    z.zeigen({ unten: [bank, knoepfe] });
  }

  // ---------- Auflösen ----------

  function aufloesen() {
    zu = aufgedeckt = true;
    marke = antwort = null;
    aufgeloest(m.nr);
    brett.flaeche.querySelector(".u-gegend")?.remove();
    const u = du && urteil(m, du.gelegt), loesung = m.ent.split(","), teuerster = m.gier ?? m.teuer;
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
      z.zeigen({ oben: [...titel(kopf), el("p", { klasse: "u-rechnung" }, reihen.length > 1 ? `${reihen[an][0]}: ` : "", ...p.woerter.flatMap((w, i) => [i ? " · " : "", wortImText(w.wort, z.nachschlagen), ` ${w.punkte}`]), p.extra ? ` · alle ${BAENKCHEN} Steine ${p.extra}` : "")] });
    };
    const vergleich = el("div", { klasse: "u-vergleich" }, ...reihen.map(([wer, gelegt], i) => {
      const p = pruefen(m, gelegt), z = zusatz(gelegt);
      return knopf(el("span", {}, el("small", {}, wer), el("b", {}, p.woerter[0].wort), el("small", {}, [`${p.punkte} P.`, z].filter(Boolean).join(" · "))), () => waehlen(i));
    }));
    // Erst selbst überlegen, dann nachsehen. Die Begründung steht vorher auch für Vorlesehilfen nirgends.
    const warum = el("div", { klasse: "u-warum", tabindex: "-1" }, el("p", {}, warumFrage(m)), knopf("Warum?", () => {
      warum.replaceChildren(el("p", {}, el("b", {}, THEMEN[m.th][0]), ` ${m.satz}${danach}`));
      warum.focus({ preventScroll: true });
    }));
    z.zeigen({ unten: [warum, vergleich, el("div", { klasse: "u-knoepfe" },
      vorEinerWoche ? knopf("Rätsel von vor einer Woche", vorEinerWoche) : knopf("Noch einmal", () => zug(z, m, mehr)),
      ...(du ? [knopf("Teilen", () => teilen({ ...du, art: u.art, punkte: du === versuche[0] ? [du.punkte] : [versuche[0].punkte, du.punkte], versuch: versuche.indexOf(du) + 1, tipps }))] : []),
      knopf("Neues Rätsel", weiter, { klasse: "haupt" }))] });
    waehlen(reihen.findIndex(([, gelegt]) => gelegt === loesung)); // Danach fragt der Satz darunter.
  }

  z.zeigen({ mitte: [brett.bild], unten: [bank, knoepfe] });
  zeichnen();
}
