# Prompt-Leiste für herdr-app – Design

## Absicht

Mario schreibt einen eigenen Prompt in ein Agenten-Terminal (Claude Code usw.) und hängt darunter feste Anweisungsblöcke an, z. B. die „Enhance this prompt"-Anweisung. Bisher heißt das: aus einer Datei kopieren und einfügen. Die Prompt-Leiste ist eine Button-Leiste am unteren Rand des herdr-app-Fensters: Ein Klick hängt einen gespeicherten Block an die aktuelle Eingabe des fokussierten Agenten-Terminals an, **ohne ihn abzuschicken**.

## Ziele

- Ein Button pro gespeichertem Prompt, immer sichtbar am unteren Rand des herdr-app-Fensters.
- Ein Klick fügt den Prompt an der Cursorposition des fokussierten Terminals ein; nichts wird abgeschickt.
- Prompts liegen in einer Markdown-Datei, ohne Code bearbeitbar; Änderungen erscheinen ohne Neustart.
- Die Zwischenablage ist nach einem Klick unverändert.
- Plattformübergreifend (Windows, macOS, Linux) und ohne Abhängigkeiten: nur die Mod-API von herdr-app, keine externen Programme (kein PowerShell, kein Node).

## Nicht-Ziele

- Platzhalter (`{{TaskTitle}}` …) oder Ticket-Kontext.
- Prompts in der Oberfläche bearbeiten.
- Die Herdr-TUI (`herdr` / `config.toml`); nur herdr-app.

## Anti-Ziele

- Ein Klick auf einen Prompt ohne `{run}`, der den Prompt abschickt oder ausführt (Enter oder ein Zeilenumbruch, der als Enter gilt).
- Text, der in einem anderen Terminal landet als dem, in dem Mario gerade tippt.

## Betrachtete Ansätze

1. **herdr-app-Mod mit Button-Leiste unten** – gewählt. Buttons direkt unter dem Terminal, kein zweites Fenster, keine Abhängigkeit von der Ticket-Handler-App.
2. **Nur Einträge in der Befehlspalette** (`"palette"` in `mod.json`) – weniger Code, aber Palette öffnen und tippen statt klicken.
3. **Prompt-Leiste in der Ticket-Handler-App** über `src/server/herdr.ts` – braucht deren Fenster neben Herdr; durch 1 überholt.

## Design

### Ablageort

- Repo: `C:\Users\MarioAdrian\Documents\GitHub\herdr-prompt-bar`.
- herdr-app lädt Mods aus `~/.config/herdr-app/mods/<name>/`. Installation = Kopie von `mod.json`, `main.js`, `prompts.js`, `prompts.md` nach `mods/prompt-bar/`, wie bei allen herdr-app-Mods. Links (Junction/Symlink) lädt herdr-app zwar, bemerkt dort aber keine Änderungen (im Spike festgestellt).
- Prompts werden im Repo bearbeitet und mitkopiert; Änderungen direkt in der Kopie gehen beim nächsten Kopieren verloren.

### Dateien

```
herdr-prompt-bar/
  mod.json        { "place": "bottom", "size": 36 }
  main.js         die Ansicht der Leiste
  prompts.js      reine Logik (Parser, Textaufbau), ohne Herdr-Import
  prompts.md      alle Prompts
  README.md       Installation + Prompts hinzufügen
```

### Format von `prompts.md`

- Jede Überschrift `# <Name>` beginnt einen Prompt; `<Name>` ist die Button-Beschriftung.
- Der Text bis zur nächsten `# `-Überschrift (bzw. Dateiende; `##` und tiefer bleiben Prompt-Text) ist der Prompt, ohne führende/abschließende Leerzeilen.
- Text vor der ersten `# `-Überschrift wird ignoriert (Platz für Hinweise).
- Reihenfolge der Buttons = Reihenfolge in der Datei.
- Gelesen mit `readTextFile`; Änderungen über `watchFolder` auf den Mod-Ordner, danach neu lesen. Die Beobachtung in `View.close` beenden.
- Prompts werden im Repo mitversioniert (entschieden).

### Verhalten beim Klick

1. Ziel = `focused().terminal`, und nur wenn es ein Agent ist (`agents()` enthält es; Agenten melden einen Status, Shells nicht). Sonst passiert nichts: Shells ohne Bracketed Paste würden jede eingefügte Zeile ausführen (im Test mit pwsh passiert). Läuft schon ein Einfügen, wird der Klick ignoriert.
2. Aktuellen Text der Zwischenablage sichern: `cx.read_from_clipboard()` (GPUI, plattformübergreifend).
3. Prompt in die Zwischenablage legen: `cx.write_to_clipboard("\n\n" + prompt)` – die Leerzeile davor setzt den Block unter den eigenen Text (mein Vorschlag, leicht änderbar).
4. `run("terminal.paste")` – fügt ins fokussierte Terminal ein; ein Einfügen schickt bei Zeilenumbrüchen nichts ab.
5. Kurz warten, dann den gesicherten Text zurückschreiben.

Grund für den Umweg über die Zwischenablage: Weder die Mod-API noch `hc` kann „Text einfügen ohne Enter" (`hc send` drückt immer Enter); `terminal.paste` ist der einzige Weg, der nicht abschickt. Wiederhergestellt wird nur Text; lag ein Bild oder nichts in der Zwischenablage, bleibt der Prompt darin (`shortcut:`-Kommentar im Code, für v1 akzeptabel).

### Modus pro Prompt: `{run}` (Ergänzung 2026-11-28)

Absicht: Manche Einträge sind Shell-Skripte oder Prompts, die sofort losgehen sollen.

- Endet eine Überschrift auf ` {run}` (z. B. `# Branch aufräumen {run}`), ist der Prompt ein Ausführ-Prompt; die Beschriftung ist die Überschrift ohne ` {run}`. Andere `{…}` bleiben Teil der Beschriftung.
- Klick auf einen Ausführ-Prompt: Ziel = `focused().terminal` (Agent **oder** Shell); null → nichts. Text ohne vorangestellte Leerzeile mit `hc(["send", terminal, text])` senden: einfügen + Enter, über die eingebaute Mod-API, keine Abhängigkeit. In einer Shell läuft das Skript (mehrzeilig Zeile für Zeile), in einem Agenten wird der Prompt abgeschickt. Ausgabe im fokussierten Terminal (entschieden).
- Die Zwischenablage bleibt unberührt.
- `hc send` wartet, solange im Ziel-Terminal ein unfertiger Entwurf steht (`draft_wait`, Standard 60 s), und sendet danach. Das ist Herdr-Verhalten und wird hingenommen.
- Schlägt `hc send` fehl (Exit-Code ≠ 0), zeigt `notify` die Fehlermeldung.
- Ausführ-Buttons tragen ein `▶ ` vor der Beschriftung, damit klar ist, dass ein Klick etwas ausführt (mein Vorschlag).
- Prompts ohne Markierung verhalten sich wie bisher (nur Agenten, einfügen ohne Abschicken). Ein Modus „in die Shell einfügen ohne Ausführen" entfällt: Shells können mehrzeiligen Text nicht zuverlässig annehmen, ohne ihn auszuführen.

### Aussehen

Nur Theme-Farben (laut `AGENTS.md`). Kompakte Buttons in einer Reihe; Verhalten bei Überlauf entscheidet der Umsetzer (horizontal scrollen oder umbrechen).

## Zuerst zu prüfende Risiken (Spike)

- Ein Klick auf einen Button in einem nicht fokussierbaren Mod unten muss `focused()` auf dem Terminal lassen, in dem Mario getippt hat.
- `terminal.paste` muss in die Eingabe von Claude Code einfügen, ohne abzuschicken, auch bei mehrzeiligem Text.
- `cx.write_to_clipboard` ist im Klick-Handler verfügbar und `terminal.paste` sieht den neuen Inhalt.

## Prüfung

- `herdr-app check <Mod-Ordner>` läuft durch; `herdr-app status` zeigt keine Mod-Fehler; `herdr-app shot` sieht richtig aus.
- Von Hand: Text in Claude Code tippen, Button klicken → Block erscheint darunter, nichts wird abgeschickt, die Zwischenablage enthält wieder den vorherigen Text.

## Dem Umsetzer überlassen

- Details zum Button-Stil, Überlauf, Fehleranzeige.
- Seiteneffekte in `init()` mit `checking()` absichern.
