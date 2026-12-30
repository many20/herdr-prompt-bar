# Editor-Button Implementierungsplan

> **Für agentische Umsetzer:** PFLICHT-SUB-SKILL: superpowers:subagent-driven-development oder superpowers:executing-plans, Aufgabe für Aufgabe. Schritte nutzen Checkboxen (`- [ ]`).

**Ziel:** Ein Icon-Button links in der Kategorie-Zeile öffnet den Ordner des aktiven Terminals in VS Code, RSCode oder Zed; Rechtsklick wechselt den Editor.

**Architektur:** Suche, Auswahl, Zielordner und Start liegen als testbare Funktionen ohne `herdr`-Import in `mods/prompt-bar/editors.js`. `main.js` sucht die Editoren einmal in `init()`, zeichnet den Button als Auslöser eines `Popover` und speichert die Auswahl mit `setShared`.

**Tech Stack:** Herdr-Mod-API (`herdr`, `gpui-kit`, `gpui-base`), Bun-Tests, Oxlint/Oxfmt.

**Spec:** `docs/superpowers/specs/2026-12-30-editor-button-design.md`

## Globale Vorgaben

- Reihenfolge und Befehle: VS Code (`code`), RSCode (`rscode`), Zed (`zed`). Nur gefundene Editoren anzeigen; ohne Treffer kein Button.
- Tooltip und `accessibility_label`: `In <Label> öffnen · Rechtsklick: Editor wechseln`.
- Eine Auswahl für alle Projekte, gespeichert unter `prompt-bar.editor`.
- Remote-Terminals öffnen nie einen lokalen Ordner.
- Ordner immer als einzelnes Argument an `exec`, nie über `cmd /c` oder eine zusammengesetzte Befehlszeile.
- Läuft unter Windows, Linux und macOS: Suche mit `where.exe`, sonst mit `which`; gestartet wird unter Windows der gefundene Dateiname (`where.exe` verfälscht Umlaute in Ordnern), sonst der Pfad.
- Keine neuen Abhängigkeiten. Code und Kommentare englisch, Doku und sichtbare Texte dieses Buttons deutsch. Zeilenenden LF.

## Review-Fokus

1. `where` nennt zuerst das Shell-Skript `code` ohne Endung, das Windows nicht starten kann → `code.cmd` wählen. Test in Task 1.
2. Remote-Terminal mit gleichnamigem lokalem Ordner → Meldung statt falschem Ordner. Test in Task 1.
3. Das offene Menü nimmt dem Terminal den Fokus → Ziel beim Öffnen des Menüs merken. Test in Task 2.
4. Gemerkter Editor wurde deinstalliert → erster gefundener. Test in Task 1.
5. Editor startet nicht oder `exec` wirft → Meldung, kein stiller Fehlschlag. Test in Task 1.

---

### Task 1: Editor-Logik

**Dateien:**

- Neu: `mods/prompt-bar/editors.js`
- Test: `tests/editors.test.js`

**Schnittstellen:**

- Nutzt: `focusTarget(focus)` aus `mods/prompt-bar/prompts.js`.
- Erzeugt:
  - `EDITORS: { id, label, command }[]`
  - `findEditors(exec): Promise<{ id, label, command, path }[]>`
  - `selectEditor(editors, savedId): Editor | null`
  - `terminalFolder(focus, terminals): { folder: string } | { error: string }`
  - `openEditor(editor, target, io): Promise<void>` mit `target` aus `terminalFolder` und `io: { exec(command, args), notify(message) }`

- [ ] **Schritt 1: Fehlschlagende Tests schreiben**

```js
const BIN = "C:\\Users\\Jo Ä\\bin";
const ok = (stdout) => ({ code: 0, stdout, stderr: "" });
const missing = { code: 1, stdout: "", stderr: "not found" };

test("finds installed editors in order and skips the extensionless shell script", async () => {
  const calls = [];
  const found = await findEditors(async (command, args) => {
    calls.push([command, ...args]);
    if (args[0] === "$PATH:code") return ok(`${BIN}\\code\r\n${BIN}\\code.cmd\r\n`);
    if (args[0] === "$PATH:zed") return ok(`${BIN}\\zed.exe\r\n`);
    return missing;
  });
  expect(calls).toContainEqual(["where.exe", "$PATH:rscode"]);
  expect(found.map(({ id, path }) => [id, path])).toEqual([
    ["vscode", `${BIN}\\code.cmd`],
    ["zed", `${BIN}\\zed.exe`],
  ]);
});

test("falls back to which where where.exe does not exist", async () => {
  const found = await findEditors(async (command, args) => {
    if (command === "where.exe") throw new Error("not found");
    return args[0] === "zed" ? ok("/usr/bin/zed\n") : missing;
  });
  expect(found.map(({ path }) => path)).toEqual(["/usr/bin/zed"]);
});

test("a lookup that cannot run counts as not installed", async () => {
  const fail = async () => {
    throw new Error("no");
  };
  expect(await findEditors(fail)).toEqual([]);
});

test("keeps the saved editor and falls back to the first installed one", () => {
  const editors = [{ id: "vscode" }, { id: "rscode" }];
  expect(selectEditor(editors, "rscode").id).toBe("rscode");
  expect(selectEditor(editors, "zed").id).toBe("vscode");
  expect(selectEditor([], "zed")).toBeNull();
});

test("resolves the live folder, a shown replacement and rejects remote terminals", () => {
  const terminals = [{ address: "t2", cwd: "C:\\shown" }];
  const focus = { terminal: "t1", shown: null, cwd: "C:\\work tree" };
  expect(terminalFolder(focus, terminals)).toEqual({ folder: "C:\\work tree" });
  expect(terminalFolder({ ...focus, shown: "t2" }, terminals)).toEqual({ folder: "C:\\shown" });
  const remote = { error: "Remote-Ordner können nicht lokal geöffnet werden." };
  expect(terminalFolder({ ...focus, terminal: "vps/t1" }, terminals)).toEqual(remote);
  expect(terminalFolder({ ...focus, shown: "vps/t2" }, terminals)).toEqual(remote);
  const unknown = { error: "Der Ordner des aktiven Terminals ist unbekannt." };
  expect(terminalFolder(null, terminals)).toEqual(unknown);
  expect(terminalFolder({ ...focus, cwd: null }, terminals)).toEqual(unknown);
  expect(terminalFolder({ ...focus, shown: "t9" }, terminals)).toEqual(unknown);
});

test("passes the folder as one argument and reports every failure", async () => {
  const editor = { label: "VS Code", path: `${BIN}\\code.cmd` };
  const folder = "C:\\a b & 100%PATH% ä";
  const calls = [];
  const messages = [];
  const notify = (message) => messages.push(message);
  const io = (result) => ({
    notify,
    exec: async (...args) => {
      calls.push(args);
      if (result instanceof Error) throw result;
      return result;
    },
  });
  await openEditor(editor, { folder }, io(ok("")));
  expect(calls).toEqual([[editor.path, [folder]]]);
  expect(messages).toEqual([]);
  await openEditor(editor, { error: "Remote" }, io(ok("")));
  expect(calls).toHaveLength(1);
  await openEditor(editor, { folder }, io({ code: 1, stdout: "", stderr: "broken" }));
  await openEditor(editor, { folder }, io(new Error("gone")));
  expect(messages).toEqual([
    "Remote",
    "VS Code konnte nicht geöffnet werden: broken",
    "VS Code konnte nicht geöffnet werden: Error: gone",
  ]);
});
```

- [ ] **Schritt 2:** `bun test tests/editors.test.js` → FAIL, Modul fehlt.
- [ ] **Schritt 3: `editors.js` umsetzen**
  - Suche je Befehl: `exec("where.exe", ["$PATH:" + command])`, erste Zeile mit Endung `.exe`, `.cmd` oder `.bat`. Wirft der Aufruf, `exec("which", [command])` und erste nicht leere Zeile. Code ≠ 0 oder erneuter Fehler heißt nicht installiert.
  - `$PATH:` verhindert Treffer im aktuellen Ordner; als kurzen Kommentar festhalten.
  - Adressen auf anderen Maschinen haben die Form `machine/address`; `/` in `focusTarget(focus)` heißt remote.
  - Bei `shown` den `cwd` aus `terminals`, sonst `focus.cwd`.
- [ ] **Schritt 4:** `bun test tests/editors.test.js` → PASS; `pnpm run check` → Exit 0.
- [ ] **Schritt 5: Commit**

```bash
git add mods/prompt-bar/editors.js tests/editors.test.js
git commit -m "feat: add editor lookup and launch helpers"
```

### Task 2: Button, Menü und Doku

**Dateien:**

- Neu: `mods/prompt-bar/icons/vscode.svg`, `rscode.svg`, `zed.svg`
- Ändern: `mods/prompt-bar/main.js`, `tests/prompt-bar-view.test.js`, `README.md`

**Schnittstellen:** Nutzt alle Funktionen aus Task 1.

- [ ] **Schritt 1: Mocks erweitern** in `tests/prompt-bar-view.test.js`
  - `gpui-kit`: `svg: (path) => element().path(path)`; `gpui-base`: `Popover: { new: (id) => element().id(id) }`.
  - `herdr`: `exec` liefert `live.exec(...args)`, Vorgabe `{ code: 1, stdout: "", stderr: "" }`; `shared: (key) => live.shared[key]`; `setShared` schreibt nach `live.shared`.
  - `cx` in `view()`: zusätzlich `notify() {}` und `focus_handle: () => ({})`.
  - Vorhandene Tests bleiben unverändert: Ohne Editor bleibt die untere Zeile wie bisher.

- [ ] **Schritt 2: Fehlschlagende Tests schreiben**

```js
const EDITORS = [
  { id: "vscode", label: "VS Code", path: "code.cmd" },
  { id: "rscode", label: "RSCode", path: "rscode.cmd" },
];
const editorView = () => {
  const bar = view();
  bar.editors = EDITORS;
  const opened = [];
  live.shared = {};
  live.focused = { terminal: "t1", shown: null, cwd: "C:\\repo" };
  live.exec = async (...args) => {
    opened.push(args);
    return { code: 0, stdout: "", stderr: "" };
  };
  const cx = { notify() {}, spawn: (fn) => fn(cx) };
  const popover = () => bar.render().nodes[1].nodes[0].nodes[0];
  return { bar, opened, cx, popover };
};

test("editor button is fixed before the categories and opens the terminal folder", async () => {
  const { bar, opened, cx, popover } = editorView();
  const button = popover().styles.trigger[0];
  const title = "In VS Code öffnen · Rechtsklick: Editor wechseln";
  expect(button.styles.tooltip).toEqual([title]);
  expect(button.styles.accessibility_label).toEqual([title]);
  expect(button.nodes[0].styles.path).toEqual(["mods/prompt-bar/icons/vscode.svg"]);
  expect(bar.render().nodes[1].nodes[1].styles.id).toEqual(["prompt-categories"]);
  await button.click(null, cx);
  expect(opened).toEqual([["code.cmd", ["C:\\repo"]]]);
});

test("menu choice opens the folder focused before the menu and is remembered", async () => {
  const { opened, cx, popover } = editorView();
  expect(popover().styles.mouse_button).toEqual(["right"]);
  popover().styles.on_open_change[0](true, cx);
  live.focused = null; // the open menu holds the keyboard
  const menu = popover().styles.content[0];
  expect(find(menu, "editor-vscode").styles.aria_selected).toEqual([true]);
  expect(find(menu, "editor-rscode").styles.aria_selected).toEqual([false]);
  expect(find(menu, "editor-zed")).toBeUndefined();
  await find(menu, "editor-rscode").click(null, cx);
  expect(opened).toEqual([["rscode.cmd", ["C:\\repo"]]]);
  expect(live.shared["prompt-bar.editor"]).toBe("rscode");
  expect(popover().styles.open).toEqual([false]);
  expect(popover().styles.trigger[0].nodes[0].styles.path).toEqual([
    "mods/prompt-bar/icons/rscode.svg",
  ]);
});
```

`live.focused`, `live.exec` und `live.shared` nach jedem Test mit `afterEach` zurücksetzen.

- [ ] **Schritt 3:** `bun test tests/prompt-bar-view.test.js` → neue Tests FAIL, alte PASS.
- [ ] **Schritt 4: Icons anlegen**
  - `vscode.svg` und `zed.svg`: `viewBox="0 0 24 24"`, Pfade aus `VsCodeLogo` und `ZedLogo` in `../ticket-handler-app/ui/logos.tsx`, dazu ein XML-Kommentar mit Quelle und Lizenz (Simple Icons, CC0).
  - `rscode.svg`, ein schlichtes R im Rahmen:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M9 17V7h4a3 3 0 0 1 0 6H9m4 0 3 4"/></svg>
```

- [ ] **Schritt 5: `main.js` umsetzen**
  - `init()`: `editors = []`, `editorMenuOpen = false`, `editorTarget = null`, `editorFocus = cx.focus_handle()`. In eigenem `cx.spawn` `findEditors(exec)` laden, danach `cx.notify()`.
  - Gewählter Editor: `selectEditor(this.editors, shared("prompt-bar.editor"))`.
  - Button-Icon `svg("mods/prompt-bar/icons/<id>.svg").size(16)`, Button-ID `open-editor`, sonst Aussehen wie `this.button`.
  - `Popover.new("editor-menu")` mit `open`, `anchor("bottom_left")`, `mouse_button("right")`, `track_focus`, `on_open_change`, `trigger`. `content` nur setzen, wenn offen. Kein `.when()`: Der Test-Mock führt dessen Funktion nicht aus.
  - Beim Öffnen `terminalFolder(focused(), terminals())` in `editorTarget` merken; Linksklick ermittelt das Ziel im Moment des Klicks.
  - Menü nach dem Vorbild von `Menu`/`MenuOption` in Better Sidebar: `t.popover`, `t.border`, Esc schließt, Einträge `editor-<id>` mit Icon, Label, `role("menu_item_radio")`, `aria_selected(Boolean)` und `✓` beim gewählten.
  - Auswahl: `setShared`, Menü schließen, `cx.notify()`, dann `openEditor` mit `editorTarget`.
  - Untere Zeile bei gefundenem Editor: `h_flex().h(36).flex_none()` mit einer festen Zelle (enthält das Popover, gleicher `border_t`) und der Kategorie-Zeile mit `.flex_1().min_w(0)`. Ohne Editor nur die Kategorie-Zeile.
- [ ] **Schritt 6: README**, Abschnitt „Verhalten“: ein Punkt zum Button mit Links- und Rechtsklick, `PATH`-Suche beim Laden des Mods, Hinweis für macOS (Shell-Befehl `code` bzw. `zed` einmal im Editor installieren), Remote-Meldung und Worktree-Grenze. Unter „Entwicklung“ `editors.js` und `icons/` bei den Laufzeitdateien ergänzen.
- [ ] **Schritt 7:** `pnpm test` und `pnpm run check` → alles grün.
- [ ] **Schritt 8: Commit**

```bash
git add mods/prompt-bar tests/prompt-bar-view.test.js README.md
git commit -m "feat: add editor button to prompt bar"
```

### Task 3: Handtest mit Mario (Go/No-Go)

- [ ] **Schritt 1:** `bun run update-mod`, dann `herdr-app check <herdr-home>/mods/prompt-bar` und `herdr-app status` ohne Fehler.
- [ ] **Schritt 2:** Button steht links und bleibt beim Scrollen der Kategorien stehen. Rechtsklick öffnet das Menü vollständig sichtbar nach oben; Esc und Klick daneben schließen es. Linksklick öffnet kein Menü.
- [ ] **Schritt 3:** VS Code und RSCode öffnen jeweils den Ordner aus einer Shell, einem Agenten, einem Worktree und einem Ordner mit Leerzeichen. Es bleibt kein Konsolenfenster stehen.
- [ ] **Schritt 4:** Alle VS-Code-Fenster schließen, über den Button starten, 40 s warten: VS Code läuft weiter und es kommt keine Fehlermeldung (Zeitlimit von `exec`).
- [ ] **Schritt 5:** Terminal auf `vps-strato` fokussieren: Es erscheint die Remote-Meldung, kein Editor startet.
- [ ] **Schritt 6:** Herdr neu starten: Die Auswahl ist noch gesetzt.
- [ ] **Schritt 7:** Mario entscheidet Go/No-Go.
