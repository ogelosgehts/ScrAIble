// Startseite auf dem Handy. Eine App vom Home-Bildschirm teilt sich keinen Speicher mit Safari
// und ein QR-Scan der Kamera landet immer im Browser. Deshalb kann die App selbst scannen.

import { $, istApp, istIOS, melden, otterBild, ruhig, schriftzug, skriptLaden } from "./hilfen.js";
import { einladungLesen } from "./verbindung.js";
import { bankStarten } from "./baenkchen.js";

export function startseite(letzte) {
  $("#start").hidden = false;
  const otter = otterBild("stein", "lehnt");
  otter.onclick = () => {
    if (!ruhig()) otter.animate([0, -7, 6, -4, 2, 0].map(grad => ({ rotate: `${grad}deg` })), { duration: 620, easing: "ease-in-out" });
  };
  schriftzug($("#start .schriftzug"), otter);
  $("#start-installieren").hidden = istApp || !istIOS;
  $("#start-weiter").hidden = !letzte;
  $("#start-weiter").onclick = () => beitreten(letzte);
  $("#start-scannen").onclick = scannen;
  $("#start-ueben").onclick = () => { location.hash = "#ueben"; };
  $("#start-brett").onclick = () => { location.hash = "#brett"; };
  $("#start-link").onclick = async () => {
    let text = "";
    try { text = await navigator.clipboard.readText(); } catch { /* dann von Hand */ }
    if (!einladungLesen(text)) text = prompt("Link vom iPad einfügen");
    if (text === null) return;
    const einladung = einladungLesen(text);
    if (einladung) beitreten(einladung); else melden("Das ist kein Link vom iPad");
  };
}

function beitreten(einladung) {
  $("#start").hidden = $("#scanner").hidden = true;
  bankStarten(einladung);
}

async function scannen() {
  const video = $("#scanner-bild"), text = $("#scanner-text"), foto = $("#scanner-foto"), datei = $("#scanner-datei");
  let strom = null, aktiv = true;
  const ende = () => {
    aktiv = false;
    strom?.getTracks().forEach(t => t.stop());
    video.srcObject = null;
    $("#scanner").hidden = true;
    $("#start").hidden = false;
  };
  // Liefert true, wenn der Code eine Einladung ist.
  const pruefen = inhalt => {
    const einladung = inhalt && einladungLesen(inhalt);
    if (einladung) { ende(); beitreten(einladung); return true; }
    if (inhalt) text.textContent = "Das ist ein anderer Code.";
    return false;
  };
  const abspielen = () => video.play().then(
    () => { if (aktiv) text.textContent = ""; },
    () => { if (aktiv && video.srcObject) text.textContent = "Tippe auf das Bild, um die Kamera zu starten."; });

  $("#scanner-abbrechen").onclick = ende;
  video.onclick = () => { if (video.srcObject) abspielen(); };
  // Das Foto macht die Kamera-App von iOS. Das geht auch, wenn die Seite selbst nicht an die Kamera darf.
  foto.onclick = () => { datei.value = ""; datei.click(); };
  datei.onchange = async () => {
    const bild = datei.files[0];
    if (!bild) return;
    text.textContent = "Suche den Code …";
    try {
      const inhalt = await codeImFoto(bild);
      if (!aktiv) return;
      if (!inhalt) text.textContent = "Kein Code im Foto gefunden. Geh näher ran und versuch es noch einmal.";
      else pruefen(inhalt);
    } catch {
      if (aktiv) text.textContent = "Das Foto lässt sich nicht lesen. Versuch es noch einmal.";
    }
  };

  $("#start").hidden = true;
  $("#scanner").hidden = false;
  video.hidden = false;
  foto.className = "";
  text.textContent = "Kamera startet …";

  try {
    strom = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
    if (!aktiv) { strom.getTracks().forEach(t => t.stop()); return; }
    await leserLaden();
    if (!aktiv) return;
  } catch (e) {
    if (!aktiv) return;
    strom?.getTracks().forEach(t => t.stop());
    video.hidden = true;
    foto.className = "haupt";
    text.textContent = (e.name === "NotAllowedError"
      ? "Wortotter darf die Kamera nicht direkt nutzen. Fotografiere den Code stattdessen."
        + (istIOS ? " Für die Live-Kamera: Einstellungen → Apps → Safari → Kamera auf „Fragen“ stellen, dann Wortotter ganz schließen und neu öffnen." : "")
      : "Die Kamera startet nicht. Fotografiere den Code stattdessen.") + ` (${e.name}: ${e.message})`;
    return;
  }

  video.srcObject = strom;
  // Nicht darauf warten: iOS kann play() ablehnen oder offen lassen, obwohl die Kamera freigegeben ist.
  abspielen();
  const suchen = () => {
    if (!aktiv) return;
    if (video.videoWidth && !video.paused
      && pruefen(codeLesen(video, video.videoWidth, video.videoHeight, 640, "dontInvert"))) return;
    setTimeout(suchen, 120);
  };
  suchen();
}

// ---------- Code lesen ----------

const leserLaden = async () => { if (!window.jsQR) await skriptLaden("lib/jsqr-1.4.0.js"); };

const flaeche = document.createElement("canvas");
const stift = flaeche.getContext("2d", { willReadFrequently: true });

function codeLesen(quelle, breite, hoehe, groesse, inversionAttempts) {
  const mass = Math.min(1, groesse / Math.max(breite, hoehe));
  flaeche.width = Math.round(breite * mass);
  flaeche.height = Math.round(hoehe * mass);
  stift.drawImage(quelle, 0, 0, flaeche.width, flaeche.height);
  const bild = stift.getImageData(0, 0, flaeche.width, flaeche.height);
  return window.jsQR(bild.data, bild.width, bild.height, { inversionAttempts })?.data || "";
}

// Je nach Abstand findet jsQR den Code eher im kleinen oder eher im großen Bild.
async function codeImFoto(datei) {
  await leserLaden();
  const bild = new Image(), adresse = URL.createObjectURL(datei);
  try {
    bild.src = adresse;
    await bild.decode();
    for (const groesse of [800, 1400, 500, 2200]) {
      const inhalt = codeLesen(bild, bild.naturalWidth, bild.naturalHeight, groesse, "attemptBoth");
      if (inhalt) return inhalt;
    }
    return "";
  } finally { URL.revokeObjectURL(adresse); }
}
