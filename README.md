# Wortotter

Wortlegespiel für zwei am selben Tisch, notfalls auch für eine Person: Das iPad ist das Brett, jedes Handy das eigene Bänkchen. Läuft als Webseite, ohne App Store und ohne eigenen Server.

## Spielen

1. Die Seite auf dem iPad öffnen. Es zeigt einen QR-Code.
2. Beide Handys scannen den Code und geben einen Namen ein. Alle drei Geräte brauchen dasselbe WLAN.
3. Auf dem iPad „Partie starten“ antippen.

**Als App auf dem iPhone:** Seite in Safari öffnen, „Teilen“, dann „Zum Home-Bildschirm“. Danach in der App selbst den Code scannen. Der Scan mit der Kamera-App landet immer in Safari, und Safari und App teilen sich keinen Speicher. Die App merkt sich das iPad und verbindet sich beim nächsten Öffnen von allein.

**Live-Kamera gesperrt?** „Code fotografieren“ nutzt die normale Kamera und braucht keine Freigabe. Für den Live-Scan: Einstellungen → Apps → Safari → Kamera auf „Fragen“, dann Wortotter ganz schließen und neu öffnen.

**iPad hinlegen:** Hochkant liegt der Punktezettel unter dem Brett, quer daneben. Es gibt einen Zettel für beide, er steht immer aufrecht. Wer sich quer gegenübersitzt, kann im Menü einschalten, dass sich das Brett zur Person am Zug dreht.

**Steine legen** geht auf zwei Arten, ohne umzuschalten:

- Stein auf dem Handy antippen, dann das Feld auf dem iPad.
- Startfeld auf dem iPad antippen (erneut: senkrecht, noch einmal: aus), dann die Steine auf dem Handy der Reihe nach.

**Ausprobieren:** Einen Stein auf dem Handy nach oben ziehen, dort bleibt er liegen, auch mit Lücken. Geht auch, während die andere Person dran ist. „Mischen“ mischt nur, was unten liegt.

**Anzweifeln:** Ein gelegtes Wort zählt sofort. Wer es nicht glaubt, tippt auf dem eigenen Handy „Zug anzweifeln“, bevor der erste eigene Stein liegt. Wer selbst legt, hat das Wort angenommen. Entschieden wird gemeinsam auf dem iPad. Gilt das Wort nicht, sind die Punkte weg und die gelegten Steine gehen zurück in den Beutel. Die nachgezogenen bleiben, es ist also wie ein Tausch. Gilt es doch, kostet das Anzweifeln 5 Punkte (im Menü abschaltbar).

**Zum Anfassen:** Die Steine liegen nie ganz gerade. Antippen rückt einen Stein zurecht, Darüberstreichen eine ganze Reihe. Der Beutel lässt sich schütteln. Kippt jemand das iPad oder stößt an den Tisch, verrutschen die Steine ein wenig, aber nie auf ein anderes Feld. iPad und iPhone fragen dafür einmal je App-Start um Erlaubnis: „Steine aufs Kippen reagieren lassen“ antippen, in der Lobby oder im Menü. Wer es ruhiger mag, nimmt im Menü den Haken bei „Steine liegen locker und verrutschen“ weg.

**Der Otter:** Er ist aus Filz und taucht nur auf, wenn gerade niemand nachdenkt. In der Lobby bringt jedes verbundene Handy einen mit, zu zweit halten sie sich im Wasser an der Pfote. Er schläft auf dem Handy, solange noch jemand fehlt, prüft angezweifelte Wörter mit der Lupe, sitzt im leeren Beutel und wird am Ende unter die höchste Punktzahl gekritzelt.

**Allein spielen:** Ist niemand da, reicht ein Handy. Es verbindet sich wie immer, dann auf dem iPad „Allein spielen“ antippen. Das Handy hält beide Bänkchen und dreht sich nach jedem Zug zur anderen Seite. Anzweifeln kostet dann nichts. Kommt doch noch jemand dazu, im Menü „Handy verbinden“ antippen: Das zweite Handy kann mitten in der Partie eine Seite übernehmen. „Partie beenden“ führt allein direkt zurück in die leere Lobby.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `regeln.js` | Steine, Brett, Platzierung, Wertung. Reine Funktionen |
| `partie.js` | Phasen, erlaubte Aktionen, Sicht je Handy, Spielstand als Datei. Reine Funktionen |
| `verbindung.js` | PeerJS, Wiederverbinden. Für einen anderen Dienst nur diese Datei ersetzen |
| `brett.js` | iPad: hält die Partie und ändert als Einziges den Spielstand |
| `buehne.js`, `beutel.js` | Bewegungen auf dem Brett, Stoffbeutel |
| `zettel.js`, `lage.js` | Punktezettel mit Bleistift, wie schief die Steine liegen |
| `physik.js` | Reibung, Rutschen und Anstoßen der Steine. Reine Rechnung, ruht, solange nichts rutscht |
| `neigung.js`, `ton.js` | Kippen und Stöße spüren, Geräusche abspielen. Für alle Geräte |
| `baenkchen.js`, `start.js` | Handy: Bänkchen, Startseite, QR-Scanner |
| `app.js`, `hilfen.js`, `index.html`, `stil.css` | Rollenwahl, Helfer, Oberfläche |
| `tests.js`, `tests.html` | Testfälle für Regeln, Ablauf und Punktezettel |
| `bilder/` | Holz, Papier und Leinen als kleine Kacheln, erzeugt mit `bilder/erzeugen.py` |
| `bilder/otter/` | Otter und Wasser aus Filz, mit einem Bildmodell erzeugt und freigestellt. Der gekritzelte Otter steht als Striche in `zettel.js` |
| `klaenge/` | Echte Aufnahmen von Holz, Stoff und Papier, geschnitten mit `klaenge/erzeugen.py` |

Es gibt keinen Build-Schritt. Lokal starten: `python3 -m http.server`, dann `http://localhost:8000` öffnen.

Tests: `tests.html` im Browser öffnen oder `node tests.js`.

## Veröffentlichen

GitHub: Settings → Pages → „Deploy from a branch“, Branch `main`, Ordner `/ (root)`.

## Fremde Bibliotheken

Liegen fest eingebunden in `lib/`: [PeerJS](https://peerjs.com) 1.5.5 (MIT), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4 (MIT), [jsQR](https://github.com/cozmo/jsQR) 1.4.0 (Apache 2.0). Die Geräusche stammen von [freesound.org](https://freesound.org), alle CC0, die Quellen stehen in `klaenge/erzeugen.py`. Die Handschrift ist [Caveat](https://github.com/googlefonts/caveat) (OFL).
