# herdr-prompt-bar

Ein Mod für herdr-app: eine Button-Leiste am unteren Fensterrand, deren Buttons gespeicherte Prompts in das fokussierte Terminal einfügen, ohne sie abzuschicken.

## Installation

Die Mod-Dateien nach `~/.config/herdr-app/mods/prompt-bar/` kopieren (wie alle herdr-app-Mods; Links lädt Herdr nicht nach). Am einfachsten mit `bun run update-mod`, oder von Hand:

- Windows (PowerShell): `New-Item -ItemType Directory -Force "$HOME\.config\herdr-app\mods\prompt-bar"; Copy-Item mod.json, main.js, prompts.js, prompts.md "$HOME\.config\herdr-app\mods\prompt-bar\"`
- macOS/Linux: `mkdir -p ~/.config/herdr-app/mods/prompt-bar && cp mod.json main.js prompts.js prompts.md ~/.config/herdr-app/mods/prompt-bar/`

Danach prüfen: `herdr-app check ~/.config/herdr-app/mods/prompt-bar`. Nach jeder Änderung im Repo erneut kopieren; Herdr lädt den Mod dann selbst neu.

## Prompts

Alle Prompts stehen in `prompts.md`:

- Jede Überschrift `# Name` beginnt einen Prompt; `Name` ist die Button-Beschriftung.
- Der Text bis zur nächsten `# `-Überschrift ist der Prompt (`##`/`###` darin sind erlaubt).
- Text vor der ersten Überschrift wird ignoriert.
- Endet die Überschrift auf ` {run}` (z. B. `# Branch aufräumen {run}`), wird der Prompt ausgeführt statt eingefügt; der Button zeigt `▶` davor.
- Reihenfolge der Buttons = Reihenfolge in der Datei. Änderungen im Repo machen und wieder kopieren; die Leiste aktualisiert sich ohne Neustart. Direkte Änderungen in der Kopie gehen beim nächsten Kopieren verloren.

## Verhalten

- **Normaler Prompt:** Nur wenn ein Agent fokussiert ist. Ein Klick legt den Prompt mit einer Leerzeile davor in die Zwischenablage, fügt ihn per `terminal.paste` ein (ohne Abschicken) und stellt danach den vorherigen Inhalt der Zwischenablage wieder her. Nur Text wird wiederhergestellt; lag ein Bild oder nichts darin, bleibt der Prompt in der Zwischenablage. In normalen Shells passiert nichts, weil sie jede eingefügte Zeile ausführen würden.
- **`{run}`-Prompt:** Schickt den Text mit Enter an das fokussierte Terminal (`hc send`): in einer Shell läuft das Skript, in einem Agenten wird der Prompt abgeschickt. Steht dort noch ein unfertiger Entwurf, wartet Herdr bis zu 60 s. Fehler erscheinen als Benachrichtigung.

## Entwicklung

`bun test` testet `prompts.js` (Parser, Einfügen, Ausführen).
