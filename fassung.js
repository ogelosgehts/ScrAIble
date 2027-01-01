// Offline-Start und neue Fassungen, die Seite dazu. Den Speicher füllt sw.js.
// Eine neue Fassung lädt im Hintergrund. Sie kommt dran, sobald sie da ist und jemand in Ruhe auf der Startseite steht,
// sonst beim nächsten Öffnen, oder wenn die App länger im Hintergrund war.
// Der Spielstand liegt im Gerät und übersteht das Neuladen.

// Bewusst ohne Importe und mit eigenem Eintrag in index.html: Startet die App nach einem Fehler gar nicht mehr,
// läuft das hier trotzdem und holt die reparierte Fassung.

const istIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const istApp = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;

const PAUSE_MS = 60000; // so lange war niemand am Spielen
const RUHE_MS = 1500; // so lange hat niemand getippt
const dienst = navigator.serviceWorker;
// Beim Entwickeln soll jede Änderung sofort zu sehen sein. Zum Ausprobieren: http://localhost:8123/?offline
const an = Boolean(dienst) && (location.protocol === "https:" || new URLSearchParams(location.search).has("offline"));

let anmeldung = null;

// Fragt einen Dienst und wartet auf die Antwort. Bleibt sie aus, heißt das nein.
const auftrag = (empfaenger, was, frist = 10000) => new Promise(antwort => {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = e => antwort(e.data);
  empfaenger.postMessage(was, [port2]);
  setTimeout(() => antwort(false), frist);
});

// Ist eine neue Fassung vollständig da, gilt sie ab jetzt, und jede offene Seite lädt neu.
const funk = "BroadcastChannel" in window ? new BroadcastChannel("wortotter-fassung") : null;
async function wechseln() {
  if (!anmeldung?.waiting || !await auftrag(anmeldung.waiting, "wechseln")) return;
  funk?.postMessage("neu");
  location.reload();
}
const nachsehen = () => anmeldung?.update().catch(() => {}); // ohne Internet geht das nicht, und das macht nichts
// Wer nachliest, soll nicht herausfallen. Beim Scannen kommt das Foto aus der Kamera-App zurück, und eine offene Frage wartet auf ihre Antwort.
const beschaeftigt = () => !document.querySelector("#scanner").hidden || document.querySelector("dialog[open], #nachlese");

// Auf der Startseite geht beim Neuladen nichts verloren. Ohne das käme jede Fassung erst beim übernächsten Öffnen an.
const aufStart = () => !document.querySelector("#start").hidden && !document.querySelector("#start-haupt").hidden;
let ruhe = 0, gefragt = null; // gefragt: Dieser Dienst war schon dran, einmal reicht
function wechselnInRuhe() {
  clearTimeout(ruhe);
  if (!anmeldung?.waiting || anmeldung.waiting === gefragt) return;
  ruhe = setTimeout(() => {
    if (!anmeldung.waiting || document.hidden || !aufStart() || beschaeftigt()) return;
    gefragt = anmeldung.waiting;
    wechseln();
  }, RUHE_MS);
}

async function pflegen() {
  if (!an) return;
  if (funk) funk.onmessage = () => location.reload();
  dienst.addEventListener("controllerchange", bereitZeigen);
  try { anmeldung = await dienst.register("sw.js", { updateViaCache: "none" }); } catch (e) { return console.info("Offline-Start:", e); }
  anmeldung.addEventListener("updatefound", () => {
    const neu = anmeldung.installing;
    neu?.addEventListener("statechange", () => { if (neu.state === "installed") wechselnInRuhe(); });
  });
  for (const art of ["pointerup", "keyup", "hashchange"]) window.addEventListener(art, wechselnInRuhe, { capture: true, passive: true });
  await wechseln();
  nachsehen();
  bereitZeigen();

  let weg = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { weg = Date.now(); return; }
    if (Date.now() - weg > PAUSE_MS && !beschaeftigt()) wechseln();
    else wechselnInRuhe();
    nachsehen();
  });
  window.addEventListener("online", () => { nachsehen(); bereitZeigen(); });
}

// Wenn jemand ausdrücklich die neue Fassung will: nachsehen, laden lassen, wechseln.
export async function neueFassungHolen(frist = 20000) {
  await gestartet; // gleich nach dem Öffnen ist der Dienst vielleicht noch nicht angemeldet
  await nachsehen();
  const neu = anmeldung?.installing;
  if (neu) await new Promise(fertig => {
    const pruefen = () => { if (neu.state !== "installing") fertig(); };
    neu.addEventListener("statechange", pruefen);
    pruefen();
    setTimeout(fertig, frist);
  });
  await wechseln();
}

// Kommt die neue Fassung auf dem gewöhnlichen Weg nicht an, fängt das Gerät von vorn an: ohne Dienst und ohne gespeicherte Dateien
// lädt alles frisch. Die Partien liegen woanders und bleiben. Ist der Server nicht zu erreichen, bleibt alles, wie es war.
export async function vonVorn() {
  await neueFassungHolen(60000);
  if (!an) return;
  try { if (!(await fetch("sw.js", { cache: "no-store" })).ok) return; } catch { return; }
  await anmeldung?.unregister().catch(() => {});
  for (const name of await caches.keys()) if (/^wortotter(-|$)/.test(name)) await caches.delete(name);
}

// „Bereit für unterwegs“ steht nur da, wenn wirklich jede Datei im Gerät liegt.
async function bereitZeigen() {
  if (!dienst.controller || !await auftrag(dienst.controller, "bereit", 30000)) return;
  navigator.storage?.persist?.().catch(() => {});
  // Safari und die App vom Home-Bildschirm teilen sich keinen Speicher.
  const text = istIOS && !istApp ? "Bereit für unterwegs, aber nur hier in Safari. Die App vom Home-Bildschirm einmal extra mit Internet öffnen." : "Bereit für unterwegs. Wortotter startet hier auch ohne Internet.";
  for (const e of document.querySelectorAll(".unterwegs")) e.textContent = text;
}

const gestartet = pflegen();
