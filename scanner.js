// QR-Code mit der Kamera lesen, auf dem Handy. Die Kamera-App hilft nicht: Sie öffnet immer Safari,
// und eine App vom Home-Bildschirm teilt sich mit Safari keinen Speicher.

import { $, istIOS, skriptLaden } from "./hilfen.js";

const STARTET = "Kamera startet …";

// Legt sich über die Seite. lesen(text) prüft einen gefundenen Code und liefert { wert } oder { fehler: Satz für die Anzeige }.
// Ergebnis: der wert oder null, wenn jemand abbricht.
// wo: Satz unter dem Titel. zurueck: wohin der Knopf oben links führt. abbruch: AbortSignal, schließt die Kamera von außen.
// link: fragt nach einem Link und liefert den Wert dazu. wieder: ein fertiges Ergebnis ohne Scannen
export function scannen(titel, lesen, { wo = "", zurueck = "Zurück", link = null, wieder = null, abbruch = null } = {}) {
  return new Promise(fertig => {
    const seite = $("#scanner"), video = $("#scanner-bild"), text = $("#scanner-text"), foto = $("#scanner-foto"), datei = $("#scanner-datei");
    let strom = null, aktiv = true, zuletzt = "";
    const ende = (wert = null) => {
      if (!aktiv) return;
      aktiv = false;
      strom?.getTracks().forEach(t => t.stop());
      if (strom) document.dispatchEvent(new Event("kamera-aus")); // siehe ton.js
      video.srcObject = null;
      seite.hidden = true;
      fertig(wert);
    };
    // Liefert true, wenn der Code der gesuchte ist.
    const pruefen = inhalt => {
      if (!inhalt || inhalt === zuletzt) return false;
      const e = lesen(inhalt);
      if (e.fehler) { zuletzt = inhalt; text.textContent = e.fehler; return false; }
      ende(e.wert);
      return true;
    };
    const abspielen = () => video.play().then(
      () => { if (aktiv && text.textContent === STARTET) text.textContent = ""; },
      () => { if (aktiv && video.srcObject) text.textContent = "Tippe auf das Bild, um die Kamera zu starten."; });

    $("#scanner-abbrechen").onclick = () => ende();
    $("#scanner-abbrechen").textContent = zurueck;
    abbruch?.addEventListener("abort", () => ende());
    $("#scanner-wo").textContent = wo;
    $("#scanner-wo").hidden = !wo;
    $("#scanner-link").hidden = !link;
    $("#scanner-link").onclick = async () => { const wert = await link(); if (wert) ende(wert); };
    $("#scanner-wieder").hidden = !wieder;
    $("#scanner-wieder").onclick = () => ende(wieder);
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
        zuletzt = "";
        if (!inhalt) text.textContent = "Kein Code im Foto gefunden. Geh näher ran und versuch es noch einmal.";
        else pruefen(inhalt);
      } catch {
        if (aktiv) text.textContent = "Das Foto lässt sich nicht lesen. Versuch es noch einmal.";
      }
    };

    $("#scanner-titel").textContent = titel;
    seite.hidden = false;
    video.hidden = false;
    foto.className = "";
    text.textContent = STARTET;
    filmen();

    async function filmen() {
      try {
        // Größere Codes brauchen mehr Bildpunkte als die üblichen 640.
        strom = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
        if (!aktiv) { strom.getTracks().forEach(t => t.stop()); return; }
        await leserLaden();
        if (!aktiv) return;
      } catch (e) {
        if (!aktiv) return;
        strom?.getTracks().forEach(t => t.stop());
        video.hidden = true;
        foto.className = "haupt";
        text.textContent = e.name === "NotAllowedError"
          ? "Wortotter darf die Kamera nicht direkt nutzen. Fotografiere den Code stattdessen."
            + (istIOS ? " Für die Live-Kamera: Einstellungen → Apps → Safari → Kamera auf „Fragen“ stellen, dann Wortotter ganz schließen und neu öffnen." : "")
          : "Die Kamera startet nicht. Fotografiere den Code stattdessen.";
        console.info("Kamera:", e);
        return;
      }
      video.srcObject = strom;
      // Nicht darauf warten: iOS kann play() ablehnen oder offen lassen, obwohl die Kamera freigegeben ist.
      abspielen();
      let runde = 0;
      const suchen = () => {
        if (!aktiv) return;
        // Mal klein und schnell, mal groß für dichte Codes
        if (video.videoWidth && !video.paused
          && pruefen(codeLesen(video, video.videoWidth, video.videoHeight, runde++ % 2 ? 960 : 640, "dontInvert"))) return;
        setTimeout(suchen, 100);
      };
      suchen();
    }
  });
}

// ---------- Code lesen ----------

export const leserLaden = async () => { if (!window.jsQR) await skriptLaden("lib/jsqr-1.4.0.js"); };

const flaeche = document.createElement("canvas");
const stift = flaeche.getContext("2d", { willReadFrequently: true });

export function codeLesen(quelle, breite, hoehe, groesse, inversionAttempts) {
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
