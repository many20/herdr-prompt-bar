# Auto-weiter Implementierungsplan

> **Für agentische Umsetzer:** PFLICHT-SUB-SKILL: superpowers:subagent-driven-development (empfohlen) oder superpowers:executing-plans, Aufgabe für Aufgabe. Schritte nutzen Checkboxen (`- [ ]`).

**Ziel:** Ein Schalter `⏱ Auto-weiter` in der Prompt Bar sendet alle 15 min `weiter` an jeden Agenten, der wegen eines Nutzungslimits steht.

**Architektur:** Die Logik liegt als reine, testbare Funktionen in `mods/prompt-bar/prompts.js` (ohne `herdr`-Import). `main.js` legt in `init()` eine Instanz an (die Leiste läuft nur einmal im Fenster), verdrahtet sie mit `agents()`, `hc` und `notify` und zeigt den Schalter am Ende der Kategorie-Zeile.

**Tech Stack:** Herdr-Mod-API (`herdr`, `gpui-kit`, `gpui-base`), Bun-Tests, Oxlint/Oxfmt.

**Spec:** `docs/superpowers/specs/2026-12-19-auto-continue-design.md`

## Globale Vorgaben

- Intervall `15 * 60 * 1000` ms, gesendeter Text `weiter`, gelesen werden die letzten `20` Zeilen.
- Limit-Erkennung: `status` ist `"idle"` oder `"done"` UND Bildschirmtext passt auf `/limit|quota/i`.
- `working` und `blocked` werden weder gelesen noch beschrieben.
- Nach dem Laden aus; beim Einschalten sofort ein Durchlauf, danach alle 15 min.
- Fehler beim Lesen/Senden → `notify`, der Timer läuft weiter.
- Kein Persistieren, keine Einstellungen in der Oberfläche, keine neuen Abhängigkeiten.
- Code und Kommentare englisch, Doku deutsch.

## Review-Fokus

1. Ein Terminal verschwindet zwischen `agents()` und `hc read` (Code ≠ 0 oder Exception) → Meldung, die übrigen Agenten werden trotzdem bedient. Test in Task 1.
2. Aus- und schnell wieder Einschalten während der Wartezeit → nur eine Schleife sendet weiter, nie doppelt. Test in Task 1.
3. Ausschalten während der Wartezeit → danach kein einziges `weiter` mehr. Test in Task 1.
4. Agent `blocked` mit „limit“ im Text → bekommt nichts. Test in Task 1.
5. Eine Statuszeile oder das Eingabefeld zeigt dauerhaft „limit“ (z. B. Usage-Anzeige) → jeder fertige Agent bekäme `weiter`. Nur im Handtest prüfbar (Task 3).

---

### Task 1: Erkennungs- und Timerlogik

**Dateien:**

- Ändern: `mods/prompt-bar/prompts.js` (am Dateiende anhängen)
- Test: `tests/prompts.test.js`

**Schnittstellen:**

- Erzeugt:
  - `export const AUTO_CONTINUE = { intervalMs: 900000, text: "weiter", lines: 20 }`
  - `export function isLimited(status: string, screen: string): boolean`
  - `export async function continueLimited(io): Promise<void>` mit
    `io: { agents(): {address: string, status: string}[], read(address): Promise<{code, stdout, stderr}>, send(address, text): Promise<{code, stdout, stderr}>, notify(message: string) }`
  - `export function createAutoContinue(): { readonly on: boolean, toggle(io): Promise<void> }` mit `io` wie oben plus `sleep(ms): Promise`

- [ ] **Schritt 1: Fehlschlagende Tests schreiben**

Neue Tests in `tests/prompts.test.js` (Import um `isLimited`, `continueLimited`, `createAutoContinue`, `AUTO_CONTINUE` erweitern). Eine Hilfsfunktion `autoIo(agents, screens)` liefert ein Fake-`io`, das `read`/`send`/`notify` in Arrays protokolliert; `read` gibt `{ code: 0, stdout: screens[address], stderr: "" }` zurück.

```js
test("isLimited needs an idle or done agent showing limit or quota", () => {
  expect(isLimited("idle", "Usage LIMIT reached")).toBe(true);
  expect(isLimited("done", "quota exceeded")).toBe(true);
  expect(isLimited("working", "limit")).toBe(false);
  expect(isLimited("blocked", "limit")).toBe(false);
  expect(isLimited("idle", "All tests pass")).toBe(false);
});

test("continueLimited sends weiter only to limited agents and never reads busy ones", async () => {
  // agents: a idle+limit, b done+finished text, c working, d blocked
  // expect read calls ["a", "b"], send calls [["a", "weiter"]], no notify
});

test("continueLimited reports read and send failures and keeps going", async () => {
  // a: read throws; b: read code 1 stderr "gone"; c: limited, send code 1 stderr "busy"; d: limited ok
  // expect notify messages to contain "gone" and "busy" (and one for the throw), and send to d happened
});

test("auto continue checks at once, repeats after the interval and stops when off", async () => {
  // fake sleep: records ms; on its 2nd call toggles off and resolves
  // expect sleep calls [AUTO_CONTINUE.intervalMs, AUTO_CONTINUE.intervalMs], agents() called twice, on === false
});

test("toggling off and on during the wait leaves only one running loop", async () => {
  // first toggle: sleep returns a promise resolved manually later
  // toggle off, toggle on (second loop with a never-resolving sleep), then resolve first sleep
  // expect agents() called exactly twice (one per enable), on === true
});
```

`read` wird als `io.read(address)` aufgerufen. Die Zeilenzahl setzt `main.js` (Task 2).

- [ ] **Schritt 2: Tests laufen lassen**

Ausführen: `bun test tests/prompts.test.js`
Erwartet: FAIL, `isLimited` ist kein Export.

- [ ] **Schritt 3: Umsetzen**

- `isLimited`: Einzeiler aus den globalen Vorgaben.
- `continueLimited`: Agenten der Reihe nach; jeder Agent in eigenem `try/catch`, damit ein Fehler die anderen nicht stoppt. Code ≠ 0 → `io.notify(stderr || stdout)`, Exception → `io.notify(String(err))`.
- `createAutoContinue`: Zustand `on` und ein Generationszähler. `toggle` kippt `on` synchron (vor dem ersten `await`), erhöht die Generation und beendet sich bei `off`. Bei `on` läuft eine Schleife `continueLimited` → `sleep(intervalMs)`, solange `on` gilt und ihre Generation die aktuelle ist. So beendet sich eine alte Schleife nach dem Aufwachen von selbst.

- [ ] **Schritt 4: Tests laufen lassen**

Ausführen: `bun test tests/prompts.test.js`
Erwartet: PASS.

- [ ] **Schritt 5: Commit**

```bash
git add mods/prompt-bar/prompts.js tests/prompts.test.js
git commit -m "feat: add auto-continue logic for usage limits"
```

### Task 2: Schalter in der Leiste und Doku

**Dateien:**

- Ändern: `mods/prompt-bar/main.js`
- Test: `tests/prompt-bar-view.test.js`
- Ändern: `README.md` (Abschnitt „Verhalten“), `TODO.md`

**Schnittstellen:**

- Nutzt: `createAutoContinue`, `AUTO_CONTINUE` aus Task 1.
- Erzeugt: Button mit `id` `"auto-continue"` am Ende der Kategorie-Zeile, Label `"⏱ Auto-weiter"`.

- [ ] **Schritt 1: Fehlschlagenden View-Test schreiben**

```js
test("auto-continue toggle sits at the end of the category row and shows its state", () => {
  const bar = view();
  const cx = { notify() {}, sleep: () => new Promise(() => {}), spawn: (fn) => fn(cx) };
  let tree = bar.render();
  const row = tree.nodes[1];
  expect(row.nodes.at(-1).styles.id).toEqual(["auto-continue"]);
  expect(find(tree, "auto-continue").styles.bg).toBeUndefined();
  find(tree, "auto-continue").click(null, cx);
  tree = bar.render();
  expect(find(tree, "auto-continue").styles.bg).toEqual(["hover"]);
});
```

`agents: () => []` im bestehenden Mock sorgt dafür, dass weder `hc` noch `run` aufgerufen wird.

- [ ] **Schritt 2: Test laufen lassen**

Ausführen: `bun test tests/prompt-bar-view.test.js`
Erwartet: FAIL, `auto-continue` wird nicht gefunden.

- [ ] **Schritt 3: Umsetzen in `main.js`**

- `init()`: `this.auto = createAutoContinue();` wie `this.runPrompt = createRunner()`.
- `autoIo(cx)` analog zu `RUN_IO`: `agents: () => agents()`, `read: (t) => hc(["read", t, "--lines", String(AUTO_CONTINUE.lines)])`, `send: (t, text) => hc(["send", t, text])`, `notify` wie `RUN_IO`, `sleep: (ms) => cx.sleep(ms)`.
- Klick: `cx.spawn((cx) => { const loop = this.auto.toggle(autoIo(cx)); cx.notify(); return loop; })`.
- Button mit `this.button(...)` an `categories` anhängen; bei `this.auto.on` gleiche Hervorhebung wie der aktive Kategorie-Tab (`border_1`, `border_color(t.border)`, `bg(t.hover)`, `text_color(t.foreground)`).

- [ ] **Schritt 4: Alle Prüfungen**

Ausführen: `bun run test` und `bun run check`
Erwartet: alles grün.

- [ ] **Schritt 5: Doku**

- `README.md`, „Verhalten“: ein Punkt zu `⏱ Auto-weiter` (Erkennung, 15 min, `weiter`, `blocked`/`working` ausgenommen, endet mit Herdr, Restrisiko „limit“ im Abschlusstext).
- `TODO.md`: Punkt „timer der nach 5h weiter an den chat sendet“ abhaken und auf Spec und Plan verlinken wie beim ersten Punkt.

- [ ] **Schritt 6: Commit**

```bash
git add mods/prompt-bar/main.js tests/prompt-bar-view.test.js README.md TODO.md
git commit -m "feat: add auto-continue toggle to prompt bar"
```

### Task 3: Handtest mit Mario (Go/No-Go)

- [ ] **Schritt 1:** `bun run update-mod`, dann `herdr-app check <herdr-home>/mods/prompt-bar` und `herdr-app status` ohne Fehler.
- [ ] **Schritt 2:** Bei einem laufenden Agenten `hc read <terminal> --lines 20` ansehen. Darf kein Wort „limit“/„quota“ enthalten, solange kein Limit erreicht ist (Statuszeile, Eingabefeld). Sonst Fund an Mario melden, nichts eigenmächtig ändern.
- [ ] **Schritt 3:** Schalter an: Button wird hervorgehoben; fertiger Agent ohne Limit-Text bekommt nichts.
- [ ] **Schritt 4:** Sobald ein echtes Limit auftritt (oder Mario einen Agenten `echo "usage limit reached"` ausgeben lässt): `hc read` zeigt die Meldung in den letzten 20 Zeilen, nach spätestens 15 min kommt `weiter`.
- [ ] **Schritt 5:** Mario entscheidet Go/No-Go.
