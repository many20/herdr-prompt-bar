// Installs or updates the pinned Better Mods in herdr-app's mod folder.
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";

const REPOSITORY = "https://github.com/munza/herdr-mods.git";
// Keep in sync with the version table in MODS.md.
const COMMIT = "35425e69d48523e8d90cfb7611524b0af8827e24";
const MOD_NAMES = [
  "better-sidebar",
  "better-tabs",
  "better-changes",
  "better-files",
  "better-icons",
  "better-config",
  "better-search",
];

const readManifest = (folder) => JSON.parse(readFileSync(join(folder, "mod.json"), "utf8"));

function isCurrent({ source, target, manifest }) {
  return readdirSync(source, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .every((entry) => {
      const file = join(entry.parentPath, entry.name);
      const installed = join(target, file.slice(source.length));
      if (!existsSync(installed)) return false;
      if (file === join(source, "mod.json"))
        return Bun.deepEquals(JSON.parse(readFileSync(installed, "utf8")), manifest);
      return readFileSync(file).equals(readFileSync(installed));
    });
}

export function installMods({ sourceRoot, appHome, names }) {
  // Validate every mod first, so a conflict leaves the installation untouched.
  const mods = names.map((name) => {
    const source = join(sourceRoot, name, "mods", name);
    const target = join(appHome, "mods", name);
    const manifest = readManifest(source);
    const exists = existsSync(target);
    if (exists) {
      const previous = existsSync(join(target, "mod.json")) ? readManifest(target) : {};
      if (previous.title !== manifest.title)
        throw new Error(`${target} contains a different mod; nothing was changed`);
      if (previous.settings !== undefined) manifest.settings = previous.settings;
    }
    return { name, source, target, manifest, exists };
  });

  const backupRoot = join(appHome, "backups", `mods-${randomUUID()}`);
  let backup = null;
  const results = mods.map(({ name, source, target, manifest, exists }) => {
    const version = manifest.version;
    if (exists && isCurrent({ source, target, manifest })) return { name, version, changed: false };
    if (exists) {
      mkdirSync(backupRoot, { recursive: true });
      cpSync(target, join(backupRoot, name), { recursive: true });
      backup = backupRoot;
    }
    mkdirSync(target, { recursive: true });
    cpSync(source, target, { recursive: true });
    if (manifest.settings !== undefined)
      writeFileSync(join(target, "mod.json"), `${JSON.stringify(manifest, null, 2)}\n`);
    return { name, version, changed: true };
  });
  return { results, backup };
}

function download(folder) {
  const git = (...args) =>
    execFileSync("git", ["-C", folder, "-c", "core.autocrlf=false", ...args], {
      stdio: ["ignore", "ignore", "inherit"],
    });
  git("init", "--quiet");
  git("fetch", "--quiet", "--depth", "1", REPOSITORY, COMMIT);
  git("checkout", "--quiet", "--detach", COMMIT);
}

if (import.meta.main) {
  let sourceRoot = null;
  try {
    if (process.argv.length > 2) throw new Error("Usage: bun scripts/install-better-mods.js");
    const appHome = process.env.HERDR_APP_HOME
      ? resolve(process.env.HERDR_APP_HOME)
      : join(homedir(), ".config", "herdr-app");
    if (!existsSync(appHome)) throw new Error(`${appHome} not found; start herdr-app once first`);
    sourceRoot = mkdtempSync(join(tmpdir(), "herdr-mods-"));
    console.log(`Downloading ${REPOSITORY} at ${COMMIT.slice(0, 7)}`);
    download(sourceRoot);
    const { results, backup } = installMods({ sourceRoot, appHome, names: MOD_NAMES });
    for (const { name, version, changed } of results)
      console.log(`${changed ? "Installed" : "Already up to date:"} ${name} ${version}`);
    console.log(`Target: ${join(appHome, "mods")}`);
    if (backup) console.log(`Backup: ${backup}`);
    console.log("To activate: pnpm run update, then herdr-app do layout.switch --name estro");
  } catch (error) {
    console.error("Better Mods install error:", String(error));
    process.exitCode = 1;
  } finally {
    if (sourceRoot) rmSync(sourceRoot, { recursive: true, force: true, maxRetries: 3 });
  }
}
