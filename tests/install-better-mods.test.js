import { test, expect } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { installMods } from "../scripts/install-better-mods.js";

const names = ["better-one", "better-two"];

function withFixture(run) {
  const root = mkdtempSync(join(tmpdir(), "better-mods-"));
  try {
    const sourceRoot = join(root, "source ä");
    const appHome = join(root, "app home");
    const writeSource = (name, version) => {
      const folder = join(sourceRoot, name, "mods", name);
      mkdirSync(join(folder, "icons"), { recursive: true });
      writeFileSync(join(folder, "mod.json"), JSON.stringify({ version, title: name }));
      writeFileSync(join(folder, "main.js"), `main ${version}`);
      writeFileSync(join(folder, "icons", "a.svg"), "<svg />");
      writeFileSync(join(sourceRoot, name, "README.md"), "not runtime");
    };
    for (const name of names) writeSource(name, "1.0.0");
    run({
      appHome,
      writeSource,
      installed: (...path) => join(appHome, "mods", ...path),
      install: () => installMods({ sourceRoot, appHome, names }),
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("installs only runtime files and skips unchanged mods", () =>
  withFixture(({ install, installed }) => {
    const first = install();
    expect(first.backup).toBe(null);
    expect(first.results.map(({ changed }) => changed)).toEqual([true, true]);
    expect(readFileSync(installed("better-one", "main.js"), "utf8")).toBe("main 1.0.0");
    expect(existsSync(installed("better-two", "icons", "a.svg"))).toBe(true);
    expect(existsSync(installed("better-one", "README.md"))).toBe(false);
    const second = install();
    expect(second.backup).toBe(null);
    expect(second.results.map(({ changed }) => changed)).toEqual([false, false]);
  }));

test("updates keep settings and back up the previous mod", () =>
  withFixture(({ install, installed, writeSource }) => {
    install();
    const settings = { compact: true };
    writeFileSync(
      installed("better-one", "mod.json"),
      JSON.stringify({ version: "1.0.0", title: "better-one", settings }),
    );
    expect(install().results[0].changed).toBe(false);
    writeSource("better-one", "2.0.0");
    const { results, backup } = install();
    expect(results.map(({ changed }) => changed)).toEqual([true, false]);
    expect(JSON.parse(readFileSync(installed("better-one", "mod.json"), "utf8"))).toEqual({
      version: "2.0.0",
      title: "better-one",
      settings,
    });
    expect(readFileSync(join(backup, "better-one", "main.js"), "utf8")).toBe("main 1.0.0");
    expect(existsSync(join(backup, "better-two"))).toBe(false);
    expect(install().results[0].changed).toBe(false);
  }));

test("a foreign mod with the same name aborts before any change", () =>
  withFixture(({ appHome, install, installed }) => {
    mkdirSync(installed("better-two"), { recursive: true });
    writeFileSync(installed("better-two", "mod.json"), JSON.stringify({ title: "Other" }));
    expect(install).toThrow("different mod");
    expect(existsSync(installed("better-one"))).toBe(false);
    expect(existsSync(join(appHome, "backups"))).toBe(false);
  }));
