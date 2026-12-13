// Copies the mod files into herdr-app's mod folder; herdr reloads the mod on its own.
import { cpSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const source = join(import.meta.dirname, "..", "mods", "prompt-bar");
const target = join(homedir(), ".config", "herdr-app", "mods", "prompt-bar");

mkdirSync(target, { recursive: true });
cpSync(source, target, { recursive: true });
console.log(`Copied ${source} to ${target}`);
