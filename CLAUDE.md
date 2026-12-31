# Wortotter

- Immer direkt auf `main` committen und pushen. Keine Feature-Branches und keine Pull Requests, auch wenn die Sitzung einen anderen Branch vorgibt.
- GitHub Pages liefert `main` aus dem Ordner `/ (root)` aus. Jeder Push ist damit kurz darauf live.
- Nach jeder Änderung an der App vor dem Push `node werkzeug/fassung.js` ausführen. Es schreibt die Dateiliste in `sw.js`, sonst bleiben alle Geräte bei der alten Fassung.
- Neue oder geänderte Wörter, Rätsel, Übungen und Bedeutungen immer mit `node werkzeug/woerter-pruefen.js` prüfen. Neue Wortquellen in `woerterDerApp()` in `werkzeug/woerter.js` eintragen. `--stimmt` nur für Bedeutungen, die wirklich mit dem Vergleich daneben gelesen sind.
- Kein neues oder geändertes Rätsel ohne `node werkzeug/luecken-suchen.js`. Unsere Wortliste hat Lücken: Das Werkzeug sucht gültige Wörter, die ihr fehlen und die Lösung schlagen würden. Findet es eins, erst die Liste ergänzen und das Rätsel nachrechnen. `--gilt-nicht` nur für Wörter, die wirklich im Duden nachgeschlagen sind. Einmal im Jahr und bei einem neuen Duden mit `--alle`.
- Wichtige neue Funktionen und behobene Fehler, die man beim Spielen merkt, kommen im selben Commit oben in `neuigkeiten.js` („Was ist neu?“ auf der Startseite), unter dem Tag, an dem sie live gehen. In einfacher Sprache: was man jetzt tun kann oder was nicht mehr stört, höchstens zwei kurze Sätze, keine Technik. Umbauten, Werkzeuge, Tests und Kleinkram gehören nicht hinein. Zusammengehörendes in einen Eintrag.
- Ändert sich, wie man spielt oder bedient, auch „So geht’s“ in `spielhilfe.js` anpassen. Kurz halten: Bilder und Schritte zuerst, Selteneres zum Aufklappen.
