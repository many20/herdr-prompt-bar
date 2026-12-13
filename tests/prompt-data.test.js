import { test, expect } from "bun:test";
import { $ } from "bun";
import { readFileSync, mkdtempSync, writeFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import catalog from "../mods/prompt-bar/prompt-data.js";
import { normalizeCatalog } from "../mods/prompt-bar/prompts.js";

test("matches the reviewed prompt catalog", () => {
  const expected = JSON.parse(
    readFileSync(new URL("./fixtures/prompt-catalog.json", import.meta.url), "utf8"),
  );
  const items = normalizeCatalog(catalog);
  expect(items.map(({ label, text, action }) => ({ label, text, run: action === "run" }))).toEqual(
    expected,
  );
  expect(items.map(({ id }) => id)).toEqual([
    "improve-prompt",
    "brainstorming",
    "spec",
    "plan",
    "native",
    "subagent",
    "german",
    "git-status",
    "herdr-job",
    "handover",
    "migrate-to-bun",
  ]);
  expect(catalog.groups.map(({ id, label }) => ({ id, label }))).toEqual([
    { id: "general", label: "Allgemein" },
  ]);
});

const configSource = readFileSync(
  new URL("../mods/prompt-bar/prompt-data.js", import.meta.url),
  "utf8",
);
const compiler = fileURLToPath(new URL("../node_modules/typescript/bin/tsc", import.meta.url));

test.each([
  ["valid data", (source) => source, null],
  ["missing text", (source) => source.replace(/text: `[^`]*`,?/, ""), "text"],
  ["wrong text type", (source) => source.replace(/text: `[^`]*`/, "text: 42"), "number"],
  [
    "unknown field",
    (source) =>
      source.replace('id: "improve-prompt",', 'id: "improve-prompt", unknownField: true,'),
    "unknownField",
  ],
  ["invalid action", (source) => source.replace('action: "paste"', 'action: "execute"'), "execute"],
])("type checks %s without emitting files", async (_name, transform, diagnostic) => {
  const directory = mkdtempSync(join(tmpdir(), "prompt-types-"));
  try {
    writeFileSync(join(directory, "prompt-data.js"), transform(configSource));
    writeFileSync(
      join(directory, "jsconfig.json"),
      JSON.stringify({
        compilerOptions: {
          allowJs: true,
          checkJs: true,
          strict: true,
          noEmit: true,
          types: [],
        },
        files: ["prompt-data.js"],
      }),
    );
    const result =
      await $`${process.execPath} ${compiler} --project ${join(directory, "jsconfig.json")} --pretty false`
        .quiet()
        .nothrow();
    const output = result.stdout.toString() + result.stderr.toString();
    if (diagnostic) {
      expect(result.exitCode).not.toBe(0);
      expect(output).toContain(diagnostic);
    } else {
      expect(output).toBe("");
      expect(result.exitCode).toBe(0);
    }
    expect(readdirSync(directory).sort()).toEqual(["jsconfig.json", "prompt-data.js"]);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
