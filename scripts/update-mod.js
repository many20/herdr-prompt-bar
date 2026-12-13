// Copies the mod files into herdr-app's mod folder; herdr reloads the mod on its own.
import { cpSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { normalizeCatalog } from "../mods/prompt-bar/prompts.js";

/** Load and validate fresh source data before changing any installed files. */
export async function updateMod({ source, target }) {
  // Bun caches file imports across calls, even with query strings. Check in a fresh process.
  const validation = Bun.spawn([process.execPath, import.meta.filename, "--check", source], { stdout: "ignore", stderr: "pipe" });
  const [code, diagnostic] = await Promise.all([validation.exited, new Response(validation.stderr).text()]);
  if (code !== 0) throw new Error(diagnostic.trim() || `Prompt validation exited with code ${code}`);
  mkdirSync(target, { recursive: true });
  cpSync(source, target, { recursive: true });
}

if (import.meta.main) {
  const source = join(import.meta.dirname, "..", "mods", "prompt-bar");
  const target = join(homedir(), ".config", "herdr-app", "mods", "prompt-bar");
  try {
    if (process.argv[2] === "--check") {
      const checkSource = process.argv[3] || source;
      const { default: catalog } = await import(pathToFileURL(join(checkSource, "prompt-data.js")).href);
      normalizeCatalog(catalog);
      console.log("Prompt catalog is valid.");
    } else {
      await updateMod({ source, target });
      console.log(`Copied ${source} to ${target}`);
    }
  } catch (error) {
    console.error("Prompt bar update error:", String(error));
    process.exitCode = 1;
  }
}
