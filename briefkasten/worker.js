// Briefkasten für Partien übers Internet: Je Partie ein Fach, darin liegt nur der letzte Stand. Er ist verschlüsselt,
// der Schlüssel steht im Einladungslink und kommt nie hierher. Die Regeln kennen nur die Handys.
// Im Gast-WLAN reden auch iPad und Handys darüber, siehe umweg.js. Hier sieht das genauso aus: ein Fach, ein Brief.
//
// Handy → Fach:  { typ: "ablegen", nr, daten } oder "ping"
// Fach → Handy:  { typ: "stand", nr, daten }   nach dem Verbinden, bei neuer Post und wenn eine Nummer nicht passt. nr 0: leer
//                { typ: "angenommen", nr }     die eigene Post liegt im Fach

import { DurableObject } from "cloudflare:workers";

const TAG_MS = 24 * 60 * 60 * 1000;
const BEHALTEN_MS = 30 * TAG_MS;
const HOECHSTENS_ZEICHEN = 64 * 1024; // ein Stand braucht etwa 6000
const HOECHSTENS_LEITUNGEN = 50;      // bis zu sechs Handys, alle, die zuschauen, und alte Leitungen, die noch nicht als tot erkannt sind
const BRIEFE_JE_MINUTE = 40;

export default {
  async fetch(anfrage, env) {
    const { pathname } = new URL(anfrage.url), raum = /^\/partie\/([a-z0-9]{24})$/.exec(pathname)?.[1];
    if (pathname === "/") return new Response("Der Briefkasten von Wortotter läuft.\n");
    if (!raum) return new Response("Gibt es nicht\n", { status: 404 });
    if (anfrage.headers.get("Upgrade")?.toLowerCase() !== "websocket") return new Response("Nur für Wortotter\n", { status: 426 });
    // Andere Webseiten sollen den Briefkasten nicht mitbenutzen. Gegen eigene Programme hilft das nicht, dafür gibt es die Grenzen oben.
    const erlaubt = String(env.HERKUNFT ?? "").split(",").map(h => h.trim()).filter(Boolean);
    if (erlaubt.length && !erlaubt.includes(anfrage.headers.get("Origin"))) return new Response("Falsche Herkunft\n", { status: 403 });
    return env.FACH.get(env.FACH.idFromName(raum)).fetch(anfrage);
  }
};

export class Fach extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // Darauf antwortet Cloudflare selbst, das Fach schläft dabei weiter.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async fetch() {
    const offene = this.ctx.getWebSockets();
    // Die älteste Leitung geht: Ein Handy, das neu verbindet, soll nie an seinen eigenen toten Leitungen scheitern.
    if (offene.length >= HOECHSTENS_LEITUNGEN) {
      const seit = ws => ws.deserializeAttachment()?.seit ?? 0;
      schliessen(offene.sort((a, b) => seit(a) - seit(b))[0], 1013, "Zu viele Leitungen");
    }
    const [handy, hier] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(hier);
    hier.serializeAttachment({ seit: Date.now(), fenster: Date.now(), anzahl: 0 });
    hier.send(await this.inhalt()); // nur lesen: Wer bloß nachsieht, schreibt nichts
    return new Response(null, { status: 101, webSocket: handy });
  }

  async inhalt() {
    const { nr = 0, daten = "" } = await this.ctx.storage.get("post") ?? {};
    return JSON.stringify({ typ: "stand", nr, daten });
  }

  async webSocketMessage(ws, text) {
    if (!this.darfNoch(ws)) return schliessen(ws, 1008, "Zu viele Nachrichten");
    if (typeof text !== "string" || text.length > HOECHSTENS_ZEICHEN) return schliessen(ws, 1009, "Zu groß");
    let brief = null;
    try { brief = JSON.parse(text); } catch { /* unten */ }
    const { typ, nr, daten } = brief ?? {};
    if (typ !== "ablegen" || !Number.isSafeInteger(nr) || nr < 1 || typeof daten !== "string" || !/^[\w-]+$/.test(daten)) return schliessen(ws, 1008, "Unbekannte Nachricht");

    // Zwischen Lesen und Schreiben kommt nichts dazwischen, dafür sorgt Cloudflare. Von zwei gleichzeitigen Zügen gilt also genau einer.
    const post = await this.ctx.storage.get("post");
    if (nr !== (post?.nr ?? 0) + 1) return ws.send(await this.inhalt());
    this.ctx.storage.put("post", { nr, daten });
    this.ctx.storage.setAlarm(Date.now() + BEHALTEN_MS);
    ws.send(JSON.stringify({ typ: "angenommen", nr }));
    const neu = JSON.stringify({ typ: "stand", nr, daten });
    for (const andere of this.ctx.getWebSockets()) if (andere !== ws) try { andere.send(neu); } catch { /* gerade weg, holt sich den Stand beim Verbinden */ }
  }

  darfNoch(ws) {
    const jetzt = Date.now(), z = ws.deserializeAttachment() ?? { seit: jetzt, fenster: jetzt, anzahl: 0 };
    if (jetzt - z.fenster > 60000) { z.fenster = jetzt; z.anzahl = 0; }
    z.anzahl++;
    ws.serializeAttachment(z);
    return z.anzahl <= BRIEFE_JE_MINUTE;
  }

  webSocketClose(ws, code) { schliessen(ws, code === 1000 || code >= 3000 ? code : 1000, ""); }
  webSocketError(ws) { schliessen(ws, 1011, ""); }

  // 30 Tage ohne Zug: Das Fach wird geleert. Offene Handys erfahren es beim nächsten Verbinden.
  async alarm() {
    for (const ws of this.ctx.getWebSockets()) schliessen(ws, 1000, "Abgelaufen");
    await this.ctx.storage.deleteAll();
  }
}

function schliessen(ws, code, grund) {
  try { ws.close(code, grund); } catch { /* war schon zu */ }
}
