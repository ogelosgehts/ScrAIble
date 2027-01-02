// „So geht’s“: das Nötigste auf einen Blick, für alle, die danach suchen. Von der Startseite, aus dem Menü und beim Rätsel.
// Erst Bilder mit wenigen Worten. Was man seltener braucht, steht zum Aufklappen darunter.

import { BAENKCHEN, BONUS_ALLE_STEINE, STEINE } from "./regeln.js";
import { el, mitMaus, steinBild, TIPPE, PFEIL_DREHEN, schliessKnopf, danebenSchliesst } from "./hilfen.js";

const FARBEN = [["d", "2B", "Buchstabe × 2"], ["t", "3B", "Buchstabe × 3"], ["D", "2W", "Wort × 2"], ["T", "3W", "Wort × 3"]];

// ---------- Bilder ----------

const stein = (b, klasse = "") => { const s = steinBild(b, STEINE[b][1]); s.className += ` ${klasse}`; return s; };

// Ein Stück Brett. Je Zeile ein Text: "." leer, ">" der Pfeil, große Buchstaben liegen schon, kleine sind gerade gelegt.
const ausschnitt = (...zeilen) => el("div", { klasse: "ausschnitt", style: `--spalten:${zeilen[0].length}`, "aria-hidden": "true" },
  ...zeilen.flatMap(z => [...z]).map(z => el("span", { klasse: "feld" },
    z === "." ? null : z === ">" ? el("span", { klasse: "marke" }) : stein(z.toUpperCase(), z === z.toUpperCase() ? "" : "letzter"))));

const beispiel = (geht, text, ...zeilen) => el("figure", { klasse: geht ? "geht" : "geht-nicht" }, ausschnitt(...zeilen),
  el("figcaption", {}, el("b", {}, geht ? "✓ Geht" : "✗ Geht nicht"), text));

// ---------- Texte ----------

// Wie die Steine aufs Brett kommen, hängt davon ab, wo es liegt.
const AM_IPAD = ["Tippe auf dem Handy einen Stein an.", "Tippe auf dem iPad auf das Feld.", "Noch ein Tipp aufs Feld dreht den Pfeil."];
const OHNE_NETZ = ["Schieb dein Wort auf dem Handy nach oben, Antippen genügt.", "Tippe auf dem iPad auf das erste Feld und gib das Wort ein. Noch ein Tipp aufs Feld dreht den Pfeil.", "Tippe auf dem Handy auf „gelegt“, dann kommen neue Steine."];
const SELBST = [`${TIPPE} auf ein leeres Feld. Der Pfeil zeigt, wohin es geht.`, "Wähle deine Steine, sie legen sich der Reihe nach hin.", PFEIL_DREHEN];

const TIPPS = {
  ipad: [["Mehrere Steine", "Tippe erst auf das Feld auf dem iPad, dann auf die Steine. Sie legen sich der Reihe nach hin."],
    ["Zurückholen", "Tippe den gelegten Stein auf dem iPad an."], ["Ausprobieren", "Zieh Steine auf dem Handy nach oben, auch während andere dran sind."]],
  offline: [["Neuer Code", "Nach dem Tauschen und wenn ein Wort nicht gilt, zeigt das iPad einen neuen Code für beide Handys."]],
  selbst: [["Ziehen", "Du kannst Steine auch einzeln aufs Brett ziehen."], ["Zurückholen", `${TIPPE} auf den gelegten Stein.`], ["Ausprobieren", "Zieh Steine nur ein Stück nach oben. Über dem Bänkchen bleiben sie liegen."],
    mitMaus ? ["Tastatur", "Feld anklicken und das Wort schreiben. Die Eingabetaste legt es, die Rücktaste nimmt den letzten Stein zurück."] : null]
};

const VERLEGT = {
  code: ["Verlegt?", "Ein gelegtes Wort bleibt liegen, das andere Handy könnte den Code schon haben. Deshalb fragt die App vor dem Legen."],
  offline: ["Verlegt?", "Auf dem Handy lässt sich „gelegt“ rückgängig machen. Das Wort auf dem iPad bleibt."]
};

// Stichwort und ein kurzer Satz, damit man beim Überfliegen findet, was man sucht.
const stichworte = liste => el("dl", {}, ...liste.filter(Boolean).flatMap(([wort, satz]) => [el("dt", {}, wort), el("dd", {}, satz)]));
const klappe = (name, offen, liste) => el("details", { open: offen }, el("summary", {}, name), stichworte(liste));

const partie = weg => [
  ["Reihum", "Du legst ein Wort, tauschst Steine oder passt."],
  ["Anzweifeln", "Ob ein Wort gilt, entscheidet ihr. Wer es nicht glaubt, tippt beim letzten Zug auf „Anzweifeln“, dann schlagt ihr nach. Das geht, bis die nächste Person legt."],
  VERLEGT[weg] ?? ["Zug rückgängig", `Nimmt dein Wort 20 Sekunden lang zurück, solange noch niemand anderes etwas getan hat.${weg ? "" : " Mit Codes und am iPad ohne Internet geht das nicht."}`],
  !weg || weg === "netz" || weg === "code" ? ["Vorausplanen", `${weg ? "Leg beim Warten" : "Hast du dein eigenes Brett vor dir, leg beim Warten"} schon Steine hin. Das siehst nur du.`] : null,
  ["reihum", "code", "netz"].includes(weg) ? ["Punktezettel", "Tippe oben auf die Namen, dann siehst du alle Züge."] : null,
  ["Endspiel", ["reihum", "code", "netz"].includes(weg) ? "Ist der Beutel leer, liegt neben den Punkten ein kleiner Stein. Die Zahl darauf sagt, wie viele Steine die Person noch hat." : weg ? "Ist der Beutel leer, steht auf dem Zettel am iPad, wie viele Steine alle noch haben." : "Ist der Beutel leer, steht bei den Punkten, wie viele Steine alle noch haben."],
  weg === "offline" ? null : ["Der Otter", "Dauert ein Zug länger als eine Minute, erzählt er allen, die warten, etwas. Anstupsen: noch ein Fakt. ✕: Ruhe bis zum nächsten Zug."],
  !weg || weg === "ipad" || weg === "netz" ? ["Poke-Otter", `Dauert ein Zug länger als zwei Minuten, kannst du einen ungeduldigen Otter schicken. Er quengelt, bis er weggeklickt wird. Danach ruht er sich mindestens zwei Runden aus. Ist der Knopf wieder da, ist er es auch.${weg ? "" : " Das geht am iPad und übers Internet."}`] : null,
  weg === "offline" ? ["Pause", "Tippe oben links auf „Start“. Die Partie wartet auf der Startseite."]
    : ["Pause oder Aufgeben", "Tippe oben links auf „Start“, dann wartet die Partie auf der Startseite. Aufgeben steht im Menü: Zu zweit gewinnt die andere Person, sonst spielen die anderen weiter."],
  !weg || weg === "netz" ? ["Zuschauen", `${weg ? "Wer" : "Übers Internet: Wer"} den Link erst öffnet, wenn die Partie schon läuft, sieht live zu. „Steine ansehen“ dreht die Bänkchen aller um. Mit „Miträtseln“ legst du die Steine einer Person zur Probe, mit „Tippen“ setzt du Muscheln auf den nächsten Zug. Deinen Tipp sieht niemand vor dem Zug. Triffst du, regnet es bei allen Perlen.`] : null,
  !weg || weg === "netz" ? ["Applaus", `${weg ? "Legt" : "Übers Internet: Legt"} jemand anderes ein Wort, stehen 20 Sekunden lang Emojis über deinem Bänkchen. Tippe auf eins, dann regnet es bei allen.`] : null,
  !weg || weg === "netz" ? ["Zurufe", "Wer zuschaut, reagiert mit einem Emoji auf das letzte Wort oder ruft mit 💬 etwas herein. Das sehen alle. Beim Spielen schaltest du es samt Applaus mit 🔕 oder im Menü stumm: bis nach deinem Zug oder für immer."] : null,
  !weg || weg === "netz" ? ["Überraschung vom Otter", "Alle beim Zuschauen zusammen können einmal je Partie einen Otter schicken. Er versteckt ein 🎁 auf dem Brett, das nur sie sehen. Nach jedem Wort hört ihr, ob es heiß, warm oder kalt war. Legt jemand darauf, feiern alle."] : null,
  !weg || weg === "netz" ? ["In Teams", "Alle im Team haben dieselben Steine am eigenen Handy. „Vorschlagen“ zeigt dein Wort den anderen im Team, ein Tipp darauf legt es hin. Dann legt eine Person für alle."] : null,
  !weg ? ["Alle gleichzeitig", "Alle haben dieselben Steine und zwei Minuten Zeit. Jede Person bekommt die Punkte für ihr eigenes Wort, und das beste kommt aufs Brett."] : null,
  ["Schluss", "Alle haben zweimal hintereinander gepasst, oder der Beutel ist leer und jemand hat keine Steine mehr."],
  weg === "offline" ? null : ["Nachlese", "Tippe am Ende auf den Punktezettel. „Otters Tipps“ zeigt die spannendsten Züge, „Alle Züge“ die ganze Partie."],
  weg ? null : ["Große Runden", "„Alle gleichzeitig“ und „In Teams“ findest du unter „Zusammen spielen“, dann „Für große Runden“."],
  weg ? null : ["An verschiedenen Orten", "Wähle „Zusammen spielen“, dann „Übers Internet“, und verschicke den Link."]
];

const GLEICHZEITIG = [
  ["Eine Runde", "Alle haben dieselben Steine und zwei Minuten Zeit. Jede Person bekommt die Punkte für ihr eigenes Wort, und das beste kommt aufs Brett. Bei gleich vielen Punkten zählt, wer früher abgegeben hat."],
  ["Schon fertig?", "Haben alle abgegeben, geht es sofort weiter."],
  ["Wort fehlt?", "Kennt unsere Liste dein Wort nicht, tippst du auf „Trotzdem legen“. Nach der Runde stimmen die anderen ab, ob es gilt. Gilt es nicht, zählt dein Wort davor."],
  ["Was hatten die anderen?", `${TIPPE} nach der Runde auf eine Zeile, dann liegt das Wort auf dem Brett. In der nächsten Runde stehen die Wörter noch unter „Rangliste“: oben auf den Zettel tippen.`],
  ["Nachlese", "Am Ende zeigt der Otter zu jeder Runde alle eure Wörter und was noch gegangen wäre. „Otters Tipps“ sind die spannendsten, „Alle Runden“ die ganze Partie."],
  ["Später dazu", "Mit dem Link kann man jederzeit einsteigen."]
];

const RAETSEL = [
  ["Das Ziel", "Du bekommst ein Brett und sieben Steine. Finde den besten Zug. Meistens ist das der mit den meisten Punkten, manchmal zählt mehr, welche Steine übrig bleiben."],
  ["Prüfen", "Zeigt dir, wie gut dein Zug ist. Danach suchst du weiter oder siehst dir die Lösung an."],
  ["Wort nachsehen", `${TIPPE} auf ein Wort auf dem Brett, dann steht da, was es heißt.`],
  ["Wort fehlt?", "Kennt unsere Liste ein Wort nicht, schlägst du im Duden nach und entscheidest selbst, ob es gilt."]
];

// raetsel: Wer gerade an einem Rätsel sitzt, liest das zuerst, und nichts über Partien.
// weg: In einer Partie steht nur da, was dort gilt. "ipad", "offline" (iPad ohne Internet), "reihum", "code", "netz" oder "gleichzeitig". null: von der Startseite, also alles
export function hilfeZeigen({ raetsel = false, weg = null } = {}) {
  const teil = (name, ...inhalt) => el("section", {}, el("h3", {}, name), ...inhalt);
  const d = el("dialog", { klasse: "spielhilfe anleitung", "aria-labelledby": "spielhilfe-titel" },
    el("div", { klasse: "menue-kopf" }, el("h2", { id: "spielhilfe-titel" }, "So geht’s"), schliessKnopf(() => d.close())),
    raetsel ? teil("Rätsel", stichworte(RAETSEL)) : null,
    teil("Steine legen",
      el("div", { klasse: "ablauf", "aria-hidden": "true" }, ausschnitt(">..."), el("span", {}, "→"), ausschnitt("wort")),
      el("ol", { klasse: "handgriffe" }, ...(weg === "ipad" ? AM_IPAD : weg === "offline" ? OHNE_NETZ : SELBST).map(s => el("li", {}, s))),
      weg || raetsel ? null : el("p", { klasse: "hinweis" }, "Mit iPad in der Mitte: Stein auf dem Handy antippen, dann das Feld auf dem iPad.")),
    teil("Was erlaubt ist",
      el("div", { klasse: "beispiele" },
        beispiel(true, "Das neue Wort hängt an einem, das schon liegt.", "wOrt", ".T..", ".T..", ".E..", ".R.."),
        beispiel(false, "Das neue Wort hängt nirgends dran.", "O...", "T..e", "T..i", "E...", "R..."),
        beispiel(false, "Daneben entsteht TE, und das ist kein Wort.", "O...", "Te..", "Ti..", "E...", "R...")),
      el("p", {}, "Wörter laufen nach rechts oder nach unten. Alle Steine eines Zugs liegen in einer Reihe.")),
    teil("Punkte",
      el("ul", { klasse: "farben" }, ...FARBEN.map(([art, kurz, text]) => el("li", {}, el("span", { klasse: `farbe bonus-${art}`, "aria-hidden": "true" }, kurz), text))),
      el("p", {}, "Bunte Felder zählen nur in dem Zug, in dem ein Stein darauf gelegt wird."),
      el("ul", { klasse: "zaehlt" },
        el("li", {}, el("span", { klasse: "probestein", "aria-hidden": "true" }, stein("W")), "Die kleine Zahl ist der Wert des Steins."),
        el("li", {}, el("span", { klasse: "probestein", "aria-hidden": "true" }, stein("_")), "Der Joker ist jeder Buchstabe und zählt nichts. Auf dem Brett ist er rot."),
        el("li", {}, el("b", { klasse: "plus" }, `+${BONUS_ALLE_STEINE}`), `Alle ${BAENKCHEN} Steine auf einmal gelegt.`))),
    raetsel ? null : weg === "gleichzeitig" ? klappe("Alle gleichzeitig", true, GLEICHZEITIG) : klappe("Zu zweit bis zu sechst", Boolean(weg), partie(weg)),
    raetsel || weg ? null : klappe("Rätsel", false, RAETSEL),
    klappe("Mehr zum Legen", false, TIPPS[weg] ?? TIPPS.selbst));
  d.addEventListener("close", () => d.remove());
  danebenSchliesst(d);
  document.body.append(d);
  d.showModal();
}
