import { test, expect } from "bun:test";
import { parsePrompts, blockText, createInserter } from "./prompts.js";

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

function fakeIo({ clip = "ALT", agent = true, pasteThrows = false } = {}) {
  const io = {
    clip,
    pasted: [],
    hasTarget: () => agent,
    read: () => io.clip,
    write: (t) => { io.clip = t; },
    paste: () => { if (pasteThrows) throw new Error("paste failed"); io.pasted.push(io.clip); },
    sleep: () => Promise.resolve(),
  };
  return io;
}

test("pastes the block and restores the clipboard", async () => {
  const io = fakeIo();
  await createInserter()("P", io);
  expect(io.pasted).toEqual(["\n\nP"]);
  expect(io.clip).toBe("ALT");
});
test("ignores a second click while one is in flight", async () => {
  const io = fakeIo();
  const insert = createInserter();
  await Promise.all([insert("P", io), insert("Q", io)]);
  expect(io.pasted).toEqual(["\n\nP"]);
  expect(io.clip).toBe("ALT");
});
test("restores the clipboard when paste throws, then accepts the next click", async () => {
  const insert = createInserter();
  const failing = fakeIo({ pasteThrows: true });
  await expect(insert("P", failing)).rejects.toThrow("paste failed");
  expect(failing.clip).toBe("ALT");
  const ok = fakeIo();
  await insert("P", ok);
  expect(ok.pasted).toEqual(["\n\nP"]);
});
test("does nothing without a focused agent", async () => {
  const io = fakeIo({ agent: false });
  await createInserter()("P", io);
  expect(io.pasted).toEqual([]);
  expect(io.clip).toBe("ALT");
});
