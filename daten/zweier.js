// Die 78 gültigen Zweier mit Bedeutung in eigenen Worten, dazu Gruppen und Fälschungen für die Übungen.
// Abgeglichen mit dem Spickzettel von Scrabble Deutschland (Februar 2025, 29. Auflage des Rechtschreibdudens).

// Die Reihenfolge bleibt für immer fest, Neues kommt hinten an. Daran hängt der Stand als Text, siehe uebstand.js.
export const ZWEIER = {
  AA: "Kindersprache für den großen Haufen",
  AB: "weg, von einem Punkt an",
  AD: "lateinisch: zu, wie in „ad acta“",
  AH: "Ausruf: Ach so!",
  "ÄH": "Füll-Laut beim Reden",
  AI: "Faultier",
  AM: "an dem",
  AN: "bei, zu, eingeschaltet",
  AR: "100 Quadratmeter",
  AS: "der Ton unter dem A",
  "ÄS": "Befehlsform von äsen: Das Reh frisst",
  AU: "Schmerzruf",
  BI: "bisexuell",
  "BÖ": "heftiger Windstoß",
  DA: "an dieser Stelle",
  DO: "Singsilbe, der erste Ton",
  DU: "vertraute Anrede",
  EH: "sowieso",
  EI: "kommt vom Huhn",
  ER: "männliches Fürwort",
  ES: "sächliches Fürwort",
  ET: "lateinisch: und, steckt in „et cetera“",
  EX: "vorbei, aus",
  EY: "Ausruf, staunend oder empört",
  FA: "Singsilbe nach MI",
  GO: "Brettspiel aus Asien",
  HA: "Triumphruf",
  "HÄ": "Wie bitte?",
  HE: "Zuruf: Aufgepasst!",
  HI: "lockerer Gruß",
  HM: "nachdenkliches Brummen",
  HO: "Ausruf, staunend",
  HU: "Ausruf bei Grusel und Kälte",
  "HÜ": "Zuruf ans Pferd",
  ID: "lateinisch: es. Bei Freud das Es",
  IM: "in dem",
  IN: "innerhalb, angesagt",
  IX: "Befehlsform von ixen: mit x übertippen",
  JA: "Zustimmung",
  JE: "jemals, pro",
  JO: "salopp für ja",
  LA: "Singsilbe nach SO",
  MI: "Singsilbe nach RE",
  MY: "griechisches M",
  NA: "Na, wie geht’s?",
  NE: "salopp für nein",
  "NÖ": "salopp für nein, wie NE",
  NU: "Augenblick, wie in „im Nu“",
  NY: "griechisches N",
  OB: "leitet eine Frage ein",
  OD: "angebliche Lebenskraft",
  "ÖD": "leer, langweilig",
  OH: "Ausruf der Überraschung",
  "ÖL": "fettige Flüssigkeit",
  ON: "im Bild zu sehen, Gegenteil von OFF",
  OS: "Kiesrücken aus der Eiszeit",
  PI: "Kreiszahl und griechisches P",
  PO: "Hintern",
  QI: "Lebensenergie, chinesische Philosophie",
  RE: "Singsilbe nach DO, Gegenansage beim Skat",
  "SÄ": "Befehlsform von säen",
  SI: "Singsilbe, wie TI",
  SO: "auf diese Weise, Singsilbe nach FA",
  ST: "Ausruf: Leise!",
  TI: "Singsilbe nach LA",
  "TÖ": "verhüllend für Toilette",
  TU: "Befehlsform von tun",
  "ÜB": "Befehlsform von üben",
  UD: "arabische Laute",
  UH: "Ausruf des Grauens",
  UI: "staunender Ausruf",
  UL: "norddeutsch für Eule",
  UM: "rund herum",
  UR: "Auerochse",
  UZ: "Neckerei",
  WO: "an welchem Ort",
  XI: "griechischer Buchstabe nach NY",
  ZU: "in Richtung, geschlossen"
};
export const gilt = wort => Object.hasOwn(ZWEIER, wort);

// Kennt man erst, wenn man danach sucht. Geschätzt. Nur nach diesen fragt „Gibt’s das?“.
export const UNGEWOHNT = ("AA AD AI AR AS ÄS BI BÖ DO ET EX EY FA GO HÄ HÜ HU ID IX JO LA MI MY NE NÖ NU NY OD ÖD ON OS PO QI RE "
  + "SÄ SI ST TI TÖ ÜB UD UH UL UR UZ XI").split(" ");

// ---------- Gruppen ----------

// kette: diese Wörter zeigt „Was fehlt?“ in fester Folge statt w, auch solche, die kein Zweier sind.
// falsch: eigene falsche Antworten. Sonst zieht luecke() in kurzaufgaben.js welche aus allen Zweiern und Fälschungen.
// nicht: passt auch in die Gruppe und wäre deshalb eine unfaire falsche Antwort.
export const GRUPPEN = [
  { name: "Griechische Buchstaben", w: ["MY", "NY", "XI", "PI"], kette: ["LAMBDA", "MY", "NY", "XI", "OMIKRON", "PI"], satz: "MY, NY und XI stehen im Alphabet direkt nebeneinander. Mit Ü geschrieben gelten sie nicht." },
  { name: "Singsilben", w: ["DO", "RE", "MI", "FA", "SO", "LA", "TI", "SI"], kette: ["DO", "RE", "MI", "FA", "SO", "LA", "TI"], nicht: ["SI", "UT"], satz: "Die ganze Tonleiter gilt. Statt TI geht auch SI." },
  { name: "Mit Y", w: ["EY", "MY", "NY"], falsch: ["AY", "BY", "OY", "YO"], satz: "Das Y steht immer hinten. Mit Y vorn gibt es keinen Zweier." },
  { name: "Mit X", w: ["EX", "IX", "XI"], falsch: ["AX", "OX", "UX", "XU"], satz: "Kein AX, kein OX." },
  { name: "Mit Q", w: ["QI"], satz: "Der einzige Zweier mit Q, und er braucht kein U." },
  { name: "Mit J", w: ["JA", "JE", "JO"], falsch: ["JÄ", "JI", "JU"], satz: "Kein JU." },
  { name: "Mit Ö", w: ["BÖ", "NÖ", "TÖ", "ÖD", "ÖL"], falsch: ["GÖ", "HÖ", "ÖH", "RÖ"], satz: "Drei hinten, zwei vorn." },
  { name: "Mit Ä und Ü", w: ["ÄH", "ÄS", "HÄ", "SÄ", "HÜ", "ÜB"], falsch: ["FÜ", "LÄ", "MÜ", "NÄ", "NÜ", "TÜ", "ÜH"], satz: "Beide Ä-Paare gehen auch umgedreht." },
  { name: "H und ein Vokal", w: ["AH", "EH", "OH", "UH", "ÄH", "HA", "HE", "HI", "HO", "HU", "HÄ", "HÜ"], satz: "Fast alles geht. Es fehlen IH, ÖH, ÜH und HÖ. Dazu kommt HM, ganz ohne Vokal." },
  { name: "Ja und nein", w: ["JA", "JO", "NE", "NÖ"], satz: "Kein NO: Das ist Englisch." },
  { name: "Latein", w: ["AD", "ET", "EX", "ID"], nicht: ["AB", "DA", "DE", "DO", "ES", "IN", "IS", "NE", "OB", "RE", "SE", "SI", "TE", "TU", "UT"], satz: "AD heißt „zu“, ET „und“, EX „aus“, ID „es“." },
  { name: "Tiere", w: ["AI", "UL", "UR"], satz: "Faultier, Eule, Auerochse." },
  { name: "Befehle", w: ["ÄS", "IX", "SÄ", "TU", "ÜB", "UZ"], nicht: ["HÜ", "ST"], satz: "Das E am Ende fällt weg: säe, SÄ. Übe, ÜB." }
];

const EINZELN = ["AA", "AR", "AS", "BI", "GO", "HM", "NU", "OD", "ON", "OS", "PO", "ST", "UD", "UI"];
const eingeteilt = new Set([...GRUPPEN.flatMap(g => g.w), ...EINZELN]);

// Für die Tafel: alle 78, manche in mehreren Gruppen
export const TAFEL = [...GRUPPEN,
  { name: "Einzelgänger", w: EINZELN, satz: "Diese muss man einfach kennen." },
  { name: "Alltag", w: Object.keys(ZWEIER).filter(w => !eingeteilt.has(w)), satz: "Kennst du." }];

// ---------- Fälschungen ----------

const WARUM = {
  "MÜ": "Der griechische Buchstabe schreibt sich MY.", "NÜ": "Der griechische Buchstabe schreibt sich NY.",
  KI: "Eine Abkürzung.", KO: "Eine Abkürzung.", YO: "JO gilt, YO nicht.", OK: "Nur ausgeschrieben: OKAY.",
  OM: "Die Meditationssilbe steht nicht auf der Liste.", IH: "Der Ausruf steht nicht auf der Liste.",
  NO: "Englisch. NE und NÖ gelten.", AT: "Der Duden kennt es fürs @, die Turnierliste nicht.", JU: "Nur JA, JE und JO.", AX: "Nur EX, IX und XI.", OX: "Nur EX, IX und XI."
};
export const FALSCHE = [...Object.keys(WARUM), ...("BO UT WU TE WE MA PA KA LE LO DE DI SE ZA ZE HÖ ÖH ÜH BE GE EN AL EL IL OR IS UN "
  + "GÖ RÖ FÜ TÜ XU QU VA CE").split(" ")];

// "salopp für nein" → "Salopp für nein."
export const alsSatz = sinn => `${sinn[0].toUpperCase()}${sinn.slice(1)}${/[?!.]$/.test(sinn) ? "" : "."}`;

// "NÖ gilt. Salopp für nein, wie NE." oder "NÜ gilt nicht. Der griechische Buchstabe schreibt sich NY."
export const auskunft = w => gilt(w) ? `${w} gilt. ${alsSatz(ZWEIER[w])}`
  : `${w} gilt nicht.${WARUM[w] ? ` ${WARUM[w]}` : ""}`;
