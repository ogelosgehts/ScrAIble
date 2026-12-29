// Einen ganzen Zug am iPad eingeben, für Partien ohne Verbindung: Buchstabentasten, Tauschen nach Nummern, Code für die Handys.
// Das iPad kennt die Steine, darf aber nie zeigen, welche jemand hat. Deshalb sehen die Tasten immer gleich aus.

import { JOKER_BUCHSTABEN, steinInfo } from "./regeln.js";
import { $, el, einsetzen, beiTun, punkteText, steineText } from "./hilfen.js";
import { steinFuer, tauschNummern } from "./offline.js";
import { beutelPacken } from "./packen.js";
import { qrBild } from "./qrbild.js";

const NICHT_DA = "Das geht mit deinen Steinen nicht";
let alsJoker = false, hinweis = null, zuletzt = "", codeText = "";

// stand(): aktueller Spielstand. handeln(aktion) → { ok, fehler }
export function aufbauen({ stand, handeln, neuZeichnen }) {
  const taste = (tun, text, klasse = "", mehr = {}) => el("button", { type: "button", "data-tun": tun, klasse, ...mehr }, text);
  $("#eingabe").append(
    el("p", { id: "eingabe-text", role: "status" }),
    el("div", { klasse: "tasten", role: "group", "aria-label": "Buchstaben" }, ...JOKER_BUCHSTABEN.map(b => taste(`b${b}`, b)), taste("joker", "Joker", "joker")),
    el("div", { klasse: "tasten-unten" }, taste("loeschen", "Löschen"), taste("zurueckholen", "Zurückholen"), taste("legen", "Legen", "haupt")));
  const melden = text => { hinweis = text; neuZeichnen(); };

  beiTun($("#eingabe"), tun => {
    const s = stand(), wer = s.amZug, { steine } = s.spieler[wer];
    if (s.phase !== "legen") return;
    hinweis = null;
    if (tun === "legen") { alsJoker = false; const e = handeln({ typ: "zugLegen", wer }); if (!e.ok) melden(e.fehler); return; }
    if (tun === "zurueckholen") { alsJoker = false; return handeln({ typ: "zurueckholen", wer }); }
    if (tun === "loeschen") {
      if (alsJoker) { alsJoker = false; return neuZeichnen(); }
      const letzter = s.entwurf.at(-1);
      if (!letzter) return handeln({ typ: "zurueckholen", wer });
      handeln({ typ: "feldTippen", wer: "ipad", feld: letzter.feld });
      // Am Brettrand gab es keine Marke mehr, dann kommt sie jetzt zurück.
      if (!stand().marke) handeln({ typ: "feldTippen", wer: "ipad", feld: letzter.feld });
      return;
    }
    if (tun === "joker") { alsJoker = !alsJoker; return neuZeichnen(); }
    if (!s.marke) return melden("Tippe zuerst auf ein Feld");
    const buchstabe = tun.slice(1), stein = steinFuer(steine, alsJoker ? "_" : buchstabe);
    alsJoker = false;
    if (stein === null) return melden(NICHT_DA);
    handeln({ typ: "steinWaehlen", wer, stein, buchstabe });
  });
}

// Die Tasten erscheinen, sobald ein Startfeld gewählt ist.
export function zeichnen(s, pruefung, gedreht) {
  const offen = Boolean(s.offline) && s.phase === "legen" && Boolean(s.marke || s.entwurf.length);
  $("#eingabe").hidden = !offen;
  $("#brettseite").classList.toggle("tippt", offen);
  const lage = JSON.stringify([s.zugNr, s.marke, s.entwurf]);
  if (lage !== zuletzt) { zuletzt = lage; hinweis = null; }
  if (!offen) { alsJoker = false; return; }
  $("#eingabe").classList.toggle("gedreht", gedreht);
  $("#eingabe-text").textContent = alsJoker ? "Wofür steht der Joker?" : hinweis ?? (s.entwurf.length ? (pruefung.gueltig ? pruefung.woerter.map(w => w.wort).join(", ") : pruefung.grund) : `${s.spieler[s.amZug].name}: Tippe dein Wort. Noch ein Tipp aufs Feld dreht den Pfeil.`);
  $("#eingabe .joker").setAttribute("aria-pressed", String(alsJoker));
  const legen = $('#eingabe [data-tun="legen"]');
  legen.disabled = !pruefung.gueltig;
  legen.textContent = pruefung.gueltig ? `Legen: ${punkteText(pruefung.punkte)}` : "Legen";
}

// ---------- Tauschen ----------

// Fragt nur nach Nummern, die auf dem Handy stehen. Liefert die Steine oder null.
export function tauschenFragen(s) {
  const steine = tauschNummern(s.spieler[s.amZug].steine, s.offline.kennung), gewaehlt = new Set();
  return new Promise(fertig => {
    const ja = el("button", { type: "button", klasse: "haupt", disabled: true, onclick: () => d.close("ja") }, "Tauschen");
    const d = el("dialog", { klasse: "frage" }, el("h2", {}, `${s.spieler[s.amZug].name} tauscht`),
      el("p", {}, "Tippe auf dem Handy auf „Tauschen“. Welche Nummern stehen auf den Steinen, die weg sollen?"),
      el("div", { klasse: "nummern" }, ...steine.map((nr, i) => el("button", { type: "button", "aria-pressed": "false", onclick: e => {
        if (!gewaehlt.delete(nr)) gewaehlt.add(nr);
        e.currentTarget.setAttribute("aria-pressed", String(gewaehlt.has(nr)));
        ja.disabled = !gewaehlt.size;
        ja.textContent = gewaehlt.size ? `${steineText(gewaehlt.size)} tauschen` : "Tauschen";
      } }, String(i + 1)))),
      el("div", { klasse: "knoepfe" }, ja, el("button", { type: "button", onclick: () => d.close() }, "Abbrechen")));
    d.addEventListener("close", () => { d.remove(); fertig(d.returnValue === "ja" ? [...gewaehlt] : null); });
    document.body.append(d);
    d.showModal();
  });
}

// ---------- Code für die Handys ----------

export function codeZeichnen(s, offen) {
  $("#codeseite").hidden = !offen;
  if (!offen) return;
  const { faellig } = s.offline, neu = s.zugNr === 1 && faellig, [a, b] = s.spieler;
  const los = i => { const x = steinInfo(s.auslosung[i]).buchstabe; return x === "_" ? "den Joker" : x; };
  einsetzen($("#code-text"),
    el("h1", {}, "Scannt beide diesen Code"),
    el("p", {}, neu ? "Öffnet Wortotter auf euren Handys und tippt auf „QR-Code scannen“." : faellig ? "Tippt auf dem Handy auf „Code scannen“." : "Damit stimmen die Steine auf dem Handy wieder."),
    neu && s.auslosung ? el("p", {}, `${a.name} zieht ${los(0)}, ${b.name} zieht ${los(1)}. ${s.spieler[s.amZug].name} fängt an.`) : null,
    el("div", { klasse: "stapel" },
      el("button", { type: "button", klasse: "haupt", "data-tun": "gescannt" }, faellig ? "Beide haben gescannt" : "Fertig"),
      faellig && s.offen ? el("button", { type: "button", "data-tun": "anzweifeln" }, "Erst den Zug anzweifeln") : null,
      faellig ? el("button", { type: "button", klasse: "leise", "data-tun": "spaeter" }, "Brett zeigen") : null));
  const text = beutelPacken(s);
  if (text === codeText) return;
  codeText = text;
  $("#code-bild").replaceChildren();
  qrBild(text, { dicht: true }).then(bild => { if (text === codeText) $("#code-bild").replaceChildren(bild); });
}

// Beide Namen auf einmal. Liefert [name, name] oder null.
export function namenFragen(vorschlag) {
  return new Promise(fertig => {
    const felder = [0, 1].map(i => el("input", { klasse: "namensfeld", maxlength: "16", autocomplete: "off", autocapitalize: "words", required: true, value: vorschlag[i] ?? "", placeholder: i ? "Name der zweiten Person" : "Name der ersten Person", "aria-label": i ? "Name der zweiten Person" : "Name der ersten Person" }));
    const form = el("form", { klasse: "knoepfe" }, ...felder, el("button", { klasse: "haupt" }, "Partie starten"), el("button", { type: "button", onclick: () => d.close() }, "Abbrechen"));
    const d = el("dialog", { klasse: "frage" }, el("h2", {}, "Ohne Internet spielen"),
      el("p", {}, "Das geht zu zweit. Das iPad ist das Brett, eure Handys halten die Steine. Sie scannen ab und zu einen Code, sonst brauchen sie keine Verbindung."), form);
    form.addEventListener("submit", e => { e.preventDefault(); d.close("ja"); });
    d.addEventListener("close", () => { d.remove(); fertig(d.returnValue === "ja" ? felder.map(f => f.value) : null); });
    document.body.append(d);
    d.showModal();
  });
}
