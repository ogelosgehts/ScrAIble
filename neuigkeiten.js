// „Was ist neu?“ auf der Startseite: was sich getan hat, in einfachen Worten.
// Das Neueste steht oben. Kommt etwas dazu, bekommt der Knopf auf der Startseite einen Punkt, bis jemand nachsieht.
// So schreiben, wie man es einer Mitspielerin am Tisch erzählt: was man jetzt tun kann oder was nicht mehr stört.
// Keine Dateinamen, keine Technik. Höchstens zwei kurze Sätze.

import { el, lesen, schreiben, schliessKnopf, danebenSchliesst } from "./hilfen.js";

// [Tag, ...[Art, Überschrift, Satz]]. Art: "neu", "besser" oder "repariert"
const NEUIGKEITEN = [
  ["2027-01-02",
    ["besser", "Reiter in der Nachlese", "Oben wechselst du jetzt jederzeit zwischen „Verlauf“, „Otters Tipps“ und „Alle Züge“. So gehst du die ganze Partie Zug für Zug durch."],
    ["besser", "Der Poke-Otter kommt wieder", "Nach einem Besuch ruht er sich mindestens zwei Runden aus, dann kannst du ihn mit etwas Glück noch einmal schicken. Und er hat viele neue Sprüche dabei."],
    ["neu", "Applaus für gute Züge", "Hat übers Internet jemand ein Wort gelegt, hast du 20 Sekunden Zeit für ein Emoji. Es regnet dann bei allen über den Bildschirm."],
    ["repariert", "Zurückgenommene Wörter in der Nachlese", "Ihre Steine liegen jetzt wieder genau auf ihren Feldern statt verrutscht über anderen. Danke an Toto fürs Entdecken!"]],
  ["2027-01-01",
    ["neu", "Wer hat noch wie viele Steine?", "Ist der Beutel leer, liegt am Handy neben den Punkten ein kleiner Stein. Die Zahl darauf sagt, wie viele Steine die Person noch hat."],
    ["besser", "Anzweifeln steht beim Zug", "Der Knopf sitzt jetzt direkt hinter dem letzten Wort statt neben dem Namen. So ist klar, was du anzweifelst."],
    ["repariert", "Das Brett rutscht nicht mehr", "Bei langen Namen und auf kleinen Handys verschob es sich, sobald dein erster Stein lag. Jetzt bleibt es stehen."],
    ["besser", "Einladung schneller annehmen", "Unter der Kamera ist jetzt gleich ein Feld für den Link. Füg ihn ein, und die Partie öffnet sich von selbst."],
    ["besser", "Große Runden leichter finden", "„Für große Runden“ hat jetzt eine eigene Karte mit Bild unter „Zusammen spielen“."],
    ["repariert", "Vom Browser in die App wechseln", "Ist die App noch auf einem alten Stand, holt sie sich den neuen jetzt von allein. Danach geht es gleich mit eurer Partie weiter."],
    ["neu", "Alle gleichzeitig: Ihr entscheidet mit", "Kennt unsere Liste dein Wort nicht, leg es trotzdem. Dann stimmen die anderen ab, ob es gilt."],
    ["neu", "Alle gleichzeitig: Wörter ansehen und nachlesen", "Tippe nach der Runde auf eine Zeile, dann liegt das Wort dieser Person auf dem Brett. Nach der Partie gibt es jetzt auch die Nachlese mit dem Otter."],
    ["neu", "Perlenregen", "Hat jemand beim Zuschauen richtig getippt, regnet es bei allen Perlen. Bei einem großen Gewinn schüttet es, und ein Otter jubelt mit."],
    ["neu", "Zurufe beim Zuschauen", "Reagiere mit Emojis auf gelegte Wörter oder lass einen Kommentar aufs Brett fliegen. Willst du beim Spielen Ruhe, schaltest du alles stumm, bis nach deinem Zug oder für immer."],
    ["neu", "Überraschung vom Otter", "Beim Zuschauen könnt ihr einmal je Partie einen Otter losschicken. Er versteckt ein Fest für alle: Sucht es gemeinsam, nach jedem Wort hört ihr heiß, warm oder kalt."],
    ["besser", "Die Kurve in der Nachlese", "Jede Person hat jetzt ihre eigene Linie, die mit ihren Punkten steigt. So siehst du sofort, wer wann vorn lag."],
    ["besser", "Gilt das letzte Wort?", "Am Ende fragt dich der Zettel auf dem Handy jetzt gleich danach. Die anderen warten nicht mehr, ohne dass du es merkst."],
    ["neu", "Alle gleichzeitig", "Alle haben dieselben Steine und zwei Minuten Zeit, das beste Wort kommt aufs Brett. Für große Runden, unter „Zusammen spielen“."],
    ["neu", "In Teams spielen", "Jedes Team teilt sich ein Bänkchen, jede Person hat es am eigenen Handy vor sich. Schlagt euch Wörter vor, und eine Person legt."],
    ["neu", "Miträtseln und Tippen", "Nimm dir beim Zuschauen die Steine einer Person und zeig ihr, was du legen würdest. Oder setz Muscheln darauf, was als Nächstes kommt."],
    ["besser", "Keine Revanche aus Versehen", "Bevor eine neue Partie beginnt, fragt die App jetzt nach. Und aus der Nachlese kommst du mit dem ✕ oben rechts jederzeit hinaus."],
    ["neu", "Zuschauen", "Läuft eine Partie übers Internet schon, können alle mit dem Link live zusehen und auf Wunsch in alle Steine schauen. Danke an Sevi für die Idee!"],
    ["neu", "Bis zu sechs Personen", "Ob am iPad, mit einem Handy für alle oder übers Internet: Jetzt ist Platz für zwei mehr. Dafür ist der Beutel schneller leer."],
    ["besser", "Pause ohne Nachfrage", "„Start“ oben links bringt dich sofort hinaus, und die Partie wartet auf dich. Aufgeben und Auszählen stehen jetzt im Menü."],
    ["besser", "Mehr Überblick bei vielen Partien", "Auf der Startseite ist jede laufende Partie nur noch eine schmale Zeile. Wo du dran bist, fällt sofort auf."],
    ["besser", "Kein Heranzoomen mehr", "Am Handy bleibt beim Legen immer das ganze Brett zu sehen."],
    ["repariert", "Das Brett steht still", "Beim Ziehen und Ablegen von Steinen sprang es auf vielen Handys hin und her. Jetzt ist über dem Bänkchen immer Platz."],
    ["neu", "Der Poke-Otter", "Überlegt jemand länger als zwei Minuten? Schick einen ungeduldigen Otter vorbei. Jede Person hat ihn einmal je Partie."],
    ["repariert", "Oben ist alles scharf", "Auf dem iPhone waren Namen und Knöpfe am oberen Rand verschwommen. Jetzt sitzen sie etwas tiefer."],
    ["neu", "Otter mit Kleiderschrank", "Beim Erzählen hat er tagsüber Kaffee dabei, ab 18 Uhr trägt er Schlafanzug. Danke an Toto für die Idee!"],
    ["besser", "Für jede Person ein Otter", "Beim Warten auf die anderen war immer nur einer zu sehen. Jetzt bringt jede Person ihren eigenen mit."],
    ["repariert", "Startseite passt wieder aufs Handy", "Nach einer Partie zu viert war sie zu breit und rechts abgeschnitten."]],
  ["2026-12-31",
    ["neu", "Der Otter verkleidet sich", "In der Nachlese fällt ihm zu viel mehr Wörtern etwas ein, auch zu euren eigenen. Legt mal GIN, HAI oder PUPS."],
    ["repariert", "Punkte in der Nachlese", "Neben den Stiften steht wieder, wie viele Punkte jedes Wort gebracht hätte."],
    ["neu", "Der Otter erzählt dir was", "Überlegt jemand länger als eine Minute, vertreibt er dir die Zeit mit über 400 Fakten. Stups ihn an, dann kommt der nächste."],
    ["besser", "Steine ablegen auf kleinen Handys", "Zieh Steine über dein Bänkchen und probier dort Wörter aus. Das geht jetzt auch auf dem iPhone mini und im Browser."],
    ["repariert", "Töne bleiben da", "Auf dem iPhone verstummten sie manchmal mitten im Spiel. Jetzt kommen sie nach dem nächsten Tippen zurück."],
    ["neu", "Was ist neu?", "Hier steht ab jetzt, was dazugekommen ist und was wieder funktioniert."],
    ["besser", "„So geht’s“ mit Bildern", "Weniger Text, dafür siehst du, wie man legt und was erlaubt ist."],
    ["neu", "Zug rückgängig", "Verlegt? Du hast 20 Sekunden, um dein Wort zurückzunehmen."],
    ["neu", "Vorausplanen", "Hast du dein eigenes Brett vor dir, kannst du Steine schon ausprobieren, während andere dran sind. Nur du siehst das."],
    ["neu", "Alle Züge ansehen", "Tippe in einer Partie ohne iPad in der Mitte oben auf die Namen. Dann klappt der Punktezettel auf."],
    ["neu", "Mehrere Partien übers Internet", "Du kannst jetzt mit verschiedenen Leuten gleichzeitig spielen."],
    ["neu", "Rätsel als Bild teilen", "Zeig anderen dein Rätsel. Die Lösung verrät das Bild nur, wenn du willst."],
    ["besser", "Rätsel kennen mehr Wörter", "Fehlt ein Wort in unserer Liste, schlägst du es nach und entscheidest selbst, ob es gilt."],
    ["besser", "iPad im Gast-WLAN", "Finden sich iPad und Handys dort nicht, verbinden sie sich von allein übers Internet."],
    ["repariert", "Handy herumreichen", "Nach dem Neuladen der Seite fehlten Steine. Jetzt geht die Partie einfach weiter."],
    ["repariert", "Ruhiges Bild auf iPhone und iPad", "Brett und Wasser zucken nicht mehr, und Tipps landen dort, wo du hintippst."]],
  ["2026-12-30",
    ["neu", "Teure Steine loswerden", "Neue Übungen für Q, X, Y und andere schwierige Steine, mit 189 kurzen Wörtern."],
    ["neu", "Lose Steine auf der Startseite", "Schieb den Schriftzug durcheinander. Ein Tipp auf den Otter räumt auf."]],
  ["2026-12-29",
    ["neu", "Zu dritt und zu viert", "Partien gehen jetzt mit bis zu vier Personen."],
    ["neu", "Nachlese", "Nach der Partie zeigt dir der Otter, was noch gegangen wäre."],
    ["neu", "Pause und Aufgeben", "Oben links kommst du aus jeder Partie heraus. Pausierte Partien warten auf der Startseite."]],
  ["2026-12-28",
    ["neu", "Allein üben", "Rätsel aus echten Partien und kurze Wörter zum Lernen."],
    ["neu", "Spielen ohne iPad", "Übers Internet, mit einem Handy für alle oder mit zwei Handys ganz ohne Netz."]]
];

const ARTEN = { neu: "Neu", besser: "Besser", repariert: "Repariert" };
const tagText = tag => new Date(`${tag}T12:00`).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });

const [[neuesterTag, [, neueste]]] = NEUIGKEITEN, STAND = `${neuesterTag} ${neueste}`;
export const ungelesen = () => lesen("neuigkeiten") !== STAND;

export function neuigkeitenZeigen() {
  schreiben("neuigkeiten", STAND);
  const d = el("dialog", { klasse: "spielhilfe neuigkeiten", "aria-labelledby": "neuigkeiten-titel" },
    el("div", { klasse: "menue-kopf" }, el("h2", { id: "neuigkeiten-titel" }, "Was ist neu?"), schliessKnopf(() => d.close())),
    ...NEUIGKEITEN.map(([tag, ...eintraege]) => el("section", {}, el("h3", {}, el("time", { datetime: tag }, tagText(tag))),
      el("ul", {}, ...eintraege.map(([art, titel, satz]) => el("li", {}, el("span", { klasse: `art ${art}` }, ARTEN[art]), el("div", {}, el("b", {}, titel), el("p", {}, satz))))))));
  d.addEventListener("close", () => d.remove());
  danebenSchliesst(d);
  document.body.append(d);
  d.showModal();
}
