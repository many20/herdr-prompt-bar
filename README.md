# herdr-prompt-bar

Ein Mod für herdr-app: eine Button-Leiste unter dem Chatbereich, deren Buttons gespeicherte Prompts einfügen oder ausdrücklich mit Enter senden. Im Estro-Layout liegt sie über der Statusleiste mit Space und Branch.

## Installation

Herdr Desktop einmal starten und Bun installieren. Dann aus dem Repo-Root ausführen:

```sh
bun run update-mod
```

Das Skript prüft die tatsächlich vorhandene `prompt-data.js`, ihren ES-Modul-Default-Export und den Katalog in einem frischen Bun-Prozess, bevor es den Inhalt von `mods/prompt-bar/` nach `~/.config/herdr-app/mods/prompt-bar/` kopiert. Bei Syntax-, Import- oder Datenfehlern endet es mit Fehlercode und verändert die installierten Dateien nicht. Eine TypeScript-Nachbardatei oder ein CommonJS-Export wird nicht als Ersatz akzeptiert. Unbekannte Kommandozeilenargumente führen zu einem Fehler statt einer Installation. Die Dateikopie selbst ist kein atomarer Austausch.

Danach mit `herdr-app check <herdr-home>/mods/prompt-bar` und `herdr-app status` prüfen. Das Layout muss den Mod einbinden; unser [Estro-Layout](layouts/estro.json) enthält den Block bereits. Die vollständige Installation einschließlich der Better-Mods und manueller Übertragung in ein abweichendes `HERDR_APP_HOME` steht in [MODS.md](MODS.md). Das Kopierskript verwendet derzeit den Standardpfad.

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
- Reihenfolge: Gruppenreihenfolge, darin Prompt-Reihenfolge. Die Leiste bleibt zunächst flach; Kategorien-Navigation ist eine separate Erweiterung. Die bisherigen zehn Prompts stehen in `general`.
- Labels und Texte müssen mindestens ein Zeichen außer Leerraum enthalten. Leere Gruppen und `groups: []` sind erlaubt; ohne Prompts erscheint `No prompts configured`.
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

- **`action: "paste"`:** Nur wenn ein Agent fokussiert ist. Ein Klick legt den Prompt mit einer Leerzeile davor in die Zwischenablage, fügt ihn per `terminal.paste` ein (ohne Abschicken) und stellt danach den vorherigen Inhalt der Zwischenablage wieder her. Nur Text wird wiederhergestellt; lag ein Bild oder nichts darin, bleibt der Prompt in der Zwischenablage. In normalen Shells passiert nichts.
- **`action: "run"`:** Der Button zeigt `▶` und schickt den Text mit Enter an das fokussierte Terminal (`hc send`). In einer Shell läuft das Skript, in einem Agenten wird der Prompt abgeschickt. Die Zwischenablage bleibt unberührt. Steht dort noch ein unfertiger Entwurf, wartet Herdr bis zu 60 s. Fehler erscheinen als Benachrichtigung.
- Das angezeigte Ersatzterminal hat Vorrang vor dem ursprünglichen Pane-Terminal. Gleichzeitige Einfüge- oder Sendevorgänge werden wie bisher verhindert. Laden und Prüfen senden keine Prompts.

## Entwicklung

Alle Laufzeitdateien liegen in `mods/prompt-bar/`: `main.js`, `prompts.js`, `prompt-data.js` und `mod.json`. Tests liegen in `tests/`, das Kopierskript in `scripts/` und Layouts in `layouts/`.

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
