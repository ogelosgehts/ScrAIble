// Das Wörterbuch für die Übungen und die Nachlese. Geladen wird es erst bei Bedarf, und gerechnet wird nebenan
// in woerterbuch-helfer.js, damit das Brett nicht ruckelt.
// In der Partie hilft es nicht. Dort entscheidet ihr selbst mit dem Duden, denn die freie Liste hat Fehler.

let helfer = null, bereit = null, nummer = 0;
const offen = new Map(); // Nummer der Anfrage → { ja, nein }

function fragen(was, ...angaben) {
  return new Promise((ja, nein) => {
    offen.set(++nummer, { ja, nein });
    helfer.postMessage({ nr: nummer, was, angaben });
  });
}

function aufgeben(fehler) {
  helfer?.terminate();
  helfer = bereit = null; // der nächste Versuch fängt von vorn an
  for (const { nein } of offen.values()) nein(fehler);
  offen.clear();
}

export function laden() {
  if (bereit) return bereit;
  helfer = new Worker(new URL("woerterbuch-helfer.js", import.meta.url), { type: "module" });
  helfer.onmessage = ({ data: { nr, antwort, fehler } }) => {
    const { ja, nein } = offen.get(nr) ?? {};
    offen.delete(nr);
    if (fehler) nein?.(new Error(fehler)); else ja?.(antwort);
  };
  helfer.onerror = e => aufgeben(new Error(e.message || "Das Wörterbuch startet nicht"));
  bereit = fragen("laden");
  bereit.catch(aufgeben);
  return bereit;
}

// "gilt", "niemals" oder "fehlt". Fehlt es nur in unserer Liste, kann es trotzdem gelten. Dann entscheidet man selbst, siehe zug.js.
export const auskunft = async wort => { await laden(); return fragen("auskunft", wort); };
// Kennt man das Wort? Nur dafür da, was die Nachlese vorschlägt. Ob es gilt, sagt auskunft().
export const bekannt = async wort => { await laden(); return fragen("bekannt", wort); };

// zeilen und bank wie in daten/aufgaben.js. Liefert die Liste aus zugliste() in zuggenerator.js.
export const zuege = async (zeilen, bank) => { await laden(); return fragen("zuege", zeilen, bank); };

// Was ging bei diesem Zug noch? Immer nur ein Zug auf einmal, damit die Nachlese schon anfangen kann.
// zug: aus zuegeAus() in verlauf.js, vorwissen und Ergebnis: siehe rechnen.js
export const nachlesen = async (zug, vorwissen) => { await laden(); return fragen("nachlesen", zug, vorwissen); };
