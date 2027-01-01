// In Teams übers Internet: Ein Team teilt sich ein Bänkchen, jede Person spielt am eigenen Handy. Für die Regeln ist ein Team
// eine Person. Wer dazugehört, steht als Liste von Namen in spieler[i].team. Reine Funktionen, getestet in tests.js.

import { pruefeEntwurf, steinInfo, istJoker, feldPos, JOKER_BUCHSTABEN, PERSONEN_BIS } from "./regeln.js";
import { saubererName } from "./partie.js";
import { ohneEntwurf } from "./entwurf.js";

export const TEAMNAMEN = ["Team Fisch", "Team Krebs", "Team Muschel", "Team Seestern", "Team Möwe", "Team Robbe"];
export const TEAM_BIS = 6; // so viele Leute passen in ein Team

export const inTeams = stand => Boolean(stand?.spieler.some(p => p.team));
// „Team Krebs“ und „Team Fisch“ nebeneinander: Auf wenig Platz reicht, was sie unterscheidet.
export const ohneTeam = name => name.replace(/^Team (?=.)/, "");
// In welchem Team diese Person ist. -1: in keinem
export const teamVon = (stand, name) => stand.spieler.findIndex(p => p.team?.includes(name));

export const teamsAufstellen = (anzahl, name) => TEAMNAMEN.slice(0, Math.min(PERSONEN_BIS, Math.max(2, Math.trunc(anzahl) || 2)))
  .map((team, i) => ({ token: `platz-${i}`, name: team, steine: [], punkte: 0, team: i ? [] : [name] }));

// Jemand kommt dazu oder wechselt. Wechseln geht nur, bevor es losgeht, denn danach kennt man die Steine vom alten Team.
// von: das bisherige Team oder null. Passt es nicht, hat inzwischen jemand anderes mit demselben Namen gewählt.
// Liefert { spieler } oder { fehler }.
export function insTeam(stand, { team, name: roh, von = null }) {
  const name = saubererName(roh), i = stand.spieler.findIndex(p => p.name === team), ziel = stand.spieler[i], bisher = teamVon(stand, name);
  if (!name || !ziel?.team || stand.phase === "ende") return { fehler: null };
  if (ziel.raus) return { fehler: `${team} spielt nicht mehr mit` };
  if (ziel.team.includes(name)) return { fehler: null };
  if (bisher >= 0 && (stand.phase !== "lobby" || stand.spieler[bisher].name !== von)) return { fehler: "Den Namen gibt es hier schon" };
  if (ziel.team.length >= TEAM_BIS) return { fehler: `${team} ist schon voll` };
  return { spieler: stand.spieler.map((p, j) => j === i ? { ...p, team: [...p.team, name] } : j === bisher ? { ...p, team: p.team.filter(n => n !== name) } : p) };
}

// Leere Teams fallen weg, sobald es losgeht.
export const besetzte = stand => stand.spieler.filter(p => p.team.length);

// Wer den Link hat, kann alles schicken.
export function teamsPassen(stand) {
  if (!inTeams(stand)) return true;
  const alle = stand.spieler.flatMap(p => Array.isArray(p.team) ? p.team : [null]);
  return stand.spieler.every(p => Array.isArray(p.team) && p.team.length <= TEAM_BIS && (stand.phase === "lobby" || p.team.length))
    && alle.every(n => typeof n === "string" && n && n === saubererName(n)) && new Set(alle).size === alle.length;
}

// ---------- Vorschläge ----------

// Ein Vorschlag im Nebenraum: { name, partie, steine: [{ stein, feld, buchstabe }] }. Ob er noch geht, rechnet jedes Handy selbst.
export const vorschlagPasst = e => e.name === saubererName(e.name) && Boolean(e.name) && typeof e.partie === "string" && e.partie.length < 40
  && Array.isArray(e.steine) && e.steine.length <= 7 && e.steine.every(s => s && steinInfo(s.stein) && feldPos(s.feld)
    && (istJoker(s.stein) ? JOKER_BUCHSTABEN.includes(s.buchstabe) : steinInfo(s.stein).buchstabe === s.buchstabe));

const gleichGelegt = (a, b) => a.length === b.length && a.every(s => b.some(t => t.stein === s.stein && t.feld === s.feld && t.buchstabe === s.buchstabe));

// Was das Team gerade legen könnte, das Beste zuerst. Liegt ein Stein nicht mehr auf dem Bänkchen oder ist ein Feld belegt, fällt der Vorschlag still weg.
// liegt: Genau das liegt hier schon als Entwurf.
export function vorschlaege(stand, ich, eintraege) {
  if (stand.phase !== "legen") return [];
  const { brett, spieler, auslosung } = ohneEntwurf(stand, ich), partie = auslosung?.join("-") ?? "";
  return Object.entries(eintraege).flatMap(([geraet, e]) => {
    if (e.partie !== partie || !e.steine.length || !e.steine.every(s => spieler[ich].steine.includes(s.stein) && !brett[s.feld])
      || new Set(e.steine.map(s => s.stein)).size < e.steine.length) return [];
    const { gueltig, punkte, woerter } = pruefeEntwurf(brett, e.steine);
    return gueltig ? [{ geraet, name: e.name, um: e.um, punkte, woerter: woerter.map(w => w.wort), steine: e.steine, liegt: gleichGelegt(e.steine, stand.entwurf) }] : [];
  }).sort((a, b) => b.punkte - a.punkte || a.um - b.um);
}
