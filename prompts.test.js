import { test, expect } from "bun:test";
import { parsePrompts, blockText } from "./prompts.js";

test("parses headings in file order and ignores preamble", () =>
  expect(parsePrompts("Notes\n## Enhance\nDo A\n\n## Review\nDo B\n")).toEqual([
    { label: "Enhance", text: "Do A" },
    { label: "Review", text: "Do B" },
  ]));
test("keeps ### subheadings inside the prompt", () =>
  expect(parsePrompts("## X\n### Steps\n1. a")).toEqual([{ label: "X", text: "### Steps\n1. a" }]));
test("normalizes CRLF", () => expect(parsePrompts("## X\r\nline 1\r\nline 2\r\n")[0].text).toBe("line 1\nline 2"));
test("missing file or no headings gives no prompts", () => {
  expect(parsePrompts(null)).toEqual([]);
  expect(parsePrompts("just text")).toEqual([]);
});
test("drops empty prompts", () => expect(parsePrompts("## Empty\n\n## Full\nx")).toEqual([{ label: "Full", text: "x" }]));
test("blockText prefixes a blank line", () => expect(blockText("Do A")).toBe("\n\nDo A"));
