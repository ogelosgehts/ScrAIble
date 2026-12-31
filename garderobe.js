// Was der Otter wann trägt: tagsüber Kaffeetasse und Straßenkleidung, ab 18 Uhr Schlafanzug und Mütze.
// Bewusst nur an drei Stellen: wenn er beim Warten erzählt, wenn er im Wasser schläft und wenn jemand mitspielt.
// Überall sonst bleibt er, wie er ist. Neue Kleider malt entwuerfe/nachlese/bilder.py.

const ABENDS_AB = 18, MORGENS_AB = 5;

export const tageszeit = (jetzt = new Date()) => jetzt.getHours() >= ABENDS_AB || jetzt.getHours() < MORGENS_AB ? "abend" : "tag";

// Der Otter mit der Brille, der beim Warten etwas erzählt. haltung: "erklaert" oder "sinnt"
export const erzaehler = (haltung, jetzt) => `${haltung}-${tageszeit(jetzt)}`;

// Der Otter, der schläft, bis jemand kommt
export const schlaefer = jetzt => tageszeit(jetzt) === "abend" ? "tang-abend" : "tang";

// Alle, die mitspielen, jeder in seiner Farbe. personen: ihre Nummern in der Partie, dann sehen sie auf jedem Gerät gleich aus.
export const mitspielende = (personen, jetzt) => personen.map(person => `spieler${person + 1}-${tageszeit(jetzt)}`);
