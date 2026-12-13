// Pure helpers for the prompt bar; no "herdr" import so they run under `bun test`.

/** Validate the entire catalog before publishing a flat list, without mutating its data. */
export function normalizeCatalog(value) {
  const fail = (path, message) => { throw new Error(`${path || "catalog"}: ${message}`); };
  const field = (path, key) => path ? `${path}.${key}` : key;
  const object = (entry, path, keys) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) fail(path, "expected an object");
    for (const key of keys) {
      if (!Object.prototype.hasOwnProperty.call(entry, key)) fail(field(path, key), "required field");
    }
    for (const key of Object.keys(entry)) {
      if (!keys.includes(key)) fail(field(path, key), "unknown field");
    }
  };
  const text = (entry, path) => {
    if (typeof entry !== "string" || !entry.trim()) fail(path, "expected a non-empty string");
  };
  const identifier = (entry, path, seen) => {
    if (typeof entry !== "string" || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(entry)) fail(path, "expected a lowercase kebab-case ID");
    if (seen.has(entry)) fail(path, `duplicate ID "${entry}"`);
    seen.add(entry);
  };
  object(value, "", ["groups"]);
  if (!Array.isArray(value.groups)) fail("groups", "expected an array");
  const groupIds = new Set();
  const promptIds = new Set();
  const result = [];
  for (const [groupIndex, group] of value.groups.entries()) {
    const path = `groups[${groupIndex}]`;
    object(group, path, ["id", "label", "prompts"]);
    identifier(group.id, `${path}.id`, groupIds);
    text(group.label, `${path}.label`);
    if (!Array.isArray(group.prompts)) fail(`${path}.prompts`, "expected an array");
    for (const [promptIndex, prompt] of group.prompts.entries()) {
      const promptPath = `${path}.prompts[${promptIndex}]`;
      object(prompt, promptPath, ["id", "label", "action", "text"]);
      identifier(prompt.id, `${promptPath}.id`, promptIds);
      text(prompt.label, `${promptPath}.label`);
      if (prompt.action !== "paste" && prompt.action !== "run") fail(`${promptPath}.action`, 'expected "paste" or "run"');
      text(prompt.text, `${promptPath}.text`);
      result.push({ id: prompt.id, label: prompt.label, action: prompt.action, text: prompt.text.replace(/\r\n/g, "\n") });
    }
  }
  return result;
}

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
