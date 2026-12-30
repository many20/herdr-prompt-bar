# herdr-prompt-bar

Ein Mod für herdr-app: eine Button-Leiste unter dem Chatbereich, deren Buttons gespeicherte Prompts einfügen oder ausdrücklich mit Enter senden. Im Estro-Layout liegt sie über der Statusleiste mit Space und Branch.

## Installation

Herdr Desktop einmal starten und Bun installieren. Dann aus dem Repo-Root ausführen:

```sh
bun run update-mod
```

Das Skript kopiert die Laufzeitdateien ohne vorherige Katalogprüfung und überschreibt vorhandene Dateien. Unbekannte Argumente werden abgewiesen; einen `--check`-Modus gibt es nicht. Prüfe den Katalog vor der Übertragung mit den Entwicklungsprüfungen.

Danach mit `herdr-app check <herdr-home>/mods/prompt-bar` und `herdr-app status` prüfen. Das Layout muss den Mod einbinden; unser [Estro-Layout](layouts/estro.json) enthält den Block bereits. Die vollständige Installation einschließlich der Better-Mods und manueller Übertragung in ein abweichendes `HERDR_APP_HOME` steht in [MODS.md](MODS.md). Das Kopierskript verwendet derzeit den Standardpfad.

Die Leiste benötigt 72 logische Pixel (zwei Zeilen à 36). Beide Repo-Layouts enthalten diese Höhe. `bun run update-mod` kopiert keine Layouts: Ein installiertes Layout mit 36 Pixeln muss gesondert angepasst oder durch eine sichere Kopie des aktualisierten Layouts ersetzt werden. Estro zeigt die Leiste über der Statusleiste; das ältere Layout behält seine Einbettung auf Wurzelebene.

### Better-Mods installieren

```sh
pnpm run install-better-mods
```

Installiert die sieben Better-Mods, die das Estro-Layout voraussetzt, in der in [MODS.md](MODS.md) festgelegten Version. Benötigt Git und Internetzugang; `HERDR_APP_HOME` wird berücksichtigt. Vorhandene Einstellungen (`settings` in `mod.json`) bleiben erhalten, geänderte Mods werden vorher unter `<herdr-home>/backups/mods-<ID>` gesichert, unveränderte übersprungen. Liegt unter einem der Namen ein fremder Mod, bricht das Skript vor jeder Änderung ab. Prompt Bar und Layout überträgt anschließend `pnpm run update`; das Layout aktiviert `herdr-app do layout.switch --name estro`.

### Layout separat aktualisieren

```sh
pnpm run update-layout
```

Überträgt `layouts/estro.json` nach `~/.config/herdr-app/layouts/estro.json`. `HERDR_APP_HOME` wird berücksichtigt. Das vollständige Estro-Layout wird ersetzt, einschließlich lokaler Anpassungen; die bisherige Datei wird vorher unverändert unter `estro.json.backup-<ID>` gesichert. Identische Dateien werden übersprungen. Ungültiges Quell-JSON wird vor Änderungen abgewiesen; die neue Datei wird über eine temporäre Datei ausgetauscht.

Ein aktives Estro-Layout lädt die Änderung automatisch. Ist ein anderes Layout aktiv, wechsle anschließend mit `herdr-app do layout.switch --name estro`. Das Kommando wechselt das Layout nicht selbst und verändert keine Mods. `pnpm run update-mod` aktualisiert weiterhin ausschließlich die Mod-Dateien.

## Prompts

Alle Typbeschreibungen, Gruppen und Texte stehen gemeinsam in [mods/prompt-bar/prompt-data.js](mods/prompt-bar/prompt-data.js). Die JSDoc-Typen stehen bereits am Dateianfang; bearbeitet wird das exportierte Objekt:

```js
/** @type {PromptCatalog} */
const catalog = {
  groups: [
    {
      id: "general",
      label: "Allgemein",
      prompts: [
        {
          id: "brainstorming",
          label: "Brainstorming",
          action: "paste",
          text: `Starte ein Brainstorming.

Ändere noch nichts.`,
        },
      ],
    },
  ],
};

export default catalog;
```

- Alle Felder sind erforderlich; unbekannte Felder werden abgewiesen. `action` ist ausschließlich `paste` oder `run`.
- IDs bestehen aus Kleinbuchstaben, Ziffern und einzelnen trennenden Bindestrichen, beginnend mit einem Buchstaben. Gruppen-IDs sind unter Gruppen eindeutig; Prompt-IDs über alle Gruppen hinweg. Beim Umbenennen oder Verschieben eines Prompts bleibt seine ID bestehen.
- Unten stehen die Kategorien in Dateireihenfolge mit ihrer Prompt-Anzahl; darüber die Prompts der aktiven Kategorie. Beide Zeilen scrollen unabhängig horizontal. Neue Kategorien werden allein in `prompt-data.js` ergänzt.
- Labels und Texte müssen mindestens ein Zeichen außer Leerraum enthalten. Leere Gruppen und `groups: []` sind erlaubt. Eine leere aktive Kategorie zeigt `No prompts in this category`; ohne Prompts im gesamten Katalog erscheint `No prompts configured`. Vorhandene Kategorien bleiben sichtbar.
- Text wird nicht getrimmt oder automatisch ausgerückt; nur CRLF wird auf LF vereinheitlicht. Einrückung innerhalb eines Template-Literals gehört zum Prompt. Auch `# `-Überschriften sind normaler Text.

Backticks, wörtliche Backslashes und die Zeichenfolge `${` müssen in einem Template-Literal maskiert werden:

```js
text: `Führe \`bun test\` aus.
Pfad: C:\\repo\\projekt
Wörtlicher Platzhalter: \${name}`
```

Das Ergebnis enthält einfache Backticks, `C:\repo\projekt` und den unveränderten Platzhalter `${name}`. Die Konfiguration ist vertrauenswürdiger JavaScript-Code: keine Programme, Datei-/Netzwerkzugriffe, dynamischen Werte oder Template-Interpolation darin ausführen.

Änderungen im Repo mit `bun run update-mod` übertragen. Das Skript kopiert den Mod-Ordner ohne vorherige Katalogprüfung und überschreibt vorhandene Dateien. Herdr lädt das Modul ohne App-Neustart nach. Bei ungültigen direkt installierten Änderungen bleibt die letzte gültige Leiste erhalten; die Fehlermeldung steht in Herdrs Mod-Anzeige und `herdr-app status`. Gibt es noch keine gültige Version, wird der Mod als fehlerhaft gemeldet. Direkte Änderungen an der installierten Kopie werden beim nächsten Übertragen ersetzt.

Die frühere `prompts.md` wurde verlustfrei migriert und wird nicht mehr gelesen. Eine noch vorhandene installierte Markdown-Datei ist keine aktive Datenquelle; es gibt keinen Markdown-Fallback. `{run}` im Label hat keine technische Bedeutung mehr.

## Verhalten

- Beim Start ist die erste nicht leere Kategorie aktiv, sonst die erste vorhandene. Die Auswahl bleibt nach Prompt-Klicks erhalten und gilt für die Lebensdauer der View. Kategorie-Klicks verändern keinen Terminalentwurf und senden nichts. Der aktive Tab verwendet neutrale Theme-Farben.

- **`action: "paste"`:** Nur wenn ein Agent fokussiert ist, erkannt an seiner Statusmeldung oder am laufenden Programm (`program.key` aus Herdrs Agentenliste `knownAgents()`). Ein Klick legt den Prompt mit einer Leerzeile davor in die Zwischenablage, fügt ihn per `terminal.paste` ein (ohne Abschicken) und stellt danach den vorherigen Inhalt der Zwischenablage wieder her. Nur Text wird wiederhergestellt; lag ein Bild oder nichts darin, bleibt der Prompt in der Zwischenablage. In normalen Shells passiert nichts.
- **`action: "run"`:** Der Button zeigt `▶` und schickt den Text mit Enter an das fokussierte Terminal (`hc send`). In einer Shell läuft das Skript, in einem Agenten wird der Prompt abgeschickt. Die Zwischenablage bleibt unberührt. Steht dort noch ein unfertiger Entwurf, wartet Herdr bis zu 60 s. Fehler erscheinen als Benachrichtigung.
- Das angezeigte Ersatzterminal hat Vorrang vor dem ursprünglichen Pane-Terminal. Gleichzeitige Einfüge- oder Sendevorgänge werden wie bisher verhindert. Laden und Prüfen senden keine Prompts.
- **Editor-Button** (Icon ganz links in der Kategorie-Zeile): Linksklick öffnet den Ordner des aktiven Terminals im gemerkten Editor. Rechtsklick öffnet ein Menü; eine Auswahl öffnet den Ordner sofort und gilt danach für alle Projekte, auch nach einem Neustart. Angeboten werden VS Code (`code`), RSCode (`rscode`) und Zed (`zed`), soweit ihr Befehl beim Laden des Mods auf `PATH` liegt; ohne Treffer fehlt der Button. Unter macOS muss der Befehl `code` beziehungsweise `zed` meist erst im Editor installiert werden. Terminals auf anderen Maschinen ergeben eine Meldung. In einem Worktree öffnet sich der Worktree; arbeitet ein Agent dort, während sein Terminal im Haupt-Repo steht, öffnet sich das Haupt-Repo.
- **`⏱ Auto-weiter`** (rechts in der Kategorie-Zeile) setzt Agenten nach einem Nutzungslimit fort, etwa wenn du nicht am Rechner bist. Eingeschaltet prüft der Schalter sofort und danach alle 15 min jeden Agenten: Steht er auf `idle` oder `done` und enthalten die letzten 20 Zeilen (`hc read`) „limit“ oder „quota“, bekommt er `weiter` mit Enter. Arbeitende Agenten (`working`) und Agenten mit offener Rückfrage (`blocked`) bekommen nichts. Nach dem Laden ist der Schalter aus; er endet mit Herdr oder einem Neuladen des Mods. Gewertet wird nur Text unterhalb des zuletzt gesendeten `weiter`, damit ein fortgesetzter und danach fertiger Agent nicht erneut angestoßen wird. Enthält die Ausgabe eines fertigen Agenten aber selbst „limit“ oder „quota“ (etwa `--limit`, SQL `LIMIT`, Rate-Limits), macht auch er weiter. Fehler erscheinen als Benachrichtigung, der Timer läuft weiter.

## Entwicklung

Alle Laufzeitdateien liegen in `mods/prompt-bar/`: `main.js`, `prompts.js`, `prompt-data.js`, `editors.js`, `mod.json` und `icons/`. Tests liegen in `tests/`, das Kopierskript in `scripts/` und Layouts in `layouts/`.

```sh
pnpm install --frozen-lockfile
bun run check
bun run test
```

| Script                  | Aufgabe                                                                                                    |
| ----------------------- | ---------------------------------------------------------------------------------------------------------- |
| `bun run format`        | Projektdateien mit Oxfmt formatieren                                                                       |
| `bun run format:check`  | Formatierung ohne Dateiänderungen prüfen                                                                   |
| `bun run lint`          | JavaScript unter `mods/`, `scripts/` und `tests/` mit Oxlint prüfen; Warnungen lassen den Aufruf scheitern |
| `bun run lint:fix`      | Sichere automatische Lint-Korrekturen anwenden                                                             |
| `bun run check:prompts` | JSDoc-Typen der Prompt-Konfiguration prüfen                                                                |
| `bun run check`         | Format-, Lint- und JSDoc-Prüfung nacheinander ausführen                                                    |
| `bun run test`          | Bun-Tests ausführen                                                                                        |

Oxfmt und Oxlint sind ausschließlich Entwicklungsabhängigkeiten. Die Scripts rufen `oxfmt`, `oxlint` und `tsc` direkt auf; `check` führt die Prüfungen mit pnpm aus. Die Konfiguration liegt in `.oxfmtrc.json` und `.oxlintrc.json`. Generierte Typdateien, Cache-Verzeichnisse und das von pnpm verwaltete Lockfile werden von Oxfmt ausgenommen. Es wird kein Git-Hook eingerichtet.

TypeScript dient ausschließlich der JSDoc-Prüfung mit `jsconfig.prompts.json`; es entstehen keine Ausgabedateien. Herdr benötigt zur Laufzeit weder Bun, TypeScript noch npm-Pakete. Die Tests prüfen unter anderem den exakten Vergleich der elf aktuellen Prompts mit einer festen Testreferenz, Katalogfehler, Typfehler und das Kopieren der Laufzeitdateien.

Entwicklungsprüfungen ohne Installation:

```sh
pnpm run check
pnpm test
```
