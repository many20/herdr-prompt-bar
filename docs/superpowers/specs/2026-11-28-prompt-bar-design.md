# Prompt Bar for herdr-app – Design

## Intent

Mario writes their own prompt in an agent terminal (Claude Code etc.) and then appends standard instruction blocks underneath, e.g. the "Enhance this prompt" instructions. Today that means copy-pasting from a file. The Prompt Bar is a button strip at the bottom of the herdr-app window: one click appends a stored block to the current input of the focused agent terminal, **without submitting it**.

## Goals

- One button per stored prompt, always visible at the bottom of the herdr-app window.
- A click inserts the prompt at the cursor of the focused terminal; nothing is submitted.
- Prompts are plain files, editable without touching code; new files show up without restart.
- The user's clipboard is unchanged after a click.

## Non-goals

- Placeholders (`{{TaskTitle}}` …) or any ticket context.
- Editing prompts in the UI.
- The Herdr TUI (`herdr` / `config.toml`); this is for herdr-app only.
- Platforms other than Windows.

## Anti-goals

- A click that submits the prompt (Enter or a newline read as Enter).
- Text landing in a different terminal than the one the user was typing in.

## Approaches considered

1. **herdr-app mod with a bottom button bar** – chosen. Buttons sit right under the terminal; no second window, no dependency on the ticket-handler app.
2. **Command palette entries only** (`"palette"` in `mod.json`) – less code, but palette + typing instead of a click.
3. **Prompt bar inside the ticket-handler app** via `src/server/herdr.ts` – needs that app's window visible next to Herdr; superseded by 1.

## Design

### Location

- Repo: `C:\Users\MarioAdrian\Documents\GitHub\herdr-prompt-bar`.
- herdr-app loads mods from `~/.config/herdr-app/mods/<name>/`. Link the repo there as `prompt-bar` with a directory junction:
  `mklink /J "%USERPROFILE%\.config\herdr-app\mods\prompt-bar" "C:\Users\MarioAdrian\Documents\GitHub\herdr-prompt-bar"`
  (Builder's call: if herdr-app does not follow junctions, fall back to a symlink or document a copy step.)

### Files

```
herdr-prompt-bar/
  mod.json        { "place": "bottom", "size": 36 }
  main.js         the bar view
  prompts/*.md    one file per button
  README.md       install (junction) + how to add prompts
```

- Button label = file name without `.md`; buttons sorted alphabetically.
- `prompts/` is watched with `watchFolder`, so added/removed/renamed files update the bar live. Cancel the watch in `View.close`.
- Prompts are versioned in the repo (decided).

### Click behavior

1. Target = `focused().terminal`. If null, do nothing.
2. Save current clipboard text (`exec` PowerShell `Get-Clipboard -Raw`).
3. Put the prompt into the clipboard (`exec` PowerShell `Set-Clipboard`), prefixed with one blank line so the block sits under the user's text (my call; easy to change).
4. `run("terminal.paste", { terminal })` – a paste, so newlines don't submit.
5. Restore the saved clipboard text.

Reason for the clipboard detour: neither the mod API nor `hc` has "insert text without Enter" (`hc send` always presses Enter); `terminal.paste` is the only non-submitting insert. Clipboard restore covers text only; an image on the clipboard is lost (`shortcut:` comment in code, acceptable for v1).

### Look

Theme colors only (per `AGENTS.md`). Compact buttons in one row; overflow behavior is the builder's call (horizontal scroll or wrap).

## Risks to check first (spike)

- Clicking a button in a non-focusable bottom mod must leave `focused()` on the terminal the user was typing in.
- `terminal.paste` must insert into Claude Code's input without submitting, including multi-line text.
- herdr-app loads a mod through a junction.

## Verification

- `herdr-app check <mod folder>` passes; `herdr-app status` shows no mod errors; `herdr-app shot` looks right.
- Manual: type text in Claude Code, click a button → block appears below, nothing submitted, clipboard holds its previous text.

## Left to the builder

- Button styling details, overflow handling, error display (e.g. PowerShell failure).
- Guarding `init()` side effects with `checking()`.
