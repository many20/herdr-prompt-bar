// Pure helpers for the prompt bar; no "herdr" import so they run under `bun test`.

/**
 * Splits prompts.md into prompts: each `# Name` line starts one (`##` and deeper stay prompt text), text before the first is ignored.
 * A heading ending in ` {run}` marks a prompt that is executed instead of pasted.
 */
export function parsePrompts(markdown) {
  const prompts = [];
  let current = null;
  for (const line of (markdown ?? "").split(/\r?\n/)) {
    const heading = /^# (.+)$/.exec(line);
    if (heading) {
      const title = heading[1].trim();
      const run = / \{run\}$/.test(title);
      prompts.push((current = { label: run ? title.slice(0, -" {run}".length).trim() : title, run, lines: [] }));
    } else current?.lines.push(line);
  }
  return prompts
    .map(({ label, run, lines }) => ({ label, text: lines.join("\n").trim(), run }))
    .filter((p) => p.text);
}

/** The terminal that receives terminal commands: a terminal.show replacement wins over the pane's own. */
export function focusTarget(focus) {
  return focus?.shown ?? focus?.terminal ?? null;
}

/**
 * Returns run(text, io): sends text plus Enter to the focused terminal (agent or shell), one send at a time,
 * so a double click cannot run a script twice. A failed or rejected send is reported via notify.
 * io: { terminal(): string | null, send(terminal, text): Promise<{ code, stdout, stderr }>, notify(message) }
 */
export function createRunner() {
  let busy = false;
  return async function run(text, io) {
    const terminal = io.terminal();
    if (busy || !terminal) return;
    busy = true;
    try {
      const result = await io.send(terminal, text);
      if (result.code !== 0) io.notify(result.stderr || result.stdout);
    } catch (err) {
      io.notify(String(err));
    } finally {
      busy = false;
    }
  };
}

/** The pasted text: a blank line first so the block sits under what the user typed. */
export function blockText(text) {
  return "\n\n" + text;
}

/**
 * Returns insert(text, io): puts the block on the clipboard, pastes it, then restores the clipboard.
 * One insert at a time, so a double click cannot save the prompt as the "previous" clipboard.
 * io: { hasTarget(): boolean, read(): string | undefined, write(text), paste(), sleep(ms): Promise }
 */
export function createInserter() {
  let busy = false;
  return async function insert(text, io) {
    if (busy || !io.hasTarget()) return;
    busy = true;
    const saved = io.read();
    try {
      io.write(blockText(text));
      io.paste();
      await io.sleep(300); // let the paste read the clipboard before restoring it
    } finally {
      // shortcut: restores text only; an image or empty clipboard keeps the prompt, upgrade if that bothers in practice
      if (saved !== undefined) io.write(saved);
      busy = false;
    }
  };
}
