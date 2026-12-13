// Copies the mod files into herdr-app's mod folder; herdr reloads the mod on its own.
import { cpSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export function updateMod({ source, target }) {
  mkdirSync(target, { recursive: true });
  cpSync(source, target, { recursive: true });
}

if (import.meta.main) {
  try {
    if (process.argv.length > 2) throw new Error("Usage: bun scripts/update-mod.js");
    const source = join(import.meta.dirname, "..", "mods", "prompt-bar");
    const target = join(homedir(), ".config", "herdr-app", "mods", "prompt-bar");
    updateMod({ source, target });
    console.log(`Copied ${source} to ${target}`);
  } catch (error) {
    console.error("Prompt bar update error:", String(error));
    process.exitCode = 1;
  }
}
