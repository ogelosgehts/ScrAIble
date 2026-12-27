# Querwort

Kreuzwort-Legespiel für zwei Personen am selben Tisch: Das iPad ist das Spielbrett, jedes Smartphone das private Ablagebänkchen. Läuft als Webseite, ohne App Store und ohne eigenen Server.

## Spielen

1. Die Seite auf dem iPad öffnen. Es zeigt einen QR-Code.
2. Beide Smartphones scannen den Code und geben einen Namen ein. Alle drei Geräte brauchen dasselbe WLAN.
3. Auf dem iPad „Partie starten“ antippen.

**Als App auf dem iPhone:** Seite in Safari öffnen, „Teilen“, dann „Zum Home-Bildschirm“. Danach in der App selbst „QR-Code scannen“ antippen. Der Scan mit der Kamera-App landet immer in Safari, und Safari und App teilen sich keinen Speicher. Die App merkt sich das iPad und verbindet sich beim nächsten Öffnen von allein.

**Steine legen** geht auf zwei Arten, ohne umzuschalten:

- Stein auf dem Smartphone antippen, dann das Feld auf dem iPad.
- Startfeld auf dem iPad antippen (erneut: senkrecht, noch einmal: aus), dann die Steine auf dem Smartphone der Reihe nach.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `regeln.js` | Steine, Brett, Platzierung, Wertung. Reine Funktionen |
| `partie.js` | Phasen, erlaubte Aktionen, Sicht je Smartphone, Spielstand als Datei. Reine Funktionen |
| `verbindung.js` | PeerJS, Wiederverbinden. Für einen anderen Dienst nur diese Datei ersetzen |
| `brett.js` | iPad: hält die Partie und ändert als Einziges den Spielstand |
| `baenkchen.js`, `start.js` | Smartphone: Bänkchen, Startseite, QR-Scanner |
| `app.js`, `hilfen.js`, `index.html`, `stil.css` | Rollenwahl, Helfer, Oberfläche |
| `tests.js`, `tests.html` | Testfälle für Regeln und Ablauf |

Es gibt keinen Build-Schritt. Lokal starten: `python3 -m http.server`, dann `http://localhost:8000` öffnen.

Tests: `tests.html` im Browser öffnen oder `node tests.js`.

## Veröffentlichen

GitHub: Settings → Pages → „Deploy from a branch“, Branch wählen, Ordner `/ (root)`.

## Fremde Bibliotheken

Liegen fest eingebunden in `lib/`: [PeerJS](https://peerjs.com) 1.5.5 (MIT), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4 (MIT), [jsQR](https://github.com/cozmo/jsQR) 1.4.0 (Apache 2.0).
