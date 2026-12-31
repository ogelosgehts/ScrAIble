# Nachlese: Entwurf, Bilder und Rechenvorlage

Nach der Partie blättert ein Otter durch die Züge und malt mit Buntstift aufs Karopapier, was auch gegangen wäre. Was er zeigt und warum, steht in den Tickets. Hier liegt der Entwurf dazu. Die App lädt nichts aus diesem Ordner, `werkzeug/fassung.js` lässt ihn aus.

## Ansehen

`python3 -m http.server` im Hauptordner, dann `http://localhost:8000/entwuerfe/nachlese/`. Der Entwurf nutzt `stil.css`, `zettel.js`, `hilfen.js` und die Bilder der App, die Partie darin ist erfunden.

Direkt anspringen: `#ende`, `#kurve`, `#zug-7` (Zugnummer ab 0), `#zug-7-muschel` (gleich mit einem Stift: `rot`, `blau`, `gruen`, `muschel`), `#ernte`.

## Dateien

| Datei | Inhalt | Beim Einbau |
|---|---|---|
| `rechnen.js`, `lieblinge.js` | Andere Züge suchen, sechs Stellen auswählen, Wörter, die dem Otter gefallen | eingebaut: `rechnen.js` und `daten/lieblinge.js` im Hauptordner |
| `buchstaben.js` | Handschrift A bis Z, Ä, Ö, Ü als Striche, passend zu den Ziffern in `zettel.js` | eingebaut: `buchstaben.js` im Hauptordner |
| `nachlese.js`, `nachlese.css` | Oberfläche: Ende, Kurve, ein Zug, Schluss | eingebaut: `nachlese.js`, `nachlesekurve.js`, `nachlesezug.js`, `nachleseschluss.js`, `ecke.js`, `nachlese.css` im Hauptordner. Die Sätze stehen in `otterbot.js` |
| `beispiel.js` | erfundene Partie, 36 Züge, fertig gerechnet | bleibt hier, `tests.js` prüft damit die Rechnung |
| `bilder.py`, `vorlage.webp` | erzeugt die Bilder und stellt sie frei. Eine neue Haltung ist eine Zeile | bleibt hier |
| `ansichten/` | Bildschirmfotos für die Tickets | bleibt hier |

## Bilder

Alle freigestellt, zusammen knapp 500 KB. Sie liegen jetzt bei den Bildern der App, der Entwurf holt sie von dort. `bilder.py` schreibt sie gleich dorthin.

| Bild | Wofür | Ort |
|---|---|---|
| `stift` | Der Otter lugt am Ende hinter dem Punktezettel hervor und begrüßt über der Kurve | `bilder/otter/` |
| `gruebelt` | Der eigene Zug, bevor ein Stift angetippt ist | `bilder/otter/` |
| `zeigt` | Rot und Blau. Die Pfote zeigt nach rechts, also links vom Text aufstellen | `bilder/otter/` |
| `kopfstand` | Grün: dasselbe Wort, anderer Platz | `bilder/otter/` |
| `muschel` | Otters Fundstück und Schluss | `bilder/otter/` |
| `staunt` | Ein eigener Zug, den der Otter nicht teurer kennt | `bilder/otter/` |
| `heft` | Lesebrille und Heft: für das Warten beim Rechnen und zum Nachschlagen. Im Entwurf nicht zu sehen | `bilder/otter/` |
| `stift-grau`, `stift-rot`, `stift-blau`, `stift-gruen` | Liegen am Blattrand vor den Zeilen und schreiben aufs Brett. Die Spitze zeigt nach rechts | `bilder/nachlese/` |
| `muschel-klein` | Statt eines Stifts vor Otters Fundstück | `bilder/nachlese/` |
| `schraffur` | Prämienfelder und Fläche unter der Kurve. Nahtlose Maske, die Farbe kommt aus CSS | `bilder/nachlese/` |
| `pfote` | Fortschritt: ein nasser Abdruck je Station. Maske, die Farbe kommt aus CSS | `bilder/nachlese/` |
| `klebeband` | Hält die Merkzettel | `bilder/nachlese/` |
| `spaene` | Spitzerreste auf der letzten Seite | `bilder/nachlese/` |
