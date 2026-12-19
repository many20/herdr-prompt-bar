// Pure helpers for the prompt bar; no "herdr" import so they run under `bun test`.

/** Validate the entire catalog and preserve groups without mutating its data. */
export function normalizeGroups(value) {
  const fail = (path, message) => {
    throw new Error(`${path || "catalog"}: ${message}`);
  };
  const field = (path, key) => (path ? `${path}.${key}` : key);
  const object = (entry, path, keys) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry))
      fail(path, "expected an object");
    for (const key of keys) {
      if (!Object.prototype.hasOwnProperty.call(entry, key))
        fail(field(path, key), "required field");
    }
    for (const key of Object.keys(entry)) {
      if (!keys.includes(key)) fail(field(path, key), "unknown field");
    }
  };
  const text = (entry, path) => {
    if (typeof entry !== "string" || !entry.trim()) fail(path, "expected a non-empty string");
  };
  const identifier = (entry, path, seen) => {
    if (typeof entry !== "string" || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(entry))
      fail(path, "expected a lowercase kebab-case ID");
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
    const prompts = [];
    for (const [promptIndex, prompt] of group.prompts.entries()) {
      const promptPath = `${path}.prompts[${promptIndex}]`;
      object(prompt, promptPath, ["id", "label", "action", "text"]);
      identifier(prompt.id, `${promptPath}.id`, promptIds);
      text(prompt.label, `${promptPath}.label`);
      if (prompt.action !== "paste" && prompt.action !== "run")
        fail(`${promptPath}.action`, 'expected "paste" or "run"');
      text(prompt.text, `${promptPath}.text`);
      prompts.push({
        id: prompt.id,
        label: prompt.label,
        action: prompt.action,
        text: prompt.text.replace(/\r\n/g, "\n"),
      });
    }
    result.push({ id: group.id, label: group.label, prompts });
  }
  return result;
}

/** Keep the flat catalog interface for existing consumers. */
export function normalizeCatalog(value) {
  return normalizeGroups(value).flatMap(({ prompts }) => prompts);
}

/** Preserve an existing selection, otherwise choose the first useful group. */
export function selectGroup(groups, activeId) {
  return (
    groups.find(({ id }) => id === activeId) ??
    groups.find(({ prompts }) => prompts.length) ??
    groups[0] ??
    null
  );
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

/** Auto-continue settings: check every 15 minutes, read the last 20 lines, send "weiter". */
export const AUTO_CONTINUE = { intervalMs: 15 * 60 * 1000, text: "weiter", lines: 20 };

/** Our own sent text as the terminal echoes it, e.g. "❯ weiter". */
const OWN_INPUT = new RegExp(`^\\W*${AUTO_CONTINUE.text}\\s*$`);

/**
 * An agent waits on a usage limit when it is not busy and its screen mentions a limit or quota.
 * Only text below our last "weiter" counts, so a resumed agent that finished is not pushed again.
 */
export function isLimited(status, screen) {
  if (status !== "idle" && status !== "done") return false;
  const lines = screen.split("\n");
  let own = lines.length;
  while (own-- > 0 && !OWN_INPUT.test(lines[own]));
  return /limit|quota/i.test(lines.slice(own + 1).join("\n"));
}

/**
 * Sends AUTO_CONTINUE.text to every agent that waits on a usage limit. One failing agent does not stop the rest.
 * io: { agents(): { address, status }[], read(address), send(address, text), notify(message) }
 * read and send resolve to { code, stdout, stderr } like hc(). active() false ends the pass early.
 */
export async function continueLimited(io, active = () => true) {
  for (const { address, status } of io.agents()) {
    if (!active()) return;
    if (status !== "idle" && status !== "done") continue;
    try {
      const screen = await io.read(address);
      if (screen.code !== 0) {
        io.notify(screen.stderr || screen.stdout);
        continue;
      }
      if (!isLimited(status, screen.stdout) || !active()) continue;
      const sent = await io.send(address, AUTO_CONTINUE.text);
      if (sent.code !== 0) io.notify(sent.stderr || sent.stdout);
    } catch (err) {
      io.notify(String(err));
    }
  }
}

/**
 * Returns { on, toggle(io) }. Switching on checks at once, then every AUTO_CONTINUE.intervalMs until switched off.
 * Each switch-on starts a new generation, so a loop still sleeping from an earlier one ends when it wakes.
 * io: as for continueLimited, plus sleep(ms): Promise
 */
export function createAutoContinue() {
  let on = false;
  let generation = 0;
  return {
    get on() {
      return on;
    },
    async toggle(io) {
      on = !on;
      const mine = ++generation;
      const active = () => on && generation === mine;
      while (active()) {
        await continueLimited(io, active);
        if (active()) await io.sleep(AUTO_CONTINUE.intervalMs);
      }
    },
  };
}
