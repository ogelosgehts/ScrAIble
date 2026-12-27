// Startseite auf dem Handy. Eine App vom Home-Bildschirm teilt sich keinen Speicher mit Safari
// und ein QR-Scan der Kamera landet immer im Browser. Deshalb kann die App selbst scannen.

import { $, istApp, istIOS, melden, schriftzug, skriptLaden } from "./hilfen.js";
import { einladungLesen } from "./verbindung.js";
import { bankStarten } from "./baenkchen.js";

export function startseite(letzte) {
  $("#start").hidden = false;
  schriftzug($("#start .schriftzug"));
  $("#start-installieren").hidden = istApp || !istIOS;
  $("#start-weiter").hidden = !letzte;
  $("#start-weiter").onclick = () => beitreten(letzte);
  $("#start-scannen").onclick = scannen;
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
  const video = $("#scanner-bild"), text = $("#scanner-text");
  let strom = null, aktiv = true;
  const ende = () => {
    aktiv = false;
    strom?.getTracks().forEach(t => t.stop());
    video.srcObject = null;
    $("#scanner").hidden = true;
    $("#start").hidden = false;
  };
  $("#scanner-abbrechen").onclick = ende;
  $("#start").hidden = true;
  $("#scanner").hidden = false;
  text.textContent = "Kamera startet …";

  try {
    if (!window.jsQR) await skriptLaden("lib/jsqr-1.4.0.js");
    strom = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
    if (!aktiv) { strom.getTracks().forEach(t => t.stop()); return; }
    video.srcObject = strom;
    await video.play();
  } catch (e) {
    if (!aktiv) return;
    ende();
    melden(e.name === "NotAllowedError"
      ? "Kein Zugriff auf die Kamera. Tippe auf dem iPad auf „Link teilen“ und füge ihn hier ein."
      : "Die Kamera startet nicht. Tippe auf dem iPad auf „Link teilen“ und füge ihn hier ein.", 8000);
    return;
  }

  text.textContent = "";
  const flaeche = document.createElement("canvas");
  const stift = flaeche.getContext("2d", { willReadFrequently: true });
  const suchen = () => {
    if (!aktiv) return;
    if (video.videoWidth) {
      const mass = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
      flaeche.width = Math.round(video.videoWidth * mass);
      flaeche.height = Math.round(video.videoHeight * mass);
      stift.drawImage(video, 0, 0, flaeche.width, flaeche.height);
      const bild = stift.getImageData(0, 0, flaeche.width, flaeche.height);
      const fund = window.jsQR(bild.data, bild.width, bild.height, { inversionAttempts: "dontInvert" });
      const einladung = fund?.data && einladungLesen(fund.data);
      if (einladung) { ende(); beitreten(einladung); return; }
      if (fund?.data) text.textContent = "Das ist ein anderer Code.";
    }
    setTimeout(suchen, 120);
  };
  suchen();
}
