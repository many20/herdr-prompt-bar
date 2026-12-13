import { test, expect } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { updateMod } from "../scripts/update-mod.js";

test("copies the runtime folder and overwrites existing mod files", () => {
  const root = mkdtempSync(join(tmpdir(), "prompt-install-"));
  try {
    const source = join(root, "source ä mod");
    const target = join(root, "installed mod");
    mkdirSync(source);
    for (const name of ["main.js", "prompts.js", "prompt-data.js", "mod.json"])
      writeFileSync(join(source, name), `runtime ${name}`);
    mkdirSync(join(source, "icons"));
    writeFileSync(join(source, "icons", "file.svg"), "<svg />");
    mkdirSync(target);
    writeFileSync(join(target, "main.js"), "old main");
    mkdirSync(join(root, "tests"));
    writeFileSync(join(root, "tests", "private.test.js"), "not runtime");
    updateMod({ source, target });
    for (const name of ["main.js", "prompts.js", "prompt-data.js", "mod.json", "icons/file.svg"])
      expect(readFileSync(join(target, name))).toEqual(readFileSync(join(source, name)));
    expect(existsSync(join(target, "prompt-bar"))).toBe(false);
    expect(existsSync(join(target, "tests"))).toBe(false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
