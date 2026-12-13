import { test, expect } from "bun:test";
import { parsePrompts, blockText, createInserter, createRunner, focusTarget } from "../mods/prompt-bar/prompts.js";

test("parses headings in file order and ignores preamble", () =>
  expect(parsePrompts("Notes\n# Enhance\nDo A\n\n# Review\nDo B\n")).toEqual([
    { label: "Enhance", text: "Do A", run: false },
    { label: "Review", text: "Do B", run: false },
  ]));
test("keeps ## subheadings inside the prompt", () =>
  expect(parsePrompts("# X\n## Steps\n### Sub\n1. a")).toEqual([{ label: "X", text: "## Steps\n### Sub\n1. a", run: false }]));
test("{run} suffix marks a run prompt and is stripped from the label", () =>
  expect(parsePrompts("# Branch cleanup {run}\ngit fetch --prune")).toEqual([
    { label: "Branch cleanup", text: "git fetch --prune", run: true },
  ]));
test("other braces stay in the label", () =>
  expect(parsePrompts("# Use {x}\ny")).toEqual([{ label: "Use {x}", text: "y", run: false }]));
test("normalizes CRLF", () => expect(parsePrompts("# X\r\nline 1\r\nline 2\r\n")[0].text).toBe("line 1\nline 2"));
test("missing file or no headings gives no prompts", () => {
  expect(parsePrompts(null)).toEqual([]);
  expect(parsePrompts("just text")).toEqual([]);
});
test("drops empty prompts", () => expect(parsePrompts("# Empty\n\n# Full\nx")).toEqual([{ label: "Full", text: "x", run: false }]));

function fakeRunIo({ terminal = "t1", code = 0, stderr = "", rejects = false } = {}) {
  const io = {
    sent: [],
    notes: [],
    terminal: () => terminal,
    send: async (t, text) => {
      io.sent.push([t, text]);
      if (rejects) throw new Error("hc timed out");
      return { code, stdout: "", stderr };
    },
    notify: (message) => io.notes.push(message),
  };
  return io;
}
test("run sends the text to the focused terminal", async () => {
  const io = fakeRunIo();
  await createRunner()("git status", io);
  expect(io.sent).toEqual([["t1", "git status"]]);
  expect(io.notes).toEqual([]);
});
test("run does nothing without a terminal", async () => {
  const io = fakeRunIo({ terminal: null });
  await createRunner()("git status", io);
  expect(io.sent).toEqual([]);
});
test("run notifies when send fails", async () => {
  const io = fakeRunIo({ code: 1, stderr: "terminal is blocked" });
  await createRunner()("git status", io);
  expect(io.notes).toEqual(["terminal is blocked"]);
});
test("run notifies when send rejects, then accepts the next click", async () => {
  const run = createRunner();
  const io = fakeRunIo({ rejects: true });
  await run("git status", io);
  expect(io.notes).toEqual(["Error: hc timed out"]);
  const ok = fakeRunIo();
  await run("git status", ok);
  expect(ok.sent).toEqual([["t1", "git status"]]);
});
test("run ignores a second click while one is in flight", async () => {
  const run = createRunner();
  const io = fakeRunIo();
  await Promise.all([run("git status", io), run("git status", io)]);
  expect(io.sent).toEqual([["t1", "git status"]]);
});
test("focusTarget prefers the shown terminal over the pane's own", () => {
  expect(focusTarget({ terminal: "t5k", shown: "t4g" })).toBe("t4g");
  expect(focusTarget({ terminal: "t5k", shown: null })).toBe("t5k");
  expect(focusTarget(null)).toBe(null);
});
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
