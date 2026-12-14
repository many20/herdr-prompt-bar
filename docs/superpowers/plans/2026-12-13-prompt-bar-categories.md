# Prompt Bar mit Kategorien – Umsetzungsplan

> **Für ausführende Agenten:** Erforderlicher Skill: `superpowers:executing-plans` bei nativer Umsetzung oder `superpowers:subagent-driven-development` bei ausdrücklich gewählter Umsetzung mit Subagenten. Aufgaben einzeln bearbeiten; Checkboxen dokumentieren den Fortschritt.

**Ziel:** Die Prompt Bar zeigt oben die Prompts der aktiven Kategorie und unten die Kategorie-Tabs aus der vorhandenen Konfiguration, mit neutraler Theme-Markierung und unverändertem Terminalverhalten.

**Architektur:** Die vorhandene Validierung wird zur gruppierten Normalisierung erweitert; die flache Ausgabe bleibt als Adapter erhalten. Eine reine Auswahlfunktion bestimmt die aktive Gruppe anhand ihrer ID. Die Herdr-View verwaltet die Auswahl und rendert zwei unabhängig scrollbare Zeilen; Mod-Metadaten und beide Repo-Layouts reservieren dafür 72 logische Pixel.

**Technik:** JavaScript-ES-Module, JSDoc, Herdr-Mod-API mit `gpui-kit` und `gpui-base`, Bun-Tests, vorhandene Oxfmt-/Oxlint-/TypeScript-Prüfungen. Keine neuen Abhängigkeiten.

**Spec:** [Prompt Bar mit zwei Zeilen und Kategorien](../specs/2026-12-13-prompt-bar-categories-design.md). Vor der Umsetzung vollständig lesen. Konkrete Prompt-Inhalte stehen ausschließlich in `mods/prompt-bar/prompt-data.js` und werden in Spec und Plan nicht definiert.

Status: Nativ umgesetzt am 14.12.2026 auf `prompt-bar-categories`. Quellprüfungen und native Mod-Prüfung bestanden; beide Layoutvarianten als isolierte Vorschau gesichtet. Live-Klick-, Themewechsel- und Überlaufprüfungen sind noch offen. Die bestehende Installation wurde nicht ersetzt. Der vorhandene Prompt-Katalog ist Eingabe für diesen Plan. Das Ergänzen oder Überarbeiten konkreter Prompt-Texte ist keine Planaufgabe.

## Globale Vorgaben

- Chat, Specs und Pläne auf Deutsch; Code, Tests und Code-Kommentare auf Englisch.
- Zwei Zeilen: Prompts oben, Kategorien unten; insgesamt `72` logische Pixel, je `36` einschließlich Trennlinien. Kein Umbruch in eine dritte Zeile.
- Ausschließlich Theme-Werte für die Ansicht. Aktiver Tab: Text `foreground`, Hintergrund `hover`, Rahmen `border`; inaktive Tabs `muted`. Keine eigene grüne Akzent- oder Erfolgsmarkierung.
- Kategorien, Labels, Reihenfolge, Anzahl und Prompt-Zuordnung ausschließlich aus `prompt-data.js` übernehmen; keine fest codierten Katalogeinträge im UI oder in diesem Plan.
- Alle konfigurierten Prompts behalten IDs, Labels, Aktionen und vollständige Texte. Die Kategorienfunktion verändert keine Prompt-Inhalte.
- Gruppenformat bleibt `{ id, label, prompts }`, Prompt-Format `{ id, label, action, text }`. Erforderliche Felder, unbekannte Felder, IDs und Aktionen werden weiterhin vollständig geprüft; CRLF wird auf LF normalisiert, sonst bleiben Texte unverändert.
- Auswahl über Gruppen-ID, ausschließlich pro View. Start mit erster nicht leerer Gruppe, andernfalls erster Gruppe, andernfalls keiner. Keine Persistenz über Mod-Neustarts.
- Kategorie-Klicks verändern keinen Terminalentwurf und lösen weder Einfügen noch Senden noch Zwischenablagezugriffe aus. Prompt-Klicks behalten die Auswahl.
- `paste`, `run`, `focusTarget`, Sperren, Zwischenablage-Wiederherstellung und bestehende Fehleranzeige behalten ihr bisheriges Verhalten.
- Keine Untergruppen, Suche, Favoriten, Editor, Vorschau-Eingabe im Produkt oder neuen globalen Tastenkürzel.
- Keine Änderungen an Abhängigkeiten, Lockfile oder Kopierskript. Der Browser-Prototyp wird weder zur Laufzeit eingebunden noch als Datenquelle gepflegt.
- Vor der Ausführung `git status --short` lesen; fremde Änderungen erhalten. Vor Task-Commits die Diffs der ausdrücklich genannten Pfade prüfen und nur die eigenen Änderungen stagen. Niemals pauschal `git add .` verwenden.

## Besondere Prüfpunkte

1. Aktive Gruppe wird umbenannt, umsortiert oder entfernt: stabile ID erhält die Auswahl; fehlende ID führt zum dokumentierten Fallback → Auswahltests in Aufgabe 1.
2. Leerzustände: einzelne leere Gruppe, nur leere Gruppen, gar keine Gruppen → Auswahltests in Aufgabe 1 und native Sichtprüfung in Aufgabe 2.
3. Ein späterer ungültiger Eintrag oder eine gruppenübergreifend doppelte Prompt-ID darf keinen Teilkatalog veröffentlichen → beide Normalisierungseinstiege in Aufgabe 1 prüfen.
4. Nach Kategorie-Wechsel bleibt das bisherige Agenten-Terminal das Einfügeziel; Kategorie-Klicks senden nichts → kontrollierte native Bedienprüfung in Aufgabe 2.
5. Schmaler Arbeitsbereich, lange Labels und ein anderes Theme: beide Zeilen bleiben nutzbar und die aktive Kategorie erkennbar, ohne eigene grüne Farbe → native Sichtprüfung in Aufgabe 2.

## Dateiaufteilung und Schnittstellen

| Datei                                                  | Verantwortung                                                                                                                  |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `mods/prompt-bar/prompts.js`                           | `normalizeGroups`, flacher Adapter `normalizeCatalog`, reine Gruppenauswahl `selectGroup`; vorhandene Terminalhelfer erhalten. |
| `mods/prompt-bar/prompt-data.js`                       | Vorhandene Konfigurationsquelle; unverändert für die Kategorienfunktion konsumieren.                                           |
| `mods/prompt-bar/main.js`                              | View-Zustand, Kategorie-Handler, obere Prompt-Zeile, untere Kategorie-Zeile und Theme-Stile.                                   |
| `mods/prompt-bar/mod.json`                             | Standardhöhe `72`.                                                                                                             |
| `layouts/estro.json`, `layouts/prompt-bar-layout.json` | Bestehenden Prompt-Bar-Block jeweils auf `72` erhöhen.                                                                         |
| `tests/prompts.test.js`                                | Beide Normalisierungsformen und Auswahlregeln; bestehende Terminaltests erhalten.                                              |
| `tests/prompt-data.test.js`                            | Bestehende Inhaltstests als Regressionstest weiter ausführen.                                                                  |
| `tests/fixtures/prompt-catalog.json`                   | Unveränderte Referenz für die elf bisherigen Prompt-Texte.                                                                     |
| `README.md`, `MODS.md`                                 | Kategorienbedienung, Datenpflege und erforderliche Layouthöhe dokumentieren.                                                   |

Gemeinsame Typbezeichnungen in diesem Plan: `Prompt = { id: string, label: string, action: "paste" | "run", text: string }`, `PromptGroup = { id: string, label: string, prompts: Prompt[] }`. Dies sind die vorhandenen JSDoc-Formen, keine neuen TypeScript-Quelldateien.

## Aufgabe 1: Gruppierte Normalisierung und Auswahlregeln

**Dateien:** `mods/prompt-bar/prompts.js`, `tests/prompts.test.js`.

**Schnittstellen:**

- Neu: `normalizeGroups(value: unknown): PromptGroup[]`; validiert vollständig und gibt neue Gruppen und Prompt-Objekte zurück.
- Erhalten: `normalizeCatalog(value: unknown): Prompt[]`; flacht ausschließlich das Ergebnis von `normalizeGroups` ab.
- Neu: `selectGroup(groups: PromptGroup[], activeId: string | null): PromptGroup | null`; akzeptiert bereits normalisierte Gruppen. Vorhandene aktive ID gewinnt auch bei leerer Gruppe; sonst erste nicht leere Gruppe, sonst erste Gruppe, sonst `null`.

- [x] **Schritt 1: Verhaltenstests ergänzen.** Vorhandene Fixture-Erzeugung verwenden und den Validator-Testbestand für beide Normalisierungsfunktionen ausführen. Gruppierte Ausgabe und Auswahl unter anderem mit diesen Assertions prüfen:

```js
test("preserves groups and keeps the flat adapter compatible", () => {
  const source = catalogFixture();
  source.groups[0].prompts[0].text = "\r\nText\r\n";
  source.groups.push({ id: "empty", label: "Empty", prompts: [] });
  const before = structuredClone(source);
  const groups = normalizeGroups(source);
  expect(groups.map(({ id }) => id)).toEqual(["general", "empty"]);
  expect(groups[0].prompts[0].text).toBe("\nText\n");
  expect(groups[1].prompts).toEqual([]);
  expect(normalizeCatalog(source)).toEqual(groups.flatMap(({ prompts }) => prompts));
  expect(groups[0]).not.toBe(source.groups[0]);
  expect(groups[0].prompts[0]).not.toBe(source.groups[0].prompts[0]);
  expect(source).toEqual(before);
});

test("selects by stable ID and handles empty states", () => {
  const empty = { id: "empty", label: "Empty", prompts: [] };
  const full = catalogFixture().groups[0];
  expect(selectGroup([empty, full], null)?.id).toBe("general");
  expect(selectGroup([empty, full], "empty")?.id).toBe("empty");
  expect(selectGroup([empty, full], "removed")?.id).toBe("general");
  expect(selectGroup([empty], null)?.id).toBe("empty");
  expect(selectGroup([], null)).toBeNull();
  expect(selectGroup([{ ...full, label: "Renamed" }, empty], "general")?.label)
    .toBe("Renamed");
});
```

Zusätzlich `selectGroup` nach vertauschter Gruppenreihenfolge mit gültiger aktiver ID prüfen: dieselbe Gruppe bleibt aktiv. Bei beiden Validatoren müssen ein ungültiger späterer Prompt, doppelte Prompt-IDs in verschiedenen Gruppen und alle vorhandenen Feldfehler werfen. Die bestehenden Tests für wörtliche Backticks, Backslashes, `${...}` und Leerraum behalten.

- [x] **Schritt 2: Rot nachweisen.** `bun test tests/prompts.test.js` ausführen. Erwartet: neue Tests scheitern wegen fehlender Exporte; vorhandene Terminaltests bleiben unverändert.
- [x] **Schritt 3: Funktionen implementieren.** Die bisherige Validierung in `normalizeGroups` zusammenführen, einschließlich pfadgenauer Fehlermeldungen und globalem Prompt-ID-Set. Pro validierter Gruppe neue normalisierte Prompts sammeln. `normalizeCatalog` bleibt der flache Adapter; `selectGroup` setzt die oben definierte Priorität um. Keine Herdr-Imports oder Seiteneffekte ergänzen.
- [x] **Schritt 4: Grün nachweisen.** `bun test tests/prompts.test.js` muss vollständig bestehen, einschließlich der bisherigen Tests für Zielauswahl, konkurrierende Klicks, Fehler und Zwischenablage.
- [x] **Schritt 5: Änderungen prüfen und committen.** Nur die beiden Aufgabendateien aufnehmen. Commit-Vorschlag: `feat: preserve prompt groups and resolve category selection`.

## Aufgabe 2: Zweizeilige Herdr-Ansicht und Layouthöhen

**Dateien:** `mods/prompt-bar/main.js`, `mods/prompt-bar/mod.json`, `layouts/estro.json`, `layouts/prompt-bar-layout.json`.

**Schnittstellen:** Verwendet `normalizeGroups(catalog): PromptGroup[]`, `selectGroup(groups, activeId)` und die unveränderten Terminalhelfer. `PromptBar.init()` initialisiert `this.groups`, `this.activeGroupId`, `this.insert` und `this.runPrompt`. Neu: `PromptBar.selectCategory(groupId: string, cx): void`; verändert ausschließlich die gültige Auswahl und fordert über `cx.notify()` eine neue Darstellung an. `PromptBar.render()` liefert weiterhin eine native GPUI-Ansicht.

- [x] **Schritt 1: Native Voraussetzungen und Ausgangszustand erfassen.** Vor Veränderungen am installierten Herdr dessen lokale Hinweise gemäß `MODS.md` lesen, `herdr-app status` ausführen und aktives Layout sowie bekannte Fehler notieren. Aktuell ist im Repo kein GPUI-Typfile vorhanden; vor Nutzung neuer GPUI-Methoden die Typen/Rezepte der tatsächlich installierten Herdr-Version prüfen. Erforderlich sind vertikaler Flex-Container, feste Zeilenhöhe, unabhängiges horizontales Scrollen und Neuzeichnen durch `cx.notify()`. Keine Browser-DOM-APIs in den Mod übernehmen. Fehlt die Laufzeit, die native Prüfung ausdrücklich als offen festhalten; reine Tests weiterhin erledigen.
- [x] **Schritt 2: Ansicht umbauen.** Auf Modulebene `GROUPS = normalizeGroups(catalog)` rein berechnen. In `init` über `selectGroup` die Startauswahl setzen. In `render` die aktuelle Gruppe erneut gegen `this.groups` auflösen, damit entfernte IDs zum Fallback führen. Zwei Zeilen à 36 mit vertikalem Container erstellen; beide Zeilen horizontal scrollbar, ohne Umbruch und ohne Zusammenquetschen der Buttons. Nicht den gesamten Container horizontal scrollen lassen.
- [x] **Schritt 3: Kategorien einbinden.** Kategorie-Buttons mit IDs `category-${group.id}`, Label und zurückhaltender Anzahl rendern. Handler ruft ausschließlich `selectCategory` auf; unbekannte IDs ignorieren. Aktiver Tab verwendet `foreground`, `hover` und `border`, inaktive Tabs `muted` und bestehende Hover-Werte. Keine grünen Konstanten, keine Erfolgs- oder Akzentfarbe. Der Prompt-Zeile eine von der aktiven Gruppen-ID abhängige Element-ID geben, damit ihre Scrollposition beim Wechsel neu beginnt; dieses Verhalten anschließend nativ überprüfen.
- [x] **Schritt 4: Prompt-Handler und Leerzustände anbinden.** Nur `activeGroup.prompts` rendern; IDs bleiben `prompt-${prompt.id}`. Vorhandene `paste`-/`run`-Handler einschließlich `▶` wiederverwenden. Bei insgesamt null Prompts `No prompts configured`; sonst bei leerer aktiver Gruppe `No prompts in this category`. Untere Tabs auch dann rendern; ohne Gruppen bleibt die untere Zeile leer. Nicht vom leeren oberen Bereich vorzeitig aus `render` zurückkehren. Die Auswahl nach einem Prompt-Klick nicht zurücksetzen.
- [x] **Schritt 5: Alle drei Höhen aktualisieren.** `mod.json.size` auf `72` setzen. In beiden Layouts ausschließlich den Block mit `content.mod === "prompt-bar"` auf `size.px: 72` setzen. Im Estro-Layout bleibt er im Knoten `work` zwischen `work-body` und `status`. Das ältere Layout hat seinen Prompt-Bar-Block auf Wurzelebene und keine Space-/Branch-Statusleiste; dort nur die Höhe ändern und keinen neuen Statusbereich oder strukturellen Layoutumbau hinzufügen. Keine globale Ersetzung von `36`, da andere Buttons diese Größe ebenfalls verwenden.
- [x] **Schritt 6: Quellprüfungen ausführen.** `bun test` und `pnpm run check` müssen bestehen. Die JSON-Dateien müssen parsebar sein und genau einen Prompt-Bar-Block mit Höhe 72 enthalten. Nur tatsächlich geänderte Dateien formatieren; keine pauschalen Änderungen an fremden Dateien erzeugen.
- [ ] **Schritt 7: Kontrollierte native Bedienprüfung durchführen (teilweise geprüft).** Quelländerungen zuerst prüfen. Für die spätere Integrationsprüfung nur die eigene Prompt Bar und isolierte Layoutkopien nach `MODS.md` übertragen; nicht erneut alle Better-Mods installieren oder fremde aktive Layoutdateien überschreiben. Ein reines Kopieren des Mod-Ordners überträgt die Repo-Layouts nicht. Das bisherige Layout nach den Prüfungen wiederherstellen, sofern keine dauerhafte Aktivierung beauftragt ist.

Verbindliche Prüffälle und erwartete Ergebnisse:

| Prüffall                                                                            | Erwartung                                                                                                                                                    |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Start mit endgültigem Katalog                                                       | Erste nicht leere Kategorie aktiv; passende Prompt-Buttons; Tabs und Anzahlen entsprechen der Konfiguration.                                                 |
| Vorhandener Terminalentwurf, danach `Rework` und `Testing` anklicken                | Entwurf und Zwischenablage unverändert; keine Sendung; jeweils nur die gewählten Prompts sichtbar.                                                           |
| Kontrollierter Testagent, Prompt `spec` anklicken                                   | Text `erstelle die spec` über den bisherigen Einfügepfad angehängt, kein Enter; `Spec Driven Dev` bleibt aktiv; Zwischenablage wie bisher wiederhergestellt. |
| `CLI` → `▶ git status` in einem eigens dafür bereitgestellten Testterminal          | Nur `git status` wird dort mit Enter gesendet; Kategorie bleibt aktiv. Keine Sendung an laufende produktive Agenten.                                         |
| Lange Prompt-Liste horizontal scrollen, anschließend Kategorie wechseln             | Obere Zeile beginnt wieder links; untere Zeile behält ihre eigene Scrollposition.                                                                            |
| Schmaler Bereich und vorübergehend langes Label im isolierten Testkatalog           | Beide Zeilen bleiben bei 72 Pixeln nutzbar und getrennt scrollbar, ohne dritte Zeile oder abgeschnittene Buttons.                                            |
| Helles und dunkles Theme                                                            | Aktiver Tab durch normale Theme-Oberfläche, Text und Rahmen erkennbar; keine eigene grüne Hervorhebung.                                                      |
| Leere ausgewählte Gruppe, nur leere Gruppen, `groups: []` im isolierten Testkatalog | Exakte Hinweise gemäß Schritt 4; vorhandene Tabs bleiben sichtbar; Höhe bleibt 72.                                                                           |
| Gültiger Datenwechsel, Umbenennen oder Entfernen aktiver Kategorie                  | Bei weiterlebender View ID-Auswahl/Fallback gemäß Aufgabe 1; bei neu erstellter View dokumentierte Startauswahl.                                             |
| Ungültiger späterer Prompt beim Mod-Neuladen, anschließend Korrektur                | Fehler über Herdr sichtbar; kein teilweise gültiger Katalog und kein irreführender Leerhinweis; Korrektur lädt wieder.                                       |
| Estro und älteres Layout nacheinander                                               | Mod vollständig sichtbar; Estro behält Statusleiste darunter; älteres Layout behält seine bisherige Einbettung.                                              |

Ungültige und leere Testkataloge nur in einer isolierten Testkopie verwenden; den endgültigen Repo-Katalog dafür nicht verändern. `herdr-app check <test-mod-ordner>` muss bestehen, `herdr-app status` darf nach Wiederherstellung gültiger Daten keine neuen Fehler zeigen. Screenshots prüfen und unerledigte Live-Prüfungen im Ergebnis ausdrücklich benennen.

- [x] **Schritt 8: Änderungen prüfen und committen.** Nur die vier Aufgabendateien aufnehmen. Commit-Vorschlag: `feat: show prompt buttons above theme-aware category tabs`.

## Aufgabe 3: Dokumentation und abschließende Abnahme

**Dateien:** `README.md`, `MODS.md`; keine weiteren Produktdateien vorgesehen.

**Schnittstellen:** Beschreibt die fertige Bedienung und Konfiguration aus Aufgaben 1–2. Verändert weder Datenformat noch Installationstechnik.

- [x] **Schritt 1: Bedienung dokumentieren.** Die bisherige Aussage zur flachen Leiste ersetzen: Kategorien unten, Prompts oben, Anzahl pro Kategorie, Start mit erster nicht leerer Gruppe, Auswahl während der View-Lebensdauer, unabhängiges Scrollen und dokumentierte Leerzustände. Festhalten, dass Kategorien und Prompts allein über `prompt-data.js` gepflegt werden; keine konkreten Prompt-Texte in Spec oder Plan übernehmen.
- [x] **Schritt 2: Layouthöhe erklären.** `72` statt `36` für eigene Prompt-Bar-Blöcke dokumentieren. Klarstellen, dass `bun run update-mod` nur Mod-Dateien kopiert und ein installiertes Layout mit weiterhin 36 Pixeln gesondert angepasst oder durch eine sichere Kopie des aktualisierten Repo-Layouts ersetzt werden muss. Die Estro-Position über der Statusleiste und die abweichende Einbettung im älteren Layout korrekt benennen.
- [x] **Schritt 3: Dokumentation gegen den tatsächlichen Code prüfen.** Die README enthält aktuell widersprüchliche Aussagen zur Validierung durch das Kopierskript; die Beschreibung des vorhandenen Kopierwegs in den berührten Abschnitten konsistent halten: Das aktuelle Skript kopiert ohne vorherige Katalogprüfung und akzeptiert keinen `--check`-Modus. Diese Funktion nicht im Rahmen der Kategorien nachrüsten. Neue Inhalte ändern die bisherigen `paste`-/`run`-Regeln nicht.
- [x] **Schritt 4: Abschließende Prüfungen ausführen.** `bun test`, `pnpm run check` und `git diff --check` müssen erfolgreich sein. Keine erneute Installation allein für Dokumentationsänderungen. Bei einem Fehler nur die betroffene Änderung korrigieren und die davon betroffenen Prüfungen wiederholen.
- [x] **Schritt 5: Dokumentation prüfen und committen.** Nur die beiden Dokumentationsdateien aufnehmen. Commit-Vorschlag: `docs: explain prompt categories and two-row layout`.
- [x] **Schritt 6: Ergebnis berichten.** Geänderte Bedienung, unverändert übernommener Katalog, erfolgreiche Quellprüfungen und Ergebnisse oder konkrete Grenzen der nativen Prüfungen nennen. Darlegen, ob nur Repo-Dateien geändert oder auch eine Testinstallation geprüft wurde; keine dauerhafte Aktivierung behaupten, die nicht erfolgt ist.

## Selbstprüfung des Plans

- Spec-Abdeckung: Gruppenprüfung und Auswahl → Aufgabe 1; Ansicht, Theme, Höhe, Terminalziel, Reload und Leerzustände → Aufgabe 2; Pflege und Abnahme → Aufgabe 3. Konkrete Prompt-Inhalte sind keine Planaufgabe.
- Schnittstellen: Die View konsumiert ausschließlich `PromptGroup[]` aus `normalizeGroups` und die ID-Auswahl aus `selectGroup`; vorhandene flache Verbraucher verwenden weiter `normalizeCatalog`.
- Tests: Neue reine Logik wird zuerst durch fehlende Exporte oder falsche Erwartungen rot, dann grün. Native Darstellung und Fokus werden in der echten Laufzeit geprüft; der Browser-Prototyp ersetzt diese Prüfung nicht.
- Abgrenzung: Das ältere Layout besitzt keine Statusleiste; der Plan erhält seine Struktur und ändert nur die erforderliche Höhe. Änderungen am Kopierskript oder neue Validierungsversprechen gehören nicht zur Funktion.
- Ausführungsmethode: Nativ, vom Benutzer beauftragt. Für diese drei aufeinander aufbauenden Aufgaben ist native Umsetzung mit abschließender unabhängiger Prüfung die Empfehlung; Umsetzung mit Subagenten nur bei entsprechender Wahl des Benutzers.
