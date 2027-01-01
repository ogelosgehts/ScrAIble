// Ein Nebenraum zu einer Partie übers Internet: ein zweites Fach im Briefkasten, in das alle gleichzeitig schreiben dürfen.
// Darin liegt nichts, was die Partie braucht: die Tipps von der Tribüne und die Vorschläge im Team. Geht er verloren, läuft sie weiter.
// Raum und Schlüssel folgen aus der Einladung. Wer den Link hat, findet also auch hierher, und der Server sieht nur ein weiteres Fach.
//
// Jedes Gerät hat einen Eintrag und ändert nur den. Kommen zwei Briefe gleichzeitig, werden sie zusammengelegt, siehe zusammenlegen() in post.js.

import { leitung, alsText } from "./briefkasten.js";
import { zusammenlegen, zettelSchreiben, zettelLesen } from "./post.js";

const ABSTAND_MS = 1700;     // der Briefkasten nimmt je Minute 40 Briefe, siehe worker.js
const ANTWORT_MS = 6000;

// zweck: etwa "tribuene" oder "team0". Andere Zwecke führen in andere Räume.
export async function ableiten({ raum, schluessel }, zweck) {
  const streuen = async was => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${zweck}:${was}:${raum}:${schluessel}`)));
  return { raum: Array.from((await streuen("raum")).slice(0, 24), b => (b % 36).toString(36)).join(""), schluessel: alsText(await streuen("schluessel")) };
}

// passt(eintrag): Prüft einen fremden Eintrag. aufNeues(eintraege, post): { Gerät: { um, … } }, immer samt dem eigenen. post: Es kam aus dem Fach und nicht von hier.
export function nebenraum({ einladung, zweck, passt, aufNeues }) {
  let post = null, nr = 0, offen = false, beendet = false, alle = {}, eigene = {}, unterwegs = null, zuletzt = 0, wecker = null, wache = null;
  const fehlt = da => Object.entries(eigene).some(([id, e]) => (da[id]?.um ?? 0) < e.um);
  let dort = {}; // was sicher im Fach liegt

  function planen() {
    clearTimeout(wecker);
    if (beendet || !offen || unterwegs || !fehlt(dort)) return;
    wecker = setTimeout(senden, Math.max(Math.random() * 250, zuletzt + ABSTAND_MS - Date.now()));
  }
  function senden() {
    if (beendet || !offen || unterwegs) return;
    zuletzt = Date.now();
    unterwegs = { nr: nr + 1, leute: zusammenlegen(dort, eigene) };
    post.senden(unterwegs);
    clearTimeout(wache);
    wache = setTimeout(() => post.sofort(), ANTWORT_MS);
  }
  const fertig = () => { unterwegs = null; clearTimeout(wache); };

  ableiten(einladung, zweck).then(ort => {
    if (beendet) return;
    post = leitung({
      ...ort, geduldig: () => true,
      packen: ({ leute }) => zettelSchreiben(leute),
      auspacken: brief => ({ leute: zettelLesen(brief, passt) }),
      aufStatus(da) { offen = da; fertig(); planen(); },
      aufAngenommen(n) { if (unterwegs?.nr === n) { nr = n; dort = unterwegs.leute; fertig(); } planen(); },
      aufPost(p) {
        if (p.nr < nr) return;
        nr = p.nr;
        dort = p.leute ?? {}; // ist das Fach leer oder unlesbar, fängt es mit dem eigenen Eintrag neu an
        fertig();
        alle = zusammenlegen(dort, eigene);
        aufNeues(alle, true);
        planen();
      }
    });
  });

  return {
    // um steigt immer, auch wenn die Uhr des Geräts zurückgestellt wird.
    setzen(id, wert) {
      eigene = { [id]: { ...wert, um: Math.max(Date.now(), (alle[id]?.um ?? 0) + 1) } };
      alle = zusammenlegen(alle, eigene);
      aufNeues(alle, false);
      planen();
    },
    beenden() { beendet = true; clearTimeout(wecker); clearTimeout(wache); post?.beenden(); }
  };
}
