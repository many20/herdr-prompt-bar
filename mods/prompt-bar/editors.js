// Pure helpers for the editor button; no "herdr" import so they run under `bun test`.
import { focusTarget } from "./prompts.js";

export const EDITORS = [
  { id: "vscode", label: "VS Code", command: "code" },
  { id: "rscode", label: "RSCode", command: "rscode" },
  { id: "zed", label: "Zed", command: "zed" },
];

const lines = ({ code, stdout }) => (code === 0 ? stdout.split(/\r?\n/).filter(Boolean) : []);

async function findCommand(exec, command) {
  try {
    // "$PATH:" keeps where.exe from also searching the current folder.
    const found = lines(await exec("where.exe", [`$PATH:${command}`]));
    // VS Code puts an extensionless shell script first, which Windows cannot start.
    // Keep only the file name: where.exe garbles umlauts in folders, and exec searches PATH itself.
    return found
      .find((path) => /\.(?:exe|cmd|bat)$/i.test(path))
      ?.split("\\")
      .pop();
  } catch {
    // Only Windows has where.exe.
    return lines(await exec("which", [command]))[0];
  }
}

/** The editors on PATH with their launcher `path` (on Windows its file name); a lookup that cannot run counts as not installed. */
export async function findEditors(exec) {
  const paths = await Promise.all(
    EDITORS.map(({ command }) => findCommand(exec, command).catch(() => undefined)),
  );
  return EDITORS.map((editor, i) => ({ ...editor, path: paths[i] })).filter(({ path }) => path);
}

/** The remembered editor while it is installed, otherwise the first installed one. */
export function selectEditor(editors, savedId) {
  return editors.find(({ id }) => id === savedId) ?? editors[0] ?? null;
}

/** The active terminal's folder as { folder }, or { error } when it cannot be opened here. */
export function terminalFolder(focus, terminals) {
  const address = focusTarget(focus);
  // Terminals on other machines are addressed as "machine/address".
  if (address?.includes("/")) return { error: "Remote-Ordner können nicht lokal geöffnet werden." };
  // Mod panes report a folder without a terminal; it may belong to another machine.
  const folder = focus?.shown
    ? terminals.find((terminal) => terminal.address === address)?.cwd
    : address && focus.cwd;
  return folder ? { folder } : { error: "Der Ordner des aktiven Terminals ist unbekannt." };
}

/** Opens a terminalFolder() result in the editor; every failure is reported via io.notify. */
export async function openEditor(editor, target, io) {
  if (target.error) return io.notify(target.error);
  const fail = (reason) => io.notify(`${editor.label} konnte nicht geöffnet werden: ${reason}`);
  try {
    const { code, stdout, stderr } = await io.exec(editor.path, [target.folder]);
    if (code !== 0) fail(stderr || stdout);
  } catch (err) {
    fail(String(err));
  }
}
