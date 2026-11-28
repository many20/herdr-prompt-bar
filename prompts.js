// Pure helpers for the prompt bar; no "herdr" import so they run under `bun test`.

/** Splits prompts.md into prompts: each `## Name` line starts one, text before the first is ignored. */
export function parsePrompts(markdown) {
  const prompts = [];
  let current = null;
  for (const line of (markdown ?? "").split(/\r?\n/)) {
    const heading = /^## (.+)$/.exec(line);
    if (heading) prompts.push((current = { label: heading[1].trim(), lines: [] }));
    else current?.lines.push(line);
  }
  return prompts
    .map(({ label, lines }) => ({ label, text: lines.join("\n").trim() }))
    .filter((p) => p.text);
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
