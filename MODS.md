# Herdr-Mods installieren – Anleitung für KI-Agenten

## Auftrag und Zielzustand

Wenn du mit der Installation nach dieser Datei beauftragt wirst, führe die folgenden Schritte aus und prüfe das Ergebnis im laufenden Herdr-Fenster. Diese Datei beschreibt den gewünschten Zustand; leite daraus nicht ab, dass auf dem Zielsystem bereits etwas installiert ist.

Installiere die sieben Better-Mods aus der Tabelle sowie den Mod aus [mods/prompt-bar/](mods/prompt-bar/) in diesem Repo. Dieser Ordner enthält alle Laufzeitdateien unserer Prompt Bar. Aktiviere unser angepasstes [Estro-Layout](layouts/estro.json). Darin stehen links Spaces und Agenten, oben die Tabs mit Files, Changes und Search und rechts das gewählte Panel. Die Prompt-Leiste liegt im Arbeitsbereich unter der Chat-Eingabe und direkt über der Statusleiste mit Space und Branch.

Verwende `layouts/estro.json` aus diesem Repo. Das [Original-Estro](https://github.com/munza/herdr-mods/tree/main/estro) enthält zusätzliche PR- und Issue-Panels; unsere Datei enthält bereits die passenden Referenzen für genau diese Installation. [layouts/prompt-bar-layout.json](layouts/prompt-bar-layout.json) ist die ältere Variante mit Herdrs Standard-Mods und wird für diesen Auftrag nicht benötigt.

## Quellen und Versionen

Upstream: [munza/herdr-mods](https://github.com/munza/herdr-mods), Lizenz Apache-2.0. Verwende den geprüften Commit [`35425e69d48523e8d90cfb7611524b0af8827e24`](https://github.com/munza/herdr-mods/commit/35425e69d48523e8d90cfb7611524b0af8827e24). Die Tabelle nennt dessen Versionen; wechsle nicht stillschweigend auf den neuesten Stand von `main`.

| Mod / Dokumentation                                                            | Ordnername       | Version              | Zweck                                                            |
| ------------------------------------------------------------------------------ | ---------------- | -------------------- | ---------------------------------------------------------------- |
| [Better Sidebar](https://github.com/munza/herdr-mods/tree/main/better-sidebar) | `better-sidebar` | 3.10.0               | Spaces, Agenten, Worktrees, Git-Zweige und PR-Status             |
| [Better Tabs](https://github.com/munza/herdr-mods/tree/main/better-tabs)       | `better-tabs`    | 3.3.0                | Verschiebbare, mehrzeilige Tabs und Panel-Verwaltung             |
| [Better Changes](https://github.com/munza/herdr-mods/tree/main/better-changes) | `better-changes` | 2.7.0                | Git-Status, Staging, Commits und Diffs                           |
| [Better Files](https://github.com/munza/herdr-mods/tree/main/better-files)     | `better-files`   | 1.7.0                | Dateibaum, Vorschau und Übergabe an Agenten                      |
| [Better Icons](https://github.com/munza/herdr-mods/tree/main/better-icons)     | `better-icons`   | 1.0.0                | Material-Datei- und Ordnersymbole für die anderen Mods           |
| [Better Config](https://github.com/munza/herdr-mods/tree/main/better-config)   | `better-config`  | 0.4.0                | Gemeinsamer Einstellungsdialog                                   |
| [Better Search](https://github.com/munza/herdr-mods/tree/main/better-search)   | `better-search`  | 0.1.0                | Suche nach Tabs, Agenten, Befehlen, Dateien, Spaces und Ausgaben |
| [Prompt Bar](README.md)                                                        | `prompt-bar`     | Keine Versionsangabe | Prompt-Buttons aus diesem Repo                                   |

## 1. Zielsystem ermitteln

Die Befehle unten sind für Windows PowerShell geschrieben. Führe sie aus dem Stammverzeichnis dieses Repos und in derselben PowerShell-Sitzung aus, damit die Variablen zwischen den Schritten erhalten bleiben. Auf macOS/Linux übertrage die Dateischritte auf die verfügbare Shell; Verzeichnisstruktur, Versionsbindung, Sicherungen und Prüfungen bleiben gleich.

Benötigt werden Git und Herdr Desktop mit `herdr-app` auf `PATH`. Herdr muss mindestens einmal gestartet worden sein und für die Aktivierung und Sichtprüfung laufen. Getestet wurde diese Zusammenstellung mit Herdr Desktop 0.1.21. Für die Installation werden keine npm-Pakete und keine Go-Helfer benötigt; TypeScript ist nur für die spätere Entwicklung und JSDoc-Prüfung erforderlich. Der installierte Mod benötigt weder Bun noch TypeScript zur Laufzeit.

```powershell
$ErrorActionPreference = 'Stop'
$repoRoot = (Get-Location).Path
$herdrHome = if ($env:HERDR_APP_HOME) { $env:HERDR_APP_HOME } else { Join-Path $HOME '.config/herdr-app' }
$modsDir = Join-Path $herdrHome 'mods'
$layoutsDir = Join-Path $herdrHome 'layouts'
$modNames = @('better-sidebar', 'better-tabs', 'better-changes', 'better-files', 'better-icons', 'better-config', 'better-search')
$commit = '35425e69d48523e8d90cfb7611524b0af8827e24'

Get-Command git, herdr-app -ErrorAction Stop
herdr-app --version
Get-Content -LiteralPath (Join-Path $herdrHome 'AGENTS.md')
$localNotes = Join-Path $herdrHome 'AGENTS.local.md'
if (Test-Path -LiteralPath $localNotes) { Get-Content -LiteralPath $localNotes }
herdr-app status
```

Lies die Herdr-Hinweise und merke dir das bisher aktive Layout aus `status`. Fehlt Herdr oder seine Konfiguration, kläre beziehungsweise erledige diese Voraussetzung vor der Mod-Installation; lege keinen vermeintlich passenden leeren Konfigurationsordner an. Verwende im weiteren Verlauf durchgehend `$herdrHome`, auch wenn `HERDR_APP_HOME` vom Standardpfad abweicht.

Prüfe optional `Get-Command gh` und `gh auth status`. Für die PR-Daten der Sidebar wird eine verfügbare und angemeldete [GitHub CLI](https://cli.github.com/) benötigt. Fehlt sie, installiere trotzdem die Mods und benenne die Einschränkung im Abschlussbericht. Anmeldeschritte übernimmt die Person. Branch PR und Branch Issue gehören nicht zu diesem Auftrag; ihre Panels und die zugehörigen Suchfunktionen `#` und `$` bleiben ungenutzt.

## 2. Quellcode herunterladen und prüfen

```powershell
$sourceDir = Join-Path ([IO.Path]::GetTempPath()) ('herdr-mods-' + [guid]::NewGuid().ToString('N'))
git clone --no-checkout --depth 1 https://github.com/munza/herdr-mods.git $sourceDir
if ($LASTEXITCODE -ne 0) { throw 'Source download failed.' }
git -C $sourceDir fetch --depth 1 origin $commit
if ($LASTEXITCODE -ne 0) { throw 'Pinned commit could not be fetched.' }
git -C $sourceDir checkout --detach $commit
if ($LASTEXITCODE -ne 0) { throw 'Pinned commit could not be checked out.' }
$actualCommit = (git -C $sourceDir rev-parse HEAD).Trim()
if ($actualCommit -ne $commit) { throw 'Unexpected source revision.' }
```

Lies für jeden der sieben Mods `<mod-name>/README.md` und `<mod-name>/RECIPE.md` im heruntergeladenen Stand und prüfe dessen Laufzeitdateien. Beachte insbesondere externe Programme, Dateizugriffe und Plattformunterstützung. Die Sidebar liest Git-Metadaten und fragt PR-Daten mit lokalen `gh`-Zugangsdaten ab; Better Changes stellt Git-Schreibaktionen bereit, die erst durch Bedienung ausgelöst werden.

Die Installationsquelle ist immer `<mod-name>/mods/<mod-name>/`. Kopiere nur diesen Laufzeitordner samt Unterordnern, Icons, Schemas und enthaltenen Lizenzdateien. `estro/mods/` enthält lediglich Verweise. Verwende echte Kopien: Verzeichnislinks können das Nachladen oder die Icon-Anzeige verhindern.

Prüfe vor Änderungen alle Zielordner. Bereits vorhandene Mods dürfen nur aktualisiert werden, wenn sie diese Better-Mods beziehungsweise unsere Prompt Bar sind. Bei einem fremden Mod unter demselben Namen nicht überschreiben; berichte den Namenskonflikt. `better-icons` darf wegen fest eingebauter Asset-Pfade nicht einfach umbenannt werden. Sichere vorhandene Einstellungen und eigene Code-Anpassungen, bevor du bekannte Mods aktualisierst.

## 3. Mods installieren oder aktualisieren

Kurzweg mit Bun: `pnpm run install-better-mods` lädt den oben festgelegten Commit selbst herunter und erledigt Download, Sicherung und Installation der sieben Better-Mods; `pnpm run update-mod` überträgt danach die Prompt Bar. Bei einem Versionswechsel muss auch `COMMIT` in [scripts/install-better-mods.js](scripts/install-better-mods.js) angepasst werden. Die manuellen Schritte bleiben als Alternative bestehen.

Der folgende Block sichert vorhandene Zielordner und erhält bei Better-Mods den bisherigen `settings`-Block. Gleiche lokale Prompt-Anpassungen vor dem Kopieren mit `mods/prompt-bar/prompt-data.js` im Repo ab. Bei einer Migration von der alten Markdown-Version sichere zusätzlich die installierte `prompts.md` und übernimm dortige eigene Änderungen; diese Datei wird künftig nicht mehr gelesen.

```powershell
$backupDir = Join-Path $herdrHome ('backups/mods-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $backupDir, $modsDir, $layoutsDir | Out-Null

foreach ($name in $modNames) {
    $runtime = Join-Path $sourceDir "$name/mods/$name"
    $target = Join-Path $modsDir $name
    $manifestPath = Join-Path $target 'mod.json'
    $manifest = Get-Content -LiteralPath (Join-Path $runtime 'mod.json') -Raw | ConvertFrom-Json
    $savedSettings = $null
    if (Test-Path -LiteralPath $target) {
        $previous = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
        if ($previous.title -ne $manifest.title) { throw "Mod name conflict: $name" }
        Copy-Item -LiteralPath $target -Destination $backupDir -Recurse
        $savedSettings = $previous.settings
    }
    New-Item -ItemType Directory -Force -Path $target | Out-Null
    Get-ChildItem -LiteralPath $runtime -Force | ForEach-Object {
        Copy-Item -LiteralPath $_.FullName -Destination $target -Recurse -Force
    }
    if ($null -ne $savedSettings) {
        $manifest | Add-Member -NotePropertyName settings -NotePropertyValue $savedSettings -Force
        $manifestJson = ($manifest | ConvertTo-Json -Depth 100) + "`n"
        [IO.File]::WriteAllText($manifestPath, $manifestJson, [Text.UTF8Encoding]::new($false))
    }
    Write-Output "Installed $name $($manifest.version)"
}

$promptTarget = Join-Path $modsDir 'prompt-bar'
if (Test-Path -LiteralPath $promptTarget) {
    Copy-Item -LiteralPath $promptTarget -Destination $backupDir -Recurse
}
New-Item -ItemType Directory -Force -Path $promptTarget | Out-Null
$promptSource = Join-Path $repoRoot 'mods/prompt-bar'
Get-ChildItem -LiteralPath $promptSource -Force | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination $promptTarget -Recurse -Force
}
Write-Output "Backups: $backupDir"
```

Prüfe die ausgegebenen Versionen gegen die Tabelle. Der Ablauf kopiert bei erneuter Ausführung in dieselben Mod-Ordner und legt keine zweiten Mod-Kopien an. Bestehende Zusatzdateien werden nicht gelöscht; eine Bereinigung veralteter Dateien erfordert einen gesonderten Abgleich mit der Sicherung.

## 4. Layout einbinden und aktivieren

Das Kopieren der Mods allein genügt nicht: Die meisten haben `place: none` und erscheinen erst durch die passenden Layout-Blöcke. Unser `layouts/estro.json` enthält diese bereits, außerdem einen Search-Button und den Zugang zu Better Config über das Regler-Symbol unten links. Die Reihenfolge im Knoten `work` muss `tabs-row`, `work-body`, `prompt-bar`, `status` sein. Better Icons benötigt keinen eigenen sichtbaren Block.

Kopiere das Repo-Layout unter dem Namen `estro`. Existiert dort ein anderes Layout, lasse es bestehen und verwende einen freien Namen wie `estro-prompt-bar-1`. Damit gehen bei einer erneuten Installation keine persönlichen Layout-Änderungen verloren. Herdrs mitgelieferte Layouts `main`, `terminals` und `win98` werden nicht verändert.

```powershell
$layoutSource = Join-Path $repoRoot 'layouts/estro.json'
$layoutTree = Get-Content -LiteralPath $layoutSource -Raw | ConvertFrom-Json
$expectedLayout = $layoutTree | ConvertTo-Json -Depth 100 -Compress
$layoutName = 'estro'
$suffix = 0
while ($true) {
    $layoutTarget = Join-Path $layoutsDir "$layoutName.json"
    if (-not (Test-Path -LiteralPath $layoutTarget)) {
        Copy-Item -LiteralPath $layoutSource -Destination $layoutTarget
        break
    }
    $existingLayout = Get-Content -LiteralPath $layoutTarget -Raw | ConvertFrom-Json
    if (($existingLayout | ConvertTo-Json -Depth 100 -Compress) -eq $expectedLayout) { break }
    $suffix++
    $layoutName = "estro-prompt-bar-$suffix"
}
Write-Output "Layout: $layoutName ($layoutTarget)"
```

Belasse `keys.json` unverändert; die Funktionen sind über Buttons erreichbar. Übernimm weder die Upstream-Tastenkürzel noch die zusätzlichen Upstream-Panels automatisch.

## 5. Installation prüfen

Prüfe zuerst die installierten Dateien und aktiviere danach das Layout:

```powershell
foreach ($name in ($modNames + @('prompt-bar'))) {
    Write-Output "Checking $name"
    herdr-app check (Join-Path $modsDir $name)
    if ($LASTEXITCODE -ne 0) { throw "Mod check failed: $name" }
}
herdr-app do layout.switch --name $layoutName
herdr-app status
$shotPath = Join-Path ([IO.Path]::GetTempPath()) ('herdr-layout-' + [guid]::NewGuid().ToString('N') + '.png')
herdr-app shot $shotPath
```

Lies die vollständigen Ausgaben: Fehlermeldungen gelten auch dann als Fehler, wenn ein Aufruf Exitcode 0 liefert. `status` muss das gewählte Layout und ein leeres `errors`-Array zeigen. Falls neue Mod-Ordner erst nach einem erneuten App-Start erkannt werden, starte Herdr regulär neu und wiederhole Aktivierung und Prüfung; beende dabei keine Terminals oder Agenten.

Öffne den Screenshot und prüfe zusätzlich im laufenden Fenster:

- Sidebar und Tabs werden dargestellt; Files zeigt einen echten Dateibaum mit farbigen Icons und Changes die Git-Ansicht.
- **Search** öffnet Better Search; das Regler-Symbol unten links öffnet Better Config. Warte, bis dessen Mod-Liste geladen ist.
- Die Prompt-Leiste liegt unter der Chat-Eingabe und über der Space-/Branch-Statusleiste, innerhalb des Arbeitsbereichs.
- Es erscheinen keine Lade- oder Renderfehler. Ein erwartetes **PR unavailable** bei fehlender GitHub CLI wird getrennt davon dokumentiert.

Die Dialoge lassen sich auch mit `herdr-app do mod.open --name better-search` beziehungsweise `herdr-app do mod.open --name better-config` öffnen und durch erneuten Aufruf wieder schließen. Verändere bei der Prüfung keine Git-Dateien, erstelle keine Commits und sende keine Prompts an laufende Agenten.

Berichte abschließend die installierten Versionen, den aktiven Layoutnamen, den Sicherungsordner, das Ergebnis der Mod- und Sichtprüfungen sowie verbleibende Einschränkungen. Bei einem Fehler wechsle mit `herdr-app do layout.switch --name <vorheriger-layoutname>` zum zuvor notierten Layout zurück und berichte den konkreten Fehler. Erkläre die Installation erst nach erfolgreicher Prüfung für abgeschlossen.

## Spätere Änderungen

`pnpm run update-layout` überträgt das vollständige Repo-Estro-Layout, berücksichtigt `HERDR_APP_HOME` und sichert eine vorhandene Datei als `estro.json.backup-<ID>`. Dabei werden lokale Layout-Anpassungen durch die Repo-Version ersetzt. Das aktive Layout wird nicht gewechselt; bei Bedarf anschließend `herdr-app do layout.switch --name estro` ausführen. Mod-Dateien werden weiterhin separat mit `pnpm run update-mod` übertragen.

Prompts und ihre JSDoc-Typen stehen gemeinsam in `mods/prompt-bar/prompt-data.js`. Der Katalog enthält Gruppen und Prompts mit stabilen IDs, Labels, Text und `action: "paste"` oder `action: "run"`. Die Kategorien stehen unten, ihre Prompts darüber, jeweils in Dateireihenfolge. Beide Zeilen scrollen unabhängig. Die Auswahl bleibt während der View-Lebensdauer erhalten. Aktive Tabs verwenden neutrale Theme-Farben. Die Leiste benötigt 72 logische Pixel; bei bestehenden Installationen muss die Layouthöhe separat aktualisiert werden, weil das Kopierskript keine Layouts überträgt. Leere Kataloge zeigen `No prompts configured`. Format, Maskierung und Einrückung sind in [README.md](README.md) erklärt.

Bei Standard-Konfigurationspfad kopiert `bun run update-mod` den gesamten Mod-Ordner ohne Katalogprüfung; das Skript berücksichtigt `HERDR_APP_HOME` derzeit nicht. Bei abweichendem Pfad verwende die expliziten Kopierschritte oben. `pnpm run check` und `pnpm test` führen nach Installation der Entwicklungsabhängigkeiten die separaten Entwicklungsprüfungen aus.

Ungültige Änderungen an einer bereits gültigen installierten Konfiguration lassen die letzte gültige Leiste stehen und erscheinen in Herdrs Fehleranzeige beziehungsweise `herdr-app status`; Korrekturen werden ohne App-Neustart nachgeladen. Die alte Markdown-Datei ist kein Fallback und `{run}` im Label ersetzt keinen expliziten Aktionswert.

Upstream-Updates sind ein eigener Auftrag: neuen Commit und Rezepte prüfen, Versionen aktualisieren, Einstellungen sichern und erhalten und alle Prüfungen wiederholen. Die installierten Mod-Dateien gehören in Herdrs Konfiguration; ein Download-Verzeichnis oder ein erfolgreicher Git-Clone allein ist keine Installation.
