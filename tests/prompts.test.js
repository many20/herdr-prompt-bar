import { test, expect } from "bun:test";
import {
  normalizeCatalog,
  normalizeGroups,
  selectGroup,
  blockText,
  createInserter,
  createRunner,
  focusTarget,
  isLimited,
  continueLimited,
  createAutoContinue,
  AUTO_CONTINUE,
} from "../mods/prompt-bar/prompts.js";

function catalogFixture() {
  return {
    groups: [
      {
        id: "general",
        label: "General",
        prompts: [{ id: "a", label: "A", action: "paste", text: "Text" }],
      },
    ],
  };
}

test("preserves normalized groups and flat compatibility without mutation", () => {
  const source = catalogFixture();
  source.groups[0].prompts[0].text = "\r\nText\r\n";
  source.groups.push({ id: "empty", label: "Empty", prompts: [] });
  const before = structuredClone(source);
  const groups = normalizeGroups(source);
  expect(groups.map(({ id }) => id)).toEqual(["general", "empty"]);
  expect(groups[0].prompts[0].text).toBe("\nText\n");
  expect(groups[1].prompts).toEqual([]);
  expect(normalizeCatalog(source)).toEqual(groups.flatMap(({ prompts }) => prompts));
  expect(groups[0]).not.toBe(source.groups[0]);
  expect(groups[0].prompts[0]).not.toBe(source.groups[0].prompts[0]);
  expect(source).toEqual(before);
});

test("selects stable group IDs with empty and removed group fallbacks", () => {
  const empty = { id: "empty", label: "Empty", prompts: [] };
  const full = catalogFixture().groups[0];
  expect(selectGroup([empty, full], null)?.id).toBe("general");
  expect(selectGroup([empty, full], "empty")?.id).toBe("empty");
  expect(selectGroup([full, empty], "empty")?.id).toBe("empty");
  expect(selectGroup([empty, full], "removed")?.id).toBe("general");
  expect(selectGroup([empty], null)?.id).toBe("empty");
  expect(selectGroup([], null)).toBeNull();
  expect(selectGroup([{ ...full, label: "Renamed" }, empty], "general")?.label).toBe("Renamed");
});

test("grouped validation rejects invalid later prompts and duplicate IDs", () => {
  const source = catalogFixture();
  source.groups.push({
    id: "other",
    label: "Other",
    prompts: [{ ...source.groups[0].prompts[0] }],
  });
  expect(() => normalizeGroups(source)).toThrow("groups[1].prompts[0].id");
  source.groups[1].prompts[0] = { id: "b", label: "B", action: "execute", text: "Text" };
  expect(() => normalizeGroups(source)).toThrow("groups[1].prompts[0].action");
});

test("normalizes groups without changing text or input", () => {
  const catalog = catalogFixture();
  catalog.groups[0].prompts[0].text = "\r\n# Heading\r\n\r\ntext\r\n";
  catalog.groups.push({
    id: "other",
    label: "Other",
    prompts: [{ id: "b", label: "B", action: "run", text: "git status" }],
  });
  const original = structuredClone(catalog);
  expect(normalizeCatalog(catalog)).toEqual([
    { id: "a", label: "A", action: "paste", text: "\n# Heading\n\ntext\n" },
    { id: "b", label: "B", action: "run", text: "git status" },
  ]);
  expect(catalog).toEqual(original);
});

test("accepts empty catalogs and groups", () => {
  expect(normalizeCatalog({ groups: [] })).toEqual([]);
  expect(normalizeCatalog({ groups: [{ id: "empty", label: "Empty", prompts: [] }] })).toEqual([]);
});

test("keeps literal prompt content", () => {
  const catalog = catalogFixture();
  const text = "  `code` C:\\repo\\file ${name}\n\n# Heading\n  ";
  catalog.groups[0].prompts[0].text = text;
  expect(normalizeCatalog(catalog)[0].text).toBe(text);
});

test.each([
  [null, "catalog"],
  [[], "catalog"],
  [{}, "groups"],
  [{ groups: null }, "groups"],
  [{ groups: [null] }, "groups[0]"],
  [{ groups: [[]] }, "groups[0]"],
  [{ groups: [], extra: true }, "extra"],
])("rejects malformed catalog %j at %s", (value, path) => {
  expect(() => normalizeCatalog(value)).toThrow(path);
});

for (const [level, path, keys] of [
  ["group", "groups[0]", ["id", "label", "prompts"]],
  ["prompt", "groups[0].prompts[0]", ["id", "label", "action", "text"]],
]) {
  for (const key of keys) {
    test(`rejects missing ${level} ${key}`, () => {
      const catalog = catalogFixture();
      const entry = level === "group" ? catalog.groups[0] : catalog.groups[0].prompts[0];
      delete entry[key];
      expect(() => normalizeCatalog(catalog)).toThrow(`${path}.${key}`);
    });
    test(`rejects wrong type for ${level} ${key}`, () => {
      const catalog = catalogFixture();
      const entry = level === "group" ? catalog.groups[0] : catalog.groups[0].prompts[0];
      entry[key] = 42;
      expect(() => normalizeCatalog(catalog)).toThrow(`${path}.${key}`);
    });
  }
  test(`rejects unknown ${level} fields`, () => {
    const catalog = catalogFixture();
    const entry = level === "group" ? catalog.groups[0] : catalog.groups[0].prompts[0];
    entry.extra = true;
    expect(() => normalizeCatalog(catalog)).toThrow(`${path}.extra`);
  });
}

test.each(["", "Bad ID", "-bad", "a--b"])("rejects invalid ID %j", (id) => {
  const catalog = catalogFixture();
  catalog.groups[0].id = id;
  expect(() => normalizeCatalog(catalog)).toThrow("groups[0].id");
  catalog.groups[0].id = "general";
  catalog.groups[0].prompts[0].id = id;
  expect(() => normalizeCatalog(catalog)).toThrow("groups[0].prompts[0].id");
});

test("rejects blank labels and texts", () => {
  for (const field of ["label", "text"]) {
    const catalog = catalogFixture();
    catalog.groups[0].prompts[0][field] = " \n\t ";
    expect(() => normalizeCatalog(catalog)).toThrow(`groups[0].prompts[0].${field}`);
  }
  const catalog = catalogFixture();
  catalog.groups[0].label = " ";
  expect(() => normalizeCatalog(catalog)).toThrow("groups[0].label");
});

test("rejects invalid actions and incomplete later entries", () => {
  const catalog = catalogFixture();
  catalog.groups[0].prompts.push({ id: "b", label: "B", action: "execute", text: "x" });
  expect(() => normalizeCatalog(catalog)).toThrow(
    'groups[0].prompts[1].action: expected "paste" or "run"',
  );
  catalog.groups[0].prompts[1] = null;
  expect(() => normalizeCatalog(catalog)).toThrow("groups[0].prompts[1]");
});

test("rejects duplicate group IDs", () => {
  const catalog = catalogFixture();
  catalog.groups.push({ id: "general", label: "Other", prompts: [] });
  expect(() => normalizeCatalog(catalog)).toThrow("groups[1].id");
});

test("rejects duplicate prompt IDs across groups", () => {
  const catalog = catalogFixture();
  catalog.groups.push({
    id: "other",
    label: "Other",
    prompts: [{ id: "a", label: "Other", action: "run", text: "x" }],
  });
  expect(() => normalizeCatalog(catalog)).toThrow("groups[1].prompts[0].id");
});

test("allows the same identifier in separate namespaces", () => {
  const catalog = catalogFixture();
  catalog.groups[0].id = "a";
  expect(normalizeCatalog(catalog)[0].id).toBe("a");
});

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
    write: (t) => {
      io.clip = t;
    },
    paste: () => {
      if (pasteThrows) throw new Error("paste failed");
      io.pasted.push(io.clip);
    },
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

function autoIo(list, screens, { readFails = {}, sendFails = {} } = {}) {
  const io = {
    reads: [],
    sends: [],
    notes: [],
    agentCalls: 0,
    agents: () => {
      io.agentCalls++;
      return list;
    },
    read: async (address) => {
      io.reads.push(address);
      if (readFails[address] === "throw") throw new Error("read crashed");
      if (readFails[address]) return { code: 1, stdout: "", stderr: readFails[address] };
      return { code: 0, stdout: screens[address] ?? "", stderr: "" };
    },
    send: async (address, text) => {
      io.sends.push([address, text]);
      if (sendFails[address]) return { code: 1, stdout: "", stderr: sendFails[address] };
      return { code: 0, stdout: "", stderr: "" };
    },
    notify: (message) => io.notes.push(message),
  };
  return io;
}

test("isLimited needs an idle or done agent showing limit or quota", () => {
  expect(isLimited("idle", "Usage LIMIT reached")).toBe(true);
  expect(isLimited("done", "quota exceeded")).toBe(true);
  expect(isLimited("working", "limit")).toBe(false);
  expect(isLimited("blocked", "limit")).toBe(false);
  expect(isLimited("idle", "All tests pass")).toBe(false);
});

test("continueLimited sends weiter only to limited agents and never reads busy ones", async () => {
  const io = autoIo(
    [
      { address: "a", status: "idle" },
      { address: "b", status: "done" },
      { address: "c", status: "working" },
      { address: "d", status: "blocked" },
    ],
    { a: "5-hour limit reached", b: "All done", c: "limit", d: "limit" },
  );
  await continueLimited(io);
  expect(io.reads).toEqual(["a", "b"]);
  expect(io.sends).toEqual([["a", "weiter"]]);
  expect(io.notes).toEqual([]);
});

test("continueLimited reports read and send failures and keeps going", async () => {
  const io = autoIo(
    ["a", "b", "c", "d"].map((address) => ({ address, status: "idle" })),
    { c: "limit", d: "limit" },
    { readFails: { a: "throw", b: "gone" }, sendFails: { c: "busy" } },
  );
  await continueLimited(io);
  expect(io.sends).toEqual([
    ["c", "weiter"],
    ["d", "weiter"],
  ]);
  expect(io.notes).toHaveLength(3);
  expect(io.notes.join("\n")).toContain("read crashed");
  expect(io.notes.join("\n")).toContain("gone");
  expect(io.notes.join("\n")).toContain("busy");
});

test("auto continue checks at once, repeats after the interval and stops when off", async () => {
  const auto = createAutoContinue();
  const io = autoIo([], {});
  const waits = [];
  io.sleep = async (ms) => {
    waits.push(ms);
    if (waits.length === 2) await auto.toggle(io);
  };
  await auto.toggle(io);
  expect(waits).toEqual([AUTO_CONTINUE.intervalMs, AUTO_CONTINUE.intervalMs]);
  expect(io.agentCalls).toBe(2);
  expect(auto.on).toBe(false);
});

test("toggling off and on during the wait leaves only one running loop", async () => {
  const auto = createAutoContinue();
  let wake;
  const io = autoIo([], {});
  io.sleep = () => new Promise((resolve) => (wake = resolve));
  const first = auto.toggle(io);
  await Promise.resolve();
  const firstWake = wake;
  await auto.toggle(io);
  void auto.toggle({ ...io, sleep: () => new Promise(() => {}) });
  firstWake();
  await first;
  expect(io.agentCalls).toBe(2);
  expect(auto.on).toBe(true);
});

test("continueLimited ignores a limit message above our own weiter", async () => {
  const io = autoIo(
    [
      { address: "a", status: "done" },
      { address: "b", status: "idle" },
    ],
    {
      a: "5-hour limit reached\n❯ weiter\nTests green. Push now?\n❯ ",
      b: "limit reached\n❯ weiter\nlimit reached again\n❯ ",
    },
  );
  await continueLimited(io);
  expect(io.sends).toEqual([["b", "weiter"]]);
});

test("switching off during a pass stops sends to the remaining agents", async () => {
  const auto = createAutoContinue();
  const io = autoIo(
    ["a", "b"].map((address) => ({ address, status: "idle" })),
    { a: "limit", b: "limit" },
  );
  const read = io.read;
  io.read = async (address) => {
    if (address === "b") void auto.toggle(io);
    return read(address);
  };
  io.sleep = () => new Promise(() => {});
  await auto.toggle(io);
  expect(io.sends).toEqual([["a", "weiter"]]);
});
