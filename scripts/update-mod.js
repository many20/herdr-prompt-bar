// Copies the mod files into herdr-app's mod folder; herdr reloads the mod on its own.
import { cpSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { normalizeCatalog } from "../mods/prompt-bar/prompts.js";

/** A mistyped read-only command must never fall back to installation. */
export function parseArgs(args) {
  if (args.length === 0) return "install";
  if (args[0] === "--check" && args.length <= 2 && !args[1]?.startsWith("--")) return "check";
  throw new Error("Usage: bun scripts/update-mod.js [--check [source-directory]]");
}

/** Load and validate fresh source data before changing any installed files. */
export async function updateMod({ source, target }) {
  // Bun caches file imports across calls, even with query strings. Check in a fresh process.
  const validation = Bun.spawn([process.execPath, import.meta.filename, "--check", source], {
    stdout: "ignore",
    stderr: "pipe",
  });
  const [code, diagnostic] = await Promise.all([
    validation.exited,
    new Response(validation.stderr).text(),
  ]);
  if (code !== 0)
    throw new Error(diagnostic.trim() || `Prompt validation exited with code ${code}`);
  mkdirSync(target, { recursive: true });
  cpSync(source, target, { recursive: true });
}

if (import.meta.main) {
  const source = join(import.meta.dirname, "..", "mods", "prompt-bar");
  const target = join(homedir(), ".config", "herdr-app", "mods", "prompt-bar");
  try {
    const mode = parseArgs(process.argv.slice(2));
    if (mode === "check") {
      const checkSource = process.argv[3] || source;
      const dataPath = join(checkSource, "prompt-data.js");
      if (!statSync(dataPath).isFile())
        throw new Error(`Prompt catalog ${dataPath}: expected a JavaScript file`);
      const { exports } = new Bun.Transpiler({ loader: "js" }).scan(readFileSync(dataPath, "utf8"));
      if (!exports.includes("default"))
        throw new Error(`Prompt catalog ${dataPath}: expected an ES module default export`);
      const { default: catalog } = await import(pathToFileURL(dataPath).href);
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
