// Schreibt die Liste aller Dateien mit ihren Fingerabdrücken in sw.js. Nach jeder Änderung an der App, vor dem Push:
//   node werkzeug/fassung.js
// Vergisst man es, bleiben die Geräte bei der alten Fassung. tests.js meldet das.

import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const wurzel = fileURLToPath(new URL("../", import.meta.url));

// Alles, was die App nie lädt. Die Lizenztexte in lib/ braucht sie für „Über“. Was neu dazukommt, ist von selbst dabei.
const OHNE = [/(^|\/)\./, /(^|\/)node_modules\//, /^werkzeug\//, /^briefkasten\//, /^entwuerfe\//, /^experiment\.html$/, /^CNAME$/, /^icons\/vorschau\.jpg$/, /^tests\.(js|html)$/, /^sw\.js$/, /\.(md|py)$/, /^(?!lib\/).*\.txt$/];

export function dateienAufDerPlatte() {
  const namen = readdirSync(wurzel, { recursive: true, withFileTypes: true }).filter(e => e.isFile())
    .map(e => `${e.parentPath}/${e.name}`.replaceAll("\\", "/").replace(/\/+/g, "/").slice(wurzel.length))
    .filter(name => !OHNE.some(muster => muster.test(name))).sort();
  return Object.fromEntries(namen.map(name => [name, createHash("sha256").update(readFileSync(wurzel + name)).digest("hex").slice(0, 16)]));
}

const LISTE = /(\/\* Liste \*\/\nconst DATEIEN = )(\{[^}]*\})(;\n)/;
export const dateienInDerListe = () => JSON.parse(LISTE.exec(readFileSync(`${wurzel}sw.js`, "utf8"))[2]);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dateien = dateienAufDerPlatte(), text = readFileSync(`${wurzel}sw.js`, "utf8");
  const neu = text.replace(LISTE, (_, davor, alt, danach) => davor + JSON.stringify(dateien, null, 2) + danach);
  if (neu === text) console.log("sw.js stimmt schon.");
  else { writeFileSync(`${wurzel}sw.js`, neu); console.log(`sw.js neu geschrieben: ${Object.keys(dateien).length} Dateien.`); }
}
