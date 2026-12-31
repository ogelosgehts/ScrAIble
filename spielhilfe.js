// „So geht’s“: das Nötigste auf einen Blick, für alle, die danach suchen. Von der Startseite, aus dem Menü und beim Rätsel.

import { BAENKCHEN, BONUS_ALLE_STEINE } from "./regeln.js";
import { el, mitMaus, TIPPE, PFEIL_DREHEN, schliessKnopf, danebenSchliesst } from "./hilfen.js";

const FARBEN = [["d", "2B", "Buchstabe zählt doppelt"], ["t", "3B", "Buchstabe zählt dreifach"], ["D", "2W", "Wort zählt doppelt"], ["T", "3W", "Wort zählt dreifach"]];

// raetsel: Wer gerade an einem Rätsel sitzt, liest das zuerst, und nichts über Partien.
export function hilfeZeigen({ raetsel = false } = {}) {
  const teil = (name, ...saetze) => el("section", {}, el("h3", {}, name), ...saetze.filter(Boolean).map(s => typeof s === "string" ? el("p", {}, s) : s));
  const amRaetsel = teil("Rätsel", "Du siehst eine Stellung aus einer Partie und sieben Steine. Gesucht ist der beste Zug. Meistens ist das der mit den meisten Punkten, manchmal zählt mehr, welche Steine übrig bleiben.",
    "„Prüfen“ sagt dir, wie gut dein Zug ist. Danach kannst du weitersuchen oder dir die Lösung zeigen lassen.",
    `${TIPPE} auf ein Wort auf dem Brett, dann steht da, was es heißt.`);
  const d = el("dialog", { klasse: "spielhilfe", "aria-labelledby": "spielhilfe-titel" },
    el("div", { klasse: "menue-kopf" }, el("h2", { id: "spielhilfe-titel" }, "So geht’s"), schliessKnopf(() => d.close())),
    raetsel ? amRaetsel : null,
    teil("Steine legen", "Zieh einen Stein aufs Brett. Oder wähle ein leeres Feld und dann die Steine, sie legen sich der Reihe nach hin.",
      "Der Pfeil zeigt, in welche Richtung es geht. " + `${PFEIL_DREHEN} Gelegte Steine holst du genauso einzeln zurück.`,
      mitMaus ? "Mit der Tastatur: Feld anklicken und das Wort schreiben. Die Eingabetaste legt es, die Rücktaste nimmt den letzten Stein zurück." : null),
    teil("Was erlaubt ist", "Wörter laufen von links nach rechts oder von oben nach unten. Alle Steine eines Zugs liegen in einer Reihe, und das neue Wort hängt an einem, das schon liegt. Wo sich Buchstaben berühren, muss jedes Mal ein gültiges Wort entstehen."),
    teil("Punkte", "Die Zahl auf dem Stein ist sein Wert. Bunte Felder zählen nur in dem Zug, in dem ein Stein darauf gelegt wird:",
      el("ul", { klasse: "farben" }, ...FARBEN.map(([art, kurz, text]) => el("li", {}, el("span", { klasse: `farbe bonus-${art}`, "aria-hidden": "true" }, kurz), text))),
      `Wer alle ${BAENKCHEN} Steine auf einmal legt, bekommt ${BONUS_ALLE_STEINE} Punkte dazu. Der Joker steht für jeden Buchstaben und zählt selbst nichts, auf dem Brett ist er rot.`),
    raetsel ? null : teil("Zu zweit, zu dritt, zu viert", "Ihr legt reihum. Statt zu legen, kannst du Steine tauschen oder passen. Haben alle zweimal hintereinander gepasst, ist die Partie vorbei.",
      "Ob ein Wort gilt, entscheidet ihr selbst: Wer es nicht glaubt, wählt „Anzweifeln“, dann schlagt ihr nach. Das geht, bis die nächste Person legt.",
      "Hast du dein eigenes Brett vor dir, kannst du beim Warten schon Steine darauf ausprobieren. Das siehst nur du, und wenn du dran bist, liegen sie noch da.",
      "Verlegt? „Rückgängig“ nimmt dein Wort wieder vom Brett, solange noch niemand anderes etwas getan hat. Bei zwei Handys mit Codes und am iPad ohne Internet geht das nicht.",
      "Oben links geht es jederzeit hinaus: Bei „Pause“ wartet die Partie auf der Startseite, bei „Aufgeben“ gewinnt die andere Person. Ab drei Personen spielen die anderen weiter.",
      "An verschiedenen Orten: Wähle „Zusammen spielen“ und „Übers Internet“, dann verschicke den Link. Wer ihn öffnet, ist dabei."),
    raetsel ? null : amRaetsel);
  d.addEventListener("close", () => d.remove());
  danebenSchliesst(d);
  document.body.append(d);
  d.showModal();
}
