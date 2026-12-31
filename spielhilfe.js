// „So geht’s“: das Nötigste auf einen Blick, für alle, die danach suchen. Von der Startseite, aus dem Menü und beim Rätsel.

import { BAENKCHEN, BONUS_ALLE_STEINE } from "./regeln.js";
import { el, mitMaus, TIPPE, PFEIL_DREHEN, schliessKnopf, danebenSchliesst } from "./hilfen.js";

const FARBEN = [["d", "2B", "Buchstabe zählt doppelt"], ["t", "3B", "Buchstabe zählt dreifach"], ["D", "2W", "Wort zählt doppelt"], ["T", "3W", "Wort zählt dreifach"]];

// Wie die Steine aufs Brett kommen, hängt davon ab, wo es liegt.
const AM_IPAD = ["Tippe auf dem Handy einen Stein an, dann ein Feld auf dem iPad. Oder erst das Feld auf dem iPad, dann die Steine, sie legen sich der Reihe nach hin.",
  "Der Pfeil zeigt, in welche Richtung es geht. Tippe noch mal aufs Feld, dann dreht er sich. Gelegte Steine holst du genauso einzeln zurück.",
  "Zum Ausprobieren ziehst du Steine auf dem Handy nach oben. Das geht auch, während andere dran sind."];
const OHNE_NETZ = ["Schieb dein Wort auf dem Handy nach oben, Antippen genügt. Tippe dann auf dem iPad auf das Feld, auf dem es anfängt, und gib es dort ein. Noch ein Tipp aufs Feld dreht den Pfeil.",
  "Liegt es, tippst du auf dem Handy auf „gelegt“, dann kommen neue Steine. Nach dem Tauschen und wenn ein Wort nicht gilt, zeigt das iPad einen neuen Code für beide Handys."];
const SELBST = () => ["Zieh einen Stein aufs Brett. Oder wähle ein leeres Feld und dann die Steine, sie legen sich der Reihe nach hin.",
  `Der Pfeil zeigt, in welche Richtung es geht. ${PFEIL_DREHEN} Gelegte Steine holst du genauso einzeln zurück.`,
  mitMaus ? "Mit der Tastatur: Feld anklicken und das Wort schreiben. Die Eingabetaste legt es, die Rücktaste nimmt den letzten Stein zurück." : null];

const RUECKGAENGIG = "Verlegt? „Zug rückgängig“ nimmt dein Wort wieder vom Brett. Das geht 20 Sekunden lang, solange noch niemand anderes etwas getan hat.";
const VERLEGT = {
  code: "Ein gelegtes Wort lässt sich nicht zurücknehmen, das andere Handy könnte den Code schon haben. Deshalb fragt die App vor dem Legen.",
  offline: "Verlegt? Auf dem Handy lässt sich „gelegt“ rückgängig machen, das Wort auf dem iPad bleibt."
};

// raetsel: Wer gerade an einem Rätsel sitzt, liest das zuerst, und nichts über Partien.
// weg: In einer Partie steht nur da, was dort gilt. "ipad", "offline" (iPad ohne Internet), "reihum", "code" oder "netz". null: von der Startseite, also alles
export function hilfeZeigen({ raetsel = false, weg = null } = {}) {
  const teil = (name, ...saetze) => el("section", {}, el("h3", {}, name), ...saetze.filter(Boolean).map(s => typeof s === "string" ? el("p", {}, s) : s));
  const amRaetsel = teil("Rätsel", "Du siehst eine Stellung aus einer Partie und sieben Steine. Gesucht ist der beste Zug. Meistens ist das der mit den meisten Punkten, manchmal zählt mehr, welche Steine übrig bleiben.",
    "„Prüfen“ sagt dir, wie gut dein Zug ist. Danach kannst du weitersuchen oder dir die Lösung zeigen lassen.",
    "Fehlt ein Wort in unserer Liste, schlägst du im Duden nach und entscheidest selbst, ob es gilt.",
    `${TIPPE} auf ein Wort auf dem Brett, dann steht da, was es heißt.`);
  const d = el("dialog", { klasse: "spielhilfe", "aria-labelledby": "spielhilfe-titel" },
    el("div", { klasse: "menue-kopf" }, el("h2", { id: "spielhilfe-titel" }, "So geht’s"), schliessKnopf(() => d.close())),
    raetsel ? amRaetsel : null,
    teil("Steine legen", ...weg === "ipad" ? AM_IPAD : weg === "offline" ? OHNE_NETZ : SELBST(),
      weg || raetsel ? null : "Liegt ein iPad in der Mitte, tippst du den Stein auf dem Handy an und dann das Feld auf dem iPad."),
    teil("Was erlaubt ist", "Wörter laufen von links nach rechts oder von oben nach unten. Alle Steine eines Zugs liegen in einer Reihe, und das neue Wort hängt an einem, das schon liegt. Wo sich Buchstaben berühren, muss jedes Mal ein gültiges Wort entstehen."),
    teil("Punkte", "Die Zahl auf dem Stein ist sein Wert. Bunte Felder zählen nur in dem Zug, in dem ein Stein darauf gelegt wird:",
      el("ul", { klasse: "farben" }, ...FARBEN.map(([art, kurz, text]) => el("li", {}, el("span", { klasse: `farbe bonus-${art}`, "aria-hidden": "true" }, kurz), text))),
      `Wer alle ${BAENKCHEN} Steine auf einmal legt, bekommt ${BONUS_ALLE_STEINE} Punkte dazu. Der Joker steht für jeden Buchstaben und zählt selbst nichts, auf dem Brett ist er rot.`),
    raetsel ? null : teil("Zu zweit, zu dritt, zu viert", "Ihr legt reihum. Statt zu legen, kannst du Steine tauschen oder passen. Haben alle zweimal hintereinander gepasst, ist die Partie vorbei.",
      "Ob ein Wort gilt, entscheidet ihr selbst: Wer es nicht glaubt, wählt „Anzweifeln“, dann schlagt ihr nach. Das geht, bis die nächste Person legt.",
      !weg || weg === "netz" || weg === "code" ? `${weg ? "Beim Warten kannst du" : "Hast du dein eigenes Brett vor dir, kannst du beim Warten"} schon Steine auf dem Brett ausprobieren. Das siehst nur du, und wenn du dran bist, liegen sie noch da.` : null,
      VERLEGT[weg] ?? RUECKGAENGIG + (weg ? "" : " Bei zwei Handys mit Codes und am iPad ohne Internet geht das nicht."),
      ["reihum", "code", "netz"].includes(weg) ? "Tippe oben auf die Namen, dann kommt der Punktezettel mit allen Zügen." : null,
      weg === "offline" ? "Oben links geht es jederzeit hinaus, die Partie wartet auf der Startseite."
        : "Oben links geht es jederzeit hinaus: Bei „Pause“ wartet die Partie auf der Startseite, bei „Aufgeben“ gewinnt die andere Person. Ab drei Personen spielen die anderen weiter.",
      weg ? null : "An verschiedenen Orten: Wähle „Zusammen spielen“ und „Übers Internet“, dann verschicke den Link. Wer ihn öffnet, ist dabei."),
    raetsel || weg ? null : amRaetsel);
  d.addEventListener("close", () => d.remove());
  danebenSchliesst(d);
  document.body.append(d);
  d.showModal();
}
