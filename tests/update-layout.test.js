import { test, expect } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { updateLayout } from "../scripts/update-layout.js";

test("installs a layout, preserves existing bytes and skips unchanged updates", () => {
  const root = mkdtempSync(join(tmpdir(), "layout-update-"));
  try {
    const source = join(root, "source.json");
    const target = join(root, "layouts", "estro.json");
    const first = JSON.stringify({ type: "column", children: [] });
    writeFileSync(source, first);
    expect(updateLayout({ source, target })).toEqual({ changed: true, backup: null });
    expect(readFileSync(target, "utf8")).toBe(first);
    expect(updateLayout({ source, target })).toEqual({ changed: false, backup: null });
    const second = JSON.stringify({ type: "column", children: [], titlebar: "none" });
    writeFileSync(source, second);
    const result = updateLayout({ source, target });
    expect(result.changed).toBe(true);
    expect(readFileSync(result.backup, "utf8")).toBe(first);
    expect(readFileSync(target, "utf8")).toBe(second);
    expect(readdirSync(join(root, "layouts")).some((name) => name.includes(".tmp-"))).toBe(false);
    for (const invalid of ["{broken", "null", "{}", '{"type":"column","children":null}']) {
      writeFileSync(source, invalid);
      expect(() => updateLayout({ source, target })).toThrow();
      expect(readFileSync(target, "utf8")).toBe(second);
    }
    expect(readdirSync(join(root, "layouts"))).toHaveLength(2);
    const missingTarget = join(root, "untouched", "estro.json");
    expect(() => updateLayout({ source, target: missingTarget })).toThrow();
    expect(existsSync(join(root, "untouched"))).toBe(false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
