// Copies the mod files into herdr-app's mod folder; herdr reloads the mod on its own.
import { copyFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const FILES = ["mod.json", "main.js", "prompts.js", "prompts.md"];
const root = join(import.meta.dirname, "..");
const target = join(homedir(), ".config", "herdr-app", "mods", "prompt-bar");

mkdirSync(target, { recursive: true });
for (const file of FILES) copyFileSync(join(root, file), join(target, file));
console.log(`Copied ${FILES.join(", ")} to ${target}`);
