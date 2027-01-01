// Was man bei „Alle gleichzeitig“ sieht: die Sanduhr, was über und unter dem Brett steht, und die Rangliste. Die Regeln stehen in runde.js.
// Brett, Bänkchen und Leitung gehören handpartie.js. Dieses Modul fragt dort nach und wirft über einwerfen() Aktionen ein.
// Dazu hält es die Zeit: Ist sie um, gibt jedes Gerät von selbst ab, was liegt, und eins davon wertet aus.

import { $, el, dudenAdresse, ruhig, ticken, melden, aufzaehlen, punkteText, steineText, schliessKnopf, danebenSchliesst, mitMaus, TIPPE } from "./hilfen.js";
import { pruefeEntwurf } from "./regeln.js";
import { PRUEFEN_MS, fehlende, aktive, fragliche, rangliste, rundenliste, rundeDavor, brettDavor, stellungDavor } from "./runde.js";
import { knopf, luft, siegText, siegOtter } from "./baenkchen.js";
import * as woerterbuch from "./woerterbuch.js";
import * as ton from "./ton.js";

const TAKT_MS = 200;
const ENDSPURT_MS = 10000;
const ABGABE_TAKT_MS = 110;    // Ist die Zeit um, schicken alle ihr Wort, aber nacheinander: Im Briefkasten gilt von zwei gleichzeitigen Briefen nur einer.
const GNADE_MS = 1800;         // danach ist auch ein langsames Handy durch
const NAECHSTER_MS = 900;      // Wertet das erste Gerät nicht aus, etwa weil es in der Tasche steckt, versucht es das nächste.
const UNSICHER_MS = 8000;      // Wer die Zeit nur aus dem Stand kennt, lässt den anderen den Vortritt: Geht seine Uhr falsch, wäre die Runde für alle zu früh vorbei.
const ERST_LESEN_MS = 4000;    // so lange ist „Nächste Runde“ blass, damit niemand aus Versehen weitertippt
const LISTE_MS = 4000;         // so lange warten wir auf die Wortliste
const TROTZDEM_AB_MS = 700;    // damit ein Doppeltipp auf „Legen“ nicht gleich „Trotzdem legen“ trifft

const laeuft = r => ["legen", "pruefen"].includes(r?.phase); // solange läuft die Sanduhr
const dauerVon = r => r.phase === "pruefen" ? PRUEFEN_MS : r.dauer;

// h: { runde(): Stand aus runde.js, ich(), stand(): dasselbe als Partie mit dem eigenen Entwurf, uhr(neu): merkt sich die Zeit im Speicher,
//   bereit(): Die Leitung steht, und es ist nichts mehr unterwegs. imNetz(), einwerfen(aktion), zeigen(), nachlesen(), zumNachlesen(): Gibt es etwas? }
export function rundenspiel(h) {
  let plan = null;       // nach Ablauf der Zeit: { zugNr, seit, abgegeben, nochmal }
  let selbst = false;    // Dieses Gerät startet gerade die Runde
  let takt = null, prueft = false, falsch = null, letzteSekunde = null;
  let da = { zugNr: null, seit: 0 }, bester = { zugNr: null, zug: null };
  let schau = { zugNr: null, wer: null }; // wessen Wort nach der Runde auf dem Brett liegt. null: das beste
  let blick = { zugNr: null, runde: false }; // am Ende: statt der Rangliste die letzte Runde

  // ---------- Die Zeit ----------

  // Die Uhren der Geräte gehen verschieden. live: Die Runde hat gerade eben angefangen, also zählt dieses Gerät ab jetzt selbst und merkt sich
  // das auch fürs Neuladen. Wer mittendrin dazukommt, nimmt die Startzeit aus dem Stand. Sie ist so genau wie die Uhren.
  function uhrStellen(live = false) {
    const r = h.runde(), jetzt = Date.now();
    live ||= selbst;
    if (!laeuft(r) || h.uhr()?.zugNr === r.zugNr) return;
    h.uhr({ zugNr: r.zugNr, bis: (live ? jetzt : Math.min(jetzt, r.begonnen)) + dauerVon(r), geschaetzt: !live });
    if (live) { ton.klopfen(0.9); ticken(30); }
  }
  const rest = () => Math.max(0, (h.uhr()?.bis ?? 0) - Date.now());
  const vorbei = () => laeuft(h.runde()) && rest() <= 0;

  function ticktack() {
    const r = h.runde();
    if (!laeuft(r) || !aktive(r).includes(h.ich())) return anhalten();
    const ms = rest(), sekunde = Math.ceil(ms / 1000);
    uhrMalen(ms, dauerVon(r));
    if (sekunde !== letzteSekunde && ms > 0 && ms <= 5000 && letzteSekunde !== null) ton.tupfen(0.7);
    letzteSekunde = sekunde;
    if (ms > 0) return;
    if (plan?.zugNr !== r.zugNr) {
      plan = { zugNr: r.zugNr, seit: Date.now(), abgegeben: r.phase === "pruefen", nochmal: 0 };
      ton.klopfen(1.2);
      ton.klopfen(1.2, { wann: 0.22 });
      ticken(60);
      return h.zeigen();
    }
    abschliessen(r);
  }
  function anhalten() {
    clearInterval(takt);
    takt = letzteSekunde = null;
  }

  // Erst gibt jedes Gerät ab, was liegt. Fehlt dann noch jemand, wertet das erste Gerät ohne die Person aus.
  function abschliessen(r) {
    if (!h.bereit()) return;
    const seit = Date.now() - plan.seit, ich = h.ich(), alle = aktive(r);
    if (!plan.abgegeben) {
      if (seit < alle.indexOf(ich) * ABGABE_TAKT_MS) return;
      plan.abgegeben = true;
      return vonSelbstAbgeben();
    }
    // Wer abgegeben hat, ist vermutlich noch da und fängt deshalb an.
    const reihenfolge = [...alle.filter(i => r.abgaben[i]), ...alle.filter(i => !r.abgaben[i])];
    if (seit < alle.length * ABGABE_TAKT_MS + GNADE_MS + (h.uhr().geschaetzt ? UNSICHER_MS : 0) + reihenfolge.indexOf(ich) * NAECHSTER_MS || Date.now() < plan.nochmal) return;
    plan.nochmal = Date.now() + 4000;
    einwerfen({ typ: "auswerten" });
  }

  async function vonSelbstAbgeben() {
    const { zugNr } = h.runde(), s = h.stand(), p = pruefeEntwurf(s.brett, s.entwurf), steine = s.entwurf, meine = h.runde().abgaben[h.ich()];
    const gut = p.gueltig && (!meine || p.punkte > meine.punkte) && !(await unbekannte(p.woerter)).fehlen.length;
    if (h.runde()?.zugNr !== zugNr || !gut && h.runde().abgaben[h.ich()]) return;
    einwerfen({ typ: "abgeben", steine: gut ? steine : [] });
  }

  // ---------- Abgeben ----------

  // Jede Aktion nennt die Uhrzeit: Mit der letzten Abgabe kann die Abstimmung beginnen, und dann zählt dieses Gerät ab jetzt.
  function einwerfen(aktion) {
    selbst = true;
    try { return h.einwerfen({ jetzt: Date.now(), ...aktion }); } finally { selbst = false; }
  }

  // Zum Nachschlagen bleibt hier keine Zeit, deshalb entscheidet unsere Wortliste. Ohne sie, etwa wenn sie nicht lädt, gilt jedes Wort.
  // Liefert { fehlen, nie }: fehlen steht nicht darin, nie davon gilt sicher nicht. Der Rest von fehlen ist vielleicht eine Lücke, und die anderen entscheiden.
  async function unbekannte(woerter) {
    const fragen = Promise.all([...new Set(woerter.map(w => w.wort))].filter(w => !h.runde().urteile?.[w]).map(async w => [w, await woerterbuch.auskunft(w)]));
    try {
      const fehlen = (await Promise.race([fragen, new Promise((_, nein) => setTimeout(nein, LISTE_MS))])).filter(([, was]) => was !== "gilt");
      return { fehlen: fehlen.map(([w]) => w), nie: fehlen.filter(([w, was]) => was === "niemals" || h.runde()?.urteile?.[w] === false).map(([w]) => w) };
    } catch { return { fehlen: [], nie: [] }; }
  }

  const liegt = steine => steine.map(e => `${e.feld}${e.stein}${e.buchstabe}`).sort().join();
  const meine = () => h.runde().abgaben[h.ich()] ?? null;
  const schonAbgegeben = () => Boolean(meine()?.steine.length) && liegt(meine().steine) === liegt(h.stand().entwurf);

  async function legen() {
    const { zugNr } = h.runde(), { brett, entwurf } = h.stand(), p = pruefeEntwurf(brett, entwurf);
    if (h.runde().phase !== "legen" || !p.gueltig || prueft || schonAbgegeben()) return;
    if (vorbei()) return melden("Die Zeit ist um.");
    if (falsch?.liegt === liegt(entwurf)) { // schon gefragt: Jetzt entscheiden die anderen, oder es geht gar nicht
      if (falsch.trotzdem && Date.now() > falsch.ab && einwerfen({ typ: "abgeben", steine: entwurf, fremd: falsch.trotzdem })) { falsch = null; ton.klopfen(0.6); }
      return;
    }
    prueft = true;
    h.zeigen();
    const { fehlen, nie } = await unbekannte(p.woerter);
    prueft = false;
    if (h.runde()?.zugNr !== zugNr || h.runde().phase !== "legen" || liegt(h.stand().entwurf) !== liegt(entwurf) || vorbei()) return h.zeigen();
    if (fehlen.length) {
      falsch = { liegt: liegt(entwurf), trotzdem: nie.length ? null : fehlen, ab: Date.now() + TROTZDEM_AB_MS,
        text: nie.length ? `${aufzaehlen(nie)} ${nie.length > 1 ? "gelten" : "gilt"} nicht.` : `${aufzaehlen(fehlen)} ${fehlen.length > 1 ? "stehen" : "steht"} nicht in unserer Liste. Legst du trotzdem, entscheiden die anderen.` };
      ticken(30);
      return h.zeigen();
    }
    if (einwerfen({ typ: "abgeben", steine: entwurf })) ton.klopfen(0.6);
  }

  function beginnen(typ) {
    einwerfen({ typ });
  }

  // Wer über zwei Wörter schnell hintereinander abstimmt, wartet kurz, bis die erste Stimme angekommen ist.
  function stimmen(wort, gueltig, noch = 20) {
    const r = h.runde();
    if (r?.phase !== "pruefen" || !fragliche(r).some(f => f.wort === wort && f.darf.includes(h.ich()))) return;
    if (h.bereit()) { ticken(); einwerfen({ typ: "stimmen", wort, gueltig }); } else if (noch) setTimeout(() => stimmen(wort, gueltig, noch - 1), 250);
  }

  // Legt das Wort einer Person aufs Brett, statt des besten. Noch einmal antippen holt das beste zurück.
  const geschaut = () => schau.zugNr === h.runde().zugNr ? schau.wer : null;
  function schauen(wer) {
    schau = { zugNr: h.runde().zugNr, wer: geschaut() === wer || h.runde().phase !== "pruefen" && wer === h.runde().zuletzt?.wer ? null : wer };
    ticken();
    h.zeigen();
  }
  // Was auf dem Brett liegt, wenn es nicht der Stand selbst ist: { brett, felder } oder null. felder: die neuen Steine
  function brettbild() {
    const r = h.runde(), prueft = r.phase === "pruefen", wer = geschaut() ?? (prueft ? fragliche(r)[0]?.wer[0] : null), a = (prueft ? r.abgaben : r.ergebnis?.abgaben)?.[wer];
    return a?.steine.length ? { brett: { ...prueft ? r.brett : brettDavor(r), ...Object.fromEntries(a.steine.map(({ feld, stein, buchstabe }) => [feld, { stein, buchstabe }])) }, felder: a.steine.map(e => e.feld) } : null;
  }

  const weiterAb = () => da.seit + ERST_LESEN_MS - Date.now();
  const taten = {
    nichts() { if (h.runde().phase === "legen" && !vorbei()) einwerfen({ typ: "abgeben", steine: [] }); },
    naechsteRunde() { if (h.runde().phase === "zeigen" && weiterAb() <= 0) beginnen("weiter"); },
    revanche() { if (h.runde().phase === "ende") beginnen("neuePartie"); },
    nachlesen: () => h.nachlesen(),
    umblaettern() { blick = { zugNr: h.runde().zugNr, runde: !zeigtRunde() }; schau.wer = null; h.zeigen(); },
    rangliste: () => ranglisteZeigen(h.runde(), h.ich())
  };

  // ---------- Was wann zu sehen ist ----------

  const titel = text => el("h1", {}, text), satz = (text, klasse = "") => el("p", { klasse }, text);
  const worte = a => aufzaehlen(a.woerter.map(w => w.wort)), punkte = a => punkteText(a.punkte).replace(" ", "\u00a0"), wortUndPunkte = a => `${worte(a)}, ${punkte(a)}`, wortFuerPunkte = a => `${worte(a)} für ${punkte(a)}.`;
  const name = i => i === h.ich() ? "Du" : h.runde().spieler[i].name;

  // Liegt die Liste der Runde da? Am Ende ist es erst einmal die Rangliste.
  const zeigtRunde = () => h.runde().phase === "zeigen" || h.runde().phase === "ende" && blick.zugNr === h.runde().zugNr && blick.runde;

  function ansicht() {
    const r = h.runde();
    if (da.zugNr !== r.zugNr) {
      da = { zugNr: r.zugNr, seit: Date.now() };
      if (r.phase === "zeigen") setTimeout(h.zeigen, ERST_LESEN_MS + 30);
      if (!laeuft(r)) besterZug(r);
    }
    uhrStellen();
    if (laeuft(r)) { takt ??= setInterval(ticktack, TAKT_MS); uhrMalen(rest(), dauerVon(r)); woerterbuch.laden().catch(() => {}); }
    $("#rundenuhr").hidden = !laeuft(r);
    listeZeigen(r.phase === "legen" ? null : r, h.ich(), { runde: zeigtRunde(), wer: r.phase === "pruefen" ? null : geschaut() ?? r.zuletzt?.wer, schauen, stimmen });
    return r.phase === "legen" ? beimLegen(r) : r.phase === "pruefen" ? beimPruefen(r) : r.phase === "zeigen" ? danach(r) : amEnde(r);
  }

  function beimLegen(r) {
    const s = h.stand(), a = meine(), p = pruefeEntwurf(s.brett, s.entwurf), dort = schonAbgegeben(), fremd = falsch?.liegt === liegt(s.entwurf), lage = [];
    const fehlen = fehlende(r).filter(i => i !== h.ich()).map(i => r.spieler[i].name), warten = fehlen.length > 3 ? `${fehlen.length} suchen noch` : `Warte auf ${aufzaehlen(fehlen)}`;
    const entwurf = s.entwurf.length && !dort ? satz(fremd ? falsch.text : p.gueltig ? wortUndPunkte(p) : p.grund, fremd ? "grund fremd" : p.gueltig ? "vorschau" : "grund") : null;
    if (vorbei()) lage.push(titel("Die Zeit ist um"), satz(h.imNetz() ? "Gleich siehst du, was alle gefunden haben." : "Warte auf Internet …"));
    else if (!a) lage.push(titel("Dein bestes Wort?"), entwurf ?? satz(!h.imNetz() ? "Verbinde …" : r.runde === 1 ? "Alle haben dieselben Steine. Was gilt, sagt unsere Wortliste." : s.inHand ? `${TIPPE} dorthin, wo der Stein liegen soll.` : mitMaus ? "Zieh Steine aufs Brett. Oder klicke auf ein Feld und schreib." : "Zieh Steine aufs Brett.", r.runde === 1 || !h.imNetz() ? "" : "hinweis"));
    else {
      lage.push(titel(a.steine.length ? "Dein Wort ist drin" : "Nichts gefunden"), satz(a.fremd ? `${wortUndPunkte(a)}. Ob es gilt, entscheiden die anderen.` : a.steine.length ? wortUndPunkte(a) : "Fällt dir noch etwas ein, leg es einfach."));
      lage.push(entwurf ?? satz(!h.imNetz() ? "Verbinde …" : a.steine.length ? `${warten}, ändern geht.` : `${warten}.`, "hinweis"));
    }
    const etwas = s.entwurf.length || s.marke;
    return {
      lage,
      neben: [etwas ? knopf("zurueckholen", "Zurückholen") : knopf("mischen", "Mischen"), knopf("nichts", "Nichts gefunden", { aus: Boolean(a) || vorbei() || s.entwurf.length > 0 })],
      haupt: knopf("zugLegen", prueft ? "Moment …" : dort ? "Drin ✓" : fremd && falsch.trotzdem ? "Trotzdem legen" : "Legen", { klasse: "haupt", aus: !p.gueltig || dort || prueft || vorbei() || fremd && !falsch.trotzdem })
    };
  }

  // Kennt unsere Liste ein Wort nicht, entscheiden alle, die es nicht gelegt haben.
  function beimPruefen(r) {
    const offen = fragliche(r), meine = offen.filter(f => f.darf.includes(h.ich())), fehlt = meine.filter(f => r.stimmen[f.wort][h.ich()] === undefined), eins = offen.length === 1;
    return {
      lage: [titel(eins ? `Gilt ${offen[0].wort}?` : "Gelten diese Wörter?"),
        satz(vorbei() ? "Die Zeit ist um." : !h.imNetz() ? "Verbinde …" : !meine.length ? "Das entscheiden jetzt die anderen." : fehlt.length ? `Unsere Liste kennt ${eins ? "es" : "sie"} nicht. Entscheidet ihr.` : "Warte auf die anderen.")],
      liste: true,
      haupt: luft()
    };
  }

  // Was mit denselben Steinen noch gegangen wäre. Gerechnet wird nebenan, und wer weiterspielt, wartet nicht darauf.
  async function besterZug(r) {
    const { zeilen, bank } = stellungDavor(r);
    try {
      const [zug = null] = await woerterbuch.zuege(zeilen, bank);
      bester = { zugNr: r.zugNr, zug };
      if (h.runde()?.zugNr === r.zugNr) h.zeigen();
    } catch { /* ohne Wortliste steht es eben nicht da */ }
  }
  function besterSatz(r) {
    if (bester.zugNr !== r.zugNr) return null;
    const { zug } = bester, gelegt = r.zuletzt?.punkte ?? -1;
    if (!zug) return "Unsere Liste kennt hier auch nichts.";
    return zug.punkte <= gelegt ? "Mehr findet auch unsere Liste nicht." : `Unsere Liste kennt ${zug.wort.toUpperCase()} für ${zug.punkte}.`;
  }

  // Das Wort einer anderen Person, solange es auf dem Brett liegt
  const geschautes = r => { const a = r.ergebnis.abgaben[geschaut()]; return [titel(geschaut() === h.ich() ? "Dein Wort" : `Das Wort von ${name(geschaut())}`), satz(wortFuerPunkte(a))]; };
  function meinUrteil(r) {
    const a = r.ergebnis.abgaben[h.ich()];
    return a?.abgelehnt ? [satz(`${a.abgelehnt} gilt bei euch nicht.${a.steine.length ? ` Dafür zählt ${worte(a)}.` : ""}`, "hinweis")] : null;
  }

  const vorDerLetzten = r => r.runden ? r.runde === r.runden - 1 : false;
  function danach(r) {
    const z = r.zuletzt, besser = besterSatz(r);
    return {
      lage: geschaut() !== null ? geschautes(r) : [titel(!z ? "Niemand hat etwas gefunden" : z.wer === h.ich() ? "Dein Wort ist das beste" : `${name(z.wer)} hat das beste Wort`), satz(z ? wortFuerPunkte(z) : "Ihr bekommt neue Steine."), ...meinUrteil(r) ?? (r.runde <= 2 && r.ergebnis.abgaben.filter(a => a?.steine.length).length > 1 ? [satz(`${TIPPE} auf eine Zeile, dann liegt das Wort auf dem Brett.`, "hinweis")] : besser ? [satz(besser, "hinweis")] : [])],
      liste: true,
      haupt: knopf("naechsteRunde", vorDerLetzten(r) ? "Letzte Runde" : "Nächste Runde", { klasse: "haupt", aus: weiterAb() > 0 })
    };
  }
  function amEnde(r) {
    const leute = r.spieler, z = r.zuletzt, ohneSteine = r.runde !== r.runden;
    return {
      lage: geschaut() !== null ? geschautes(r) : [siegOtter(leute, h.ich()), titel(siegText(leute, { ich: h.ich() })), el("div", { klasse: "k-zuletzt" }, satz(z ? `Zuletzt ${z.wer === h.ich() ? "du" : name(z.wer)}: ${wortFuerPunkte(z)}` : ohneSteine ? "Mit den letzten Steinen ging nichts mehr." : "In der letzten Runde ging nichts mehr."))],
      liste: true,
      neben: [knopf("umblaettern", zeigtRunde() ? "Rangliste" : "Letzte Runde"), h.zumNachlesen() ? knopf("nachlesen", "Nachlese") : luft()],
      haupt: knopf("revanche", "Revanche", { klasse: "haupt" })
    };
  }

  // Oben auf dem Streifen Papier, wo sonst die Namen stehen. Für zwanzig wäre dort kein Platz.
  function kopf() {
    const r = h.runde(), ich = rangliste(r).find(l => l.wer === h.ich()), teile = [["Runde", `${r.runde}${r.runden ? `/${r.runden}` : ""}`], ["Punkte", ich.punkte], ["Platz", !r.spieler.some(p => p.punkte) ? "–" : ich.platz ?? "–"]];
    return [el("button", { type: "button", "data-tun": "rangliste", klasse: "k-leute zu3 k-runde", "aria-label": `Rangliste. Runde ${r.runde}${r.runden ? ` von ${r.runden}` : ""}, ${punkteText(ich.punkte)}, Platz ${ich.platz ?? "–"}` }, ...teile.map(([was, wert]) => el("span", {}, el("b", {}, was), ` ${wert}`)))];
  }

  return { ansicht, kopf, legen, taten, beginnen, brettbild, angekommen: uhrStellen };
}

// ---------- Rangliste ----------

const zeile = (ich, l, ...inhalt) => el("li", { klasse: `${l.wer === ich ? "ich" : ""} ${l.vorn || l.platz === 1 ? "vorn" : ""} ${l.raus ? "raus" : ""}`.trim() }, ...inhalt);
const feld = (klasse, text) => el("span", { klasse }, text);

// Nach der Runde, wer was hatte. Antippen legt das Wort aufs Brett. Am Ende die Plätze und das beste Wort von jeder Person.
const rundenzeilen = (r, ich, schauen) => rundenliste(r).map(l => {
  const inhalt = [feld("wer", l.name), l.wort || !l.abgelehnt ? feld("was", l.wort ?? "–") : el("span", { klasse: "was" }, el("s", {}, l.abgelehnt)), feld("plus", l.wort ? `+${l.punkte}` : ""), feld("summe", String(l.gesamt))];
  return zeile(ich, l, ...l.wort ? [el("button", { type: "button", "data-wer": l.wer, onclick: () => schauen(l.wer) }, ...inhalt)] : inhalt);
});
// Beim Abstimmen: das Wort, wer es gelegt hat, und zwei Knöpfe. Wer es selbst gelegt hat, sieht nur, wie es steht.
function fragezeilen(r, ich, { schauen, stimmen }) {
  return fragliche(r).map(({ wort, wer, darf }) => {
    const da = Object.values(r.stimmen[wort]).length, meine = r.stimmen[wort][ich], wahl = (ja, text) => el("button", { type: "button", klasse: "wahl", "aria-label": `${wort}: ${ja ? "gilt" : "gilt nicht"}`, "aria-pressed": String(meine === ja), onclick: () => stimmen(wort, ja) }, text);
    return el("li", { klasse: "frage" },
      el("button", { type: "button", klasse: "wort", "aria-label": `${wort} auf dem Brett zeigen`, onclick: () => schauen(wer[0]) }, el("b", {}, wort), el("small", {}, aufzaehlen(wer.map(i => i === ich ? "du" : r.spieler[i].name)))),
      el("a", { href: dudenAdresse(wort), target: "_blank", rel: "noopener noreferrer", "aria-label": `${wort} im Duden nachschlagen` }, "Duden"),
      ...darf.includes(ich) ? [wahl(true, "Gilt"), wahl(false, "Nein")] : [feld("stand", `${da} von ${darf.length}`)]);
  });
}
const platzzeilen = (r, ich, was) => rangliste(r).map(l => zeile(ich, l, feld("platz", l.platz ? `${l.platz}.` : ""), feld("wer", l.name), feld("was", was(l)), feld("summe", String(l.punkte))));
const bestesWort = l => l.bestes ? `${l.bestes.wort} ${l.bestes.punkte}` : "";

// Liegt nach der Runde dort, wo sonst die Steine sind.
// runde: die letzte Runde statt der Rangliste, wer: wessen Wort auf dem Brett liegt
function listeZeigen(r, ich, { runde, wer, schauen, stimmen }) {
  const ziel = $("#rundenliste");
  ziel.hidden = !r;
  if (!r) return;
  const inhalt = JSON.stringify([r.zugNr, runde, r.stimmen, r.spieler.map(p => [p.name, p.punkte, p.raus])]), markieren = () => { for (const k of ziel.querySelectorAll("[data-wer]")) k.setAttribute("aria-pressed", String(Number(k.dataset.wer) === wer)); };
  if (ziel.dataset.inhalt === inhalt) return markieren();
  const neu = ziel.dataset.zug !== String(r.zugNr);
  ziel.dataset.inhalt = inhalt;
  ziel.dataset.zug = r.zugNr;
  const prueft = r.phase === "pruefen", ol = el("ol", { klasse: prueft ? "fragen" : runde ? "" : "raenge", tabindex: "0", "aria-label": prueft ? "Abstimmung" : runde ? "Was alle gefunden haben" : "Rangliste" },
    ...prueft ? fragezeilen(r, ich, { schauen, stimmen }) : runde ? rundenzeilen(r, ich, schauen) : platzzeilen(r, ich, bestesWort));
  ziel.replaceChildren(ol);
  markieren();
  if (neu) ton.blatt(1.2);
}

function ranglisteZeigen(r, ich) {
  const wartet = new Set(r.phase === "legen" ? fehlende(r) : []), davor = r.phase === "legen" ? rundeDavor(r) : [], d = el("dialog", { klasse: "punkteblatt rangblatt", "aria-labelledby": "rangblatt-titel" },
    el("div", { klasse: "menue-kopf" }, el("h2", { id: "rangblatt-titel" }, "Rangliste"), schliessKnopf(() => d.close())),
    el("ol", { klasse: "raenge", tabindex: "0", autofocus: true }, ...platzzeilen(r, ich, l => r.phase !== "legen" ? bestesWort(l) : l.raus ? "ausgestiegen" : wartet.has(l.wer) ? "sucht noch" : "fertig")),
    ...davor.length ? [el("h3", {}, "Was die letzte Runde brachte"), el("ol", { klasse: "davor", tabindex: "0", "aria-label": "Die Wörter der letzten Runde" }, ...davor.map(l => zeile(ich, l, feld("wer", l.name), feld("was", l.wort), feld("plus", `+${l.punkte}`))))] : [],
    el("p", {}, r.beutel.length ? `Im Beutel ${r.beutel.length === 1 ? "ist" : "sind"} noch ${steineText(r.beutel.length)}.` : "Der Beutel ist leer."));
  d.addEventListener("close", () => d.remove());
  danebenSchliesst(d);
  document.body.append(d);
  d.showModal();
}

// ---------- Sanduhr ----------

const SVG = "http://www.w3.org/2000/svg";
const teil = (art, eigenschaften, ...kinder) => { const e = document.createElementNS(SVG, art); for (const [n, w] of Object.entries(eigenschaften)) e.setAttribute(n, w); e.append(...kinder); return e; };
const OBEN = "M12 9H48C48 25 33 31 31.2 41H28.8C27 31 12 25 12 9Z", UNTEN = "M12 75H48C48 59 33 53 31.2 43H28.8C27 53 12 59 12 75Z";

// Beides steht fest neben der Meldung. Jede Änderung am Stand zeichnet die neu, die Uhr soll dabei weiterrieseln.
export function rundenElemente() {
  const sand = { fill: "#D9A441" }, holz = { fill: "#6B4F33" };
  const uhr = el("div", { id: "rundenuhr", role: "timer", hidden: true }, teil("svg", { viewBox: "0 0 60 84", "aria-hidden": "true" },
    teil("defs", {}, teil("clipPath", { id: "uhr-oben" }, teil("path", { d: OBEN })), teil("clipPath", { id: "uhr-unten" }, teil("path", { d: UNTEN }))),
    teil("path", { d: `${OBEN}${UNTEN}`, fill: "rgb(255 249 234 / .2)", stroke: "rgb(255 249 234 / .55)", "stroke-width": 1.6, "stroke-linejoin": "round" }),
    teil("g", { "clip-path": "url(#uhr-oben)" }, teil("path", { class: "sand-oben", ...sand })),
    teil("g", { "clip-path": "url(#uhr-unten)" }, teil("path", { class: "sand-unten", ...sand })),
    teil("path", { class: "strahl", d: "M30 38V74", stroke: "#E9BC62", "stroke-width": 1.8, "stroke-dasharray": "3 2", fill: "none" }),
    teil("path", { d: "M17 13C17 24 24 28 27 34M17 71C17 62 22 58 25 54", stroke: "rgb(255 255 255 / .45)", "stroke-width": 2, "stroke-linecap": "round", fill: "none" }),
    teil("rect", { x: 7, y: 2, width: 46, height: 8, rx: 3, ...holz }), teil("rect", { x: 7, y: 74, width: 46, height: 8, rx: 3, ...holz }),
    teil("path", { d: "M10 4.2H50M10 76.2H50", stroke: "rgb(255 226 176 / .35)", "stroke-width": 1.4 })), el("b", {}));
  return [uhr, el("div", { id: "rundenliste", klasse: "rundenliste", hidden: true })];
}

const alsZeit = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
function uhrMalen(ms, dauer) {
  const uhr = $("#rundenuhr"), anteil = Math.min(1, ms / dauer), zeit = alsZeit(ms);
  uhr.classList.toggle("endspurt", ms > 0 && ms <= ENDSPURT_MS);
  uhr.classList.toggle("rieselt", ms > 0 && !ruhig());
  // Der Trichter läuft nach unten zu: Anfangs sinkt der Sand kaum, zuletzt schnell. Unten wächst ein Haufen.
  const oben = 41 - 27 * Math.sqrt(anteil), unten = 75 - 27 * (1 - Math.sqrt(anteil)) - 3 * (1 - anteil);
  uhr.querySelector(".sand-oben").setAttribute("d", anteil > 0 ? `M8 ${oben - 1}Q30 ${oben + 5} 52 ${oben - 1}V44H8Z` : "");
  uhr.querySelector(".sand-unten").setAttribute("d", anteil < 1 ? `M8 ${unten + 6}Q30 ${unten - 6} 52 ${unten + 6}V80H8Z` : "");
  const b = uhr.lastChild;
  if (b.textContent === zeit) return;
  b.textContent = zeit;
  uhr.setAttribute("aria-label", `Noch ${zeit}`);
}
