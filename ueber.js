// „Über Wortotter“: wer es gemacht hat, wem Dank gebührt und unter welchen Lizenzen das Fremde steht. Von der Startseite.
// Kommt etwas Fremdes dazu, gehört es hierher und in die README. Volle Texte liegen in lib/ und gehen auch ohne Internet.

import { el, link, schliessKnopf, danebenSchliesst } from "./hilfen.js";
import { datenschutzZeigen } from "./datenschutz.js";

const FREESOUND = "https://freesound.org/people/";

const DANK = [
  ["Wörter", link("german-wordlist", "https://github.com/enz/german-wordlist"), " von enz (CC0). Die kurzen sind nach dem Spickzettel von ", link("Scrabble Deutschland", "https://scrabble-info.de"), " berichtigt."],
  ["Bekannte Wörter in der Nachlese", "Abgeleitet aus ", link("FrequencyWords", "https://github.com/hermitdave/FrequencyWords"), " von Hermit Dave: gekürzt und mit unseren Wörtern abgeglichen. Original und unsere Fassung stehen unter ", link("CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/deed.de"), "."],
  ["Handschrift", link("Caveat", "https://github.com/googlefonts/caveat"), " von The Caveat Project Authors (SIL OFL 1.1)"],
  ["Verbindung", link("PeerJS", "https://peerjs.com"), " von Michelle Bu und Eric Zhang (MIT)"],
  ["QR-Codes", link("qrcode-generator", "https://github.com/kazuhikoarase/qrcode-generator"), " von Kazuhiko Arase (MIT) und ", link("jsQR", "https://github.com/cozmo/jsQR"), " von Cosmo Wolfe (Apache 2.0)"],
  ["Geräusche", ...["taure", "merle0092", "dynamique", "AO-SoundPawz", "123jorre456"].flatMap((n, i) => [i ? ", " : "", link(n, FREESOUND + n)]), " auf freesound.org (CC0)"],
  ["Otter und Hölzer", "Mit einem Bildmodell erzeugt"]
];
const TEXTE = [["Caveat", "caveat"], ["PeerJS", "peerjs"], ["qrcode-generator", "qrcode-generator"], ["jsQR", "jsqr"]];

// Der Text kommt erst beim Aufklappen.
function lizenz([name, datei]) {
  const text = el("pre", {}, "Lädt …");
  let da = false;
  return el("details", { async ontoggle(e) {
    if (!e.target.open || da) return;
    try {
      const antwort = await fetch(`lib/LICENSE-${datei}.txt`);
      if (!antwort.ok) throw new Error(antwort.status);
      text.textContent = await antwort.text();
      da = true;
    } catch { text.textContent = "Der Text wurde nicht geladen. Klapp ihn noch einmal auf, sobald du Internet hast."; }
  } }, el("summary", {}, name), text);
}

export function ueberZeigen() {
  const d = el("dialog", { klasse: "spielhilfe ueber", "aria-label": "Über Wortotter" },
    schliessKnopf(() => d.close()),
    el("img", { src: "bilder/otter/laptop.webp", width: 1000, height: 747, alt: "Ein Otter aus Filz treibt auf dem Rücken im Wasser und tippt auf einem Laptop. Auf dem Bildschirm halten sich drei Pixel-Otter an einer Scholle aus Buchstabensteinen fest." }),
    el("p", { klasse: "von" }, "Made by Max in Berlin"),
    el("button", { type: "button", klasse: "leise", onclick: datenschutzZeigen }, "Datenschutz"),
    el("section", {}, el("h2", {}, "Danke an"), el("dl", {}, ...DANK.flatMap(([was, ...wer]) => [el("dt", {}, was), el("dd", {}, ...wer)]))),
    el("section", {}, el("h2", {}, "Lizenztexte"), ...TEXTE.map(lizenz)),
    el("p", { klasse: "hinweis" }, "Wortotter ist ein privates Projekt und hat nichts mit den Herstellern von Scrabble zu tun. Scrabble ist eine eingetragene Marke."));
  d.addEventListener("close", () => d.remove());
  danebenSchliesst(d);
  document.body.append(d);
  d.showModal();
}
