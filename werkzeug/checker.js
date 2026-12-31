// Fragt den Turnier-Checker von Scrabble Deutschland, für woerter-pruefen.js und luecken-suchen.js.

// Die 29 steht für die Auflage des Dudens. Erscheint eine neue, bekommt der Checker eine neue Adresse: hier ändern,
// dann node werkzeug/luecken-suchen.js --alle
const CHECKER = "https://scrabble-info.de/scripts/checker29/checker9.php";
export const LAENGSTES = 9; // längere Wörter kennt er nicht
const KENNUNG = { "User-Agent": "wortpruefung/1.0" };

export const warten = sekunden => new Promise(weiter => setTimeout(weiter, sekunden * 1000));

export async function holen(adresse, angaben, versuche = 5) {
  const antwort = await fetch(adresse, { ...angaben, headers: KENNUNG, signal: AbortSignal.timeout(20000) });
  if (antwort.status === 429 && versuche > 1) { // zu schnell gefragt
    await warten(Math.min(Number(antwort.headers.get("retry-after")) || 5, 30));
    return holen(adresse, angaben, versuche - 1);
  }
  if (!antwort.ok) throw new Error(`${new URL(adresse).host} antwortet mit ${antwort.status}`);
  return antwort;
}

// Höchstens vier Anfragen zugleich, der Checker gehört einem Verein.
export async function nebeneinander(liste, tun) {
  const rest = [...liste];
  await Promise.all(Array.from({ length: 4 }, async () => { while (rest.length) await tun(rest.shift()); }));
}

// "ja" oder "nein"
export async function giltImTurnier(wort) {
  const seite = await (await holen(CHECKER, { method: "POST", body: new URLSearchParams({ Testwort: wort }) })).text();
  const gilt = seite.includes('class="no-valid"') ? "nein" : seite.includes('class="valid"') ? "ja" : null;
  if (!gilt) throw new Error(`Der Turnier-Checker antwortet anders als erwartet (${wort})`);
  return gilt;
}
