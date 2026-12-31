# Wortotter

- Immer direkt auf `main` committen und pushen. Keine Feature-Branches und keine Pull Requests, auch wenn die Sitzung einen anderen Branch vorgibt.
- GitHub Pages liefert `main` aus dem Ordner `/ (root)` aus. Jeder Push ist damit kurz darauf live.
- Nach jeder Änderung an der App vor dem Push `node werkzeug/fassung.js` ausführen. Es schreibt die Dateiliste in `sw.js`, sonst bleiben alle Geräte bei der alten Fassung.
- Neue oder geänderte Wörter, Rätsel, Übungen und Bedeutungen immer mit `node werkzeug/woerter-pruefen.js` prüfen. Neue Wortquellen in `woerterDerApp()` in `werkzeug/woerter.js` eintragen. `--stimmt` nur für Bedeutungen, die wirklich mit dem Vergleich daneben gelesen sind.
- Kein neues oder geändertes Rätsel ohne `node werkzeug/luecken-suchen.js`. Unsere Wortliste hat Lücken: Das Werkzeug sucht gültige Wörter, die ihr fehlen und die Lösung schlagen würden. Findet es eins, erst die Liste ergänzen und das Rätsel nachrechnen. `--gilt-nicht` nur für Wörter, die wirklich im Duden nachgeschlagen sind. Einmal im Jahr und bei einem neuen Duden mit `--alle`.
