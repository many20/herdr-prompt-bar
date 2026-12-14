// Updates the repo's Estro layout without switching the active Herdr layout.
import { randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";

export function updateLayout({ source, target }) {
  const content = readFileSync(source, "utf8");
  const layout = JSON.parse(content);
  if (!layout || layout.type !== "column" || !Array.isArray(layout.children))
    throw new Error("Expected a layout column with children");
  if (existsSync(target) && readFileSync(target, "utf8") === content)
    return { changed: false, backup: null };

  mkdirSync(dirname(target), { recursive: true });
  let backup = null;
  if (existsSync(target)) {
    backup = `${target}.backup-${randomUUID()}`;
    writeFileSync(backup, readFileSync(target), { flag: "wx" });
  }
  const temporary = `${target}.tmp-${randomUUID()}`;
  try {
    writeFileSync(temporary, content, { flag: "wx" });
    renameSync(temporary, target);
  } finally {
    if (existsSync(temporary)) unlinkSync(temporary);
  }
  return { changed: true, backup };
}

if (import.meta.main) {
  try {
    if (process.argv.length > 2) throw new Error("Usage: bun scripts/update-layout.js");
    const appHome = process.env.HERDR_APP_HOME
      ? resolve(process.env.HERDR_APP_HOME)
      : join(homedir(), ".config", "herdr-app");
    const source = join(import.meta.dirname, "..", "layouts", "estro.json");
    const target = join(appHome, "layouts", "estro.json");
    const { changed, backup } = updateLayout({ source, target });
    console.log(changed ? `Updated ${target}` : `Already up to date: ${target}`);
    if (backup) console.log(`Backup: ${backup}`);
    console.log("To activate: herdr-app do layout.switch --name estro");
  } catch (error) {
    console.error("Layout update error:", String(error));
    process.exitCode = 1;
  }
}
