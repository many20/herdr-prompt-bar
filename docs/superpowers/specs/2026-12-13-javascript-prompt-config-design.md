# Prompt-Konfiguration als JavaScript mit JSDoc-Typen

Datum: 13.12.2026. Status: Entwurf zur Prüfung; noch nicht implementiert.

## Absicht und Entscheidungen

Prompt-Texte und ihre Struktur sollen gemeinsam in einer gut bearbeitbaren Datei liegen. JavaScript-Template-Literale erlauben mehrzeilige Texte; JSDoc dokumentiert die Felder und ermöglicht Editor-Prüfungen. Herdr erhält direkt ausführbares JavaScript, ohne Build oder Formatkonvertierung.

Vom Benutzer entschieden sind JavaScript mit JSDoc-Typen, eine gemeinsame Konfigurationsdatei und ein eigener Ordner für alle Laufzeitdateien: `mods/prompt-bar/`. Dateinamen, Typen, Validierung und Migrationsregeln sind der konkrete Vorschlag dieser Spec.

Diese Spec ersetzt die Markdown-Formatbeschreibung in [der bisherigen Spec](2026-11-28-prompt-bar-design.md). Einfügen, Ausführen und Terminalauswahl behalten ihr bisheriges Verhalten. Die alte Spec bleibt als historische Beschreibung erhalten.

## Betrachtete Ansätze

| Ansatz               | Abwägung                                                                                                                                                           |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Markdown             | Gut für Texte, benötigt aber eigene Syntax für Metadaten; eine `# `-Überschrift im Prompt wird aktuell als neuer Eintrag erkannt.                                  |
| JSON                 | Direkt lesbar und eindeutig strukturiert, aber mehrzeilige Texte und Anführungszeichen müssen maskiert werden.                                                     |
| YAML                 | Gute Darstellung langer Texte; benötigt einen Parser im Mod oder eine Konvertierung beim Übertragen.                                                               |
| JavaScript mit JSDoc | Gewählt: mehrzeilige Texte, Struktur und Typbeschreibungen in einer Datei; direkte Modulimporte ohne TypeScript-Quelldateien. Die Datei enthält ausführbaren Code. |

## Umfang

- Alle Prompt-Daten stehen in `mods/prompt-bar/prompt-data.js`.
- Gruppen und Prompts haben dokumentierte JSDoc-Typen sowie statische und Laufzeitprüfung.
- Alle bisherigen Prompts werden mit unverändertem Inhalt, Reihenfolge und Ausführungsmodus migriert.
- Kopieren und Nachladen funktionieren weiter ohne Build und ohne neue Laufzeitabhängigkeiten.

Die mehrstufige Navigation aus `TODO.md` bleibt eine separate Aufgabe. Diese Spec führt dafür Gruppen im Datenmodell ein; die Oberfläche zeigt zunächst alle Prompts weiterhin als flache Button-Leiste. Untergruppen, Kategorien-Buttons, Suche, Variablenersetzung und ein Prompt-Editor gehören nicht zu dieser Änderung. Position und Höhe der Leiste bleiben bestehen.

## Dateien und Verantwortlichkeiten

```text
mods/prompt-bar/
  main.js             # Herdr view and event handlers
  prompts.js          # Pure validation, normalization, and terminal helpers
  prompt-data.js      # JSDoc types and the complete prompt catalog
  mod.json            # Herdr mod metadata
tests/
  prompts.test.js      # Pure logic and migration coverage
scripts/
  update-mod.js        # Validate before copying the runtime folder
jsconfig.prompts.json  # Development-only type checking configuration
```

`prompt-data.js` enthält die JSDoc-Typen und einen Default-Export mit dem Katalog. Sie importiert keine Herdr-API und führt keine Programme, Datei- oder Netzwerkzugriffe aus. `prompts.js` bleibt die Datei für Logik und wird nicht gleichzeitig als Datenquelle verwendet. `main.js` importiert `catalog` aus `./prompt-data.js`.

`mods/prompt-bar/prompts.md` entfällt nach der Migration als Quelle im Repo. Eine alte Datei, die nach einem Update noch im installierten Mod-Ordner liegt, wird ignoriert. Es gibt keinen automatischen Markdown-Fallback und keine zwei gleichzeitig gepflegten Datenquellen. Vorhandene lokale Anpassungen in der installierten Markdown-Datei werden vor der Migration mit der Repo-Version abgeglichen und gesichert.

## Datenformat und JSDoc

Beispiel für die vollständige Struktur einer Konfigurationsdatei:

```js
// @ts-check

/**
 * @typedef {Object} Prompt
 * @property {string} id Stable prompt identifier.
 * @property {string} label Button label.
 * @property {"paste" | "run"} action How the prompt is delivered.
 * @property {string} text Prompt text, including intentional whitespace.
 */

/**
 * @typedef {Object} PromptGroup
 * @property {string} id Stable group identifier.
 * @property {string} label Group label for future navigation.
 * @property {Prompt[]} prompts Prompts in display order.
 */

/**
 * @typedef {Object} PromptCatalog
 * @property {PromptGroup[]} groups Groups in display order.
 */

/** @type {PromptCatalog} */
const catalog = {
  groups: [
    {
      id: "general",
      label: "Allgemein",
      prompts: [
        {
          id: "brainstorming",
          label: "brainstorming",
          action: "paste",
          text: `Starte ein Brainstorming zu dieser Aufgabe.

Ändere noch nichts.`,
        },
        {
          id: "git-status",
          label: "git status",
          action: "run",
          text: `git status`,
        },
      ],
    },
  ],
};

export default catalog;
```

Das Beispiel illustriert das Format. Die Migration übernimmt die tatsächlichen bisherigen Texte und ersetzt sie nicht durch diese Beispieltexte.

Regeln:

- Der Katalog hat ausschließlich `groups`; jede Gruppe hat `id`, `label` und `prompts`; jeder Prompt hat `id`, `label`, `action` und `text`. Alle Felder sind erforderlich, unbekannte Felder sind Fehler.
- IDs entsprechen `^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$`. Gruppen-IDs sind unter Gruppen eindeutig; Prompt-IDs sind über alle Gruppen hinweg eindeutig. Die beiden ID-Namensräume sind getrennt.
- IDs bleiben bei Änderungen der Beschriftung, Reihenfolge oder Gruppe bestehen. Die Button-Identität verwendet die Prompt-ID statt des Array-Indexes.
- Labels und Texte sind Strings mit mindestens einem Zeichen außer Leerraum. `action` ist ausschließlich `paste` oder `run`; ein fehlender oder unbekannter Wert wird niemals als Ausführung interpretiert.
- Leere Gruppen und ein leeres `groups`-Array sind gültig. Gibt es insgesamt keine Prompts, erscheint der neutrale Hinweis `No prompts configured`.
- Reihenfolge der Buttons: Gruppenreihenfolge, darin Prompt-Reihenfolge. Gruppenbeschriftungen werden in dieser Version nicht gerendert.
- Text wird nach der Auswertung des JavaScript-Moduls übernommen. CRLF wird auf LF vereinheitlicht; sonst wird weder getrimmt noch Quellcode-Einrückung entfernt. Absichtliche Leerzeilen bleiben erhalten.
- Backticks im Text und die Zeichenfolge `${` werden in Template-Literalen mit einem vorangestellten Backslash maskiert. Ein wörtlicher Backslash wird verdoppelt. Quellcode-Einrückung innerhalb des Literals gehört zum Text. Die README erklärt diese Regeln an Beispielen.
- Der Katalog wird deklarativ gepflegt: keine Funktionen als Feldwerte, dynamisch erzeugten Prompts oder Template-Interpolation zur Laufzeit. Dies ist eine Konvention für vertrauenswürdigen Mod-Code, keine JavaScript-Sandbox.

## Validierung und Typprüfung

`prompts.js` exportiert eine reine Funktion `normalizeCatalog(value)`. Sie prüft die komplette Struktur und alle Regeln ohne Herdr-Imports oder sonstige Seiteneffekte. Bei Erfolg liefert sie eine neue flache Liste mit `{ id, label, action, text }`; sie verändert den Katalog nicht. Bei einem Fehler wirft sie eine verständliche Meldung mit Feldpfad und Ursache, zum Beispiel `groups[0].prompts[1].action: expected "paste" or "run"`. Es wird kein teilweise gültiger Katalog veröffentlicht.

JSDoc ersetzt diese Laufzeitprüfung nicht: Insbesondere doppelte IDs und leere Texte müssen auch für syntaktisch gültiges JavaScript erkannt werden.

Der TypeScript-Compiler wird ausschließlich als Entwicklungsabhängigkeit verwendet. `jsconfig.prompts.json` aktiviert `allowJs`, `checkJs`, `noEmit` und `strict` für `mods/prompt-bar/prompt-data.js`. Der separate Name vermeidet eine Kollision mit Herdrs erzeugter und im Repo ignorierter `jsconfig.json`.

`bun run check:prompts` führt `tsc --project jsconfig.prompts.json` aus. Geprüft werden die Konfigurationsdatei und ihre JSDoc-Typen; eine vollständige Typisierung der Herdr-Ansicht ist kein Bestandteil dieser Änderung. TypeScript wird nicht in den Mod-Ordner kopiert. Es entstehen keine `.ts`-Quellen und keine generierten JavaScript-Dateien. Paketdefinition und vorhandenes Lockfile werden bei der späteren Implementierung entsprechend aktualisiert.

## Laden, Änderungen und Fehler

Die Konfiguration wird als normales lokales JavaScript-Modul importiert. `eval`, `Function`, selbst geschriebene JavaScript-Parser und ein YAML-/JSON-Zwischenformat werden nicht verwendet. Herdr lädt beim Speichern einer Mod-Datei eine neue Modulversion; `main.js` muss daher nicht mehr `prompts.md` lesen oder mit `watchFolder` auf Datenänderungen warten.

Die reine Normalisierung erfolgt bei der Modulevaluierung vor dem Aufbau einer neuen View. Auf Modulebene sind dafür nur Daten und reine Funktionen erlaubt; keine Herdr-Aufrufe oder sonstigen Seiteneffekte. Eingefügt oder ausgeführt wird ausschließlich durch einen Button-Klick.

Für eine fehlerhafte Aktualisierung gilt:

- Ein fehlerhafter neuer Katalog ersetzt keine bereits laufende gültige Version. Herdrs Verhalten bei Syntax-, Import- und Validierungsfehlern wird bei der Implementierung jeweils im laufenden Fenster geprüft.
- Gab es noch keine gültige Version, wird der Mod als fehlerhaft gemeldet; es werden keine ersatzweise geratenen oder teilweise eingelesenen Buttons angeboten.
- Fehler müssen über Herdrs Mod-Fehleranzeige und `herdr-app status` sichtbar werden. Ein ungültiger Katalog darf nicht nur als leere Leiste erscheinen.
- Falls Herdr die vorige Version bei einer geworfenen Validierungsausnahme nicht erhält, muss die Umsetzung den Erhalt der letzten gültigen Liste ausdrücklich im Ladeablauf sicherstellen. Dies ist ein zu prüfendes Integrationsrisiko und kein bestätigtes Verhalten der aktuellen Implementierung.

`scripts/update-mod.js` validiert den Quellkatalog vor jeglicher Änderung am installierten Mod. Schlägt Import oder `normalizeCatalog` fehl, endet der Befehl mit Fehlercode und verständlicher Meldung; die installierten Dateien bleiben unverändert. Bei Erfolg kopiert das Skript wie bisher den Inhalt von `mods/prompt-bar/` nach Herdr. Die Kopie ist kein atomarer Austausch mehrerer Dateien; Schutz vor einem während des Kopierens auftretenden I/O-Fehler ist nicht Teil dieser Formatänderung.

Der Arbeitsablauf bleibt bestehen: Konfiguration im Repo bearbeiten und mit `bun run update-mod` übertragen. Direkte Änderungen an der installierten Kopie werden beim nächsten Übertragen ersetzt. Die Unterstützung von `HERDR_APP_HOME` im Kopierskript ist eine separate Verbesserung.

## Verhalten der Buttons

- `paste`: nur in ein fokussiertes Agenten-Terminal einfügen, ohne Enter. Die bestehende Leerzeile vor dem Block, Zwischenablage-Wiederherstellung und Sperre gegen gleichzeitige Einfügevorgänge bleiben erhalten.
- `run`: Text mit Enter an das fokussierte Agenten- oder Shell-Terminal senden. Der Button trägt weiterhin `▶ ` vor dem Label. Die Zwischenablage bleibt unberührt, parallele Sendungen werden wie bisher verhindert und Fehler gemeldet.
- `focusTarget` bevorzugt weiterhin `focused().shown` vor `focused().terminal`.
- `{run}` in einer Beschriftung hat nach der Umstellung keine technische Bedeutung mehr. Ausschließlich `action` entscheidet über das Ausführen.
- Beim Laden, Prüfen oder Kopieren der Konfiguration wird kein Prompt an ein Terminal gesendet.

## Migration der vorhandenen Prompts

Alle vorhandenen Einträge kommen zunächst in die Gruppe `general` mit dem Label `Allgemein`. Ihre aktuelle Reihenfolge bleibt bestehen; eine fachliche Neugruppierung ist kein Bestandteil der Migration.

| Bisheriges Label  | Neue ID          | Aktion  |
| ----------------- | ---------------- | ------- |
| Prompt verbessern | `improve-prompt` | `paste` |
| brainstorming     | `brainstorming`  | `paste` |
| spec              | `spec`           | `paste` |
| plan              | `plan`           | `paste` |
| native            | `native`         | `paste` |
| deutsch           | `german`         | `paste` |
| git status {run}  | `git-status`     | `run`   |
| herdr job         | `herdr-job`      | `paste` |
| handover          | `handover`       | `paste` |
| migrate to bun    | `migrate-to-bun` | `paste` |

Labels werden aus dem bisher geparsten Ergebnis übernommen; beim Git-Status entfällt weiterhin die technische Markierung `{run}`. Die Texte entsprechen exakt der Ausgabe des bisherigen Markdown-Parsers, einschließlich dessen bereits vorgenommener Entfernung äußerer Leerzeilen und LF-Zeilenumbrüche. Alle Inhalte bleiben vollständig erhalten.

Nach erfolgreicher Migration entfallen der Markdown-Parser und seine Format-Tests. Die Tests für Einfügen, Ausführen, Zwischenablage und Zielauswahl bleiben bestehen. README und `MODS.md` beschreiben anschließend `prompt-data.js`, das Kopieren und die neuen Prüfungen. Die vorhandenen Layouts müssen nicht angepasst werden.

## Abnahmekriterien

1. Alle zehn bisherigen Prompts erscheinen mit derselben Reihenfolge, Beschriftung, Aktion und demselben Text wie zuvor. Der Vergleich mit dem alten Parser wird vor dessen Entfernung nachvollziehbar geprüft.
2. Markdown-Überschriften einschließlich `# ` innerhalb eines Textes erzeugen keine zusätzlichen Buttons. Mehrzeilige Texte, leere Zeilen, maskierte Backticks, Backslashes und wörtliches `${...}` kommen korrekt an.
3. Die Typprüfung erkennt fehlende erforderliche Felder, falsche Feldtypen, unbekannte Felder in den deklarierten Objektliteralen und ungültige Aktionswerte. Sie erzeugt keine Ausgabedateien.
4. Die reine Validierung testet insbesondere `null`, falsche Array-/Objektformen, unbekannte Felder, leere Labels/Texte, ungültige IDs, doppelte Gruppen- und gruppenübergreifend doppelte Prompt-IDs sowie leere gültige Kataloge.
5. Zwei Gruppen werden in Gruppen- und Prompt-Reihenfolge flach dargestellt; das Eingabeobjekt wird nicht verändert. Eine Änderung der Reihenfolge oder Beschriftung ändert keine Prompt-ID.
6. Die bestehenden Verhaltenstests für Einfügen, Ausführen, Zwischenablage, konkurrierende Klicks, Fehler und Terminalauswahl bestehen weiter.
7. Ein Import- oder Validierungsfehler in der Repo-Konfiguration lässt `bun run update-mod` vor dem Kopieren scheitern; die vorher installierten Dateien sind danach unverändert.
8. Änderungen an einer gültigen installierten Konfiguration erscheinen ohne App-Neustart. Syntax- und Datenfehler werden sichtbar gemeldet und ersetzen die zuvor gültige Leiste nicht; nach Korrektur erscheint die neue Fassung.
9. `herdr-app check <installierter-mod-ordner>` besteht, und `herdr-app status` meldet nach gültiger Installation keine Fehler. Eine Sichtprüfung bestätigt die bisherige Position und das Button-Verhalten.
10. `bun test` und `bun run check:prompts` bestehen. Der installierte Mod benötigt weder Bun noch TypeScript zur Laufzeit und lädt keine npm-Pakete nach.

Diese Datei ist eine Spec, kein Implementierungsplan. Die Formatumstellung und die Änderungen an Code und Abhängigkeiten erfolgen erst in einem folgenden Auftrag.
