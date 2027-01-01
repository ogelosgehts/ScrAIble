// Die Tribüne auf dem Bildschirm: Wer übers Internet zuschaut, setzt hier Muscheln auf den nächsten Zug. Die Regeln dazu stehen in tipps.js.
// Alle auf der Tribüne sitzen in einem eigenen Nebenraum. Wer mitspielt, verbindet sich nie dorthin und merkt nichts davon.

import { $, el, lesen, schreiben, melden, schliessKnopf, danebenSchliesst, einsetzen, beiTun, otterBild, aufzaehlen, punkteText, wessen, ticken, ruhig } from "./hilfen.js";
import { saubererName } from "./partie.js";
import { ohneTeam } from "./teams.js";
import { zufallsId } from "./verbindung.js";
import { nebenraum } from "./nebenraum.js";
import { ANFANG, EINSAETZE, BEREICHE, SERIE_AB, partieVon, leererZettel, wasText, quoteText, quoten, siegAngebot, darfTippen, darfSiegTippen, tippen, siegTippen, rechnen, rangliste, ehrungen, zettelPasst, gezogene } from "./tipps.js";
import * as ton from "./ton.js";

const RUF_MS = 4600;      // so lange steht oben, wer richtig lag
const SPERRE_MS = 700;    // Hat gerade jemand gelegt, war der Tipp noch für den Zug davor gemeint.
const FLIEGEN_HOECHSTENS = 9;
const GROSS_AB = 10;      // So viel Gewinn auf einmal: Dann schüttet es, und ein Otter jubelt mit.

let p = null;             // wem hier zugeschaut wird: { netz, stand, sichern, zeichnen, da, wort }, kommt bei jedem Zeigen neu
let raum = null, raumVon = null, alle = {}, still = false;
let gesehen = null;       // { partie, nr, ende }: der letzte Zug, zu dem schon gesagt ist, wer richtig lag
let blatt = null, sperreBis = 0, blattZug = null, mitraetseln = null;
let einsatz = EINSAETZE[1];

const muschel = (klasse = "") => el("img", { klasse: `muschel ${klasse}`, src: "bilder/nachlese/muschel-klein.webp", alt: "", draggable: "false" });
const vorzeichen = n => n > 0 ? `+${n}` : String(n).replace("-", "−");
const name = i => p.stand.spieler[i].name;

// ---------- Hinsetzen und gehen ----------

// neu: { netz, stand, sichern, zeichnen, da, wort, gewonnen(plus, gross) }. gewonnen: sagt es allen, siehe zurufe.js. da: Gibt es gerade eine Verbindung? wort: { wort, punkte }, was beim Miträtseln
// für die Person am Zug daliegt, oder null
export function zuschauen(neu) {
  p = neu;
  if (raumVon === p.netz.raum) return blattMalen();
  raum?.beenden();
  raumVon = p.netz.raum;
  alle = {};
  raum = nebenraum({ einladung: { raum: p.netz.raum, schluessel: p.netz.schluessel }, zweck: "tribuene", passt: zettelPasst, aufNeues(eintraege) {
    alle = eintraege;
    if (!p || still) return;
    p.zeichnen();
    blattMalen();
  } });
  if (mein()) { still = true; raum.setzen(p.netz.tribuene.id, mein()); still = false; } // der Nebenraum vergisst beim Neuladen, was von hier kam
}
export function weg() {
  if (!p) return;
  raum?.beenden();
  blatt?.close();
  $("#tribuenenruf")?.remove();
  regen?.remove();
  p = raum = raumVon = gesehen = null;
  alle = {};
}

// Der eigene Zettel in dieser Partie oder null, solange man noch nicht getippt hat
const mein = () => { const z = p.netz.tribuene?.zettel; return z?.partie === partieVon(p.stand) && (z.tipps.length || z.sieg) ? z : null; };
const meineId = () => p.netz.tribuene?.id;
const letzter = () => gezogene(p.stand).at(-1) ?? null;

// Solange das Wort noch landet und gezählt wird, steht hier der Stand davor. Sonst wüsste man schon, wie es ausgeht.
function gezeigterStand() {
  const { stand } = p, z = letzter();
  return gesehen?.partie === partieVon(stand) && z?.zugNr > gesehen.nr ? { ...stand, phase: "legen", zugNr: z.zugNr, verlauf: stand.verlauf.filter(v => v.zugNr < z.zugNr) } : stand;
}

// ---------- Neben dem Brett ----------

export function zeile({ knapp = false } = {}) {
  if (!p || !mein()) return null;
  const { muscheln, offen, serie } = rechnen(mein(), gezeigterStand());
  return el("p", { klasse: "hinweis muschelzeile" }, muschel(), ` ${muscheln}`, offen ? ` · ${wasText(offen.was)} ${quoteText(offen.q)}` : !knapp && serie > 1 ? ` · ${serie} Treffer in Folge` : "");
}
export function knopf() {
  if (!p) return null;
  const { muscheln, offen } = rechnen(mein(), gezeigterStand());
  return el("button", { type: "button", "data-tun": "tribuene", klasse: `tippknopf${offen ? " getippt" : " haupt"}`, "aria-label": offen ? `Dein Tipp: ${wasText(offen.was)}. Ändern` : `Tippen. Du hast ${muscheln} Muscheln` },
    muschel(), el("span", {}, offen ? wasText(offen.was) : "Tippen"));
}
export const siegerKnopf = () => p && rangliste(alle, p.stand).length ? el("button", { type: "button", "data-tun": "tribuene", klasse: "tippknopf" }, muschel(), el("span", {}, "Tribüne")) : null;

// ---------- Das Blatt zum Tippen ----------

export function oeffnen(mehr = {}) {
  if (!p || blatt) return;
  mitraetseln = mehr.mitraetseln;
  const d = blatt = el("dialog", { klasse: "frage tribuene" }, el("div", { klasse: "t-inhalt" }));
  d.addEventListener("close", () => { d.remove(); if (blatt === d) blatt = null; });
  danebenSchliesst(d);
  beiTun(d, tun);
  blattZug = null;
  blattMalen();
  document.body.append(d);
  d.showModal();
}

function tun(was, knopf) {
  const [art, wert] = was.split("=");
  if (art === "zu") return blatt.close();
  if (art === "raetseln") { blatt.close(); return mitraetseln?.(); }
  if (art === "einsatz") { einsatz = Number(wert); ticken(); return blattMalen(); }
  setzen(art, wert, knopf);
}

async function setzen(art, wert, knopf) {
  if (performance.now() < sperreBis) return;
  const kennung = () => `${partieVon(p.stand)} ${p.stand.zugNr}`, zug = kennung(), wieHeisst = mein()?.name ?? await wieHeisstDu(p.netz, "So stehst du auf der Tribüne.");
  if (!wieHeisst || !p) return;
  if (kennung() !== zug) return melden("Zu spät, es ging schon weiter.");
  if (!p.da) return melden("Gerade keine Verbindung. Versuch es gleich noch einmal.");
  const vorher = mein() ?? leererZettel(wieHeisst, p.stand), nachher = art === "sieg" ? siegTippen(vorher, p.stand, Number(wert), einsatz) : tippen(vorher, p.stand, wert, einsatz);
  if (nachher === vorher) return;
  p.netz.tribuene = { id: meineId() ?? zufallsId(12), zettel: nachher };
  p.sichern();
  ticken();
  const dazu = art === "sieg" || nachher.tipps.some(t => t[0] === p.stand.zugNr);
  if (dazu) { ton.klack(0.6); fliegen($(".t-konto", blatt), knopf, Math.min(einsatz, 5)); }
  raum.setzen(meineId(), nachher);
}

// Wer nie selbst gespielt hat, hat noch keinen Namen. Liefert null, wenn jemand lieber keinen sagt.
export const wieHeisstDu = async (netz, wozu) => netz.tribuene?.zettel?.name ?? netz.person ?? netz.name ?? (saubererName(lesen("name")) || await nachNamenFragen(wozu));
function nachNamenFragen(wozu) {
  return new Promise(fertig => {
    const feld = el("input", { klasse: "feldtext", maxlength: "16", autocomplete: "off", autocapitalize: "words", "aria-label": "Dein Name", placeholder: "Dein Name", required: true });
    const d = el("dialog", { klasse: "frage" }, el("div", { klasse: "menue-kopf" }, el("h2", {}, "Wie heißt du?"), schliessKnopf(() => d.close())),
      el("p", {}, wozu),
      el("form", { klasse: "knoepfe", onsubmit(e) { e.preventDefault(); const n = saubererName(feld.value); if (!n) return; schreiben("name", n); d.returnValue = n; d.close(n); } }, feld, el("button", { klasse: "haupt" }, "Los geht’s")));
    d.addEventListener("close", () => { d.remove(); fertig(d.returnValue || null); });
    danebenSchliesst(d);
    document.body.append(d);
    d.showModal();
  });
}

function blattMalen() {
  if (!blatt || !p) return;
  const { stand } = p, zug = `${partieVon(stand)} ${stand.zugNr} ${stand.phase}`;
  if (blattZug !== null && blattZug !== zug) sperreBis = performance.now() + SPERRE_MS;
  blattZug = zug;
  einsetzen($(".t-inhalt", blatt), ...stand.phase === "ende" ? siegertafel() : tippblatt());
}
const blattKopf = (text, konto) => el("div", { klasse: "menue-kopf" }, el("h2", {}, text), konto === null ? null : el("b", { klasse: "t-konto", "aria-label": `Du hast ${konto} Muscheln` }, muschel(), String(konto)), el("button", { type: "button", klasse: "zu", "aria-label": "Schließen", "data-tun": "zu" }, "✕"));

function tippblatt() {
  const { stand, wort } = p, ich = rechnen(mein(), stand), dran = name(stand.amZug), geht = darfTippen(stand), frei = ich.muscheln + (ich.offen?.einsatz ?? 0);
  const q = quoten(stand), eigenesWort = ich.offen?.was.startsWith("w:") ? ich.offen.was.slice(2) : null;
  const wahl = (was, text, quote, klein = null, klasse = "") => {
    const meins = ich.offen?.was === was;
    return el("button", { type: "button", "data-tun": `tipp=${was}`, klasse: `t-wahl ${klasse}${meins ? " meins" : ""}`, "aria-pressed": String(meins), disabled: !geht || frei < 1 },
      el("b", {}, text), klein ? el("small", {}, klein) : null, meins ? einsatzBild(ich.offen.einsatz) : null, el("span", { klasse: "t-quote" }, quoteText(meins ? ich.offen.q : quote)));
  };
  const eigenes = wort && wort.wort !== eigenesWort ? wahl(`w:${wort.wort}`, wort.wort, q.w, `Genau dieses Wort, ${punkteText(wort.punkte)}`, "breit") : null;
  return [
    blattKopf(`Was macht ${dran}?`, ich.muscheln),
    el("p", { klasse: "t-satz" }, !geht ? stand.phase === "legen" ? "Das Wort kam schon einmal. Beim nächsten Zug geht es weiter." : "Gerade wird nachgeschlagen." : ich.offen ? "Dein Tipp steht. Noch mal antippen nimmt ihn zurück."
      : ich.muscheln < 1 ? "Alles gesetzt. Nach diesem Zug findest du wieder eine Muschel." : mein() ? "Triffst du, kommt dein Einsatz mal so viel zurück." : `Setz Muscheln auf den nächsten Zug. Triffst du, kommt dein Einsatz mal so viel zurück. Du fängst mit ${ANFANG} an.`),
    el("div", { klasse: "t-einsatz", role: "group", "aria-label": "Einsatz" }, el("span", {}, "Einsatz"), ...EINSAETZE.map(n => el("button", { type: "button", "data-tun": `einsatz=${n}`, "aria-pressed": String(n === einsatz), "aria-label": n === 1 ? "1 Muschel" : `${n} Muscheln` }, muschel(), String(n)))),
    el("div", { klasse: "t-raster" }, ...BEREICHE.map(([was, text]) => wahl(was, text, q[was], "Punkte")), wahl("n", "Kein Wort", q.n, "tauscht oder passt"),
      eigenesWort ? wahl(`w:${eigenesWort}`, eigenesWort, q.w, "Genau dieses Wort", "breit") : null, eigenes,
      !eigenesWort && !eigenes && geht && mitraetseln ? el("button", { type: "button", "data-tun": "raetseln", klasse: "t-wahl breit" }, el("b", {}, "Genau ein Wort"), el("small", {}, `Leg es mit ${/^Team |[sßxz]$/i.test(dran) ? `den Steinen von ${dran}` : `${wessen(dran)} Steinen`}`), el("span", { klasse: "t-quote" }, quoteText(q.w))) : null),
    ...siegerWahl(ich),
    ...letzteTipps(),
    ...tribuenenListe()
  ];
}
const einsatzBild = n => el("span", { klasse: "t-gesetzt", "aria-label": `${n} gesetzt` }, ...Array.from({ length: n }, () => muschel()));

function siegerWahl(ich) {
  const { stand } = p, geht = darfSiegTippen(stand), q = siegAngebot(mein(), stand);
  if (!geht && !ich.sieg) return [];
  const spaeter = mein()?.sieg && mein().sieg[0] !== stand.zugNr;
  return [el("h3", {}, "Wer gewinnt?"), geht && spaeter ? el("p", { klasse: "t-satz" }, "Umentscheiden geht noch, bringt aber etwas weniger.") : null,
    el("div", { klasse: "t-raster" }, ...stand.spieler.flatMap((s, i) => {
      const meins = ich.sieg?.wer === i;
      return q[i] || meins ? [el("button", { type: "button", "data-tun": `sieg=${i}`, klasse: `t-wahl${meins ? " meins" : ""}`, "aria-pressed": String(meins), disabled: !geht || ich.muscheln + (ich.sieg?.einsatz ?? 0) < 1 },
        el("b", {}, s.team ? ohneTeam(s.name) : s.name), el("small", {}, punkteText(s.punkte)), meins ? einsatzBild(ich.sieg.einsatz) : null, el("span", { klasse: "t-quote" }, quoteText(meins ? ich.sieg.q : q[i])))] : [];
    }))];
}

// Worauf die anderen gesetzt haben, sieht man erst, wenn der Zug da ist. [{ name, ich, was, trifft, plus }]
function tippsZu(nr) {
  return rangliste(alle, p.stand).flatMap(l => l.zuege.has(nr) ? [{ name: l.name, ich: l.id === meineId(), ...l.zuege.get(nr) }] : []).sort((a, b) => b.plus - a.plus);
}
const zugText = z => z.art === "gelegt" ? `${name(z.wer)}: ${z.woerter[0].wort}, ${punkteText(z.punkte)}` : `${name(z.wer)} hat ${z.art === "gepasst" ? "gepasst" : "getauscht"}`;
const tippZeile = t => el("li", { klasse: t.trifft ? "trifft" : "" }, el("b", {}, t.ich ? "Du" : t.name), el("span", {}, wasText(t.was)), el("i", {}, vorzeichen(t.plus)));
function letzteTipps() {
  const z = letzter(), tipps = z ? tippsZu(z.zugNr) : [];
  return tipps.length ? [el("h3", {}, zugText(z)), el("ul", { klasse: "t-tipps" }, ...tipps.map(tippZeile))] : [];
}
function tribuenenListe() {
  const liste = rangliste(alle, p.stand);
  if (!liste.length) return [];
  return [el("h3", {}, "Auf der Tribüne"), el("ol", { klasse: "t-liste" }, ...liste.map(l => el("li", { klasse: l.id === meineId() ? "ich" : "" }, el("i", {}, `${l.platz}.`), el("b", {}, l.name),
    el("small", {}, l.offen ? "getippt" : l.serie > 1 ? `${l.serie} Treffer in Folge` : ""), el("span", {}, String(l.reich), muschel()))))];
}

function siegertafel() {
  const liste = rangliste(alle, p.stand), vorn = liste.filter(l => l.platz === 1);
  if (!liste.length) return [blattKopf("Die Tribüne", null), el("p", {}, "Diesmal hat niemand getippt.")];
  const sieg = liste.filter(l => l.sieg?.trifft).map(l => l.id === meineId() ? "Du" : l.name), ehren = ehrungen(liste);
  return [blattKopf("Die Tribüne", null),
    el("div", { klasse: "t-sieg" }, otterBild("muschel"), el("div", {}, el("h3", {}, liste.length === 1 ? `${vorn[0].muscheln} Muscheln` : `${aufzaehlen(vorn.map(l => l.name))} ${vorn.length > 1 ? "haben" : "hat"} die meisten Muscheln`),
      sieg.length ? el("p", {}, sieg.length === 1 && sieg[0] === "Du" ? "Und du wusstest, wer gewinnt." : `Wusste${sieg.length > 1 ? "n" : ""}, wer gewinnt: ${aufzaehlen(sieg)}.`) : null)),
    el("ol", { klasse: "t-liste" }, ...liste.map(l => el("li", { klasse: l.id === meineId() ? "ich" : "" }, el("i", {}, `${l.platz}.`), el("b", {}, l.name), el("small", {}, l.getippt ? `${l.treffer} von ${l.getippt} richtig` : ""), el("span", {}, String(l.reich), muschel())))),
    ehren.length ? el("dl", { klasse: "t-ehren" }, ...ehren.map(([titel, wer, was]) => el("div", {}, el("dt", {}, titel), el("dd", {}, el("b", {}, wer), ` ${was}`)))) : null];
}

// ---------- Nach dem Zug ----------

// Sagt, wer richtig lag, sobald der Zug zu sehen ist. Nach dem Neuladen nicht noch einmal.
export function aufloesen() {
  if (!p) return;
  const { stand } = p, z = letzter(), partie = partieVon(stand), nr = z?.zugNr ?? 0, ende = stand.phase === "ende", vorher = gesehen;
  gesehen = { partie, nr, ende };
  if (vorher && (vorher.partie !== partie || nr < vorher.nr)) $("#tribuenenruf")?.remove(); // zurückgenommen oder schon die nächste Partie
  if (!vorher || vorher.partie !== partie) return;
  const neu = nr > vorher.nr, vorbei = ende && !vorher.ende;
  if (!neu && !vorbei) return;
  p.zeichnen();
  if (!mein()) return;
  const tipps = neu ? tippsZu(nr) : [], ich = tipps.find(t => t.ich), sieg = vorbei ? rechnen(mein(), stand).sieg : null, plus = (ich?.plus ?? 0) + (sieg?.trifft ? sieg.plus : 0);
  if (tipps.length || sieg) rufen(z, tipps, ich, sieg);
  if (plus > 0) {
    ton.klack(0.7);
    fliegen($("#spiel-brett"), blatt ? $(".t-konto", blatt) ?? blatt : $(".muschelzeile img") ?? $(".tippknopf img") ?? $("#spiel-lage"), plus); 
    const gross = plus >= GROSS_AB || Boolean(sieg?.trifft) || Boolean(ich?.trifft && ich.was.startsWith("w:"));
    regnen(plus, gross);
    p.gewonnen(plus, gross);
  }
}

function trost(tipp, z) {
  const i = BEREICHE.findIndex(([b]) => b === tipp.was), da = z.art === "gelegt" ? BEREICHE.findIndex(([, , von, bis]) => Math.max(0, z.punkte) >= von && z.punkte <= bis) : -1;
  return i >= 0 && da >= 0 && Math.abs(i - da) === 1 ? "Knapp daneben" : "Diesmal nicht";
}
let rufEnde = null;
function rufen(z, tipps, ich, sieg) {
  if (blatt) return; // dort steht es unter dem letzten Zug
  $("#tribuenenruf")?.remove();
  const serie = ich?.trifft ? rechnen(mein(), p.stand).serie : 0, andere = tipps.filter(t => !t.ich);
  const gross = ich ? ich.trifft ? ich.was.startsWith("w:") ? "Volltreffer!" : "Richtig!" : trost(ich, z) : null;
  const ruf = el("div", { id: "tribuenenruf", role: "status", klasse: ich?.trifft || sieg?.trifft ? "trifft" : "" },
    gross ? el("p", { klasse: "r-ich" }, el("b", {}, gross), el("span", {}, vorzeichen(ich.plus), muschel())) : null,
    serie >= SERIE_AB ? el("p", {}, `${serie} Treffer in Folge, das gibt extra`) : null,
    sieg ? el("p", { klasse: "r-ich" }, el("b", {}, sieg.trifft ? `Richtig, ${name(sieg.wer)} gewinnt!` : `${name(sieg.wer)} war es nicht`), sieg.trifft ? el("span", {}, vorzeichen(sieg.plus), muschel()) : null) : null,
    andere.length ? el("ul", { klasse: "t-tipps" }, ...andere.slice(0, 2).map(tippZeile), andere.length > 2 ? el("li", {}, el("span", {}, `und ${andere.length - 2} mehr`)) : null) : null);
  // Auf dem Brett, aber nicht über dem Wort, um das es geht. Der Text daneben bleibt frei.
  const r = $("#spiel-brett").getBoundingClientRect(), tief = (z?.felder ?? []).some(f => Number(f.slice(1)) > 8);
  ruf.style.left = `${r.width ? r.left + r.width / 2 : innerWidth / 2}px`;
  if (!r.width) ruf.style.top = "80px"; else if (tief) ruf.style.top = `${r.top + 12}px`; else ruf.style.bottom = `${innerHeight - r.bottom + 12}px`;
  document.body.append(ruf);
  clearTimeout(rufEnde);
  rufEnde = setTimeout(async () => {
    if (!ruhig()) await ruf.animate([{ opacity: 1, translate: "-50% 0" }, { opacity: 0, translate: "-50% -14px" }], { duration: 260, easing: "ease-in" }).finished.catch(() => {});
    ruf.remove();
  }, RUF_MS);
}

// Wer richtig lag, steht im Perlenregen. Je größer der Gewinn, desto mehr fällt. gross: Es schüttet, und ein Otter springt dazu.
// Der Regen liegt über allem, auch über dem offenen Blatt. Jeder Tipp geht hindurch.
let regen = null;
// wer: Jemand anderes hat gewonnen. Regnet es hier schon, bleibt es dabei.
export function regnen(plus, gross, wer = null) {
  if (ruhig() || document.hidden || wer && regen) return;
  regen?.remove();
  const meiner = regen = el("div", { klasse: "perlenregen", popover: "manual", "aria-hidden": "true" }), zahl = gross ? Math.min(110, 60 + plus) : 14 + 2 * plus, ueber = gross ? 1900 : 700;
  const laeufe = Array.from({ length: zahl }, (_, i) => {
    const tropfen = i % 4 ? el("i", { klasse: `perle p${i % 3}` }) : muschel(), gr = 12 + Math.random() * (gross ? 24 : 14), weit = (Math.random() - 0.5) * 120, dreh = (Math.random() - 0.5) * 720;
    tropfen.style.cssText = `left:${Math.random() * 100}%;width:${gr}px`;
    meiner.append(tropfen);
    return () => tropfen.animate([{ translate: "0 -50px", rotate: "0deg", easing: "cubic-bezier(.5, 0, .9, .6)" }, { translate: `${weit * 0.7}px ${innerHeight - gr}px`, rotate: `${dreh * 0.8}deg`, offset: 0.72, easing: "ease-out" },
      { translate: `${weit * 0.9}px ${innerHeight - gr - 50 - Math.random() * 70}px`, rotate: `${dreh * 0.9}deg`, offset: 0.84, easing: "ease-in" }, { translate: `${weit}px ${innerHeight + 50}px`, rotate: `${dreh}deg` }],
    { duration: 1300 + Math.random() * 700, delay: Math.random() * ueber, fill: "both" }).finished;
  });
  if (gross) {
    const otter = otterBild("jubelt", "springt");
    meiner.append(otter, el("b", { klasse: "gewinn" }, wer ? el("small", {}, wer) : null, `+${plus}`, muschel()));
    laeufe.push(() => otter.animate([{ translate: "-50% 110%" }, { translate: "-50% 0", offset: 0.14, easing: "ease-in-out" }, { translate: "-50% 12%", rotate: "-5deg", offset: 0.28 }, { translate: "-50% 0", rotate: "5deg", offset: 0.42 }, { translate: "-50% 12%", rotate: "-5deg", offset: 0.56 }, { translate: "-50% 0", rotate: "0deg", offset: 0.82, easing: "ease-in" }, { translate: "-50% 110%" }], { duration: 3000, easing: "ease-out", fill: "both" }).finished,
      () => $(".gewinn", meiner).animate([{ scale: 0, opacity: 0 }, { scale: 1.25, opacity: 1, offset: 0.12 }, { scale: 1, offset: 0.2 }, { scale: 1, opacity: 1, offset: 0.85 }, { scale: 1.1, opacity: 0 }], { duration: 2800, easing: "ease-out", fill: "both" }).finished);
    ton.klopfen(1.2);
    ticken(60);
  }
  document.body.append(meiner);
  meiner.showPopover?.(); // sonst läge es unter einem offenen Dialog
  ton.rasseln(gross ? 1.2 : 0.6);
  if (gross) setTimeout(() => ton.rasseln(0.9), 800);
  Promise.allSettled(laeufe.map(l => l())).then(() => { meiner.remove(); if (regen === meiner) regen = null; });
}

// Muscheln fliegen im Bogen von einem Element zum anderen.
function fliegen(von, nach, anzahl) {
  if (ruhig() || !von || !nach || document.hidden) return;
  const a = von.getBoundingClientRect(), b = nach.getBoundingClientRect(), ziel = von.closest("dialog") ?? nach.closest("dialog") ?? document.body; // über einem offenen Dialog liegt nur, was in ihm steckt
  if (!a.width || !b.width) return;
  const x = a.left + a.width / 2, y = a.top + a.height / 2, dx = b.left + b.width / 2 - x, dy = b.top + b.height / 2 - y;
  for (let i = 0; i < Math.min(anzahl, FLIEGEN_HOECHSTENS); i++) {
    const m = muschel("fliegt"), quer = (Math.random() - 0.5) * Math.min(a.width, 120), hoch = -50 - Math.random() * 40;
    m.style.left = `${x}px`; m.style.top = `${y}px`;
    ziel.append(m);
    m.animate([{ translate: `${quer}px 0`, scale: 0.4, opacity: 0 }, { translate: `${quer + dx * 0.25}px ${dy * 0.2 + hoch}px`, scale: 1.25, opacity: 1, rotate: `${quer}deg`, offset: 0.35, easing: "ease-in" }, { translate: `${dx}px ${dy}px`, scale: 0.7, opacity: 1, rotate: "0deg" }],
      { duration: 620, delay: i * 55, fill: "both", easing: "ease-out" }).finished.catch(() => {}).finally(() => m.remove());
  }
}
