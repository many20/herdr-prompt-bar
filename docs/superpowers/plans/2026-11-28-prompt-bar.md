# Prompt-Leiste – Umsetzungsplan

> **Für agentische Umsetzer:** PFLICHT-SUB-SKILL: superpowers:subagent-driven-development (empfohlen) oder superpowers:executing-plans, Aufgabe für Aufgabe. Schritte nutzen Checkboxen (`- [ ]`).

**Ziel:** Ein herdr-app-Mod mit einer Button-Leiste unten; ein Klick hängt einen Prompt aus `prompts.md` an die Eingabe des fokussierten Terminals an, ohne abzuschicken.

**Architektur:** Reine Logik (Markdown parsen, eingefügten Text bauen) liegt in `prompts.js` ohne Import von `"herdr"` und wird mit `bun test` getestet. `main.js` ist die Ansicht: liest `prompts.md` mit `readTextFile`, beobachtet den Mod-Ordner und fügt über die GPUI-Zwischenablage + `terminal.paste` ein.

**Tech-Stack:** herdr-app-Mod-API (`herdr`, `gpui-kit`, `gpui-base`); `bun test` nur als Entwicklungswerkzeug für `prompts.js`.

**Spec:** `docs/superpowers/specs/2026-11-28-prompt-bar-design.md`

## Globale Vorgaben

- Plattformübergreifend, keine Abhängigkeiten: kein `exec`, kein PowerShell, kein Node, keine npm-Pakete im Mod.
- Mod-Name/Ordner: `prompt-bar`; Installation = Kopie von `mod.json`, `main.js`, `prompts.js`, `prompts.md` nach `~/.config/herdr-app/mods/prompt-bar/` (wie alle herdr-app-Mods; Links lädt herdr-app, bemerkt dort aber keine Änderungen).
- Einfügen nur, wenn das fokussierte Terminal ein Agent ist: `agents().some((a) => a.address === focused()?.terminal)`. In normalen Shells ohne Bracketed Paste würde jede Zeile ausgeführt. `focused().agent` taugt dafür nicht, es meldet nur Agent-Blöcke.
- `mod.json`: `{ "place": "bottom", "size": 36 }`.
- Prompt-Datei zur Laufzeit: `appHome() + "/mods/prompt-bar/prompts.md"`.
- Format: `## <Name>` beginnt einen Prompt; Text davor ignoriert; Reihenfolge wie in der Datei.
- Eingefügter Text = `"\n\n"` + Prompt (ohne führende/abschließende Leerzeilen).
- Zwischenablage nur über `cx.read_from_clipboard()` / `cx.write_to_clipboard(text)`; Einfügen nur über `run("terminal.paste")`; nie `hc send`.
- Nur Theme-Farben aus `theme()`.
- API-Referenz: `~/.config/herdr-app/AGENTS.md`, `herdr.d.ts`, `gpui-kit.d.ts`; Vorbild für Buttons: `~/.config/herdr-app/mods/peek/main.js`.

## Prüfschwerpunkte

1. Wiederherstellen der Zwischenablage vor dem eigentlichen Einfügen würde den alten Inhalt einfügen → `await cx.sleep(300)` vor dem Wiederherstellen; Handtest in Task 3.
2. `prompts.md` fehlt oder hat keine `## `-Überschrift → Hinweis in der Leiste statt Fehler → Tests `parsePrompts(null)` / ohne Überschrift in Task 2.
3. Windows-Zeilenenden (`\r\n`) in `prompts.md` dürfen nicht als `\r` im Prompt landen → Test in Task 2.
4. `###`-Unterüberschriften im Prompt-Text dürfen keinen neuen Button erzeugen → Test in Task 2.
5. Fokus auf einem Nicht-Terminal-Panel (z. B. Files) → Einfügen ins zuletzt benutzte Terminal (Herdr hält dort den Fokus); Handtest in Task 3.

---

### Task 1: Spike – Gerüst, Installation und die Risiken

Ziel: klären, ob der Ansatz trägt, bevor Logik gebaut wird. Das Gerüst bleibt, der fest verdrahtete Button fliegt in Task 3 raus.

**Dateien:**

- Erstellen: `mod.json`, `main.js`, `.gitignore` (`node_modules/`)

**Schnittstellen:**

- Erzeugt: Mod `prompt-bar` wird von herdr-app aus `mods/prompt-bar/` geladen.

- [ ] **Schritt 1: Mod-Ordner anlegen und Dateien kopieren**

Run: `mkdir -p ~/.config/herdr-app/mods/prompt-bar && cp mod.json main.js ~/.config/herdr-app/mods/prompt-bar/` (nach jeder Änderung erneut kopieren)
Erwartet: Der Ordner enthält `mod.json` und `main.js`.

- [ ] **Schritt 2: `mod.json` und minimales `main.js` schreiben**

`main.js`: `export default class PromptBar extends View` mit einem Button „Spike" (Stil wie `button()` in `mods/peek/main.js`). Klick-Handler `(event, cx)`: `focused()?.terminal` null → return; `cx.write_to_clipboard("\n\nZeile 1\nZeile 2")`; `run("terminal.paste")`.

- [ ] **Schritt 3: Prüfen**

Run: `herdr-app check "%USERPROFILE%\.config\herdr-app\mods\prompt-bar"` → Exit 0. `herdr-app status` → keine Mod-Fehler. `herdr-app shot %TEMP%\prompt-bar.png` → Leiste unten sichtbar (Bild ansehen).

- [ ] **Schritt 4: Handtest mit Mario (Go/No-Go)**

In Claude Code „Test" tippen, auf „Spike" klicken. Erwartet: Unter „Test" erscheinen Leerzeile, „Zeile 1", „Zeile 2" im selben Terminal; nichts wird abgeschickt. Ergebnis der Risiken aus der Spec (Fokus, kein Abschicken, Zwischenablage im Handler) an Mario melden. Bei No-Go: stoppen und mit Mario neu entscheiden.

- [ ] **Schritt 5: Commit**

```bash
git add mod.json main.js .gitignore
git commit -m "feat: prompt bar skeleton (spike)"
```

---

### Task 2: `prompts.js` – Parser mit Tests

**Dateien:**

- Erstellen: `prompts.js`, `prompts.test.js`

**Schnittstellen:**

- Erzeugt (alle `export`):
  - `parsePrompts(markdown: string | null): { label: string, text: string }[]` – Zeilen per `\r?\n`; eine Zeile `^## (.+)$` beginnt einen Prompt (Label getrimmt); Text bis zur nächsten solchen Zeile, getrimmt; Text vor der ersten Überschrift verworfen; Prompts mit leerem Text verworfen; `null` → `[]`.
  - `blockText(text: string): string` – `"\n\n" + text`.

- [ ] **Schritt 1: Failing Tests schreiben**

```js
import { test, expect } from "bun:test";
import { parsePrompts, blockText } from "./prompts.js";

test("parses headings in file order and ignores preamble", () =>
  expect(parsePrompts("Notes\n## Enhance\nDo A\n\n## Review\nDo B\n")).toEqual([
    { label: "Enhance", text: "Do A" },
    { label: "Review", text: "Do B" },
  ]));
test("keeps ### subheadings inside the prompt", () =>
  expect(parsePrompts("## X\n### Steps\n1. a")).toEqual([{ label: "X", text: "### Steps\n1. a" }]));
test("normalizes CRLF", () => expect(parsePrompts("## X\r\nline 1\r\nline 2\r\n")[0].text).toBe("line 1\nline 2"));
test("missing file or no headings gives no prompts", () => {
  expect(parsePrompts(null)).toEqual([]);
  expect(parsePrompts("just text")).toEqual([]);
});
test("drops empty prompts", () => expect(parsePrompts("## Empty\n\n## Full\nx")).toEqual([{ label: "Full", text: "x" }]));
test("blockText prefixes a blank line", () => expect(blockText("Do A")).toBe("\n\nDo A"));
```

- [ ] **Schritt 2: Tests laufen lassen, Fehlschlag prüfen**

Run: `bun test`
Erwartet: FAIL, `prompts.js` fehlt.

- [ ] **Schritt 3: `prompts.js` mit den Signaturen oben umsetzen**

- [ ] **Schritt 4: Tests laufen lassen**

Run: `bun test`
Erwartet: 6 pass, 0 fail.

- [ ] **Schritt 5: Commit**

```bash
git add prompts.js prompts.test.js
git commit -m "feat: parse prompts.md"
```

---

### Task 3: `main.js` – echte Leiste, Beobachtung, Einfügen, README

**Dateien:**

- Ändern: `main.js` (Spike-Button ersetzen)
- Erstellen: `prompts.md` (kurzer Hinweis oben, dann `## Enhance prompt` mit dem Abschnitt ab „## Instructions:" aus `C:\Users\MarioAdrian\Documents\GitHub\ticket-handler-app\PROMPTS.md` ohne die URL-Zeile; dessen eigene `##`-Überschriften zu `###` herabstufen)
- Erstellen: `README.md` (Deutsch: Zweck in einem Satz, Kopierbefehle für Windows und macOS/Linux, Format von `prompts.md`, Grenze: nur Text in der Zwischenablage wird wiederhergestellt, `bun test`)

**Schnittstellen:**

- Verbraucht: `parsePrompts`, `blockText` aus `prompts.js` (Task 2).
- Erzeugt: `PromptBar`-Methoden `reload(): Promise<void>`, `insert(text: string, cx): Promise<void>`.

- [ ] **Schritt 1: `reload()` und Beobachtung umsetzen**

`this.items = parsePrompts(await readTextFile(file))`. `init` ruft `reload()`; wenn `!checking()`: `cx.spawn(async (cx) => { for (;;) { this.watch = watchFolder(dir); await this.watch; await this.reload(); cx.notify(); } })`. `close(cx)` ruft `this.watch?.cancel()`.

- [ ] **Schritt 2: `insert(text, cx)` umsetzen**

Ablauf in `createInserter()` aus `prompts.js` (testbar, I/O wird hineingegeben): Läuft schon ein Einfügen oder ist kein Agent fokussiert → return. `saved = read()`; `write(blockText(text))`; `paste()`; `await sleep(300)`; im `finally` `saved` zurückschreiben (falls nicht `undefined`) und die Sperre lösen. `main.js` liefert das I/O: `hasTarget` = Agent-Prüfung aus den globalen Vorgaben, `read`/`write` = `cx.read_from_clipboard`/`cx.write_to_clipboard`, `paste` = `run("terminal.paste")`, `sleep` = `cx.sleep`. Tests in `prompts.test.js`: Block einfügen und wiederherstellen; zweiter Klick während eines laufenden wird ignoriert; Fehler beim Einfügen stellt trotzdem wieder her; ohne Agent passiert nichts. Kommentar: `// shortcut: restores text only; an image or empty clipboard keeps the prompt, upgrade if that bothers in practice`.

- [ ] **Schritt 3: `render()` umsetzen**

`h_flex` über volle Breite, Theme-Farben, ein Button pro `this.items` (Stil wie `peek`), Klick → `cx.spawn((cx) => this.insert(item.text, cx))`. Leere Liste → gedimmter Text `No prompts in prompts.md`. Überlauf: horizontal scrollen, falls `gpui-kit` es anbietet, sonst abschneiden.

- [ ] **Schritt 4: Automatisch prüfen**

Run: `bun test` → alle grün. `herdr-app check "%USERPROFILE%\.config\herdr-app\mods\prompt-bar"` → Exit 0. `herdr-app status` → keine Mod-Fehler. `herdr-app shot %TEMP%\prompt-bar.png` → Button „Enhance prompt" sichtbar.

- [ ] **Schritt 5: Handtest (mit Mario)**

1. „ALT" in die Zwischenablage kopieren. In Claude Code „Mein Prompt" tippen, „Enhance prompt" klicken → Block erscheint unter einer Leerzeile, nichts abgeschickt. Strg+V woanders → „ALT".
2. In `prompts.md` `## Umlaute` mit „Prüfe ä ö ü ß 🚀" ergänzen und speichern → Button erscheint ohne Neustart; Klick fügt den Text unverändert ein.
3. Fokus auf ein Nicht-Terminal-Panel (z. B. Files), Klick → Text landet im zuletzt benutzten Terminal.
4. Testeintrag aus 2 löschen → Button verschwindet.

- [ ] **Schritt 6: Commit**

```bash
git add main.js prompts.md README.md
git commit -m "feat: prompt bar buttons from prompts.md"
```

---

### Task 4: Modus `{run}` – Prompt im fokussierten Terminal ausführen

Spec: Abschnitt „Modus pro Prompt: `{run}`".

**Dateien:**

- Ändern: `prompts.js`, `prompts.test.js`, `main.js`, `README.md`, `prompts.md` (ein Beispiel `## git status {run}` mit `git status`)

**Schnittstellen:**

- Ändert: `parsePrompts(markdown) → { label: string, text: string, run: boolean }[]` – Überschrift endet auf ` {run}` → `run: true`, Beschriftung ohne ` {run}`; sonst `run: false`.
- Erzeugt (nach Review): `focusTarget(focus) → shown ?? terminal ?? null` (auch für die Agent-Prüfung) und `createRunner() → run(text, io)`: eine Ausführung gleichzeitig, abgelehnte Sendung → `notify(String(err))`; `io` = `io = { terminal(): string | null, send(terminal, text): Promise<{ code, stdout, stderr }>, notify(message: string) }` – kein Terminal → return; `send`; Exit-Code ≠ 0 → `notify(stderr || stdout)`.
- `main.js`: Ausführ-Buttons mit `▶ ` vor der Beschriftung; Klick → `run` mit `terminal` = `focusTarget(focused())`, `send` = `hc(["send", terminal, text])`, `notify` = `notify({ title: "Prompt bar", body: message, level: "error" })`; sonst wie bisher `insert`.

- [ ] **Schritt 1: Failing Tests schreiben** – bestehende `parsePrompts`-Erwartungen um `run: false` ergänzen; neu: „`{run}` suffix marks a run prompt and is stripped from the label", „other braces stay in the label", „runPrompt sends the text to the focused terminal", „runPrompt does nothing without a terminal", „runPrompt notifies when send fails".
- [ ] **Schritt 2: `bun test` → FAIL** (fehlendes `run` / `runPrompt`).
- [ ] **Schritt 3: `prompts.js` umsetzen.**
- [ ] **Schritt 4: `bun test` → alle grün.**
- [ ] **Schritt 5: `main.js`, `README.md`, `prompts.md` anpassen, kopieren, `herdr-app check` → Exit 0, Screenshot zeigt `▶ git status`.**
- [ ] **Schritt 6: Handtest mit Mario** – im `pwsh`-Terminal `▶ git status` klicken → läuft und zeigt die Ausgabe; „Enhance prompt" im pwsh weiterhin ohne Wirkung.
- [ ] **Schritt 7: Commit** `feat: {run} prompts execute in the focused terminal`
