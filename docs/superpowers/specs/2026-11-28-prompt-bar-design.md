# Prompt-Leiste für herdr-app – Design

## Absicht

Mario schreibt einen eigenen Prompt in ein Agenten-Terminal (Claude Code usw.) und hängt darunter feste Anweisungsblöcke an, z. B. die „Enhance this prompt"-Anweisung. Bisher heißt das: aus einer Datei kopieren und einfügen. Die Prompt-Leiste ist eine Button-Leiste am unteren Rand des herdr-app-Fensters: Ein Klick hängt einen gespeicherten Block an die aktuelle Eingabe des fokussierten Agenten-Terminals an, **ohne ihn abzuschicken**.

## Ziele

- Ein Button pro gespeichertem Prompt, immer sichtbar am unteren Rand des herdr-app-Fensters.
- Ein Klick fügt den Prompt an der Cursorposition des fokussierten Terminals ein; nichts wird abgeschickt.
- Prompts sind einfache Dateien, ohne Code bearbeitbar; neue Dateien erscheinen ohne Neustart.
- Die Zwischenablage ist nach einem Klick unverändert.

## Nicht-Ziele

- Platzhalter (`{{TaskTitle}}` …) oder Ticket-Kontext.
- Prompts in der Oberfläche bearbeiten.
- Die Herdr-TUI (`herdr` / `config.toml`); nur herdr-app.
- Andere Plattformen als Windows.

## Anti-Ziele

- Ein Klick, der den Prompt abschickt (Enter oder ein Zeilenumbruch, der als Enter gilt).
- Text, der in einem anderen Terminal landet als dem, in dem Mario gerade tippt.

## Betrachtete Ansätze

1. **herdr-app-Mod mit Button-Leiste unten** – gewählt. Buttons direkt unter dem Terminal, kein zweites Fenster, keine Abhängigkeit von der Ticket-Handler-App.
2. **Nur Einträge in der Befehlspalette** (`"palette"` in `mod.json`) – weniger Code, aber Palette öffnen und tippen statt klicken.
3. **Prompt-Leiste in der Ticket-Handler-App** über `src/server/herdr.ts` – braucht deren Fenster neben Herdr; durch 1 überholt.

## Design

### Ablageort

- Repo: `C:\Users\MarioAdrian\Documents\GitHub\herdr-prompt-bar`.
- herdr-app lädt Mods aus `~/.config/herdr-app/mods/<name>/`. Das Repo wird dort als `prompt-bar` per Verzeichnis-Junction eingebunden:
  `mklink /J "%USERPROFILE%\.config\herdr-app\mods\prompt-bar" "C:\Users\MarioAdrian\Documents\GitHub\herdr-prompt-bar"`
  (Entscheidung des Umsetzers: Folgt herdr-app keiner Junction, auf Symlink ausweichen oder einen Kopierschritt dokumentieren.)

### Dateien

```
herdr-prompt-bar/
  mod.json        { "place": "bottom", "size": 36 }
  main.js         die Ansicht der Leiste
  prompts/*.md    eine Datei pro Button
  README.md       Installation (Junction) + Prompts hinzufügen
```

- Button-Beschriftung = Dateiname ohne `.md`; Buttons alphabetisch sortiert.
- `prompts/` wird mit `watchFolder` beobachtet; hinzugefügte, gelöschte oder umbenannte Dateien aktualisieren die Leiste sofort. Die Beobachtung in `View.close` beenden.
- Prompts werden im Repo mitversioniert (entschieden).

### Verhalten beim Klick

1. Ziel = `focused().terminal`. Ist es null, passiert nichts.
2. Aktuellen Text der Zwischenablage sichern (`exec` PowerShell `Get-Clipboard -Raw`).
3. Prompt in die Zwischenablage legen (`exec` PowerShell `Set-Clipboard`), mit einer Leerzeile davor, damit der Block unter dem eigenen Text steht (mein Vorschlag, leicht änderbar).
4. `run("terminal.paste", { terminal })` – ein Einfügen, daher schicken Zeilenumbrüche nichts ab.
5. Gesicherten Text der Zwischenablage zurückschreiben.

Grund für den Umweg über die Zwischenablage: Weder die Mod-API noch `hc` kann „Text einfügen ohne Enter" (`hc send` drückt immer Enter); `terminal.paste` ist der einzige Weg, der nicht abschickt. Wiederhergestellt wird nur Text; ein Bild in der Zwischenablage geht verloren (`shortcut:`-Kommentar im Code, für v1 akzeptabel).

### Aussehen

Nur Theme-Farben (laut `AGENTS.md`). Kompakte Buttons in einer Reihe; Verhalten bei Überlauf entscheidet der Umsetzer (horizontal scrollen oder umbrechen).

## Zuerst zu prüfende Risiken (Spike)

- Ein Klick auf einen Button in einem nicht fokussierbaren Mod unten muss `focused()` auf dem Terminal lassen, in dem Mario getippt hat.
- `terminal.paste` muss in die Eingabe von Claude Code einfügen, ohne abzuschicken, auch bei mehrzeiligem Text.
- herdr-app lädt einen Mod über eine Junction.

## Prüfung

- `herdr-app check <Mod-Ordner>` läuft durch; `herdr-app status` zeigt keine Mod-Fehler; `herdr-app shot` sieht richtig aus.
- Von Hand: Text in Claude Code tippen, Button klicken → Block erscheint darunter, nichts wird abgeschickt, die Zwischenablage enthält wieder den vorherigen Text.

## Dem Umsetzer überlassen

- Details zum Button-Stil, Überlauf, Fehleranzeige (z. B. wenn PowerShell fehlschlägt).
- Seiteneffekte in `init()` mit `checking()` absichern.
- Code und Kommentare auf Englisch.
