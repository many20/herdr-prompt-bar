import { test, expect } from "bun:test";
import {
  findEditors,
  openEditor,
  selectEditor,
  terminalFolder,
} from "../mods/prompt-bar/editors.js";

// where.exe answers in the OEM code page, so an umlaut in a folder arrives broken.
const BIN = "C:\\Users\\J\uFFFD\\bin";
const ok = (stdout) => ({ code: 0, stdout, stderr: "" });
const missing = { code: 1, stdout: "", stderr: "not found" };

test("finds installed editors in order and skips the extensionless shell script", async () => {
  const calls = [];
  const found = await findEditors(async (command, args) => {
    calls.push([command, ...args]);
    if (args[0] === "$PATH:code") return ok(`${BIN}\\code\r\n${BIN}\\code.cmd\r\n`);
    if (args[0] === "$PATH:zed") return ok(`${BIN}\\zed.exe\r\n`);
    return missing;
  });
  expect(calls).toContainEqual(["where.exe", "$PATH:rscode"]);
  expect(found.map(({ id, path }) => [id, path])).toEqual([
    ["vscode", "code.cmd"],
    ["zed", "zed.exe"],
  ]);
});

test("falls back to which where where.exe does not exist", async () => {
  const found = await findEditors(async (command, args) => {
    if (command === "where.exe") throw new Error("not found");
    return args[0] === "zed" ? ok("/usr/bin/zed\n") : missing;
  });
  expect(found.map(({ path }) => path)).toEqual(["/usr/bin/zed"]);
});

test("a lookup that cannot run counts as not installed", async () => {
  const fail = async () => {
    throw new Error("no");
  };
  expect(await findEditors(fail)).toEqual([]);
});

test("keeps the saved editor and falls back to the first installed one", () => {
  const editors = [{ id: "vscode" }, { id: "rscode" }];
  expect(selectEditor(editors, "rscode").id).toBe("rscode");
  expect(selectEditor(editors, "zed").id).toBe("vscode");
  expect(selectEditor([], "zed")).toBeNull();
});

test("resolves the live folder, a shown replacement and rejects remote terminals", () => {
  const terminals = [{ address: "t2", cwd: "C:\\shown" }];
  const focus = { terminal: "t1", shown: null, cwd: "C:\\work tree" };
  expect(terminalFolder(focus, terminals)).toEqual({ folder: "C:\\work tree" });
  expect(terminalFolder({ ...focus, shown: "t2" }, terminals)).toEqual({ folder: "C:\\shown" });
  const remote = { error: "Remote-Ordner können nicht lokal geöffnet werden." };
  expect(terminalFolder({ ...focus, terminal: "vps/t1" }, terminals)).toEqual(remote);
  expect(terminalFolder({ ...focus, shown: "vps/t2" }, terminals)).toEqual(remote);
  const unknown = { error: "Der Ordner des aktiven Terminals ist unbekannt." };
  expect(terminalFolder(null, terminals)).toEqual(unknown);
  // A focused mod pane has a folder but no terminal, and its machine is unknown.
  expect(terminalFolder({ ...focus, terminal: null }, terminals)).toEqual(unknown);
  expect(terminalFolder({ ...focus, cwd: null }, terminals)).toEqual(unknown);
  expect(terminalFolder({ ...focus, shown: "t9" }, terminals)).toEqual(unknown);
});

test("passes the folder as one argument and reports every failure", async () => {
  const editor = { label: "VS Code", path: "code.cmd" };
  const folder = "C:\\a b & 100%PATH% ä";
  const calls = [];
  const messages = [];
  const notify = (message) => messages.push(message);
  const io = (result) => ({
    notify,
    exec: async (...args) => {
      calls.push(args);
      if (result instanceof Error) throw result;
      return result;
    },
  });
  await openEditor(editor, { folder }, io(ok("")));
  expect(calls).toEqual([[editor.path, [folder]]]);
  expect(messages).toEqual([]);
  await openEditor(editor, { error: "Remote" }, io(ok("")));
  expect(calls).toHaveLength(1);
  await openEditor(editor, { folder }, io({ code: 1, stdout: "", stderr: "broken" }));
  await openEditor(editor, { folder }, io(new Error("gone")));
  expect(messages).toEqual([
    "Remote",
    "VS Code konnte nicht geöffnet werden: broken",
    "VS Code konnte nicht geöffnet werden: Error: gone",
  ]);
});
