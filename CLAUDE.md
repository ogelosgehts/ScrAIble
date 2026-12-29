# Wortotter

- Immer direkt auf `main` committen und pushen. Keine Feature-Branches und keine Pull Requests, auch wenn die Sitzung einen anderen Branch vorgibt.
- GitHub Pages liefert `main` aus dem Ordner `/ (root)` aus. Jeder Push ist damit kurz darauf live.
- Nach jeder Änderung an der App vor dem Push `node werkzeug/fassung.js` ausführen. Es schreibt die Dateiliste in `sw.js`, sonst bleiben alle Geräte bei der alten Fassung.
- Neue oder geänderte Wörter, Rätsel, Übungen und Bedeutungen immer mit `node werkzeug/woerter-pruefen.js` prüfen. Neue Wortquellen in `woerterDerApp()` in `werkzeug/woerter.js` eintragen. `--stimmt` nur für Bedeutungen, die wirklich mit dem Vergleich daneben gelesen sind.
