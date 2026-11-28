# Prompt-Leiste – Umsetzungsplan

> **Für agentische Umsetzer:** PFLICHT-SUB-SKILL: superpowers:subagent-driven-development (empfohlen) oder superpowers:executing-plans, Aufgabe für Aufgabe. Schritte nutzen Checkboxen (`- [ ]`).

**Ziel:** Ein herdr-app-Mod mit einer Button-Leiste unten; ein Klick hängt einen Prompt aus `prompts/*.md` an die Eingabe des fokussierten Terminals an, ohne abzuschicken.

**Architektur:** Reine Logik (Dateiliste parsen, Beschriftungen, PowerShell-Skripte bauen) liegt in `prompts.js` ohne Import von `"herdr"` und wird mit `bun test` getestet. `main.js` ist die Ansicht: Sie liest die Liste per PowerShell, beobachtet den Ordner und fügt per Zwischenablage + `terminal.paste` ein.

**Tech-Stack:** herdr-app-Mod-API (`herdr`, `gpui-kit`, `gpui-base`), PowerShell 5.1 für Dateiliste und Zwischenablage, `bun test` für `prompts.js`.

**Spec:** `docs/superpowers/specs/2026-11-28-prompt-bar-design.md`

## Globale Vorgaben

- Mod-Name/Ordner: `prompt-bar`; geladen über Junction `%USERPROFILE%\.config\herdr-app\mods\prompt-bar` → Repo.
- `mod.json`: `{ "place": "bottom", "size": 36 }`.
- Prompt-Ordner zur Laufzeit: `appHome() + "/mods/prompt-bar/prompts"`.
- Button-Beschriftung = Dateiname ohne `.md`, alphabetisch (`localeCompare`).
- Eingefügter Text = `"\n\n"` + Dateiinhalt ohne abschließende Leerzeichen/Zeilenumbrüche.
- Einfügen nur über `run("terminal.paste")` (keine Argumente, wirkt auf das fokussierte Terminal); nie `hc send`.
- Nur Theme-Farben aus `theme()`.
- API-Referenz: `~/.config/herdr-app/AGENTS.md`, `herdr.d.ts`, `gpui-kit.d.ts`; Vorbild für Buttons: `~/.config/herdr-app/mods/peek/main.js`.
- Sprache laut `AGENTS.md`: Code und Kommentare englisch.

## Prüfschwerpunkte

1. Umlaute/Emoji im Prompt (z. B. „Prüfe ä ö ü ß 🚀") müssen unverändert ankommen → `-Encoding UTF8` beim Lesen, UTF-8 beim Sichern/Wiederherstellen; Handtest in Aufgabe 3.
2. Dateinamen mit Apostroph oder Leerzeichen (`Mario's check.md`) dürfen das PowerShell-Skript nicht brechen → Test `psQuote` in Aufgabe 2.
3. Leerer oder fehlender `prompts/`-Ordner zeigt einen Hinweis statt eines Fehlers → Test `promptList("")` in Aufgabe 2, Handtest in Aufgabe 3.
4. Wiederherstellen der Zwischenablage vor dem eigentlichen Einfügen würde den alten Inhalt einfügen → 300 ms warten (`cx.sleep(300)`) vor dem Wiederherstellen; Handtest in Aufgabe 3.
5. Kein fokussiertes Terminal (Fokus z. B. auf einem Dateien-Pane) → nichts passiert, Zwischenablage unangetastet; Handtest in Aufgabe 3.

---

### Aufgabe 1: Spike – Gerüst, Junction und die drei Risiken

Ziel: klären, ob der Ansatz trägt, bevor Logik gebaut wird. Das Gerüst bleibt, der fest verdrahtete Button fliegt in Aufgabe 3 raus.

**Dateien:**
- Erstellen: `mod.json`, `main.js`, `.gitignore` (`node_modules/`)

**Schnittstellen:**
- Erzeugt: Mod `prompt-bar` wird von herdr-app über die Junction geladen.

- [ ] **Schritt 1: Junction anlegen**

Run (cmd): `mklink /J "%USERPROFILE%\.config\herdr-app\mods\prompt-bar" "C:\Users\MarioAdrian\Documents\GitHub\herdr-prompt-bar"`
Erwartet: `Junction created …`

- [ ] **Schritt 2: `mod.json` und minimales `main.js` schreiben**

`main.js`: `export default class PromptBar extends View` mit einem Button „Spike". Klick: `focused()?.terminal` prüfen (null → return), dann per `exec("powershell", ["-NoProfile", "-Command", "Set-Clipboard -Value \"`n`nZeile 1`nZeile 2\""])` setzen und `run("terminal.paste")`. Button-Stil wie `button()` in `mods/peek/main.js`.

- [ ] **Schritt 3: Prüfen**

Run: `herdr-app check "%USERPROFILE%\.config\herdr-app\mods\prompt-bar"` → Exit 0. `herdr-app status` → keine Mod-Fehler. `herdr-app shot %TEMP%\prompt-bar.png` → Leiste unten sichtbar (Bild ansehen).

- [ ] **Schritt 4: Handtest mit Mario (Go/No-Go)**

In Claude Code „Test" tippen, auf „Spike" klicken. Erwartet: Unter „Test" erscheinen Leerzeile, „Zeile 1", „Zeile 2" im selben Terminal; nichts wird abgeschickt. Ergebnis aller drei Risiken (Fokus, kein Abschicken, Junction) als kurze Notiz an Mario melden. Bei No-Go: stoppen und mit Mario neu entscheiden.

- [ ] **Schritt 5: Commit**

```bash
git add mod.json main.js .gitignore
git commit -m "feat: prompt bar skeleton (spike)"
```

---

### Aufgabe 2: `prompts.js` – reine Logik mit Tests

**Dateien:**
- Erstellen: `prompts.js`, `prompts.test.js`

**Schnittstellen:**
- Erzeugt (alle `export`):
  - `labelOf(fileName: string): string` – Dateiname ohne `.md`.
  - `promptList(stdout: string): { label: string, file: string }[]` – eine Datei pro Zeile (`\r?\n`), leere Zeilen und Nicht-`.md` verwerfen, nach `label` sortiert.
  - `psQuote(text: string): string` – PowerShell-Literal in einfachen Anführungszeichen; `'`, `‘`, `’`, `‚`, `‛` werden verdoppelt (wie in `mods/files/main.js`).
  - `listScript(dir: string): string` – `[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false); Get-ChildItem -LiteralPath <psQuote(dir)> -Filter *.md -File -Name`
  - `saveClipboardScript(): string` – `[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes([string](Get-Clipboard -Raw)))`
  - `setClipboardScript(path: string): string` – `Set-Clipboard -Value ("`n`n" + (Get-Content -Raw -Encoding UTF8 -LiteralPath <psQuote(path)>).TrimEnd())`
  - `restoreClipboardScript(base64: string): string` – `Set-Clipboard -Value ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('<base64>')))`

- [ ] **Schritt 1: Failing Tests schreiben**

```js
import { test, expect } from "bun:test";
import { labelOf, promptList, psQuote, listScript, setClipboardScript, restoreClipboardScript } from "./prompts.js";

test("labelOf strips .md", () => expect(labelOf("Enhance prompt.md")).toBe("Enhance prompt"));
test("promptList sorts, ignores non-md and blanks", () =>
  expect(promptList("b.md\r\n.gitkeep\r\n\r\nA.md\n")).toEqual([
    { label: "A", file: "A.md" },
    { label: "b", file: "b.md" },
  ]));
test("promptList of empty output is empty", () => expect(promptList("")).toEqual([]));
test("psQuote doubles straight and smart quotes", () => expect(psQuote("Mario's ’x")).toBe("'Mario''s ’’x'"));
test("listScript quotes the folder", () => expect(listScript("C:/a b/p")).toContain("-LiteralPath 'C:/a b/p' -Filter *.md -File -Name"));
test("setClipboardScript prefixes a blank line and reads UTF-8", () => {
  const s = setClipboardScript("C:/p/it's.md");
  expect(s).toContain('"`n`n" + (Get-Content -Raw -Encoding UTF8 -LiteralPath \'C:/p/it\'\'s.md\').TrimEnd()');
});
test("restoreClipboardScript embeds base64", () => expect(restoreClipboardScript("QQ==")).toContain("FromBase64String('QQ==')"));
```

- [ ] **Schritt 2: Tests laufen lassen, Fehlschlag prüfen**

Run: `bun test`
Erwartet: FAIL, `prompts.js` fehlt.

- [ ] **Schritt 3: `prompts.js` mit den Signaturen oben umsetzen**

- [ ] **Schritt 4: Tests laufen lassen**

Run: `bun test`
Erwartet: 7 pass, 0 fail.

- [ ] **Schritt 5: Commit**

```bash
git add prompts.js prompts.test.js
git commit -m "feat: prompt list and clipboard script helpers"
```

---

### Aufgabe 3: `main.js` – echte Leiste mit Ordner-Beobachtung und Einfügen

**Dateien:**
- Ändern: `main.js` (Spike-Button ersetzen)
- Erstellen: `README.md` (Deutsch: Zweck in einem Satz, Junction-Befehl aus den globalen Vorgaben, „Prompt hinzufügen = `.md` in `prompts/` ablegen", Grenzen: nur Windows, nur Text in der Zwischenablage wird wiederhergestellt, `bun test`)
- Erstellen: `prompts/Enhance prompt.md` (Inhalt = Abschnitt ab „## Instructions:" aus `C:\Users\MarioAdrian\Documents\GitHub\ticket-handler-app\PROMPTS.md`, ohne die URL-Zeile)

**Schnittstellen:**
- Verbraucht: alle Exporte aus `prompts.js` (Aufgabe 2).
- Erzeugt: `PromptBar`-Methoden `reload(): Promise<void>`, `insert(file: string, cx): Promise<void>`.

- [ ] **Schritt 1: `reload()` umsetzen**

`exec("powershell", ["-NoProfile", "-Command", listScript(dir)])`; `code !== 0` → Liste leer (fehlender Ordner = keine Prompts). Ergebnis in `this.items` via `promptList(stdout)`. `init` ruft `reload()` und startet, wenn `!checking()`, die Schleife `cx.spawn(async (cx) => { for (;;) { await this.watch; …reload(); cx.notify(); } })` mit `this.watch = watchFolder(dir)` neu pro Durchlauf; `View.close(cx)` ruft `this.watch?.cancel()`.

- [ ] **Schritt 2: `insert(file, cx)` umsetzen**

Ablauf: `focused()?.terminal` null → return. `saved = (await ps(saveClipboardScript())).stdout.trim()`. `await ps(setClipboardScript(dir + "/" + file))`; bei `code !== 0` abbrechen (Zwischenablage nicht wiederherstellen nötig, sie wurde nicht geändert). `run("terminal.paste")`. `await cx.sleep(300)`. Wenn `saved` nicht leer: `await ps(restoreClipboardScript(saved))`. Kommentar: `// shortcut: restores text only; an image or empty clipboard keeps the prompt, upgrade if that bothers in practice`.
`ps(script)` = lokale Hilfsfunktion um `exec("powershell", ["-NoProfile", "-Command", script])`.

- [ ] **Schritt 3: `render()` umsetzen**

`h_flex` über volle Breite, Theme-Farben, ein Button pro `this.items` (Stil wie `peek`), Klick → `cx.spawn((cx) => this.insert(item.file, cx))`. Leere Liste → gedimmter Text `No prompts in prompts/`. Überlauf: `overflow_x_scroll` falls verfügbar, sonst abschneiden.

- [ ] **Schritt 4: Automatisch prüfen**

Run: `bun test` → alle grün. `herdr-app check "%USERPROFILE%\.config\herdr-app\mods\prompt-bar"` → Exit 0. `herdr-app status` → keine Mod-Fehler. `herdr-app shot %TEMP%\prompt-bar.png` → Button „Enhance prompt" sichtbar.

- [ ] **Schritt 5: Handtest (mit Mario)**

1. Text in Zwischenablage kopieren („ALT"). In Claude Code „Mein Prompt" tippen, „Enhance prompt" klicken → Block erscheint unter einer Leerzeile, nichts abgeschickt. Strg+V woanders → „ALT".
2. `prompts/Umlaute ä.md` mit „Prüfe ä ö ü ß 🚀" anlegen → Button erscheint ohne Neustart; Klick fügt den Text unverändert ein.
3. `prompts/Mario's check.md` anlegen → Button erscheint, Klick funktioniert.
4. Fokus auf ein Nicht-Terminal-Pane, Klick → nichts passiert.
5. Testdateien aus 2 und 3 löschen → Buttons verschwinden.

- [ ] **Schritt 6: Commit**

```bash
git add main.js README.md "prompts/Enhance prompt.md"
git commit -m "feat: prompt bar buttons from prompts folder"
```

