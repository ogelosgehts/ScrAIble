// Wörter, die dem Otter in der Nachlese gefallen: Essen, Wasser, Fell und Faulenzen. Punkte sind ihm egal.
// Alle zählen als bekannt, auch wenn sie nicht in bekannt.bin stehen. Im Wortgraphen müssen sie sein, tests.js prüft das. Je Gruppe hat der Otter eigene Sätze.
const GRUPPEN = {
  essen: "AAL AALE AUSTER AUSTERN BARSCH DORSCH FISCH FISCHE FORELLE GARNELE HECHT HECHTE HERING KARPFEN KAVIAR KRABBE KREBS KREBSE "
    + "LACHS LACHSE MUSCHEL ROGEN SCHOLLE SPROTTE SUSHI",
  wasser: "BACH BÄCHE EBBE FLUSS FLUT INSEL KAI MEER MEERE NASS NÄSSE SEE SEEN STRAND TEICH TÜMPEL UFER WASSER WATT WEIHER WELLE WELLEN",
  baden: "BAD BADE BADEN BADET PLANSCHE PLANSCHT SCHWIMMT TAUCH TAUCHE TAUCHEN TAUCHT",
  faulenzen: "DÖSE DÖSEN DÖST FELL KUSCHELN PELZ PFOTE SCHLAF",
  treibgut: "ALGE ALGEN ANGEL BOOT BOOTE FLOSS FLOSSE KAHN KÖDER NETZ NETZE PERLE REUSE SEETANG TANG",
  verwandte: "BIBER MÖWE OTTER QUALLE ROBBE"
};

// Wort → Gruppe
export const LIEBLINGE = new Map(Object.entries(GRUPPEN).flatMap(([gruppe, woerter]) => woerter.split(" ").map(w => [w, gruppe])));
