// Baut icons/vorschau.jpg: das Bild, das im Teilen-Menü und in Nachrichten neben dem Link steht. Braucht Playwright.
//   node werkzeug/vorschaubild.js

import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const wurzel = fileURLToPath(new URL("../", import.meta.url));
const ARTEN = { ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".woff2": "font/woff2" };

const SEITE = `<!doctype html><html lang="de"><meta charset="utf-8"><link rel="stylesheet" href="stil.css"><style>
  body { margin: 0; width: 1200px; height: 630px; overflow: hidden; position: relative; background: linear-gradient(rgb(20 10 2 / .1), rgb(20 10 2 / .35)), url(bilder/tisch.webp) 50% 40% / 1500px; }
  *, *::before, *::after { animation: none !important; }
  #wort { position: absolute; left: 0; right: 0; top: 66px; --mass: 110px !important; gap: 7px; }
  #otter { position: absolute; left: 50%; bottom: 40px; height: 370px; width: auto; translate: -118%; }
  #satz { position: absolute; left: 570px; top: 330px; margin: 0; font: 700 66px/1.1 var(--hand); color: #F3E4C4; rotate: -2deg; text-shadow: 0 2px 6px rgb(0 0 0 / .6); }
</style><body><h1 id="wort" class="schriftzug gerade"></h1><img id="otter" src="bilder/otter/winkt.webp"><p id="satz">Allein knobeln<br>oder zusammen spielen</p>
<script type="module">
  import { schriftzug } from "./hilfen.js";
  schriftzug(document.querySelector("#wort"), { gerade: true });
  await document.fonts.load("700 66px Handschrift");
  await Promise.all([...document.images].map(b => b.decode()));
  document.body.dataset.fertig = "";
</script></body></html>`;

const browser = await chromium.launch();
try {
  const seite = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await seite.route("**/*", weg => {
    const name = decodeURIComponent(new URL(weg.request().url()).pathname.slice(1));
    if (!name) return weg.fulfill({ contentType: "text/html", body: SEITE });
    try { return weg.fulfill({ contentType: ARTEN[extname(name)] ?? "application/octet-stream", body: readFileSync(wurzel + name) }); }
    catch { return weg.fulfill({ status: 404 }); }
  });
  await seite.goto("http://localhost/");
  await seite.waitForSelector("body[data-fertig]", { timeout: 15000 });
  await seite.screenshot({ path: `${wurzel}icons/vorschau.jpg`, type: "jpeg", quality: 88 });
} finally { await browser.close(); }
