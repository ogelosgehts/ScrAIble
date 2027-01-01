// Der eigene Entwurf: Steine, die probeweise auf dem Brett liegen, im eigenen Zug und genauso, solange jemand anderes dran ist.
// Er steht immer in stand.entwurf, gehört der Person an diesem Gerät und verlässt es nicht. Reine Funktionen, getestet in tests.js.

import { ausfuehren } from "./partie.js";
import { RICHTUNGEN, istJoker } from "./regeln.js";

// Führt aus, was nur den eigenen Entwurf ändert (steinWaehlen, feldTippen, steinSchieben, zurueckholen, sortieren), auch wenn `wer` nicht dran ist.
// Ausprobieren nimmt nichts an: Das Wort davor lässt sich weiter anzweifeln und zurücknehmen.
export function ausprobieren(stand, wer, aktion) {
  const { amZug, offen } = stand, e = ausfuehren({ ...stand, amZug: wer }, aktion);
  return { ...e, stand: e.ok ? { ...e.stand, amZug, offen } : stand };
}

export const ohneEntwurf = (stand, wer) => stand.entwurf.length || stand.marke ? ausprobieren(stand, wer, { typ: "zurueckholen", wer }).stand : stand;

// Zum Merken über einen neuen Stand oder das Neuladen hinweg. null: Es liegt nichts da.
// partie: Die Auslosung ist bei jeder Partie eine andere. So taucht nichts in der Revanche wieder auf.
const partieVon = stand => stand.auslosung?.join("-") ?? "";
export const entwurfVon = stand => stand.entwurf.length || stand.marke || stand.inHand
  ? { partie: partieVon(stand), steine: stand.entwurf, marke: stand.marke, inHand: stand.inHand && { stein: stand.inHand, buchstabe: stand.inHandBuchstabe } } : null;

// Legt ihn auf einen neuen Stand. Was nicht mehr auf dem Bänkchen liegt, entfällt still. Wo inzwischen ein Wort liegt, bleibt der
// Stein auf dem Bänkchen, sein Buchstabe steht in `belegt`. Alles andere bleibt liegen, auch wenn es so nicht mehr passt: Das sagt pruefeEntwurf().
export function auslegen(stand, wer, entwurf) {
  const belegt = [];
  let neu = ohneEntwurf(stand, wer);
  if (!entwurf || neu.phase !== "legen" || entwurf.partie !== partieVon(neu)) return { stand: neu, belegt };
  const tun = aktion => { const e = ausprobieren(neu, wer, aktion); return e.ok ? e.stand : null; };
  const nehmen = ({ stein, buchstabe }) => tun({ typ: "steinWaehlen", wer, stein, buchstabe });
  for (const e of Array.isArray(entwurf.steine) ? entwurf.steine : []) {
    const nimmt = nehmen(e), liegt = nimmt && ausprobieren(nimmt, wer, { typ: "feldTippen", wer: "ipad", feld: e.feld });
    if (liegt?.ok) neu = liegt.stand; else if (nimmt && neu.brett[e.feld]) belegt.push(istJoker(e.stein) ? "Joker" : e.buchstabe);
  }
  const { marke, inHand } = entwurf;
  if (inHand) neu = nehmen(inHand) ?? neu;
  else if (marke && Object.hasOwn(RICHTUNGEN, marke.richtung) && !neu.entwurf.some(e => e.feld === marke.feld)) {
    neu = tun({ typ: "feldTippen", wer: "ipad", feld: marke.feld }) ?? neu;
    if (neu.marke) neu = { ...neu, marke: { ...neu.marke, richtung: marke.richtung } };
  }
  return { stand: neu, belegt };
}
