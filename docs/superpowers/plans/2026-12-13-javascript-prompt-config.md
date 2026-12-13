# JavaScript-Prompt-Konfiguration – Umsetzungsplan

> **Für ausführende Agenten:** Erforderlicher Skill: `superpowers:executing-plans` bei nativer Umsetzung oder `superpowers:subagent-driven-development` bei ausdrücklich gewählter Umsetzung mit Subagenten. Aufgaben einzeln bearbeiten; Checkboxen dokumentieren den Fortschritt.

**Ziel:** Die zehn bisherigen Markdown-Prompts durch eine gemeinsame JavaScript-Konfiguration mit JSDoc-Typen ersetzen und dabei Texte, Reihenfolge und Klickverhalten erhalten.

**Architektur:** `prompt-data.js` exportiert den vollständigen Katalog. Eine reine Funktion in `prompts.js` validiert und normalisiert ihn für die flache Leiste. Derselbe Validator schützt das Kopierskript vor der Installation ungültiger Daten; Herdr importiert ausschließlich lokale JavaScript-Module.

**Technik:** Herdr-Mod-API, JavaScript-ES-Module, JSDoc, Bun für Tests und Übertragung, TypeScript ausschließlich als Entwicklungsabhängigkeit, vorhandenes `pnpm-lock.yaml` für Abhängigkeiten.

**Spec:** [JavaScript mit JSDoc-Typen](../specs/2026-12-13-javascript-prompt-config-design.md). Vor der Umsetzung vollständig lesen.

## Globale Vorgaben

- Alle Laufzeitdateien bleiben in `mods/prompt-bar/`; Tests und Entwicklungswerkzeuge liegen außerhalb.
- Datenformat: `PromptCatalog { groups: PromptGroup[] }`, `PromptGroup { id, label, prompts }`, `Prompt { id, label, action, text }`.
- Alle Felder sind erforderlich; unbekannte Felder sind Fehler. `action` ist ausschließlich `paste` oder `run`.
- IDs entsprechen `^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$`. Gruppen-IDs sind unter Gruppen eindeutig; Prompt-IDs sind über alle Gruppen hinweg eindeutig. Die beiden ID-Namensräume sind getrennt.
- Normalisierte Einträge haben `{ id, label, action, text }`; Texte werden nur von CRLF auf LF vereinheitlicht und sonst nicht getrimmt.
- Eine Gruppe `general` / `Allgemein` enthält zunächst alle zehn bisherigen Einträge in bisheriger Reihenfolge. Die ID-Zuordnung steht in der Spec.
- Die Oberfläche bleibt flach; Position, Höhe, Terminalauswahl, Zwischenablage-Verhalten und Sperren bleiben erhalten.
- Keine Laufzeitabhängigkeiten, kein Build, kein JSON-/YAML-Zwischenformat, kein `eval` oder `Function`, keine `.ts`-Quellen.
- `jsconfig.prompts.json` verwendet `allowJs`, `checkJs`, `noEmit` und `strict`; `bun run check:prompts` prüft ausschließlich die Konfiguration.
- Ungültige Repo-Daten dürfen die installierten Dateien nicht verändern. Fehlerhaftes Nachladen darf die letzte gültige Leiste nicht ersetzen.
- Kein Prompt wird beim Laden, Testen oder Kopieren an laufende Agenten gesendet. Git-Schreibaktionen werden nicht als UI-Test ausgelöst.
- `HERDR_APP_HOME` im Kopierskript, atomare Verzeichnisinstallation und mehrstufige Navigation gehören nicht zu diesem Auftrag.

## Besondere Prüfpunkte

1. Template-Literale mit Backticks, Backslashes, wörtlichem `${...}`, Überschriften und Leerzeilen müssen ihren tatsächlichen Text erhalten → Aufgaben 1 und 2.
2. Doppelte Prompt-IDs in verschiedenen Gruppen und ungültige Daten nach gültigen Einträgen dürfen keinen Teilkatalog veröffentlichen → Aufgabe 1.
3. Ein Modul, das beim Import wirft, muss vor dem ersten Zielverzeichnis-Schreibzugriff scheitern → Aufgabe 3.
4. Erfolgreiches Kopieren muss bestehende Ziele aktualisieren, ohne verschachtelte `prompt-bar/prompt-bar`-Ordner oder übertragene Tests zu erzeugen → Aufgabe 3.
5. Syntax- und Validierungsfehler beim direkten Speichern in Herdr müssen sichtbar sein; nach Korrektur muss die Leiste wieder aktualisieren → Aufgaben 4 und 5.

## Dateiaufteilung

| Datei                                                     | Änderung / Verantwortung                                                                       |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `mods/prompt-bar/prompts.js`                              | `normalizeCatalog(value)` ergänzen, später Markdown-Parser entfernen; Terminal-Helfer erhalten |
| `mods/prompt-bar/prompt-data.js`                          | Neu: JSDoc-Typen und alle zehn migrierten Prompts                                              |
| `mods/prompt-bar/main.js`                                 | Statischer Katalogimport, Normalisierung, stabile Button-IDs und explizite Aktionen            |
| `mods/prompt-bar/prompts.md`                              | Nach geprüftem Vergleich entfernen                                                             |
| `tests/prompts.test.js`                                   | Katalogvalidierung; bestehende Terminal-Verhaltenstests erhalten                               |
| `tests/fixtures/legacy-prompts.json`                      | Einmalig erfasste Ausgabe des alten Parsers als Vergleichsbasis                                |
| `tests/prompt-data.test.js`                               | Migration und Typprüfungsfehler nachweisen                                                     |
| `tests/update-mod.test.js`                                | Installation ausschließlich in temporären Testverzeichnissen prüfen                            |
| `scripts/update-mod.js`                                   | `updateMod({ source, target })` exportieren und vor jedem Kopieren validieren                  |
| `jsconfig.prompts.json`, `package.json`, `pnpm-lock.yaml` | Entwicklungsabhängigkeit und Typprüfungsbefehl                                                 |
| `README.md`, `MODS.md`, `TODO.md`                         | Neue Konfiguration, Prüfungen und abgeschlossene Migration dokumentieren                       |

## Aufgabe 1: Reine Katalogvalidierung

**Dateien:** `mods/prompt-bar/prompts.js`, `tests/prompts.test.js`.

**Schnittstelle:** `normalizeCatalog(value: unknown): Array<{ id: string, label: string, action: "paste" | "run", text: string }>`; Fehler sind `Error` mit Datenpfad und Ursache. Bestehende Exporte einschließlich `parsePrompts` bleiben vorläufig bestehen, damit die aktuelle Ansicht weiter funktioniert.

- [x] **1.1 Fehlende Funktion durch Verhaltenstests nachweisen.** In `tests/prompts.test.js` `normalizeCatalog` importieren. Test `normalizes groups without changing text or input`: zwei Gruppen, je ein Prompt (`a`/`paste`, `b`/`run`), Text `"\r\n# Heading\r\n\r\ntext\r\n"`; Ausgabe-IDs `['a', 'b']`, erster Text `"\n# Heading\n\ntext\n"`, Eingabe gegenüber einer zuvor erstellten Kopie unverändert. Tests `accepts empty catalogs and groups` müssen für `{ groups: [] }` und eine gültige Gruppe ohne Prompts jeweils `[]` erwarten.
- [x] **1.2 Tests ausführen:** `bun test tests/prompts.test.js`. Erwartet: Fehlschlag wegen fehlendem Export; die vorhandenen Terminal-Helfer werden nicht verändert.
- [x] **1.3 Fehlerfälle als parametrisierte Tests ergänzen.** Jeweils `toThrow` mit dem konkreten Datenpfad für `null`, Array statt Katalog, fehlendes/falsch typisiertes `groups`, `null` statt Gruppe/Prompt, fehlende Felder, falsche Feldtypen, unbekannte Felder und `action: "execute"`. IDs `""`, `"Bad ID"`, `"-bad"`, `"a--b"` sowie Labels/Texte nur aus Leerraum ablehnen. Doppelte Gruppen-ID an `groups[1].id`, gruppenübergreifend doppelte Prompt-ID an `groups[1].prompts[0].id` melden. Ein gültiger erster Prompt gefolgt von einem ungültigen zweiten muss werfen, nicht eine verkürzte Liste liefern. Dieselbe ID für eine Gruppe und einen Prompt ist erlaubt.
- [x] **1.4 Validator implementieren.** Struktur vollständig prüfen, IDs mit getrennten Sets erfassen, neue flache Ergebnisobjekte erzeugen und nur `text.replace(/\r\n/g, "\n")` normalisieren. Beispielmeldung für falsche Aktion: `groups[0].prompts[1].action: expected "paste" or "run"`. Keine Herdr-Imports oder Ein-/Ausgabeoperationen hinzufügen.
- [x] **1.5 Prüfen:** `bun test tests/prompts.test.js`. Erwartet: alle neuen und bisherigen Tests erfolgreich. Zusätzlich Test `keeps literal prompt content` mit einem tatsächlichen String, der Backtick, Backslash und `${name}` enthält; Ausgabe-Text muss exakt gleich sein.
- [x] **1.6 Aufgabenstand committen:** ausschließlich `mods/prompt-bar/prompts.js` und `tests/prompts.test.js`; Commit-Text `add prompt catalog validation`.

## Aufgabe 2: Typisierte Daten und verlustfreie Migration

**Dateien:** neu `mods/prompt-bar/prompt-data.js`, `tests/fixtures/legacy-prompts.json`, `tests/prompt-data.test.js`, `jsconfig.prompts.json`; ändern `package.json`, `pnpm-lock.yaml`.

**Schnittstellen:** Verwendet `parsePrompts(markdown)` und `normalizeCatalog(value)` aus Aufgabe 1. Produziert den Default-Export `catalog` und die JSDoc-Typen `Prompt`, `PromptGroup`, `PromptCatalog` in `prompt-data.js`; Befehl `bun run check:prompts`.

- [x] **2.1 Vergleichsbasis vor der Migration erfassen.** Die aktuelle `mods/prompt-bar/prompts.md` mit dem bestehenden `parsePrompts` lesen und dessen vollständiges Ergebnis als UTF-8-JSON unter `tests/fixtures/legacy-prompts.json` speichern. Genau zehn Einträge prüfen. Dies ist eine feste Testbasis, keine zweite Laufzeit-Datenquelle; später nicht automatisch aus dem neuen Katalog regenerieren.
- [x] **2.2 Migrationstest schreiben.** `tests/prompt-data.test.js` importiert den neuen Katalog. `preserves the legacy prompt catalog` vergleicht `normalizeCatalog(catalog).map(({ label, text, action }) => ({ label, text, run: action === "run" }))` mit der Fixture. Separat exakt die zehn IDs aus der Spec und die einzige Gruppe `{ id: 'general', label: 'Allgemein' }` prüfen.
- [x] **2.3 Test ausführen:** `bun test tests/prompt-data.test.js`. Erwartet: fehlendes `prompt-data.js`.
- [x] **2.4 Konfiguration erstellen.** Die JSDoc-Typen und Objektform aus der Spec übernehmen, alle Texte aus der Vergleichsbasis übernehmen und die IDs aus der Migrationstabelle zuweisen. Bei Template-Literalen Backticks, Backslashes und `${` korrekt maskieren; die bereits normalisierten Strings nicht zusätzlich trimmen oder einrücken. `prompts.md` und die alte Ansicht bleiben bis Aufgabe 4 bestehen.
- [x] **2.5 Typprüfung einrichten.** Mit `pnpm add --save-dev --save-exact typescript` die Entwicklungsabhängigkeit und das bestehende Lockfile aktualisieren. `jsconfig.prompts.json` setzt die vier vorgeschriebenen Optionen auf `true` und `files` auf `["mods/prompt-bar/prompt-data.js"]`. `check:prompts` in `package.json` startet `bun ./node_modules/typescript/bin/tsc --project jsconfig.prompts.json`: der Compiler läuft dadurch auch ohne eingerichtete Node-Version. Kein zweites Lockfile erzeugen.
- [x] **2.6 Aussagekraft der Typprüfung testen.** In `tests/prompt-data.test.js` den Compiler mit Bun in einem temporären Verzeichnis auf Kopien der Konfiguration ausführen. Gültige Kopie: Exitcode 0 und keine erzeugten `.js`- oder `.d.ts`-Dateien. Je eine Kopie mit fehlendem `text`, `text: 42`, unbekanntem Feld und `action: "execute"`: Exitcode ungleich 0 und Diagnose für das jeweilige Feld. Typbezeichnungen und Testnamen auf Englisch halten.
- [x] **2.7 Prüfen:** `bun test tests/prompt-data.test.js` und `bun run check:prompts`. Erwartet: vollständiger Textvergleich, ID-Prüfung und positive/negative Compilerfälle erfolgreich.
- [x] **2.8 Aufgabenstand committen:** ausschließlich die in dieser Aufgabe genannten neuen/geänderten Dateien einschließlich `pnpm-lock.yaml`; Commit-Text `add typed JavaScript prompt catalog`.

## Aufgabe 3: Ungültige Konfiguration vor dem Kopieren abweisen

**Dateien:** `scripts/update-mod.js`, neu `tests/update-mod.test.js`.

**Schnittstelle:** `updateMod({ source: string, target: string }): Promise<void>`. Sie importiert den Default-Export von `<source>/prompt-data.js`, ruft `normalizeCatalog` aus dem Repo auf und kopiert erst danach. Direkte CLI-Ausführung verwendet weiterhin den bisherigen Standardzielpfad. Testimporte des Skripts dürfen keine Installation starten (`import.meta.main` als Bun-CLI-Einstieg).

- [x] **3.1 Tests ohne echten Herdr-Zugriff schreiben.** Für jeden Fall eigene temporäre Quell- und Zielverzeichnisse verwenden. `rejects invalid data before touching target`: vorhandene Ziel-Sentineldatei bleibt bei ungültigem `action` unverändert, kein neuer Quellinhalt wird kopiert. `leaves absent target absent on syntax or import error`: Ziel fehlt auch nach Syntaxfehler, fehlendem Export oder `throw new Error('fixture import failed')` auf Modulebene.
- [x] **3.2 Tests ausführen:** `bun test tests/update-mod.test.js`. Erwartet: fehlender Export oder fehlende Validierung. Die Tests dürfen weder das echte Benutzerprofil noch globale `HOME`-Variablen umbiegen.
- [x] **3.3 Skript refaktorieren.** Den Quellpfad mit `pathToFileURL` in eine lokale Import-URL umwandeln; das vollständige Modul laden und validieren, bevor `mkdirSync` oder `cpSync` aufgerufen werden. Bei Fehlern gibt der CLI-Einstieg eine verständliche Meldung aus und endet mit Exitcode ungleich 0. Bei gültigen Daten wie bisher das vollständige Mod-Verzeichnis kopieren. Keine Prompt-Funktion aufrufen.
- [x] **3.4 Erfolgsfall prüfen.** Test `copies a valid runtime folder directly into target`: `main.js`, `prompts.js`, `prompt-data.js`, `mod.json` und eine verschachtelte Asset-Datei sind bytegleich kopiert, ein vorhandenes `main.js` ist aktualisiert, `target/prompt-bar` existiert nicht und Repo-Tests außerhalb des Quellordners fehlen im Ziel. Dateinamen mit Leerzeichen und Unicode im temporären Quellpfad verwenden.
- [x] **3.5 CLI-Fehler prüfen.** In einem temporären Mini-Repo dieselbe Skript-/Mod-Struktur nachbilden und die CLI als frischen Bun-Prozess starten, jeweils mit syntaktisch und strukturell ungültigem Katalog. Erwartet: Exitcode ungleich 0 und verständliche Fehlermeldung. Wegen Validierung vor jedem Schreibzugriff wird kein gültiger CLI-Installationslauf auf den Standardzielpfad als automatisierter Test ausgeführt.
- [x] **3.6 Prüfen:** `bun test tests/update-mod.test.js`. Erwartet: alle Erfolgs- und Fehlerfälle erfolgreich. Für Mutationen derselben Moduldatei jeweils einen frischen Bun-Prozess benutzen; keine falschen Ergebnisse aus einem Import-Cache akzeptieren.
- [x] **3.7 Aufgabenstand committen:** nur Skript und neue Tests; Commit-Text `validate prompt data before installation`.

## Aufgabe 4: Herdr-Ansicht umstellen und Markdown ablösen

**Dateien:** `mods/prompt-bar/main.js`, `mods/prompt-bar/prompts.js`, `tests/prompts.test.js`; entfernen `mods/prompt-bar/prompts.md`.

**Schnittstellen:** `main.js` importiert `catalog` aus `./prompt-data.js` und `normalizeCatalog` sowie die vorhandenen Terminal-Helfer aus `./prompts.js`. Ein Eintrag verwendet `action`, nicht das alte `run`-Boolean. Button-ID ist `prompt-${item.id}`.

- [x] **4.1 Herdrs Wiederherstellung vor der Umstellung prüfen.** Einen temporären, eindeutig benannten Probe-Mod mit `place: none` als Overlay öffnen; seine View importiert ein lokales Datenmodul und validiert es auf Modulebene. Folge prüfen: gültiges Label `A` → gültiges `B` → Syntaxfehler → strukturell ungültige Daten mit geworfener Validierungsausnahme → fehlendes Importmodul → korrigiertes `C`. Bei Fehlern muss `B` sichtbar bleiben und `herdr-app status` einen Fehler melden; nach Korrektur muss `C` erscheinen. Keine produktive Prompt-Konfiguration beschädigen. Overlay danach schließen und nur den nachweislich zu dieser Probe gehörenden Ordner entfernen; den aufgelösten absoluten Pfad vor rekursiver Entfernung prüfen.
- [x] **4.2 Integrationsentscheidung festhalten.** Wenn 4.1 besteht, den folgenden statischen Import und die Validierung auf Modulebene verwenden. Falls ein Fall scheitert, vor Änderungen an der produktiven Ansicht die konkrete Host-Grenze dokumentieren und die Spec um eine nachweislich funktionierende Strategie zur Erhaltung der letzten gültigen Liste ergänzen lassen. Nicht stillschweigend ungültige Daten als leere Leiste behandeln oder einen `eval`-Lader ergänzen. Dies ist ein ausdrückliches Abbruchkriterium für die Umsetzung, kein optionaler Test.
- [x] **4.3 Ansicht umstellen.** Auf Modulebene die reine normalisierte Liste erzeugen. `init` initialisiert `items` aus dieser Liste sowie `createInserter()` und `createRunner()`. `reload`, Verzeichnisbeobachtung und deren `close`-Aufräumcode entfernen; die Imports `appHome`, `checking`, `readTextFile` und `watchFolder` entfallen, soweit unbenutzt. Keine Herdr-Aufrufe auf Modulebene hinzufügen.
- [x] **4.4 Rendering anpassen.** Pro Eintrag `action === 'run'` für den bestehenden Runner und das Präfix `▶ ` verwenden, sonst den bestehenden Inserter. IDs aus `item.id` bilden; der Leerzustand lautet exakt `No prompts configured`. Theme-Farben, horizontales Scrollen und Terminal-I/O beibehalten. Die Normalisierung garantiert gültige Aktionen.
- [x] **4.5 Alte Datenquelle entfernen.** Nach erneut erfolgreichem Fixture-Vergleich `parsePrompts` und nur dessen sieben Format-Tests entfernen; die übrigen elf Terminal-Verhaltenstests behalten. `mods/prompt-bar/prompts.md` entfernen. Eine alte installierte Markdown-Datei wird ignoriert und nicht pauschal gelöscht. Kein Markdown-Fallback einbauen.
- [x] **4.6 Prüfen:** `bun test` und `bun run check:prompts`. Erwartet: Migration, Validierung, Typprüfung, Kopierskript und alle erhaltenen Verhaltenstests erfolgreich; nicht mehr pauschal mit der alten Gesamtsumme von 18 Tests rechnen.
- [x] **4.7 Aufgabenstand committen:** ausschließlich die vier in dieser Aufgabe genannten Pfade; Commit-Text `load prompt bar from JavaScript catalog`.

## Aufgabe 5: Dokumentation und Abnahme im laufenden Herdr

**Dateien:** `README.md`, `MODS.md`, `TODO.md`; falls Ergebnisse ergänzt werden, dieser Plan.

**Schnittstellen:** `bun run check:prompts`, `bun test`, `bun run update-mod`, `herdr-app check <mod-ordner>`, `herdr-app status`, `herdr-app shot <datei.png>`.

- [x] **5.1 Dokumentation anpassen.** In README und Agenten-Installationsanleitung `prompt-data.js`, `general`, stabile IDs, `paste`/`run`, Reihenfolge, leere Kataloge und Fehleranzeigen erklären. Korrektes Maskieren von Backticks, Backslashes und `${` sowie die Bedeutung von Einrückung anhand kleiner Beispiele zeigen. `prompts.md` nur noch als Migrationshinweis nennen. Für manuelles Kopieren in `MODS.md` ebenfalls eine Quellvalidierung mit Bun vorsehen; reine Dateikopien umgehen sonst die neue Prüfung. Bun für diesen Prüfschritt als Voraussetzung benennen, weiterhin ohne Laufzeitabhängigkeit des installierten Mods. Die Typprüfung gehört zum Entwicklungsablauf, nicht zu Herdrs Laufzeit.
- [x] **5.2 Vor Live-Installation abgleichen und sichern.** Den tatsächlich verwendeten Herdr-Konfigurationspfad aus der App-Dokumentation bestimmen. Falls die installierte Markdown-Datei eigene Änderungen hat, diese mit dem Repo abgleichen und die Texte vor Migration sichern. Den gesamten bisherigen Prompt-Bar-Mod in einen eindeutig benannten Sicherungsordner kopieren und den aktiven Layoutnamen notieren. Bei abweichendem `HERDR_APP_HOME` nach erfolgreicher Quellprüfung gezielt manuell übertragen; das Skript nicht im Rahmen dieses Auftrags erweitern.
- [x] **5.3 Automatische Prüfungen ausführen:** `bun test`, `bun run check:prompts`, `git diff --check -- <geänderte-dateien>`. Erwartet: keine Fehler. Bereits vorhandene Änderungen anderer Aufgaben nicht mitändern und bei Commits nicht mitnehmen.
- [x] **5.4 Gültigen Mod übertragen und prüfen.** Beim Standardpfad `bun run update-mod`, danach `herdr-app check <installierter-mod-ordner>` und `herdr-app status`. Erwartet: richtige Dateien direkt im Ziel, erfolgreicher Mod-Check, aktives bisheriges Layout und leeres `errors`-Array. Vollständige Ausgabe lesen; Fehlermeldungen auch bei Exitcode 0 untersuchen.
- [x] **5.5 Oberfläche prüfen.** Screenshot in einem temporären Verzeichnis speichern und ansehen: zehn Buttons in bisheriger Reihenfolge, ausschließlich Git-Status mit `▶`, Leiste weiter über der Space-/Branch-Statusleiste. In der installierten Konfiguration kurz eine Beschriftung ändern, Nachladen ohne App-Neustart nachweisen und anschließend aus dem Repo wiederherstellen. Auf dem temporären Probe-Mod aus 4.1 auch eine Umordnung mit gleichbleibenden IDs sowie einen gültigen leeren Katalog mit `No prompts configured` prüfen. Fehlerfälle aus 4.1 nochmals bestätigen, falls die Integration geändert wurde.
- [x] **5.6 Verhalten abnehmen.** Bestehende Unit-Tests belegen Einfügen ohne Enter, erlaubte Zieltypen, wiederhergestellte Text-Zwischenablage, konkurrierende Klicks und Fehler beim Senden. Einen manuellen Einfügetest nur in einem ausdrücklich dafür vorgesehenen Agenten-Terminal durchführen; keine Test-Prompts in laufende Arbeits-Agenten senden. Keine Git-Schreibaktion auslösen. Wenn kein solches Testterminal verfügbar ist, diese manuelle Prüfung als offen berichten, statt sie als bestanden zu markieren.
- [x] **5.7 Abschluss dokumentieren.** Den tatsächlichen Zustand der Prüfungen und den Sicherungspfad festhalten. TODO-Eintrag erst bei erfüllten Abnahmekriterien abhaken und Spec-/Plan-Links erhalten; den separaten Eintrag zur mehrstufigen Navigation nicht abhaken. Bei fehlgeschlagener Live-Abnahme zuvor gesicherten Mod und Layoutzustand wiederherstellen und den Fehler berichten.
- [x] **5.8 Aufgabenstand committen:** nur die Dokumentationsänderungen dieser Aufgabe; Commit-Text `document JavaScript prompt configuration`.

## Abgleich mit der Spec

| Abnahmekriterium                                   | Aufgabe               |
| -------------------------------------------------- | --------------------- |
| 1: zehn Prompts unverändert                        | 2.1–2.4, 4.5, 5.5     |
| 2: Text mit Überschriften und Maskierung           | 1.5, 2.2–2.4, 5.1     |
| 3: statische Typfehler, keine Ausgabedateien       | 2.5–2.7               |
| 4: vollständige Laufzeitvalidierung                | 1.1–1.5               |
| 5: Reihenfolge, leere Kataloge, stabile IDs        | 1.1, 1.3, 4.4, 5.5    |
| 6: bisheriges Terminal-Verhalten                   | 4.5–4.6, 5.6          |
| 7: fehlerhafte Quelle verändert Installation nicht | 3.1–3.6               |
| 8: Nachladen und letzte gültige Version            | 4.1–4.2, 5.5          |
| 9: Herdr-Check, Status und Sichtprüfung            | 5.4–5.6               |
| 10: Tests, Typprüfung, keine Laufzeitpakete        | 2.5–2.7, 4.6, 5.3–5.4 |

Der Plan wurde gegen die Spec und die aktuellen Dateipfade geprüft. Die Schritte und ihre erwarteten Ergebnisse sind Arbeitsaufträge; ihre Checkboxen bedeuten noch keine ausgeführte Implementierung.

## Umsetzungsergebnis am 13.12.2026

- Implementiert auf `javascript-prompt-config`; zehn Texte bytegenau gegen die vor der Migration erfasste Parser-Ausgabe geprüft.
- `bun test`: 66 Tests erfolgreich. `bun run check:prompts`: erfolgreich. TypeScript 7.0.2 ist ausschließlich Entwicklungsabhängigkeit.
- Herdr-Mod-Check und Laufzeitstatus erfolgreich; Estro bleibt aktiv. Nachladen einer geänderten Beschriftung sowie der Leerzustand des tatsächlichen Renderers wurden visuell geprüft.
- Ein separater Probe-Mod bestätigte: Syntaxfehler, fehlender Import und geworfener Validierungsfehler melden Fehler und behalten die letzte gültige Ansicht. Nach Korrektur wird die neue Ansicht geladen. Probe-Mods wurden entfernt.
- Sicherung vor der Migration: `C:\Users\MarioAdrian\.config\herdr-app\backups\prompt-bar-jsdoc-6c0a93cb5e6148959ed18f670ff30610`.
- Manueller Einfügetest in einem eigens vorgesehenen Agenten-Terminal: offen, da kein solches Testterminal verfügbar war. Es wurden keine Prompts an produktive Agenten gesendet. Die bisherigen elf Terminal-Verhaltenstests bestehen unverändert.

Abweichungen vom Ablauf:

- Eigener Feature-Branch im bestehenden Checkout; kein zusätzlicher Worktree. Die vorhandenen Nutzeränderungen bleiben erhalten.
- Fortschrittsprotokoll im ignorierten `node_modules/.cache/javascript-prompt-config/`, da das Git-Bash-Hilfsskript `.superpowers/sdd` als nicht schreibbar meldete. Deutsche Aufgabenüberschriften wurden beibehalten; das Hilfsskript erkennt nur englische Task-Überschriften.
- Die Quellvalidierung läuft pro Aufruf in einem frischen Bun-Prozess; ein Test zeigte, dass eine neue Query-Zeichenfolge bei Bun-Dateiimports den Modulcache nicht zuverlässig umgeht. Der zusätzliche reine Prüfbefehl `--check` wird auch für manuelle Installationen verwendet.

## Unabhängiger Abschlussreview und Korrekturen

Der unabhängige Review des Stands `a116bb5` meldete keine kritischen, zwei wichtige und zwei kleine Befunde. Die wichtigen Befunde wurden in einem RED→GREEN-Durchlauf behoben:

- Die Quellprüfung verlangt die exakt vorhandene `prompt-data.js` als Datei und einen mit Buns JavaScript-Scanner erkannten ES-Default-Export. Ein TypeScript-Nachbar und ein synthetischer CommonJS-Default wurden vorher fälschlich akzeptiert; beide Regressionstests wurden erst fehlschlagend und danach erfolgreich ausgeführt.
- CLI-Fehlertests verwenden ausschließlich `--check`. Schreibende Funktionen werden mit injizierten temporären Zielverzeichnissen geprüft; eine akzeptierte fehlerhafte Testquelle kann dadurch nicht auf die echte Nutzerinstallation kopiert werden.
- Die unbekannte-Option-Problematik wurde als wichtig eingestuft, weil ein Tippfehler beim beabsichtigten Prüfen sonst eine Installation auslösen würde. Nur ein Aufruf ohne Argumente installiert; `--check` prüft, andere oder zusätzliche Optionen ergeben einen Usage-Fehler. Die Argumenttests wurden RED→GREEN ausgeführt.

Die abschließende Suite hat 66 erfolgreiche Tests; Typprüfung, reine Quellprüfung und Diff-Prüfung bestehen. Kein erneuter Review wurde beauftragt, da die konkreten Korrekturen durch die fehlgeschlagenen und anschließend erfolgreichen Tests abgesichert sind.

Verbleibender kleiner Befund: Der englische Einleitungskommentar in `mods/prompt-bar/main.js` erwähnt noch die frühere `{run}`-Markierung. Funktion und Benutzerdokumentation verwenden korrekt `action: "run"`; dies ist ein rein redaktioneller Hinweis.

Bewertung der vom Reviewer ausgeklammerten Punkte:

- Das Herdr-Reloadverhalten ist durch die eigenen isolierten Live-Prüfungen belegt; der Reviewer blieb lesend und veränderte keinen App-Zustand.
- Produktives Einfügen/Senden wurde nicht ausgelöst. Der manuelle Test in einem eigenen Agenten-Terminal bleibt offen; die elf unveränderten Verhaltenstests sind erfolgreich.
- Atomare Kopie, gleichzeitige externe Änderungen, `HERDR_APP_HOME` im Skript und absichtlich dynamischer Konfigurationscode bleiben ausdrücklich außerhalb des Auftrags. Für einen abweichenden Pfad existiert die dokumentierte geprüfte manuelle Installation.
- `TODO.md` bleibt wegen bereits vor der Umsetzung vorhandener Nutzeränderungen uncommittet; der abgeschlossene Umsetzungseintrag wurde darin markiert. Die übrigen Änderungen sind auf dem Feature-Branch lokal committet.
  Parallele Nutzeränderungen beim Abschluss: `prompt-data.js` wurde während der Umsetzung um den Prompt `subagent` erweitert und der Text von `native` geändert. Diese Änderungen bleiben unangetastet und uncommittet. Ein separater, unveränderter Snapshot von `f34653d` besteht alle 66 Tests und die Typprüfung. Im aktuellen Arbeitsverzeichnis bestehen 65 Tests; `preserves the legacy prompt catalog` schlägt wegen der bewusst geänderten Texte und des elften Eintrags gegenüber der Zehn-Prompt-Migrationsreferenz fehl. Die aktuelle Nutzerkonfiguration besteht weiterhin Typ- und Laufzeitprüfung. Diese parallelen Inhaltsänderungen sind nicht Teil des Migration-Commits.
