// Zurufe auf dem Bildschirm: Wer übers Internet zuschaut, reagiert mit einem Emoji auf das letzte Wort oder ruft etwas herein.
// Wer mitspielt, kann auf jedes Wort der anderen 20 Sekunden lang einmal reagieren. Das regnet dann bei allen über den Bildschirm.
// Sehen können es alle, auch wer spielt. Dafür sitzen alle im Nebenraum „zurufe“. Was darin liegt, steht in rufe.js.
// Die Überraschung vom Otter gehört dagegen zur Partie, siehe partie.js. Hier ist nur ihr Auftritt.

import { $, el, lesen, schreiben, melden, fragen, schliessKnopf, danebenSchliesst, beiTun, otterBild, ticken, ruhig } from "./hilfen.js";
import { feldPos } from "./regeln.js";
import { wortKennung, darfSchenken } from "./partie.js";
import { zufallsId } from "./verbindung.js";
import { nebenraum } from "./nebenraum.js";
import { partieVon } from "./tipps.js";
import { wieHeisstDu, regnen } from "./tribuene.js";
import { REAKTIONEN, RUF_BIS, REAKTION_MS, reagieren, fristAb, fristRest, rufen, gezaehlt, gewonnen as gewinnEintragen, stummBis, nochStumm, neues, kennungen, eintragPasst } from "./rufe.js";
import * as ton from "./ton.js";

const SCHNELL = ["Stark!", "Uff!", "Autsch!", "Gilt das?", "Jetzt wird’s eng!", "Weiter so!"];
const STEHT_MS = 4200, JE_ZEICHEN_MS = 45; // so lange bleibt ein Zuruf stehen
const ZUGLEICH = 3, SCHLANGE_BIS = 6;
const AUFSTIEG_MS = 1500;
const TROPFEN = 34, TROPFEN_BIS = 80; // je Reaktion und höchstens, wenn mehrere zugleich kommen

let p = null;             // { netz, stand, schaut, sichern, da, schenken }, kommt bei jedem Zeigen neu
let raum = null, raumVon = null, alle = {}, gesehen = null;
let schlange = [], blatt = null;

export const aus = () => Boolean(lesen("zurufeAus"));
const stumm = () => !p.schaut && (aus() || nochStumm(p.netz.stumm, p.stand, p.ich));
export const schalter = () => p && stumm() ? ["zurufe", "Zurufe wieder zeigen", "", aus() ? "Sie sind ausgeschaltet." : "Sonst kommen sie nach deinem Zug wieder."] : ["zurufe", "Zurufe stummschalten", "", "Kommentare, Reaktionen und Perlenregen"];
// Wer spielt, kann Ruhe haben: bis nach dem eigenen Zug oder für immer, dann gilt es für alle Partien auf diesem Gerät.
export async function schalten() {
  if (!p) return;
  if (stumm()) { schreiben("zurufeAus", false); p.netz.stumm = null; melden("Zurufe sind wieder zu sehen."); }
  else {
    const wahl = await fragen("Zurufe stummschalten", "Kommentare, Reaktionen und Perlenregen kommen dann nicht mehr. Die anderen merken davon nichts.", [["zug", "Bis nach meinem Zug", "haupt"], ["immer", "Für immer", "", "Im Menü schaltest du sie wieder ein."]]);
    if (!wahl || !p) return;
    if (wahl === "immer") schreiben("zurufeAus", true); else p.netz.stumm = stummBis(p.stand);
    schlange = [];
    $("#zurufe")?.remove();
  }
  p.sichern();
  zeigen(p);
}

// neu: { netz, stand, ich, schaut, eigenes, sichern, da, schenken(name) }. schaut: Dieses Gerät sieht nur zu und darf rufen. eigenes: Das letzte Wort hat dieses Gerät gelegt.
export function zeigen(neu) {
  p = neu;
  if (aus() && !p.schaut) raumZu();
  else if (raumVon !== p.netz.raum) {
    raumZu();
    raumVon = p.netz.raum;
    raum = nebenraum({ einladung: p.netz, zweck: "zurufe", passt: eintragPasst, aufNeues: angekommen });
  }
  leisteZeichnen();
  zaehlerZeichnen();
  auswahlZeichnen();
}
function raumZu() {
  raum?.beenden();
  raum = raumVon = gesehen = null;
  alle = {};
  schlange = [];
  $("#zurufe")?.remove();
}
export function weg() {
  if (!p) return;
  raumZu();
  blatt?.close();
  $("#zurufleiste").hidden = true;
  $("#bank-spiel").classList.remove("mit-zurufen");
  $("#reaktionswahl")?.remove();
  $("#buehne .reaktionen")?.remove();
  p = null;
}

const partie = () => partieVon(p.stand), wort = () => wortKennung(p.stand);
const mein = () => { const e = p.netz.ruf?.eintrag; return e?.partie === partie() ? e : null; };

// ---------- Ankommen ----------

function angekommen(eintraege, post) {
  alle = eintraege;
  if (!p) return;
  // Was schon dalag, als dieses Gerät dazukam, fliegt nicht noch einmal herein.
  const neu = post && !gesehen ? null : neues(alle, gesehen ?? new Set(), partie(), wort());
  if (post || gesehen) gesehen = kennungen(alle);
  zaehlerZeichnen();
  leisteZeichnen();
  if (!neu || document.hidden || stumm()) return;
  const schauer = neu.reaktionen.filter(r => r.spielt), leise = neu.reaktionen.filter(r => !r.spielt);
  leise.slice(0, 12).forEach(({ emoji }, i) => aufsteigen(emoji, i * 90));
  if (leise.length) ton.tupfen(0.5);
  if (schauer.length) schauern(schauer.map(r => r.emoji));
  schlange = [...schlange, ...schauer.filter(r => r.id !== p.netz.ruf?.id).map(r => ({ id: r.id, name: r.name, text: r.emoji })), ...neu.rufe].slice(-SCHLANGE_BIS);
  const [erster, ...weitere] = neu.gewinne.filter(g => g.id !== p.netz.ruf?.id);
  if (erster) {
    regnen(erster.plus, erster.gross, erster.name);
    schlange.push(...[erster, ...weitere].slice(0, ZUGLEICH).map(g => ({ id: g.id, name: g.name, text: `hat richtig getippt! +${g.plus} 🐚` })));
  }
  naechsterRuf();
}
// Der eigene Tipp war richtig: Das erfahren alle.
export function gewonnen(plus, gross) {
  const name = p?.netz.tribuene?.zettel?.name;
  if (name && p.da) setzen(gewinnEintragen(p.netz.ruf?.eintrag, { name, partie: partie(), plus, gross }));
}

// Die Reaktionen hängen am letzten Stein vom Wort. Liegt schon ein eigener Entwurf da, machen sie Platz.
const letztesFeld = () => p.stand.letzterZug?.art === "gelegt" ? p.stand.letzterZug.felder.reduce((a, f) => { const [u, v] = [feldPos(a), feldPos(f)]; return v.x + v.y > u.x + u.y ? f : a; }) : null;
function zaehlerZeichnen() {
  const feld = letztesFeld(), da = p.stand.entwurf.length || !feld || stumm() ? [] : gezaehlt(alle, partie(), wort()), kennung = JSON.stringify([feld, da]), alt = $("#buehne .reaktionen");
  if (!da.length) return alt?.remove();
  if (alt?.dataset.steht === kennung) return;
  alt?.remove();
  const { x, y } = feldPos(feld), links = x > 9, oben = y > 12;
  $("#buehne").append(el("div", { klasse: "reaktionen", "data-steht": kennung, role: "img", "aria-label": `Reaktionen: ${da.map(([e, n]) => `${n} mal ${e}`).join(", ")}`,
    style: `left:${(links ? x + 1 : x + 0.55) / 15 * 100}%;top:${(oben ? y + 0.15 : y + 0.85) / 15 * 100}%;translate:${links ? "-100%" : "0"} ${oben ? "-100%" : "0"}` },
    ...da.map(([e, n]) => el("span", {}, e, n > 1 ? el("b", {}, String(n)) : null))));
}

function aufsteigen(emoji, warte) {
  const feld = letztesFeld();
  if (!feld || ruhig() || $("#spiel-brett").hidden) return;
  const { x, y } = feldPos(feld), quer = (Math.random() - 0.5) * 70, bild = el("span", { klasse: "aufsteiger", "aria-hidden": "true", style: `left:${(x + 0.5) / 15 * 100}%;top:${(y + 0.5) / 15 * 100}%` }, emoji);
  $("#buehne").append(bild);
  const hoch = y < 4 ? 90 : -110;
  bild.animate([{ translate: "-50% -50%", scale: 0.3, opacity: 0 }, { translate: `calc(-50% + ${quer * 0.3}px) calc(-50% + ${hoch * 0.3}px)`, scale: 1.3, opacity: 1, offset: 0.25 }, { translate: `calc(-50% + ${quer}px) calc(-50% + ${hoch}px)`, scale: 1, opacity: 0, rotate: `${quer / 3}deg` }],
    { duration: AUFSTIEG_MS, delay: warte, easing: "ease-out", fill: "both" }).finished.catch(() => {}).finally(() => bild.remove());
}

// Liegt über allem, aber jeder Tipp geht hindurch. Wer gerade legt, kann einfach weitermachen.
function schauern(emojis) {
  ton.rasseln(0.6);
  ticken(30);
  if (ruhig()) return;
  const schauer = el("div", { klasse: "emojischauer", popover: "manual", "aria-hidden": "true" });
  const laeufe = Array.from({ length: Math.min(TROPFEN_BIS, TROPFEN * emojis.length) }, (_, i) => {
    const gr = zwischen(26, 54), weit = zwischen(-60, 60), dreh = zwischen(-200, 200), tropfen = el("span", { style: `left:${zwischen(-3, 97)}%;font-size:${gr}px` }, emojis[i % emojis.length]);
    schauer.append(tropfen);
    return () => tropfen.animate([{ translate: "0 -80px", rotate: "0deg" }, { translate: `${weit}px ${innerHeight + 80}px`, rotate: `${dreh}deg` }], { duration: zwischen(1500, 2500), delay: zwischen(0, 1100), easing: "cubic-bezier(.4, .1, .8, .7)", fill: "both" }).finished;
  });
  document.body.append(schauer);
  schauer.showPopover?.(); // sonst läge es unter einem offenen Dialog
  Promise.allSettled(laeufe.map(los => los())).then(() => schauer.remove());
}

// Zurufe fliegen von rechts aufs Brett, am Rand gegenüber vom letzten Wort. Jeder Tipp geht hindurch.
function naechsterRuf() {
  if (!p || !schlange.length) return;
  let ort = $("#zurufe");
  if (!ort) document.body.append(ort = el("div", { id: "zurufe", role: "log", "aria-label": "Zurufe" }, p.schaut ? null : el("button", { type: "button", "aria-label": "Zurufe stummschalten", onclick: schalten }, "🔕")));
  const blasen = () => ort.querySelectorAll("p").length;
  if (blasen() >= ZUGLEICH) return;
  const r = $("#spiel-brett").getBoundingClientRect(), tief = (p.stand.letzterZug?.felder ?? []).some(f => feldPos(f).y > 7), ruf = $("#tribuenenruf"), platz = ruf ? ruf.offsetHeight + 8 : 0;
  ort.classList.toggle("unten", Boolean(r.width) && !tief);
  ort.style.cssText = r.width ? `left:${r.left + 8}px;width:${r.width - 16}px;${tief ? `top:${r.top + 10 + platz}px` : `bottom:${innerHeight - r.bottom + 10 + platz}px`}` : "left:12px;right:12px;top:76px";
  const { id, name, text } = schlange.shift();
  const blase = el("p", { klasse: id === p.netz.ruf?.id ? "ich" : "" }, el("b", {}, name), ` ${text}`);
  ort.append(blase);
  ton.blatt(0.8);
  if (!ruhig()) blase.animate([{ translate: "110vw 0", rotate: "6deg" }, { translate: "-10px 0", rotate: "-2deg", offset: 0.75 }, { translate: "0 0", rotate: "0deg" }], { duration: 520, easing: "cubic-bezier(.2, .8, .3, 1)" });
  setTimeout(async () => {
    if (!ruhig()) await blase.animate([{ translate: "0 0", opacity: 1 }, { translate: "-60px 0", opacity: 0 }], { duration: 240, easing: "ease-in", fill: "forwards" }).finished.catch(() => {});
    blase.remove();
    if (!blasen() && !schlange.length) ort.remove();
    naechsterRuf();
  }, STEHT_MS + text.length * JE_ZEICHEN_MS);
  if (schlange.length) setTimeout(naechsterRuf, 350);
}

// ---------- Beim Spielen reagieren ----------

// Die Auswahl schwebt dicht über dem eigenen Bänkchen. So verdeckt sie kein Feld, und nichts muss für sie rücken.
const fristWort = () => `${partie()} ${wort()}`;
const darfReagieren = () => !p.schaut && !p.eigenes && !stumm() && p.stand.phase === "legen" && Boolean(wort());

// Das Wort ist hier eben zu Ende gezählt. Erst jetzt beginnt die Zeit.
export function gelandet() {
  if (!p || document.hidden || !darfReagieren()) return;
  const frist = fristAb(p.netz.frist, fristWort());
  if (frist !== p.netz.frist) { p.netz.frist = frist; p.sichern(); }
  auswahlZeichnen();
}
let auswahlEnde = null;
function auswahlZeichnen() {
  clearTimeout(auswahlEnde);
  const bank = $("#steine").getBoundingClientRect(), rest = darfReagieren() && bank.width ? fristRest(p.netz.frist, fristWort()) : 0, alt = $("#reaktionswahl");
  if (!rest) return alt?.remove();
  auswahlEnde = setTimeout(() => p && auswahlZeichnen(), rest + 20);
  const wahl = alt?.dataset.wort === fristWort() ? alt : auswahlBauen(rest);
  if (wahl !== alt) { alt?.remove(); document.body.append(wahl); }
  wahl.style.left = `${bank.left + bank.width / 2}px`;
  // Auf kleinen Handys reicht das Bänkchen mit seinem freien Platz bis ans Brett. Dann geht es gleich unter dem Brett los.
  const brett = $("#spiel-brett").getBoundingClientRect(), darunter = brett.width && brett.bottom < bank.bottom && brett.right > bank.left ? brett.bottom + 1 : 0;
  wahl.style.top = `${Math.max(darunter, bank.top - wahl.offsetHeight - 3)}px`;
}
addEventListener("resize", () => p && auswahlZeichnen());
function auswahlBauen(rest) {
  const wahl = el("div", { id: "reaktionswahl", role: "group", "aria-label": `Auf ${p.stand.letzterZug.woerter[0].wort} von ${p.stand.spieler[p.stand.letzterZug.wer].name} reagieren`, "data-wort": fristWort() },
    ...REAKTIONEN.map(e => el("button", { type: "button", "data-tun": e, "aria-label": `Mit ${e} reagieren` }, e)),
    el("button", { type: "button", klasse: "nicht", "data-tun": "nicht", "aria-label": "Nicht reagieren" }, "✕"), el("i", { klasse: "rest" }));
  wahl.style.setProperty("--dauer", `${REAKTION_MS}ms`);
  wahl.style.setProperty("--schon", `${rest - REAKTION_MS}ms`);
  beiTun(wahl, was => {
    if (!p || was !== "nicht" && keineLeitung()) return;
    const gemeint = wahl.dataset.wort === fristWort() && fristRest(p.netz.frist, fristWort()) > 0;
    if (gemeint) p.netz.frist = { ...p.netz.frist, bis: 0 };
    auswahlZeichnen();
    if (!gemeint) return;
    if (was === "nicht") return p.sichern();
    setzen(reagieren(p.netz.ruf?.eintrag, { name: p.netz.person ?? p.netz.name, partie: partie(), wort: wort(), emoji: was, spielt: true }));
  });
  return wahl;
}

// ---------- Selbst rufen ----------

export function leisteBauen() {
  const leiste = el("div", { id: "zurufleiste", role: "group", "aria-label": "Reagieren und zurufen", hidden: true },
    ...REAKTIONEN.map(e => el("button", { type: "button", klasse: "r-emoji", "data-tun": e, "aria-label": `Mit ${e} auf das letzte Wort reagieren` }, e)),
    el("button", { type: "button", klasse: "r-ruf", "data-tun": "rufen", "aria-label": "Etwas zurufen" }, "💬"),
    el("button", { type: "button", klasse: "r-otter", "data-tun": "schenken", "aria-label": "Otter mit einer Überraschung schicken" }, otterBild("reicht")));
  beiTun(leiste, tun);
  return leiste;
}
function leisteZeichnen() {
  const leiste = $("#zurufleiste"), da = p.schaut, e = mein();
  leiste.hidden = !da;
  $("#bank-spiel").classList.toggle("mit-zurufen", da);
  if (!da) return;
  for (const k of leiste.querySelectorAll(".r-emoji")) {
    const meins = Boolean(wort()) && e?.reaktion?.[0] === wort() && e.reaktion[1] === k.dataset.tun;
    k.disabled = !wort();
    k.setAttribute("aria-pressed", String(meins));
  }
  $(".r-otter", leiste).hidden = !darfSchenken(p.stand);
}

const keineLeitung = () => p.da ? false : (melden("Gerade keine Verbindung. Versuch es gleich noch einmal."), true);
function setzen(eintrag) {
  p.netz.ruf = { id: p.netz.ruf?.id ?? zufallsId(12), eintrag };
  p.sichern();
  raum?.setzen(p.netz.ruf.id, eintrag);
}

async function tun(was, knopf) {
  if (!p || keineLeitung()) return;
  ticken();
  if (was === "rufen") return blattOeffnen();
  if (was === "schenken") return schenken();
  const gemeint = wort();
  if (!ruhig()) knopf.animate([{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], { duration: 260, easing: "ease-out" });
  const name = await wieHeisstDu(p.netz, "So sehen die anderen, wer zuschaut.");
  if (!name || !p) return;
  if (!gemeint || wort() !== gemeint) return melden("Da liegt schon etwas Neues.");
  setzen(reagieren(p.netz.ruf?.eintrag, { name, partie: partie(), wort: gemeint, emoji: was }));
}

async function blattOeffnen() {
  const name = await wieHeisstDu(p.netz, "So steht es vor deinem Zuruf.");
  if (!name || !p || blatt) return;
  const senden = text => {
    if (!p || keineLeitung()) return;
    const neu = rufen(p.netz.ruf?.eintrag, { name, partie: partie(), text });
    if (!neu) return text.trim() ? melden("Kurz Luft holen, dann der nächste.") : undefined;
    setzen(neu);
    d.close();
  };
  const feld = el("input", { klasse: "feldtext", maxlength: String(RUF_BIS), autocomplete: "off", enterkeyhint: "send", "aria-label": "Dein Zuruf", placeholder: "Dein Zuruf" });
  const d = blatt = el("dialog", { klasse: "frage zurufblatt" }, el("div", { klasse: "menue-kopf" }, el("h2", {}, "Ruf etwas herein"), schliessKnopf(() => d.close())),
    el("form", { onsubmit(e) { e.preventDefault(); senden(feld.value); } }, feld, el("button", { klasse: "haupt" }, "Rufen")),
    el("div", { klasse: "schnell" }, ...SCHNELL.map(text => el("button", { type: "button", onclick: () => senden(text) }, text))),
    el("p", { klasse: "hinweis" }, "Alle sehen es, auch wer spielt. Also keine Steine verraten!"));
  d.addEventListener("close", () => { d.remove(); if (blatt === d) blatt = null; });
  danebenSchliesst(d);
  document.body.append(d);
  d.showModal();
  feld.focus();
}

async function schenken() {
  if (await fragen("Otter losschicken?", "Er versteckt eine Überraschung für alle auf dem Brett. Nur ihr beim Zuschauen seht, wo sie liegt. Legt jemand darauf, wird gefeiert. Das geht einmal je Partie, für euch alle zusammen.", [["ja", "Los, Otter!", "haupt"], ["nein", "Noch nicht"]]) !== "ja" || !p) return;
  const name = await wieHeisstDu(p.netz, "So erfahren alle, wer den Otter geschickt hat.");
  if (!name || !p || keineLeitung()) return;
  if (!darfSchenken(p.stand)) return melden(p.stand.geschenk ? "Da war jemand schneller, der Otter ist schon unterwegs." : "Das geht gerade nicht. Versuch es gleich noch einmal.");
  p.schenken(name);
}

// ---------- Der Otter bringt etwas ----------

// Läuft einmal je Gerät und Überraschung. Wer zuschaut (sieht), sieht den Otter sie fallen lassen. Bei allen anderen läuft er nur
// quer übers Brett, immer auf derselben Höhe: Sonst wüssten sie schon die Zeile.
export function otterKommt({ feld, von }, sieht) {
  melden(sieht ? `${von} schickt einen Otter! Nur wer zuschaut, sieht das 🎁.` : `${von} schickt einen Otter! Er versteckt eine Überraschung für euch alle. Findet sie gemeinsam.`, 6000);
  ton.rasseln(0.7);
  if (ruhig() || $("#spiel-brett").hidden) return;
  const { x, y } = sieht ? feldPos(feld) : { x: 7, y: 8 }, links = (x + 0.5) / 15 * 100, von0 = x < 7 ? 125 : -25, bild = el("div", { klasse: "bringt", style: `top:${(y + 0.9) / 15 * 100}%` }, otterBild("reicht"));
  $("#buehne").append(bild);
  const lauf = sieht
    ? bild.animate([{ left: `${von0}%`, rotate: "-5deg" }, { left: `${links + (von0 - links) * 0.5}%`, rotate: "5deg", offset: 0.3 }, { left: `${links}%`, rotate: "-4deg", offset: 0.55 }, { left: `${links}%`, rotate: "4deg", offset: 0.7 }, { left: `${von0}%`, rotate: "-5deg" }], { duration: 2600, easing: "ease-in-out" })
    : bild.animate([{ left: "-25%", rotate: "-5deg" }, { left: "12%", rotate: "5deg" }, { left: "50%", rotate: "-5deg" }, { left: "88%", rotate: "5deg" }, { left: "125%", rotate: "-5deg" }], { duration: 2600 });
  lauf.finished.catch(() => {}).finally(() => bild.remove());
  if (!sieht) return;
  $(`[data-feld="${feld}"] .geschenk`)?.animate([{ scale: 0, opacity: 0 }, { scale: 0, opacity: 0, offset: 0.8 }, { scale: 1.9, opacity: 1, offset: 0.92 }, { scale: 1, opacity: 1 }], { duration: 2100 });
  setTimeout(() => ton.klack(0.9), 1700);
}

function otterRuft(name, text) {
  schlange.push({ id: "otter", name, text });
  naechsterRuf();
}
const NAEHE = { heiß: "Heiß! Die Überraschung ist ganz nah. 🔥", warm: "Warm! Die Überraschung ist nicht weit weg.", kalt: "Kalt! Die Überraschung liegt woanders. ❄️" };
export function hinweis(naehe) {
  if (naehe && !stumm()) otterRuft("Otter:", NAEHE[naehe]);
}

// ---------- Das Fest ----------

// Liegt über allem, auch über einem offenen Dialog. Jeder Tipp geht hindurch, es hält also niemanden auf.
// Wer die Zurufe stummgeschaltet hat, liest es nur. Die Lichter am Brett gehen bei allen an, siehe .fest in hand.css.
export function feiern({ art }, wer) {
  const text = "hat die Überraschung gefunden! Jetzt feiern alle. 🎉";
  if (stumm()) return melden(`${wer ?? "Jemand"} ${text}`);
  otterRuft(wer ?? "Jemand", text);
  ton.rasseln(1);
  ticken(60);
  if (ruhig()) return;
  const fest = el("div", { klasse: "otterfest", popover: "manual", "aria-hidden": "true" });
  document.body.append(fest);
  fest.showPopover?.();
  Promise.allSettled(FESTE[art](fest).map(a => a.finished)).then(() => fest.remove());
}
const zwischen = (a, b) => a + Math.random() * (b - a);
const FESTE = {
  // Ein Umzug quer über den Bildschirm
  parade: fest => ["koenig", "tanzt", "rocker", "zauberer", "pirat", "astronaut", "koch", "jubelt"].flatMap((name, i) => {
    const otter = otterBild(name), huelle = el("div", { klasse: "zieht" }, otter);
    fest.append(huelle);
    return [huelle.animate([{ left: "-45%" }, { left: "130%" }], { duration: 5200, delay: i * 950, fill: "both" }),
      otter.animate([{ translate: "0 0", rotate: "-6deg" }, { translate: "0 -14%", rotate: "0deg" }, { translate: "0 0", rotate: "6deg" }, { translate: "0 -14%", rotate: "0deg" }, { translate: "0 0", rotate: "-6deg" }], { duration: 900, iterations: 14, easing: "ease-in-out" })];
  }),
  feuerwerk: fest => Array.from({ length: 11 }, (_, i) => {
    const x = zwischen(12, 88), y = zwischen(12, 55), farbe = Math.floor(zwischen(0, 360)), weit = Math.min(innerWidth, innerHeight) * zwischen(0.16, 0.3), delay = i * 480;
    setTimeout(() => { if (fest.isConnected) ton.tupfen(0.8); }, delay);
    return Array.from({ length: 26 }, (_, k) => {
      const funke = el("i", { klasse: "funke", style: `left:${x}%;top:${y}%;background:hsl(${farbe + k % 2 * 45} 95% 68%)` }), winkel = k / 26 * 2 * Math.PI, r = weit * (k % 2 ? 1 : 0.6), dx = Math.cos(winkel) * r, dy = Math.sin(winkel) * r;
      fest.append(funke);
      return funke.animate([{ translate: "0 0", scale: 0.4, opacity: 0 }, { translate: "0 0", scale: 1, opacity: 1, offset: 0.02, easing: "cubic-bezier(.1, .7, .3, 1)" }, { translate: `${dx}px ${dy}px`, scale: 1, opacity: 1, offset: 0.55, easing: "ease-in" }, { translate: `${dx * 1.05}px ${dy + 60}px`, scale: 0.3, opacity: 0 }], { duration: 1700, delay, fill: "both" });
    });
  }).flat(),
  // Seifenblasen, in manchen schwebt ein Otter mit
  blasen: fest => Array.from({ length: 34 }, (_, i) => {
    const name = ["tanzt", "schlaeft", "verliebt", "kichert", "kopfstand", "staunt"][i / 4], gr = name ? zwischen(110, 160) : zwischen(24, 80), quer = zwischen(-70, 70);
    const blase = el("div", { klasse: "seifenblase", style: `left:${name ? 2 + i / 4 * 14 : zwischen(0, 94)}%;width:${gr}px` }, name ? otterBild(name) : null);
    fest.append(blase);
    return blase.animate([{ translate: "0 20px" }, { translate: `${quer}px ${-innerHeight * 0.4}px`, rotate: "9deg" }, { translate: `${-quer * 0.5}px ${-innerHeight * 0.8}px`, rotate: "-7deg" }, { translate: `${quer}px ${-innerHeight - 200}px`, rotate: "5deg" }], { duration: zwischen(4200, 6500), delay: zwischen(0, 2200), fill: "both", easing: "linear" });
  })
};
