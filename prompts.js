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
