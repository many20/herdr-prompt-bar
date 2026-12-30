import { test, expect } from "bun:test";
import { $ } from "bun";
import { readFileSync, mkdtempSync, writeFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import catalog from "../mods/prompt-bar/prompt-data.js";
import { normalizeCatalog } from "../mods/prompt-bar/prompts.js";

test("preserves the reviewed prompts by ID", () => {
  const expected = JSON.parse(
    readFileSync(new URL("./fixtures/prompt-catalog.json", import.meta.url), "utf8"),
  );
  const items = normalizeCatalog(catalog);
  const originalIds = [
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
  ];
  expect(originalIds).toHaveLength(expected.length);
  for (const [index, id] of originalIds.entries()) {
    const matches = items.filter((item) => item.id === id);
    expect(matches).toHaveLength(1);
    const { label, text, action } = matches[0];
    expect({ label, text, run: action === "run" }).toEqual(expected[index]);
  }
});

test("includes the new paste prompts in the configured categories", () => {
  const items = normalizeCatalog(catalog);
  expect(items).toHaveLength(33);
  expect(catalog.groups.map(({ id, label }) => ({ id, label }))).toEqual([
    { id: "general", label: "Allgemein" },
    { id: "spec-driven-dev", label: "Spec Driven Dev" },
    { id: "rework", label: "Rework" },
    { id: "standard-tasks", label: "Standardaufgaben" },
    { id: "testing", label: "Testing" },
    { id: "ai-factory", label: "AI Factory" },
    { id: "cli", label: "CLI" },
  ]);
  expect(catalog.groups.map(({ prompts }) => prompts.length)).toEqual([6, 6, 5, 9, 2, 3, 2]);
  for (const id of [
    "optimize",
    "update-deps",
    "optimize-docker-build",
    "optimize-deployment",
    "docker-setup",
    "deps-update",
    "ci-fix",
    "todo-abgleich",
    "doku-abgleich",
    "release-vorbereiten",
    "security-check",
    "staging-update",
    "staging-check",
    "e2e-playwright",
    "unit-tests",
    "design-workflow",
    "break-down-tasks",
    "review-quality",
    "design-cli",
  ]) {
    const matches = items.filter((item) => item.id === id);
    expect(matches).toHaveLength(1);
    expect(matches[0].action).toBe("paste");
  }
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
