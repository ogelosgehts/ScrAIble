// Zeichnet einen QR-Code als Bild. Die Bibliothek wird erst geladen, wenn jemand einen Code zeigt.

import { skriptLaden } from "./hilfen.js";

const RAND = 4;

// dicht: Text nur aus Großbuchstaben, Ziffern und $%*+-./: – so passt fast doppelt so viel hinein, siehe packen.js
export async function qrBild(inhalt, { dicht = false } = {}) {
  if (!window.qrcode) await skriptLaden("lib/qrcode-generator-2.0.4.js");
  const code = window.qrcode(0, "M");
  code.addData(inhalt, dicht ? "Alphanumeric" : "Byte");
  code.make();
  const n = code.getModuleCount();
  let pfad = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (code.isDark(y, x)) pfad += `M${x + RAND} ${y + RAND}h1v1h-1z`;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${n + 2 * RAND} ${n + 2 * RAND}`);
  svg.setAttribute("shape-rendering", "crispEdges");
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", pfad);
  svg.append(p);
  return svg;
}
