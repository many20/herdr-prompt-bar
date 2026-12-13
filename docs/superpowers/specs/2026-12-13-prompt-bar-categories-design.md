# Prompt Bar mit zwei Zeilen und Kategorien

Datum: 13.12.2026. Status: Spec-Entwurf zur Prüfung; noch kein Implementierungsauftrag.

## Absicht und Ausgangslage

Mehr Prompts sollen unmittelbar erreichbar sein, ohne alle Einträge gleichzeitig in einer langen Leiste anzuzeigen. Die vorhandene Prompt Bar zeigt derzeit sämtliche Prompts aus allen Gruppen flach in einer horizontal scrollbaren Zeile. Das Datenmodell in `mods/prompt-bar/prompt-data.js` unterstützt bereits Gruppen, die Oberfläche nutzt sie jedoch noch nicht zur Navigation.

Der Benutzer hat einen klickbaren Browser-Entwurf mit zwei Zeilen bestätigt: oben die Prompts der ausgewählten Kategorie, unten die Kategorien. Die grüne Markierung des aktiven Kategorie-Tabs wurde ausdrücklich verworfen. Die Markierung muss zum übrigen Herdr-Theme passen.

Diese Spec beschreibt die technische Kategorienfunktion. Konkrete Prompt-Inhalte werden ausschließlich in `mods/prompt-bar/prompt-data.js` gepflegt und sind weder Bestandteil dieser Spec noch des Umsetzungsplans. Die Oberfläche und die Layouts sind noch nicht umgesetzt.

## Ziele

- Thematisch zwischen Prompts wechseln, mit einem Klick auf eine Kategorie.
- Zwei dauerhaft sichtbare Zeilen: Prompts oben, Kategorien unten.
- Die Auswahl einer Kategorie bleibt nach einem Prompt-Klick erhalten.
- Vorhandene Prompts bleiben mit ihren vollständigen Texten, IDs und Aktionen erhalten.
- Die Darstellung verwendet Herdrs Theme-Farben; der aktive Tab bekommt keine besondere grüne Akzent- oder Erfolgsfarbe.

## Nicht-Ziele und Grenzen

- Keine Untergruppen oder dritte Navigationsebene in dieser Version. Die ursprünglichen TODO-Unterpunkte werden als direkte Prompts ihrer Kategorie umgesetzt.
- Keine Suche, Favoriten, Prompt-Bearbeitung in der Oberfläche oder Platzhalterersetzung.
- Keine Zusammenstellung eines Prompts durch mehrere Kategorieauswahlen.
- Keine neue Vorschau-Eingabe im Produkt. Die Eingabe im Browser-Entwurf diente ausschließlich zum Ausprobieren.
- Keine Speicherung der Kategorieauswahl über einen Mod-Neustart hinweg.
- Kein neuer Browser-, npm- oder Build-Bedarf für den installierten Mod.
- Keine Änderungen am Kopierskript, an Abhängigkeiten oder an anderen Mods, soweit für diese Funktion nicht erforderlich.

Anti-Ziele: Ein Kategorie-Klick darf keinen Text einfügen, keinen Prompt absenden und keine Shell-Aktion auslösen. Ein normaler `paste`-Prompt darf weiterhin kein Enter senden. Die Navigation darf das bisherige Zielterminal nicht durch einen Fokuswechsel verlieren.

## Betrachtete Ansätze

| Ansatz                     | Abwägung                                                                                                                                                              |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Eine Zeile mit Navigation  | Behält die bisherige Höhe bei, benötigt beim Wechsel in andere Kategorien aber einen zusätzlichen Zurück-Schritt.                                                     |
| Zwei Zeilen mit Kategorien | Gewählt. Kategorien und aktuelle Prompt-Auswahl bleiben gleichzeitig erreichbar. Benötigt mehr Höhe. Der Benutzer hat die Kategorien in der unteren Zeile festgelegt. |
| Aufklappende Auswahl       | Benötigt dauerhaft wenig Platz, versteckt aber die Auswahl bis zum Öffnen des Menüs. Für den häufigen direkten Zugriff weniger passend.                               |

## Darstellung und Bedienung

```text
Agenten-Terminal mit vorhandener Eingabe
────────────────────────────────────────────────────────────────────────
brainstorming   spec   plan   native   subagent           ← Prompts
Allgemein   [Spec Driven Dev]   Rework   Testing   AI Factory   CLI
────────────────────────────────────────────────────────────────────────
Space / Branch / vorhandene Statusleiste
```

Die eckigen Klammern zeigen nur die aktive Kategorie; sie sind kein Teil der Beschriftung.

1. Oben werden ausschließlich die Prompts der aktiven Kategorie in Dateireihenfolge gerendert.
2. Unten werden alle Kategorien in Dateireihenfolge gerendert. Neben jedem Label steht zurückhaltend die Anzahl seiner Prompts, wie im bestätigten Entwurf.
3. Ein Kategorie-Klick wechselt nur die obere Auswahl. Der vorhandene Entwurf im Terminal bleibt unverändert. Die Prompt-Zeile beginnt nach einem Wechsel wieder am linken Rand.
4. Ein Prompt-Klick verwendet die bestehenden Einfüge- oder Ausführungshelfer. Die aktive Kategorie bleibt bestehen, sodass mehrere Prompts derselben Kategorie nacheinander erreichbar sind.
5. Beide Zeilen scrollen bei Platzmangel unabhängig horizontal. Es gibt keinen Zeilenumbruch und keine automatisch wachsende dritte Zeile.
6. Die Leiste bleibt unter dem Agenten-Terminal und über der vorhandenen Space-/Branch-Statusleiste im Arbeitsbereich.

### Auswahlzustand und leere Kategorien

Vorgeschlagene Umsetzungsentscheidung: Die Auswahl gehört zur jeweiligen View und wird über die stabile Gruppen-ID geführt. Eine neue View wählt die erste nicht leere Gruppe in Dateireihenfolge. Die Startregel enthält keinen fest eingebauten Kategorienamen.

Normale Renderdurchläufe und Prompt-Klicks erhalten die Auswahl. Wird eine View bei Hot Reload neu erstellt, darf sie zur Startauswahl zurückkehren. Bleibt die View beim Datenwechsel erhalten und existiert ihre Auswahl nicht mehr, wird dieselbe Startregel verwendet. Umbenennen oder Umsortieren einer Gruppe ändert ihre ID nicht.

Leere Gruppen sind weiterhin gültig und als Kategorien mit Anzahl `0` sichtbar. Ist eine davon ausgewählt, zeigt die obere Zeile `No prompts in this category`. Gibt es insgesamt keine Prompts, zeigt sie `No prompts configured`; vorhandene Kategorie-Tabs bleiben sichtbar und die erste Gruppe wird ausgewählt. Bei einem vollständig leeren Gruppen-Array gibt es keine aktive Kategorie und die untere Zeile ist leer. Die Gesamthöhe bleibt in allen Fällen gleich.

### Farben und Höhe

Die Ansicht verwendet ausschließlich die bereits vorhandenen Theme-Werte, insbesondere `surface`, `border`, `muted`, `foreground` und `hover`. Für den aktiven Kategorie-Tab werden `foreground`, ein neutraler Hintergrund aus `hover` und eine Umrandung aus `border` verwendet. Inaktive Tabs verwenden `muted`; ihre Hover-Darstellung orientiert sich an den bestehenden Prompt-Buttons.

Es gibt keine fest codierten Grünwerte, keine Verwendung einer grünen Erfolgsmarkierung und keine zusätzliche Akzentfarbe für die Kategorieauswahl. Auch bei einem anders gefärbten Theme wird die Auswahl ausschließlich aus dessen normalen Oberflächen-, Text- und Rahmenwerten abgeleitet. Kontrast und Rahmen unterscheiden den aktiven Tab auch ohne einen eigenen Farbton.

Vorgeschlagene Umsetzungsentscheidung: Die Leiste bekommt insgesamt `72` logische Pixel, je `36` für die obere und untere Zeile einschließlich ihrer Trennlinien. Dafür werden sowohl `mods/prompt-bar/mod.json` als auch die festen Höhen der Prompt-Bar-Blöcke in `layouts/estro.json` und `layouts/prompt-bar-layout.json` angepasst. Andere Layoutbereiche bleiben bestehen. Die fertige Ansicht wird auf abgeschnittenen Text und fehlenden Platz für die zweite Zeile geprüft.

## Prompt-Katalog

Die Konfiguration bleibt ein deklaratives JavaScript-Modul mit den bestehenden JSDoc-Typen und dem Format `groups: [{ id, label, prompts }]`. Jede Gruppe entspricht genau einem Kategorie-Tab. Jeder Prompt hat weiterhin `id`, `label`, `action` und `text`. Neue Felder oder eine rekursive Struktur sind nicht erforderlich.

### Verbindliche Datenquelle

Gruppen, Reihenfolge, Zuordnung, Labels, Aktionen und vollständige Prompt-Texte werden ausschließlich aus `mods/prompt-bar/prompt-data.js` übernommen. Diese Spec schreibt weder konkrete Prompt-Inhalte noch eine feste Anzahl von Gruppen oder Prompts vor. Änderungen am Katalog erfordern keine Anpassung von Spec oder Plan.

Die Kategorienfunktion verändert keine Prompt-IDs, Labels, Aktionen oder Texte. Die vollständigen Inhalte der bestehenden Konfiguration bleiben erhalten; insbesondere dürfen gekürzte Vorschautexte aus dem Browser-Entwurf sie nicht ersetzen. Das sichtbare `▶` bei `run` wird weiterhin durch die Ansicht ergänzt.

## Logik und Datenprüfung

Die Ansicht muss Gruppen erhalten, statt den Katalog ausschließlich als flache Prompt-Liste zu verwenden. Vorgeschlagene Umsetzungsentscheidung: `prompts.js` bekommt eine reine Funktion `normalizeGroups(value)`, die den gesamten Katalog mit den bisherigen Regeln validiert und eine neue Liste normalisierter Gruppen zurückgibt. Jede Gruppe enthält ihre normalisierten Prompts. Sie verändert die Quelldaten nicht und benötigt keine Herdr-API.

Die bestehende Funktion `normalizeCatalog(value)` bleibt als flacher Adapter über dieselbe Validierung erhalten. So bleiben vorhandene Verbraucher und Tests nutzbar, während `main.js` die gruppierte Ausgabe verwendet. Es gibt keine zweite unabhängig gepflegte Validierung.

Die bisherigen Regeln gelten weiter: erforderliche und unbekannte Felder, nicht leere Labels und Texte, gültige IDs, eindeutige Gruppen-IDs und gruppenübergreifend eindeutige Prompt-IDs sowie ausschließlich `paste` oder `run`. Zeilenenden werden wie bisher auf LF normalisiert; sonst werden Texte nicht verändert. Leere Gruppen und leere Kataloge bleiben gültig. Ein ungültiger Katalog darf nicht teilweise als gültige Auswahl gerendert werden.

Button-Identitäten basieren auf Gruppen- beziehungsweise Prompt-IDs, nicht auf Array-Indizes. Ein Kategoriename hat keine technische Sonderbedeutung; weitere Kategorien lassen sich allein über `prompt-data.js` ergänzen.

Das bisherige Laden durch lokale Modulimporte und Herdrs Mod-Neuladen bleibt bestehen. Für Syntax-, Import- und Datenfehler wird die vorhandene Fehlerbehandlung verwendet; ein ungültiger Katalog wird nicht als bloß leere Kategorie dargestellt. Die Änderung führt keinen neuen Lade- oder Update-Mechanismus ein.

## Terminalverhalten

- `paste`: weiterhin nur in ein fokussiertes Agenten-Terminal einfügen, ohne Enter; vorhandene Leerzeile vor dem Block, Zwischenablage-Wiederherstellung und Sperre gegen paralleles Einfügen bleiben bestehen.
- `run`: weiterhin Text mit Enter an das fokussierte Agenten- oder Shell-Terminal senden, mit `▶` am Button, unveränderter Zwischenablage und bestehender Fehleranzeige.
- Die bestehende Zielauswahl mit Vorrang von `focused().shown` vor `focused().terminal` bleibt bestehen.
- Kategorie-Klicks dürfen die Einfüge- und Ausführungspfade nicht aufrufen. Das Mod bleibt für die Mausbedienung so eingebunden, dass das Agenten-Terminal sein Ziel bleibt.

Die im HTML-Prototyp vorhandene Tastatursteuerung ist keine neue globale Herdr-Tastenkürzel-Zusage. Native Fokus- und Tastaturmöglichkeiten können genutzt werden, soweit sie das Terminalziel erhalten; neue globale Shortcuts gehören nicht zum Umfang.

## Betroffene Dateien bei einer späteren Umsetzung

| Datei                                                                                      | Zweck                                                                                                  |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `mods/prompt-bar/prompt-data.js`                                                           | Vorhandene Datenquelle für Kategorien und Prompts; keine Inhaltsänderung durch die Kategorienfunktion. |
| `mods/prompt-bar/prompts.js`                                                               | Gruppierte Normalisierung und weiterhin flache Kompatibilitätsausgabe.                                 |
| `mods/prompt-bar/main.js`                                                                  | Auswahlzustand, zwei Zeilen, Kategorie-Buttons, Anzahl und Theme-Darstellung.                          |
| `mods/prompt-bar/mod.json`                                                                 | Standardhöhe auf 72 setzen.                                                                            |
| `layouts/estro.json`, `layouts/prompt-bar-layout.json`                                     | Höhe der eingebetteten Prompt Bar auf 72 setzen.                                                       |
| `tests/prompts.test.js`, `tests/prompt-data.test.js`, `tests/fixtures/prompt-catalog.json` | Gruppierung und Auswahlregeln prüfen; Erhalt vorhandener Konfigurationsinhalte nachweisen.             |
| `README.md`, `MODS.md`                                                                     | Zwei Zeilen, Kategorienpflege und erforderliche Layouthöhe dokumentieren.                              |

Bestehende Katalogtests und ihre unabhängigen Textreferenzen bleiben erhalten. Die Kategorienfunktion darf ihre Prüfungen nicht durch einen aus den veränderten Produktdaten generierten Snapshot ersetzen.

Der Browser-Prototyp unter `.superpowers/brainstorm/` ist Anschauungsmaterial, keine Laufzeitdatei und keine zweite Datenquelle. Seine grüne Kategorie-Markierung ist durch die ausdrückliche Theme-Anforderung dieser Spec überholt.

## Prüfung und Abnahmekriterien

1. Die Ansicht zeigt genau zwei Zeilen: Prompts oben, Kategorien unten; darunter bleibt die vorhandene Statusleiste.
2. Kategorien, Reihenfolge, Anzahlen und zugehörige Prompts entsprechen der aktuellen Konfiguration in `prompt-data.js`; es gibt keine im UI fest codierte Katalogliste.
3. Ein Kategorie-Klick zeigt ausschließlich die zugehörigen Prompts, verändert keinen Terminalentwurf und löst keine Sendung oder Zwischenablageänderung aus.
4. Nach einem Prompt-Klick bleibt die ausgewählte Kategorie erhalten. Der eingefügte oder gesendete Text und das Ziel entsprechen dem bisherigen Verhalten.
5. Alle konfigurierten Prompts behalten IDs, Labels, Aktionen und vollständige Texte. Die Kategorienfunktion fügt keine Prompts hinzu und verändert keine Inhalte.
6. Die aktive Kategorie ist in hellen und dunklen Herdr-Themes erkennbar. Sie verwendet normale Oberflächen-, Text- und Rahmenfarben statt einer eigenen grünen Hervorhebung.
7. Bei schmalem Arbeitsbereich bleiben beide Zeilen einzeln horizontal scrollfähig. Text, Buttons und die zweite Zeile sind bei der vorgesehenen Höhe nicht abgeschnitten.
8. Startauswahl, entfernte Auswahl, leere Gruppe und vollständig leerer Katalog verhalten sich wie beschrieben. Zusätzliche Kategorien benötigen keine Änderungen an `main.js`.
9. Gruppierte und flache Normalisierung prüfen dieselben Fehlerfälle, erhalten die Reihenfolge und verändern die Eingabe nicht. Bisherige Tests zu Einfügen, Ausführen, konkurrierenden Klicks und Zielauswahl bestehen weiter.
10. Bei der Umsetzung bestehen `bun test` und die vorhandenen Projektprüfungen (`pnpm run check`). Änderungen an dieser Spec allein erfordern keine Produkt-Tests.
11. Für die spätere Herdr-Integration werden Mod-Prüfung und Sichtprüfung mit beiden Layoutvarianten durchgeführt. Die Auswahl eines Tabs wird ohne Prompt-Versand geprüft; Einfüge- und Ausführungspfade werden ausschließlich in kontrollierten Testzielen geprüft.

## Offene Entscheidungen und Freigabe

Es gibt keine für den Entwurf zwingend offene Produktfrage. Zur Prüfung stehen die hier als Vorschlag gekennzeichneten Umsetzungsentscheidungen: Start mit der ersten nicht leeren Kategorie, Auswahl nur während der View-Lebensdauer, Gesamthöhe 72 sowie die gruppierte Normalisierung mit flachem Adapter. Konkrete Kataloginhalte bleiben ausschließlich in `prompt-data.js`.

Diese Spec ersetzt für diese Funktion die bisherige Festlegung auf eine flache Zeile in der [JavaScript-Konfigurations-Spec](2026-12-13-javascript-prompt-config-design.md). Sie ist kein Implementierungsplan. Die technische Umsetzung erfolgt erst mit einem eigenen Implementierungsauftrag.
