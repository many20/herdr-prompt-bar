import { afterEach, test, expect } from "bun:test";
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
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import * as installer from "../scripts/update-mod.js";

const { updateMod, parseArgs } = installer;

const roots = [];
const valid =
  'export default { groups: [{ id: "general", label: "General", prompts: [{ id: "a", label: "A", action: "paste", text: "Text" }] }] };';
const invalid = valid.replace('action: "paste"', 'action: "execute"');

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function fixture(data = valid) {
  const root = mkdtempSync(join(tmpdir(), "prompt-install-"));
  roots.push(root);
  const source = join(root, "source ä mod");
  const target = join(root, "installed mod");
  mkdirSync(source);
  writeFileSync(join(source, "prompt-data.js"), data);
  return { root, source, target };
}

test("rejects invalid data before touching target", async () => {
  const paths = fixture(invalid);
  mkdirSync(paths.target);
  writeFileSync(join(paths.target, "sentinel.txt"), "previous installation");
  await expect(updateMod(paths)).rejects.toThrow("groups[0].prompts[0].action");
  expect(readdirSync(paths.target)).toEqual(["sentinel.txt"]);
  expect(readFileSync(join(paths.target, "sentinel.txt"), "utf8")).toBe("previous installation");
});

test.each([
  ["syntax error", "export default {", ""],
  ["missing default export", "export const catalog = {};", "catalog"],
  [
    "import exception",
    'throw new Error("fixture import failed"); export default {};',
    "fixture import failed",
  ],
])("leaves absent target absent on %s", async (_name, data, message) => {
  const paths = fixture(data);
  await expect(updateMod(paths)).rejects.toThrow(message);
  expect(existsSync(paths.target)).toBe(false);
});

test("copies a valid runtime folder directly into target", async () => {
  const paths = fixture();
  for (const name of ["main.js", "prompts.js", "mod.json"])
    writeFileSync(join(paths.source, name), `runtime ${name}`);
  mkdirSync(join(paths.source, "icons"));
  writeFileSync(join(paths.source, "icons", "file.svg"), "<svg />");
  mkdirSync(paths.target);
  writeFileSync(join(paths.target, "main.js"), "old main");
  mkdirSync(join(paths.root, "tests"));
  writeFileSync(join(paths.root, "tests", "private.test.js"), "not runtime");
  await updateMod(paths);
  for (const name of ["main.js", "prompts.js", "prompt-data.js", "mod.json", "icons/file.svg"]) {
    expect(readFileSync(join(paths.target, name))).toEqual(readFileSync(join(paths.source, name)));
  }
  expect(existsSync(join(paths.target, "prompt-bar"))).toBe(false);
  expect(existsSync(join(paths.target, "tests"))).toBe(false);
});

test("revalidates changed data when called twice in one process", async () => {
  const paths = fixture();
  await updateMod(paths);
  writeFileSync(join(paths.source, "prompt-data.js"), invalid);
  await expect(updateMod(paths)).rejects.toThrow("action");
  expect(readFileSync(join(paths.target, "prompt-data.js"), "utf8")).toBe(valid);
});

test("rejects a TypeScript neighbor when the exact JavaScript catalog is missing", async () => {
  const paths = fixture();
  rmSync(join(paths.source, "prompt-data.js"));
  writeFileSync(join(paths.source, "prompt-data.ts"), "export default { groups: [] };");
  await expect(updateMod(paths)).rejects.toThrow("prompt-data.js");
  expect(existsSync(paths.target)).toBe(false);
});

test("rejects a CommonJS catalog without an ES module default export", async () => {
  const paths = fixture("module.exports = { groups: [] };");
  await expect(updateMod(paths)).rejects.toThrow("default export");
  expect(existsSync(paths.target)).toBe(false);
});

test.each([["--chek"], ["--check", "source", "extra"], ["--check", "--unknown"]])(
  "rejects unsupported CLI arguments %j before selecting an installation",
  (...args) => expect(() => parseArgs(args)).toThrow("Usage:"),
);

test("selects installation only for no CLI arguments", () => {
  expect(parseArgs([])).toBe("install");
  expect(parseArgs(["--check"])).toBe("check");
  expect(parseArgs(["--check", "source directory"])).toBe("check");
});

test.each([
  ["syntax error", "export default {", "error"],
  ["invalid data", invalid, "action"],
])("CLI reports %s with a failing exit code", (_name, data, diagnostic) => {
  const paths = fixture(data);
  const script = join(paths.root, "scripts", "update-mod.js");
  const runtime = join(paths.root, "mods", "prompt-bar");
  mkdirSync(join(paths.root, "scripts"));
  mkdirSync(runtime, { recursive: true });
  cpSync(fileURLToPath(new URL("../scripts/update-mod.js", import.meta.url)), script);
  cpSync(
    fileURLToPath(new URL("../mods/prompt-bar/prompts.js", import.meta.url)),
    join(runtime, "prompts.js"),
  );
  writeFileSync(join(runtime, "prompt-data.js"), data);
  const result = Bun.spawnSync([process.execPath, script, "--check"]);
  const output = result.stdout.toString() + result.stderr.toString();
  expect(result.exitCode).not.toBe(0);
  expect(output.toLowerCase()).toContain(diagnostic);
});
