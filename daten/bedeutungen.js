// Was die Wörter auf den Übungsbrettern bedeuten, in eigenen Worten. Seltene sind mit dem Duden abgeglichen.
// Je Zeile: Wort|Bedeutung oder Wort|Bedeutung|Stichwort im Duden, wenn das Wort dort anders steht.
// tests.js meldet, wenn ein Wort aus daten/aufgaben.js hier fehlt. Die Zweier stehen in zweier.js.

const ZEILEN = `
ABENDS|am Abend
ABI|kurz für Abitur
ABT|Vorsteher eines Klosters
ABWEHR|Verteidigung
ACH|Ausruf: Bedauern oder Staunen
ACT|Auftritt oder Band im Musikgeschäft
ADIEU|Lebewohl
AHA|Ausruf: Jetzt verstehe ich
AHM|altes Maß für Wein, auch Ohm
ÄHM|Füll-Laut beim Reden, wie ÄH
AHNUNG|Vorgefühl, ungefähres Wissen
AIR|Hauch, Aussehen. Auch ein schlichtes Musikstück
AKTIEN|Mehrzahl von Aktie, Anteil an einer Firma|Aktie
ALSO|folglich
AMEN|Schlusswort im Gebet
AMI|kurz für Amerikaner
AMT|Behörde oder Posten
ANRUFEN|mit jemandem telefonieren
ANRUFST|du-Form von anrufen: wenn du anrufst|anrufen
ANS|an das
ANSAH|Vergangenheit von ansehen|ansehen
ÄQUATOR|längster Breitenkreis der Erde
ÄRA|Zeitalter
ARE|100 Quadratmeter, in der Schweiz. Sonst das Ar
ARG|schlimm
ARM|mit wenig Geld. Oder das Körperteil
ARMEE|Streitkräfte eines Landes
ARMEN|gebeugte Form von arm oder Arm|arm
ARSEN|giftiges Halbmetall, Zeichen As
ASSE|Mehrzahl von Ass, der höchsten Spielkarte|Ass
ÄSTE|Mehrzahl von Ast|Ast
ÄSTEN|Mehrzahl von Ast, dritter Fall: an den Ästen|Ast
ATMET|er-Form von atmen|atmen
AUDI|Auto dieser Marke. Gilt, weil es eine Mehrzahl hat: zwei Audis
AUFBLASEN|mit Luft füllen
AUFM|umgangssprachlich: auf dem
AUFS|auf das
AUTO|Fahrzeug mit vier Rädern
AUTOS|Mehrzahl von Auto|Auto
AVE|lateinischer Gruß: Sei gegrüßt!
AXT|Werkzeug zum Holzhacken
ÄXTE|Mehrzahl von Axt|Axt
BAD|Wanne voll Wasser, Badezimmer, Kurort
BADE|Befehlsform oder ich-Form von baden|baden
BÄH|Ausruf des Ekels
BAHN|Zug, Strecke, Spur
BAM|Klang einer dunklen Glocke
BANG|ängstlich, wie bange
BÄR|großes Raubtier mit dickem Fell
BÄREN|Mehrzahl von Bär|Bär
BAUST|du-Form von bauen|bauen
BEHANDLE|Befehlsform oder ich-Form von behandeln|behandeln
BEI|in der Nähe von
BERG|hohe Erhebung im Gelände
BERGMANN|arbeitet unter Tage
BESSERE|Steigerung von gut|besser
BESTEN|höchste Steigerung von gut: am besten|beste
BESTES|höchste Steigerung von gut: mein Bestes|beste
BEUTE|was Räuber, Jäger oder Raubtiere fangen
BEY|früherer türkischer Titel, auch Bei
BIEG|Befehlsform von biegen|biegen
BIS|so weit oder so lange, dann ist Schluss
BISS|Zubeißen und seine Spur
BITT|Befehlsform von bitten|bitten
BLAS|Atemfontäne der Wale. Oder Befehlsform von blasen
BLASEN|Luft ausstoßen. Oder Mehrzahl von Blase
BLEIBT|er-Form von bleiben|bleiben
BOB|Schlitten für die Eisbahn
BOCK|männliches Reh, Schaf oder Ziege
BÖSEN|gebeugte Form von böse|böse
BÖSES|gebeugte Form von böse: etwas Böses|böse
BOWL|Schüssel mit einem Gericht aus vielen Zutaten
BOX|Behälter, Lautsprecher
BOY|Junge, auch Hoteldiener
BRAVEN|gebeugte Form von brav|brav
BRENNE|Befehlsform oder ich-Form von brennen|brennen
BRENNEN|in Flammen stehen
BRENT|Rohöl aus der Nordsee
BRIEF|Post im Umschlag
BUBI|Koseform von Bub, abfällig für einen unreifen Mann
BUGS|Mehrzahl von Bug: Fehler im Programm oder Vorderteile von Schiffen|Bug
BUM|dumpfer Schlag, auch BUMM
BUND|Zusammenschluss, Gebinde, Hosenbund
BÜRGERN|Mehrzahl von Bürger, dritter Fall: mit den Bürgern|Bürger
BUS|großes Fahrzeug für viele Fahrgäste
BUSEN|weibliche Brust
BYTE|Speichereinheit aus acht Bits
CAR|schweizerisch für Reisebus
CASH|Bargeld
CHEF|leitet eine Firma oder Gruppe
CHEFS|Mehrzahl von Chef|Chef
CHOR|Gruppe, die zusammen singt
CHRIST|glaubt an Jesus Christus
CITY|Innenstadt
CLEAN|nicht mehr drogenabhängig, auch: nicht gedopt
CODE|Schlüssel für geheime Zeichen, auch Programmtext
COPS|Mehrzahl von Cop, amerikanisch für Polizist|Cop
CREW|Besatzung
CURRY|indische Gewürzmischung und das Gericht dazu
CUT|Herrenrock, kurz für Cutaway. Auch Filmschnitt und Riss an der Augenbraue beim Boxen
DAD|englisch für Papa, kurz für Daddy
DADS|Mehrzahl von Dad|Dad
DAHEIM|zu Hause
DAN|Meistergrad im Judo und Karate
DANK|was man dem Helfer schuldet
DANKEN|sich mit Worten erkenntlich zeigen
DAR|nur in festen Verbindungen, wie in „darbieten“ oder „Dar al-Islam“
DARF|er-Form von dürfen|dürfen
DARK|englisch für dunkel, steckt in „Dark Wave“|Dark Wave
DARM|Verdauungsorgan nach dem Magen
DAS|sächlicher Artikel
DATEI|gespeicherte Daten unter einem Namen
DAX|Kennzahl für die 40 wichtigsten deutschen Aktien
DEBÜT|erster öffentlicher Auftritt
DECKST|du-Form von decken|decken
DEINE|gehört dir|dein
DEINES|gebeugte Form von dein|dein
DEM|Artikel im dritten Fall|der
DEMUT|bescheidene Haltung, Ergebenheit
DENKT|er-Form von denken|denken
DENN|weil, nämlich
DEREN|Fürwort: die Frau, deren Hund bellt
DERER|Fürwort: das Los derer, die warten
DES|Artikel im zweiten Fall: des Hauses|der
DEUTEN|auf etwas zeigen, auslegen
DIE|weiblicher Artikel
DIESE|die hier|dieser
DION|Kurzwort für Direktion oder Division
DOM|große Kirche
DON|spanische Anrede: Herr
DONG|Währung in Vietnam
DORT|an jenem Ort
DOS|Mehrzahl von Do, der Singsilbe|Do
DOSE|kleiner Behälter mit Deckel
DOUBLE|springt im Film für einen Darsteller ein
DREH|Trick, Kniff. Oder Dreharbeiten
DROGE|Rauschgift, auch pflanzliches Heilmittel
DRUM|kurz für darum
DUFT|angenehmer Geruch
DUFTET|er-Form von duften|duften
DUKE|britischer Herzog
DUNG|Mist als Dünger
DÜNN|Gegenteil von dick
DÜRRE|lange Trockenheit
DUSCHEN|sich mit Wasser abbrausen
EASY|englisch für leicht, steckt in „Easy Rider“|Easy Rider
ECKE|Stelle, an der zwei Kanten sich treffen
EGO|das Ich
EHE|Bund zweier Menschen. Oder: bevor
EHEN|Mehrzahl von Ehe|Ehe
EHR|Befehlsform von ehren|ehren
EICH|Befehlsform von eichen: ein Messgerät prüfen und einstellen|eichen
EIERN|ungleichmäßig rollen. Oder Mehrzahl von Ei
EIN|unbestimmter Artikel
EINE|unbestimmter Artikel, weiblich|ein
EINGABE|Eintippen von Daten, auch ein Antrag
EINIG|einer Meinung
EINS|die Zahl 1
EIS|gefrorenes Wasser, süße Kugel in der Waffel
EIST|er-Form von eisen: mit Eis kühlen|eisen
EKEL|heftiger Widerwille
ELF|die Zahl 11. Oder ein Naturgeist aus dem Märchen
EMIR|arabischer Fürst
END|Befehlsform von enden|enden
ENDE|Schluss
ENG|schmal, dicht beieinander
ENGEL|Bote Gottes mit Flügeln
ENGELN|Mehrzahl von Engel, dritter Fall: bei den Engeln|Engel
ENORM|riesig
ENTE|Wasservogel, auch eine Falschmeldung
EPIDEMIE|Krankheit, die viele zugleich trifft
ERBEN|nach einem Todesfall bekommen. Oder Mehrzahl von Erbe
ERBT|er-Form von erben|erben
ERFOLGE|Mehrzahl von Erfolg|Erfolg
ERFOLGEN|geschehen. Oder Mehrzahl von Erfolg, dritter Fall
ERG|alte Einheit der Energie. Auch eine Sandwüste
ERN|landschaftlich für Hausflur
ERSETZT|er-Form von ersetzen|ersetzen
ERST|zuvor, nicht früher als
ERSTE|kommt vor allen anderen
ERSTEN|gebeugte Form von erste|erste
ERWIES|Vergangenheit von erweisen|erweisen
ESEL|graues Huftier mit langen Ohren
ESS|umgangssprachliche ich-Form von essen: ich ess|essen
ESSE|Schornstein, Feuerstelle in der Schmiede
ESST|ihr-Form von essen|essen
ETA|griechischer Buchstabe, das lange E
ETAT|Haushaltsplan, verfügbares Geld
ETWA|ungefähr
ETWAS|irgendein Ding, ein wenig
EULE|Nachtvogel mit großen Augen
EURO|Währung in vielen Ländern Europas
EVENT|besondere Veranstaltung
EVER|jemals, aller Zeiten: der beste Film ever
EXAKT|ganz genau
EXITS|Mehrzahl von Exit: Ausgang|Exit
FAHNEN|Mehrzahl von Fahne|Fahne
FAN|begeisterter Anhänger
FAND|Vergangenheit von finden|finden
FANG|Beute eines Jägers oder Fischers
FANGE|Befehlsform oder ich-Form von fangen|fangen
FANS|Mehrzahl von Fan: begeisterter Anhänger|Fan
FARBE|Rot, Grün, Blau und so weiter
FASSEN|greifen
FEDERN|elastisch nachgeben. Oder Mehrzahl von Feder
FEIGE|ohne Mut. Oder eine süße Frucht
FEIN|dünn, zart
FEIND|Gegner
FEINE|gebeugte Form von fein|fein
FEINES|gebeugte Form von fein|fein
FELS|großer, harter Steinblock
FETTES|gebeugte Form von fett|fett
FICKEN|derb für Sex haben
FIES|gemein, eklig
FIESEN|gebeugte Form von fies|fies
FLIEHEN|vor Gefahr davonlaufen
FLOH|winziges Insekt, das weit springt
FLÖHE|Mehrzahl von Floh|Floh
FLÜSSE|Mehrzahl von Fluss|Fluss
FLUT|Ansteigen des Meeres
FLUTEN|unter Wasser setzen
FRANCS|Mehrzahl von Franc, früher Währung in Frankreich|Franc
FREI|unabhängig, nicht besetzt
FREUDEN|Mehrzahl von Freude|Freude
FRISIEREN|Haare zurechtmachen, etwas schönen oder schneller machen
FROHES|gebeugte Form von froh: Frohes Fest!|froh
FÜGE|Befehlsform oder ich-Form von fügen|fügen
FÜGEN|passend zusammensetzen
FUN|Spaß
FÜNF|die Zahl 5
FUNKE|glühendes Teilchen
FUNKY|mitreißend wie Funkmusik, auch: modisch, toll
FÜRS|für das
FUSS|Körperteil am Ende des Beins|Fuß
GAB|Vergangenheit von geben|geben
GAGE|Bezahlung für Künstler
GÄHNT|er-Form von gähnen|gähnen
GALT|Vergangenheit von gelten|gelten
GAME|Computerspiel, auch gewonnenes Spiel beim Tennis
GANS|weißer oder grauer Schwimmvogel
GAR|fertig gekocht. Oder: überhaupt
GEB|umgangssprachliche ich-Form von geben: ich geb|geben
GEBE|ich-Form von geben|geben
GEBT|ihr-Form von geben|geben
GEH|Befehlsform von gehen|gehen
GEHN|umgangssprachlich für gehen|gehen
GEHOLT|Vergangenheit von holen|holen
GEI|Seemannssprache: Tau, mit dem man ein Segel zusammenzieht
GEISTER|Mehrzahl von Geist|Geist
GEKÜRZT|kürzer gemacht|kürzen
GELBES|gebeugte Form von gelb|gelb
GENAU|exakt, sorgfältig
GENFER|aus Genf
GENOSS|Vergangenheit von genießen|genießen
GENUG|ausreichend
GENUSS|große Freude an etwas, Verzehr
GER|Wurfspieß der Germanen
GERNE|mit Vergnügen
GESENDET|Vergangenheit von senden|senden
GIB|Befehlsform von geben|geben
GIN|Schnaps aus Wacholder
GINGER|Ingwer, auch ein Mensch mit roten Haaren
GLEISE|Mehrzahl von Gleis|Gleis
GNOM|Kobold, Zwerg
GNU|Antilope mit Hörnern, lebt in Afrika
GÖNN|Befehlsform von gönnen|gönnen
GÖNNEN|ohne Neid zugestehen
GÖNNT|er-Form von gönnen|gönnen
GÖRE|freches Mädchen
GRIMM|unterdrückte Wut
GROBE|gebeugte Form von grob|grob
GRUNDE|Grund im dritten Fall: im Grunde|Grund
GRÜNER|gebeugte Form von grün|grün
GUCKT|er-Form von gucken|gucken
GUNSTEN|nur in „zu jemandes Gunsten“: zum Vorteil|Gunst
GUT|so, wie es sein soll
HAB|umgangssprachliche ich-Form von haben: ich hab|haben
HABT|ihr-Form von haben|haben
HAFEN|Liegeplatz für Schiffe
HAFT|Gefängnis, Gewahrsam
HAI|Raubfisch
HALS|verbindet Kopf und Rumpf
HAMMER|Werkzeug für Nägel
HAND|Körperteil mit fünf Fingern
HÄNDEN|Mehrzahl von Hand, dritter Fall: mit den Händen|Hand
HAU|umgangssprachlich für Schlag. Oder Befehlsform von hauen
HAUTE|Vergangenheit von hauen|hauen
HEB|Befehlsform von heben|heben
HEGE|Pflege von Wild und Wald
HEGT|er-Form von hegen: schützen, pflegen|hegen
HEISST|er-Form von heißen|heißen
HER|in Richtung des Sprechers
HERRN|Herr im zweiten bis vierten Fall|Herr
HERUM|im Kreis, rund um etwas
HERZ|pumpt das Blut durch den Körper
HEUTE|an diesem Tag
HEXEN|zaubern. Oder Mehrzahl von Hexe
HEXEND|beim Hexen, zaubernd|hexen
HEXEREI|Zauberei
HEY|Zuruf oder Gruß
HIGH|berauscht, in Hochstimmung
HILF|Befehlsform von helfen|helfen
HIN|vom Sprecher weg
HINAUF|nach oben
HISS|Befehlsform von hissen: eine Flagge hochziehen|hissen
HOCH|weit oben
HOF|Platz am Haus, Bauernhof
HOFE|Hof im dritten Fall: am Hofe des Königs|Hof
HÖHE|Ausdehnung nach oben
HOHEM|gebeugte Form von hoch: in hohem Alter|hoch
HOLEN|hingehen und mitbringen
HONIG|süßes Werk der Bienen
HÖR|Befehlsform von hören|hören
HÖRBAR|laut genug für die Ohren
HÖRE|ich-Form von hören|hören
HÖRT|er-Form von hören|hören
HUGO|Getränk aus Prosecco, Holunder und Minze
HUI|Ausruf, wenn etwas vorbeisaust
HULK|ausgedientes Schiff ohne Masten, das als Unterkunft oder Lager dient
HUPT|er-Form von hupen|hupen
HUT|Kopfbedeckung mit Krempe. Auch Schutz: auf der Hut sein
HYDRA|Schlange der griechischen Sage mit neun Köpfen, auch ein Süßwasserpolyp
ICK|berlinerisch für ich
ICKE|berlinerisch für ich
IDEE|Einfall
IDEM|lateinisch: derselbe oder dasselbe, bei Quellenangaben
IDOL|schwärmerisch verehrtes Vorbild
IHM|er im dritten Fall|er
IHN|er im vierten Fall|er
IHNEN|sie im dritten Fall, Mehrzahl|sie
IHREM|gebeugte Form von ihr|ihr
IHRES|gebeugte Form von ihr|ihr
IMAGE|Bild, das andere von jemandem haben
INFOS|Mehrzahl von Info, kurz für Information|Info
INNEREN|gebeugte Form von innere: im Inneren|innere
INS|in das
INTERNEN|gebeugte Form von intern: nur für den inneren Kreis|intern
IRE|Mann aus Irland
IRIS|Regenbogenhaut im Auge, auch die Schwertlilie
IRRST|du-Form von irren|irren
IST|er-Form von sein|sein
ITEM|einzelner Posten, Frage in einem Test. Veraltet: ebenso
JAG|Befehlsform von jagen|jagen
JAGEN|Tieren nachstellen, hetzen
JEAN|eine Jeans
JEANS|feste Hose aus Baumwolle
JEDEN|gebeugte Form von jeder|jeder
JENEM|gebeugte Form von jener|jener
JERSEY|weicher, gestrickter Kleiderstoff
JET|Düsenflugzeug
JETS|Mehrzahl von Jet|Jet
JUICE|Saft
JUNGE|männliches Kind, auch Tierkind
JUNI|sechster Monat
JUX|Spaß, Scherz
KAI|befestigtes Ufer im Hafen
KAISERS|Kaiser im zweiten Fall: des Kaisers|Kaiser
KAM|Vergangenheit von kommen|kommen
KAMT|Vergangenheit von kommen: ihr kamt|kommen
KANN|er-Form von können|können
KARO|Viereck auf der Spitze, Farbe im Kartenspiel
KÄSE|aus Milch gemacht, mit oder ohne Löcher
KAT|kurz für Katalysator oder Katamaran. Auch eine Droge aus Blättern
KEEP|Rille, in der ein Tau Halt findet. Auch ein normannischer Wohnturm
KEHRE|scharfe Kurve
KERN|das Innerste, auch vom Obst
KIES|kleine Steine, umgangssprachlich Geld
KIKI|wertloses Zeug, Unsinn
KISTE|eckiger Behälter
KLAUEN|stehlen. Oder Mehrzahl von Klaue
KLEE|Wiesenpflanze, meist mit drei Blättern
KLÖN|norddeutsch für gemütliche Plauderei
KÖCHE|Mehrzahl von Koch|Koch
KOMET|Himmelskörper mit Schweif
KREISEN|sich im Kreis bewegen. Oder Mehrzahl von Kreis, dritter Fall
KRIECH|Befehlsform von kriechen|kriechen
KRIEGE|Mehrzahl von Krieg. Oder ich-Form von kriegen
KUFE|Schiene unter Schlitten und Schlittschuh
KUH|gibt Milch
KULT|religiöse Verehrung, auch schwärmerische
KURT|er-Form von kuren: eine Kur machen. Der Vorname zählt nicht|kuren
KÜRZE|geringe Länge oder Dauer
KUX|Anteil an einem Bergwerk
LADE|Schublade, auch Truhe
LADY|vornehme Dame, britischer Adelstitel
LAMM|junges Schaf
LAND|Staat. Oder fester Boden
LAS|Vergangenheit von lesen|lesen
LAST|schweres Gewicht
LAUFE|ich-Form von laufen|laufen
LECKT|er-Form von lecken|lecken
LEE|Seite, die vom Wind abgewandt ist
LEID|großer Kummer
LEISE|kaum zu hören
LERN|Befehlsform von lernen|lernen
LERNE|ich-Form von lernen|lernen
LESUNG|jemand liest öffentlich vor
LEUTE|Menschen
LEW|Währung in Bulgarien
LEXEM|Einheit im Wortschatz, die eine Bedeutung trägt
LIDO|Badestrand auf einer schmalen Landzunge
LIED|gesungenes Musikstück
LIEF|Vergangenheit von laufen|laufen
LIGA|Spielklasse im Sport, auch Bündnis
LINKE|Gegenteil von rechte: die linke Hand. Auch politisch|link
LINKS|Gegenteil von rechts
LION|Mitglied im Lions Club
LIST|schlauer Trick
LOB|Anerkennung in Worten
LOGE|abgeteilter Platz im Theater, auch Bund der Freimaurer
LOSE|locker. Oder Mehrzahl von Los
LÖSE|Befehlsform oder ich-Form von lösen|lösen
LÖSEN|losmachen, ein Rätsel knacken
LOSER|umgangssprachlich für Verlierer
LUD|Vergangenheit von laden|laden
LÜGST|du-Form von lügen|lügen
LUMP|gewissenloser Mensch
LUX|Einheit der Beleuchtungsstärke
LUXUS|teurer Überfluss
MACKE|Tick, auch kleiner Schaden
MADE|Larve einer Fliege
MAG|er-Form von mögen|mögen
MAGISCHEN|gebeugte Form von magisch|magisch
MÄHEN|Gras schneiden
MAI|fünfter Monat
MAID|altes Wort für Mädchen
MAIS|Getreide mit gelben Kolben
MAL|Zeitpunkt oder Fleck. Auch: drei mal drei
MALEN|mit Farbe ein Bild machen
MAN|irgendjemand, die Leute
MASSE|große Menge, Gewicht. Mit ß die Mehrzahl von Maß
MATTE|flache Unterlage
MAUL|Mund eines Tiers
MAXI|knöchellange Kleidung, auch Maxisingle
MEHR|in größerer Menge
MEIER|früher Verwalter eines Guts
MEILEN|Mehrzahl von Meile, etwa 1,6 Kilometer|Meile
MEINS|gehört mir|mein
MELDE|Pflanze auf Schuttplätzen. Oder ich-Form von melden
MELONE|große, saftige Frucht. Auch ein runder Hut
MENÜ|Speisenfolge, Auswahl am Bildschirm
MERCI|französisch für danke
MERK|Befehlsform von merken|merken
MERKT|er-Form von merken|merken
MET|Wein aus Honig
METT|gewürztes rohes Hackfleisch vom Schwein
MEUTE|Hunderudel für die Jagd, wilde Gruppe
MIES|schlecht, gemein
MIETE|Preis fürs Wohnen
MIEZE|Kosewort für Katze
MILIZ|Bürgerheer, in manchen Ländern Polizei
MILZ|Organ neben dem Magen
MINE|Bergwerk, Sprengkörper, Teil vom Kugelschreiber
MISS|englische Anrede, Schönheitskönigin. Oder Befehlsform von messen
MIT|zusammen, nicht ohne
MIX|Mischung
MIXE|Mehrzahl von Mix. Oder ich-Form von mixen
MMH|Ausruf: Das schmeckt! Oder nachdenklich
MÖCHTET|ihr-Form von mögen: ihr möchtet|mögen
MODE|was gerade viele tragen
MÖGEN|gernhaben
MONAT|zwölfter Teil des Jahres
MOORE|Mehrzahl von Moor: nasses, weiches Gelände|Moor
MOTTE|kleiner Falter, dessen Larven Löcher in Wolle fressen
MOTTEN|Mehrzahl von Motte|Motte
MOVE|Tanzschritt, auch ein geschickter Schachzug
MÜDE|braucht Schlaf
MÜDEN|gebeugte Form von müde|müde
MUHEN|macht die Kuh
MULIS|Mehrzahl von Muli: Kreuzung aus Esel und Pferd|Muli
MUM|englisch für Mama
MUMIE|einbalsamierte Leiche
MUND|zum Essen und Sprechen
MÜNZEN|Hartgeld. Mehrzahl von Münze|Münze
MUSE|griechische Göttin der Künste
MUSEUM|stellt Kunst oder Altes aus
MÜSSE|Möglichkeitsform von müssen: Sie sagt, er müsse gehen|müssen
MUSST|du-Form von müssen|müssen
MUSSTET|Vergangenheit von müssen: ihr musstet|müssen
MUST|etwas, das man haben oder gesehen haben muss
MUTIGE|gebeugte Form von mutig|mutig
MUTTERN|Mehrzahl von Mutter, dem Gegenstück zur Schraube|Mutter
MYTHEN|Mehrzahl von Mythos: Sage von Göttern und Helden|Mythos
NACH|später als, in Richtung
NÄHE|geringe Entfernung
NÄHEN|mit Nadel und Faden arbeiten
NAHM|Vergangenheit von nehmen|nehmen
NAHMT|Vergangenheit von nehmen: ihr nahmt|nehmen
NAHT|genähte Linie. Oder er-Form von nahen
NAIV|arglos, leichtgläubig
NARBE|Spur einer verheilten Wunde
NARR|Spaßmacher am Hof, Dummkopf
NEE|umgangssprachlich für nein
NEHM|umgangssprachliche ich-Form von nehmen: ich nehm|nehmen
NEHME|ich-Form von nehmen|nehmen
NENNT|er-Form von nennen|nennen
NERVEN|jemandem lästig sein. Oder Mehrzahl von Nerv
NERVT|er-Form von nerven|nerven
NET|kurz für Internet, landschaftlich auch für nicht
NETT|freundlich
NETZE|Mehrzahl von Netz|Netz
NEU|gerade erst entstanden
NEUEM|gebeugte Form von neu: seit Neuem|neu
NEUEN|gebeugte Form von neu|neu
NEUN|die Zahl 9
NEUNZEHN|die Zahl 19
NICK|Benutzername im Internet, kurz für Nickname. Oder Befehlsform von nicken
NIE|zu keiner Zeit
NIX|umgangssprachlich für nichts. Auch ein Wassergeist
NIXE|Wassergeist mit Fischschwanz
NOCH|weiterhin, zusätzlich
NOMEN|Hauptwort
NON|Gebetszeit im Kloster am Nachmittag, auch None
NOT|schlimme Lage, in der man Hilfe braucht
NÖTIGEN|zwingen
NOTIZ|kurz aufgeschriebener Gedanke
NUMMER|Zahl, die etwas kennzeichnet, etwa beim Telefon
NUNMEHR|jetzt, von jetzt an
NUR|nicht mehr als
NUSS|Frucht mit harter Schale
NÜSSE|Mehrzahl von Nuss|Nuss
NUTZTE|Vergangenheit von nutzen|nutzen
NYS|Mehrzahl von Ny, dem griechischen N|Ny
OCH|landschaftlich für ach
ÖDE|leer, langweilig. Auch einsame Gegend
ODER|nennt eine andere Möglichkeit
ÖDES|gebeugte Form von öde|öde
ÖFEN|Mehrzahl von Ofen|Ofen
OFF|im Film zu hören, aber nicht zu sehen. Gegenteil von ON
OGER|menschenfressender Riese im Märchen
OHREN|Mehrzahl von Ohr|Ohr
OKAY|einverstanden
ÖLET|alte Form von ölen: ihr ölet|ölen
OMA|Mutter von Mutter oder Vater
OMEGA|letzter griechischer Buchstabe
OMEN|Vorzeichen
OMI|Koseform von Oma
ONKEL|Bruder von Mutter oder Vater
OPAS|Mehrzahl von Opa|Opa
OPIUM|Rauschgift aus Schlafmohn
ORGAN|Körperteil mit eigener Aufgabe, etwa das Herz
OUT|nicht mehr in Mode. Beim Ball: im Aus
OXYD|Verbindung mit Sauerstoff, ältere Schreibweise von Oxid|Oxid
PAGER|kleiner Funkempfänger, der piepst
PENCE|Mehrzahl von Penny, britisches Kleingeld
PENNYS|Mehrzahl von Penny, britische Münze|Penny
PERFEKTE|gebeugte Form von perfekt|perfekt
PERFEKTES|gebeugte Form von perfekt|perfekt
PEST|Seuche, die im Mittelalter Millionen tötete
PETIT|Schriftgröße von acht Punkt
PETZE|Kind, das andere verrät
PETZET|alte Form von petzen: ihr petzet|petzen
PFERDES|Pferd im zweiten Fall: des Pferdes|Pferd
PIKE|langer Spieß. „Von der Pike auf“: von Grund auf
PIN|Anstecknadel, getroffener Kegel beim Bowling. Auch die Geheimnummer
PINK|kräftiges Rosa. Auch ein altes Segelschiff
PLANEN|sich vorher überlegen. Oder Mehrzahl von Plane
PLANS|Plan im zweiten Fall: des Plans|Plan
POLEN|Mehrzahl von Pole oder von Pol, dritter Fall. Das Land zählt nicht|Pole
PONY|kleines Pferd, auch Stirnfransen
PREMIER|kurz für Premierminister
PRESSE|Zeitungen. Oder Maschine, die drückt
PRIDE|Umzug für die Rechte queerer Menschen
PRIX|französisch für Preis, wie in „Grand Prix“
PRO|für, je
PURE|gebeugte Form von pur: rein, unvermischt|pur
PUSTE|umgangssprachlich für Atem
QUAK|macht der Frosch
QUAL|großer Schmerz
QUALEN|Mehrzahl von Qual|Qual
QUÄLST|du-Form von quälen|quälen
QUASI|gewissermaßen
QUEENS|Mehrzahl von Queen: englische Königin|Queen
QUER|von einer Seite zur anderen
QUERAB|Seemannssprache: im rechten Winkel zum Schiff
QUERE|quer liegende Richtung. „In die Quere kommen“: stören
QUOTE|Anteil an einer Menge
RAUF|umgangssprachlich für hinauf oder herauf
RÄUME|Mehrzahl von Raum. Oder ich-Form von räumen
RED|Befehlsform von reden|reden
REG|Befehlsform von regen: sich bewegen|regen
REGT|er-Form von regen: sich bewegen|regen
REH|scheues Tier im Wald
REINES|gebeugte Form von rein|rein
REIST|er-Form von reisen|reisen
REUE|Bedauern über die eigene Tat
REX|lateinisch für König, in der Schülersprache Schulleiter
RIESE|sehr großer Mensch, im Märchen noch viel größer
ROH|ungekocht, unbearbeitet, grob
ROHRE|Mehrzahl von Rohr|Rohr
RÖHRE|langer Hohlkörper. Oder ich-Form von röhren, wie der Hirsch
ROM|Mann aus dem Volk der Roma. Die Stadt zählt nicht
ROSE|duftende Blume mit Stacheln
ROSEN|Mehrzahl von Rose|Rose
ROSS|edles Pferd
ROTE|gebeugte Form von rot|rot
ROYAL|Mitglied einer königlichen Familie
RÜBE|dicke, essbare Wurzel
RUCK|plötzliche, kurze Bewegung
RUFE|Mehrzahl von Ruf. Oder ich-Form von rufen
RUH|Befehlsform von ruhen|ruhen
RUHE|Stille
RUHIG|still, gelassen
RUN|Ansturm: ein Run auf Karten
RUNDEN|Mehrzahl von Runde. Oder eine Zahl glätten
RUNE|germanisches Schriftzeichen
RUSS|schwarzes Pulver im Schornstein|Ruß
SÄGE|Werkzeug mit Zähnen
SÄGEN|Holz zerteilen
SAH|Vergangenheit von sehen|sehen
SÄHE|Möglichkeitsform von sehen: Er sähe gern mehr|sehen
SAHEN|Vergangenheit von sehen: wir sahen|sehen
SÄHEN|Möglichkeitsform von sehen: Sie sähen gern mehr|sehen
SALBE|Creme als Heilmittel
SALZ|weiße Würze aus Meer oder Bergwerk
SAM|steckt in „Uncle Sam“, Spitzname der USA|Uncle Sam
SAU|weibliches Schwein
SAUCE|flüssige Beilage, auch Soße
SAUGT|er-Form von saugen|saugen
SCAN|eingelesenes Bild, Abtastung
SCANS|Mehrzahl von Scan|Scan
SCHALEN|Mehrzahl von Schale|Schale
SCHEMA|Muster, vereinfachter Plan
SCHERZ|Spaß, Witz
SEAL|Fell bestimmter Robben, auch der Pelz daraus
SEE|großes Gewässer
SEEN|Mehrzahl von See|See
SEHNTE|Vergangenheit von sehnen: großes Verlangen haben|sehnen
SEI|Befehlsform von sein|sein
SEIFE|macht sauber und schäumt
SEIL|dicker Strick
SEILE|Mehrzahl von Seil|Seil
SEINS|gehört ihm. Oder das Sein im zweiten Fall|sein
SEKTE|kleine, abgespaltene Glaubensgemeinschaft
SEKUNDE|sechzigster Teil einer Minute
SELTENER|nicht so oft|selten
SENDET|er-Form von senden|senden
SENIOR|älterer Mensch
SENKT|er-Form von senken|senken
SERA|Mehrzahl von Serum, dem flüssigen Teil des Bluts
SET|zusammengehörige Teile, Platzdeckchen, Drehort
SEUCHE|ansteckende Krankheit, die sich rasch ausbreitet
SEX|körperliche Liebe
SIE|weibliches Fürwort
SIEH|Befehlsform von sehen|sehen
SIEHE|Verweis in Büchern: Schau dort nach|sehen
SIMS|schmaler Vorsprung an Wand oder Fenster
SIRENE|heult bei Alarm. In der Sage lockt sie Seeleute
SITZ|Platz zum Sitzen
SKI|langes Brett für den Schnee
SODA|Mineralwasser, auch ein Salz zum Waschen
SOFA|gepolsterte Sitzbank
SOGAR|mehr als erwartet
SOJA|eiweißreiche Bohne
SOLLT|ihr-Form von sollen|sollen
SONDE|Messgerät in Weltraum oder Körper
SONDERN|vielmehr: nicht rot, sondern blau
SONG|Lied
SOWIE|und auch, sobald
STAMMEN|herkommen
STÄRKER|Steigerung von stark|stark
STATUS|Zustand, gesellschaftliche Stellung
STEHEN|aufrecht auf den Füßen sein
STEINE|Mehrzahl von Stein|Stein
STEUERT|er-Form von steuern|steuern
STEVEN|Bauteil, das den Rumpf eines Schiffs vorn oder hinten abschließt
STICK|kurz für USB-Stick, auch eine kleine Salzstange
STIER|männliches Rind
STILL|ohne Geräusch
STIRB|Befehlsform von sterben|sterben
STIRN|Teil des Gesichts über den Augen
STOCK|dünner Holzstab, auch Etage
STORY|Geschichte
STRAHLT|er-Form von strahlen|strahlen
STRECK|Befehlsform von strecken|strecken
STUBE|altes Wort für Wohnzimmer
STUNT|gefährliches Kunststück im Film
STÜRMEN|im Sturm angreifen, heftig wehen
STUTE|weibliches Pferd
STYLE|Stil, Aufmachung
SUCHER|Guckloch am Fotoapparat
SÜD|Himmelsrichtung, in der mittags die Sonne steht
SÜHNE|Wiedergutmachung einer Schuld
SUITE|mehrere Zimmer im Hotel, auch eine Folge von Musikstücken
SUMMT|er-Form von summen|summen
SURRT|er-Form von surren|surren
SUSHI|japanische Häppchen aus Reis und Fisch
SÜSSE|süßer Geschmack. Oder gebeugte Form von süß|Süße
SWING|Jazz der 1930er-Jahre
SYRER|Mann aus Syrien
SZENE|Abschnitt im Theaterstück oder Film
TASCHE|zum Tragen und Verstauen
TAT|Handlung. Oder Vergangenheit von tun
TÄTE|Möglichkeitsform von tun: Das täte gut|tun
TAU|dickes Seil. Oder Tropfen am Morgen
TAUGEN|geeignet sein
TEE|Aufguss aus Blättern
TEX|Maß für die Feinheit von Garn: Gramm je 1000 Meter
TEXT|zusammenhängende Sätze
THING|Volks- und Gerichtsversammlung der Germanen
THRON|Sitz eines Königs
TICK|seltsame Angewohnheit
TIER|Lebewesen, etwa Hund oder Hai
TJA|Ausruf: Da kann man nichts machen
TOD|Ende des Lebens
TODE|Tod im dritten Fall: zu Tode|Tod
TOFU|weißer Quark aus Soja
TON|Klang. Oder Erde zum Töpfern
TÖNE|Mehrzahl von Ton. Oder ich-Form von tönen
TÖNEN|klingen, Haare leicht färben
TOREN|Mehrzahl von Tor, dem Dummkopf. Auch „vor den Toren“|Tor
TÖTEN|das Leben nehmen
TÖTEST|du-Form von töten|töten
TRAURIGE|gebeugte Form von traurig|traurig
TRINKST|du-Form von trinken|trinken
TRÜBE|nicht klar, grau
TRUCKS|Mehrzahl von Truck: Lastwagen|Truck
TUE|ich-Form von tun|tun
TUMB|einfältig, arglos
TUN|machen
TÜNCH|Befehlsform von tünchen: mit Kalkfarbe streichen|tünchen
TÜR|Eingang zum Öffnen und Schließen
TÜRMEN|umgangssprachlich für weglaufen. Oder aufstapeln
TURNER|treibt Sport an Reck und Barren
TÜTE|Beutel aus Papier oder Plastik
TYP|Art, Sorte, umgangssprachlich Mann
TYPE|Druckbuchstabe, auch ein komischer Kauz
TYPEN|Mehrzahl von Typ oder Type|Typ
ÜBEL|schlecht, schlimm
ÜBELN|gebeugte Form von übel|übel
ÜBEN|machst du gerade
ÜBERM|über dem
UHUS|Mehrzahl von Uhu, der größten Eule|Uhu
UMS|um das
UND|verbindet zwei Dinge
UNGEWISS|noch nicht sicher
UNGUT|unangenehm: ein ungutes Gefühl
UNHEIL|schlimmes Geschehen
UNHÖRBAR|zu leise für die Ohren
UNS|wir im dritten und vierten Fall|wir
URAN|radioaktives Schwermetall, Zeichen U
UZEN|necken, foppen
VASE|Gefäß für Blumen
VERA|steckt in „Aloe vera“, einer Heilpflanze|Aloe vera
VERBOT|Anweisung, etwas zu lassen
VERIRRT|vom Weg abgekommen|verirren
VERKEHR|Autos, Räder und Menschen unterwegs
VERÖDE|Befehlsform oder ich-Form von veröden: leer werden|veröden
VERSAU|Befehlsform von versauen: verderben|versauen
VERWÄHLT|falsche Nummer getippt|verwählen
VIELEM|gebeugte Form von viel|viel
VIELER|gebeugte Form von viel|viel
VIER|die Zahl 4
VIPER|Giftschlange
VISA|Mehrzahl von Visum, der Erlaubnis zur Einreise|Visum
VISIONÄR|sieht die Zukunft voraus
VOGEL|Tier mit Federn und Schnabel
VOLKES|Volk im zweiten Fall: des Volkes|Volk
VON|nennt Herkunft oder Urheber
VORGABEN|Mehrzahl von Vorgabe: Was man einhalten soll|Vorgabe
VORS|vor das
WACHEN|wach sein, aufpassen
WAG|Befehlsform von wagen|wagen
WAGE|ich-Form von wagen: sich trauen|wagen
WÄGE|ich-Form von wägen: genau prüfen|wägen
WÄHLT|er-Form von wählen|wählen
WAHN|krankhafte Einbildung
WALDES|Wald im zweiten Fall: des Waldes|Wald
WÄRE|Möglichkeitsform von sein: Das wäre schön|sein
WÄRET|Möglichkeitsform von sein: ihr wäret|sein
WAS|Fragewort nach einer Sache
WATT|Einheit der Leistung. Oder Meeresboden bei Ebbe
WATTS|Watt im zweiten Fall: des Watts|Watt
WAU|macht der Hund. Auch eine Pflanze zum Gelbfärben
WEGEN|nennt den Grund. Oder Mehrzahl von Weg, dritter Fall
WEHE|Drohung: Wehe dir! Auch Schmerz bei der Geburt
WEHR|Staumauer im Fluss. Auch Verteidigung und Feuerwehr
WEM|Fragewort im dritten Fall|wer
WEN|Fragewort im vierten Fall|wer
WENDET|er-Form von wenden|wenden
WENN|nennt eine Bedingung
WENNS|umgangssprachlich: wenn es|wenn
WERD|umgangssprachliche ich-Form von werden: ich werd|werden
WERFT|baut Schiffe. Oder ihr-Form von werfen
WES|veraltet für wessen
WIDME|ich-Form von widmen|widmen
WINTER|kälteste Jahreszeit
WIRFT|er-Form von werfen|werfen
WIRKEN|einen Effekt haben, scheinen
WIRKTE|Vergangenheit von wirken|wirken
WOK|runde chinesische Pfanne
WON|Währung in Südkorea und Nordkorea
WURF|Werfen, auch neugeborene Tiergeschwister
WUST|wildes Durcheinander
YANKEE|Spitzname für US-Amerikaner
YEN|Währung in Japan
YENS|Mehrzahl von Yen, der japanischen Währung|Yen
YETI|sagenhafter Schneemensch im Himalaja
YIN|weibliches Prinzip der chinesischen Philosophie, Gegenstück zu Yang
YOGA|indische Übungen für Körper und Geist
ZÄH|schwer zu kauen, ausdauernd
ZAR|früher Herrscher in Russland
ZEH|Glied am Fuß, auch die Zehe
ZEHN|die Zahl 10
ZELTEN|im Zelt übernachten
ZEN|japanische Richtung des Buddhismus
ZEUGS|abfällig für Zeug, Kram
ZIEHT|er-Form von ziehen|ziehen
ZOFE|Dienerin einer vornehmen Dame
ZOOM|holt ein Bild näher heran
ZORN|heftige Wut
ZUM|zu dem
ZWEIGE|Mehrzahl von Zweig|Zweig
`;

// Wort → [Bedeutung, Stichwort im Duden]
export const BEDEUTUNGEN = Object.fromEntries(ZEILEN.trim().split("\n").map(zeile => {
  const [wort, sinn, stichwort = wort] = zeile.split("|");
  return [wort, [sinn, stichwort]];
}));
