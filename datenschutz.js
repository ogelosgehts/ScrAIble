// „Datenschutz“: was Wortotter mit euren Daten macht. Aus „Über“, liegt im Gerät und geht auch ohne Internet.
// Ändert sich etwas an verbindung.js, umweg.js, briefkasten.js, briefkasten/worker.js oder am Speicher, gehört es auch hierher. Dann STAND anpassen.

import { el, link, schliessKnopf, danebenSchliesst } from "./hilfen.js";

const STAND = "Januar 2027";

// Als Funktion, damit jeder Aufruf frische Links bekommt. Ein Absatz ist ein Satz oder eine Liste aus Text und Links.
const TEILE = () => [
  // Offen: Name und Kontakt des Verantwortlichen (Art. 13 Abs. 1 a DSGVO) fehlen noch. Sie gehören als erster Teil hierher.
  ["Kurz gesagt", "Wortotter läuft in deinem Browser. Es gibt keine Anmeldung, keine Werbung, keine Cookies und keine Statistik darüber, wer was spielt. Schriften, Bilder und Geräusche kommen alle von wortotter.de.",
    "Rätsel, Üben, ein Handy für alle und zwei Handys ohne Netz laufen ganz auf dem Gerät. Andere Server braucht die App nur, wenn ihr übers Internet spielt oder Handys mit dem iPad verbindet."],

  ["Wenn du die Seite öffnest", ["Die Seite liegt bei GitHub Pages, einem Dienst von GitHub, Inc. in den USA und GitHub B.V. in den Niederlanden. Beim Laden und beim Suchen nach einer neuen Fassung bekommt GitHub deine IP-Adresse und übliche Angaben wie Uhrzeit und Browser. GitHub speichert die IP-Adresse zur Sicherheit. Eine feste Frist nennt GitHub dafür nicht. Mehr dazu: ", link("Hinweise zu GitHub Pages", "https://docs.github.com/de/pages/getting-started-with-github-pages/what-is-github-pages#data-collection"), " und ", link("Datenschutz bei GitHub", "https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement"), "."]],

  ["Partien übers Internet", "Damit der Zug bei den anderen ankommt, liegt der letzte Stand der Partie in einem Fach auf einem Server von Cloudflare, Inc. aus den USA. Darin stehen eure Namen, die Steine und die Züge, nach einer Revanche auch noch die der Partie davor. Euer Handy verschlüsselt das alles vorher. Der Schlüssel steht im Einladungslink hinter dem # und geht nicht an den Server.",
    "Reagiert ihr auf ein Wort, tippt oder ruft ihr beim Zuschauen etwas oder schlagt ihr im Team Wörter vor, liegt das mit Namen in eigenen Fächern daneben, genauso verschlüsselt und genauso lange.",
    "Cloudflare sieht deine IP-Adresse, die Nummer der Partie und wann du verbunden bist. Protokolle darüber können bis zu 7 Tage gespeichert sein.",
    "Wer den Link hat, kann zuschauen und alles mitlesen: Namen, Steine, Züge, Vorschläge, Tipps und Zurufe. Eure IP-Adressen seht ihr voneinander nicht.",
    ["30 Tage nach dem letzten Zug wird das Fach geleert. Cloudflare kann ältere Stände danach noch bis zu 30 Tage wiederherstellen, auch sie sind verschlüsselt. Mehr dazu: ", link("Datenschutz bei Cloudflare", "https://www.cloudflare.com/de-de/privacypolicy/"), "."]],

  ["iPad und Handys", "Am liebsten reden die Geräte direkt miteinander, und die Leitung ist verschlüsselt. Namen, Steine und Züge gehen dann nur zwischen Handys und iPad hin und her und werden auf diesen Geräten gespeichert. Damit sich die Geräte finden, tauschen sie ihre IP-Adressen aus. Jedes Handy erfährt die vom iPad, und das iPad die von jedem Handy.",
    ["Beim Finden helfen Server von PeerJS, einem freien Projekt, auch sie laufen über Cloudflare. Sie bekommen eure IP-Adressen, eine zufällige Kennung und die Angaben zum Verbinden, aber keine Namen und keine Züge. Beim iPad beginnt das, sobald es den Code zum Scannen zeigt. Laut PeerJS steht das nur im Arbeitsspeicher und verschwindet normalerweise 60 Sekunden nach dem letzten Kontakt. Wo die Server stehen, sagt PeerJS dort nicht. Mehr dazu: ", link("Datenschutz bei PeerJS", "https://github.com/peers/peerjs-server/blob/master/PRIVACY.md"), "."],
    ["Außerdem fragt der Browser einen Server von Google, unter welcher Adresse das Gerät von außen zu erreichen ist (STUN). Google bekommt dabei die IP-Adresse. Mehr dazu: ", link("Datenschutz bei Google", "https://policies.google.com/privacy?hl=de"), "."],
    "Lässt euch das WLAN nicht zueinander, etwa ein Gast-WLAN, geht es über das Internet weiter: über denselben Server von Cloudflare wie bei Partien übers Internet. Das iPad verbindet sich mit ihm, sobald es das Brett zeigt, ein Handy erst, wenn es direkt nicht klappt. Alles ist vorher verschlüsselt. Der Schlüssel entsteht aus dem Code auf dem iPad und geht nicht an den Server. Cloudflare sieht eure IP-Adressen, zufällige Nummern und wann ihr verbunden seid. Die letzte Nachricht je Handy bleibt verschlüsselt bis zu 30 Tage liegen. Wer den Code vom iPad hat, kann mitlesen.",
    "Es kann auch sein, dass die direkte Leitung über einen Zwischenserver von PeerJS läuft (TURN). Der sieht die IP-Adressen und reicht nur Verschlüsseltes weiter.",
    "Im Menü auf dem iPad lässt sich unter „Mehr“ ein eigener Server statt PeerJS eintragen. Er steht dann im Einladungslink, und auch die Handys verbinden sich dorthin."],

  ["Was auf deinem Gerät liegt", "Im Speicher des Browsers liegen eure Namen, laufende Partien samt Schlüssel, die letzte fertige Partie, dein Fortschritt beim Üben, Wörter, die du dabei selbst gelten lässt, deine Einstellungen, welche Neuigkeiten du schon gelesen hast, was dir der Otter schon erzählt hat, und eine zufällige Kennung, an der das iPad dein Handy wiedererkennt. Das iPad merkt sich auch die letzten 150 Einträge dazu, wer wann verbunden war. Dazu kommen die Dateien der App, damit sie ohne Internet startet.",
    "Das ist nötig, damit die App tut, was du von ihr willst. Eine Einwilligung braucht es dafür nicht (§ 25 Abs. 2 Nr. 2 TDDDG).",
    "Es bleibt, bis du es löschst oder der Browser aufräumt. Partien nimmst du auf der Startseite mit dem ✕ weg, die Liste der Verbindungen im Menü auf dem iPad. Alles auf einmal löschst du in den Einstellungen deines Browsers bei den Websitedaten von wortotter.de. Dann sind auch Partien und Fortschritt weg. Die App vom Home-Bildschirm hat einen eigenen Speicher."],

  ["Kamera, Bewegung und Teilen", "Die Kamera sucht nur nach Codes. Bilder und Fotos wertet dein Gerät selbst aus, die App speichert und verschickt sie nicht. Auch die Bewegung des Geräts, durch die Steine verrutschen, bleibt auf dem Gerät.",
    "Die Zwischenablage liest die App nur, wenn du einen Link einfügen willst. Teilst du etwas, bekommt es die App, die du dafür aussuchst.",
    "Links zum Duden und zu anderen Seiten öffnen sich erst, wenn du sie antippst. Dann gilt der Datenschutz dort. Der Duden erfährt so auch, welches Wort du nachschlägst."],

  ["Warum das erlaubt ist", "Grundlage ist Art. 6 Abs. 1 f DSGVO, das berechtigte Interesse. Es besteht darin, dass die Seite sicher läuft und dass ihr so zusammen spielen könnt, wie ihr es ausgewählt habt.",
    "Du musst keine Daten angeben, und statt deines Namens geht auch ein Spitzname. Nur ohne IP-Adresse kommt keine Verbindung zustande. Entscheidungen über dich trifft kein Computer von allein, und es entsteht kein Profil."],

  ["Daten in den USA", ["GitHub, Cloudflare und Google verarbeiten Daten auch in den USA. Alle drei haben sich nach dem ", link("EU-U.S. Data Privacy Framework", "https://www.dataprivacyframework.gov/list"), " zertifiziert. Dafür hat die EU-Kommission festgestellt, dass der Schutz angemessen ist (Art. 45 DSGVO)."]],

  ["Deine Rechte", "Du kannst Auskunft über deine Daten verlangen und sie berichtigen, löschen oder einschränken lassen (Art. 15 bis 18 DSGVO).",
    el("b", {}, "Du kannst der Verarbeitung jederzeit widersprechen, wenn deine besondere Situation dagegen spricht (Art. 21 DSGVO)."),
    "Weil es keine Anmeldung gibt, lässt sich eine Partie auf dem Server nur mit ihrem Einladungslink finden.",
    ["Du kannst dich auch bei einer Aufsichtsbehörde für Datenschutz beschweren, zum Beispiel dort, wo du wohnst (Art. 77 DSGVO). Hier stehen die ", link("Behörden der Bundesländer", "https://www.bfdi.bund.de/DE/Service/Anschriften/Laender/Laender-node.html"), "."]]
];

export function datenschutzZeigen() {
  const d = el("dialog", { klasse: "spielhilfe ueber datenschutz", "aria-labelledby": "datenschutz-titel" },
    el("div", { klasse: "menue-kopf" }, el("h2", { id: "datenschutz-titel" }, "Datenschutz"), schliessKnopf(() => d.close())),
    ...TEILE().map(([name, ...absaetze]) => el("section", {}, el("h3", {}, name), ...absaetze.map(a => el("p", {}, ...[a].flat())))),
    el("p", { klasse: "hinweis" }, `Stand: ${STAND}`));
  d.addEventListener("close", () => d.remove());
  danebenSchliesst(d);
  document.body.append(d);
  d.showModal();
}
