import { test, expect, mock } from "bun:test";

function element() {
  const node = { nodes: [], styles: {} };
  const proxy = new Proxy(node, {
    get(target, key) {
      if (key in target) return target[key];
      return (...args) => {
        if (key === "child") target.nodes.push(args[0]);
        else if (key === "children") target.nodes.push(...args[0]);
        else if (key === "on_click") target.click = args[0];
        else target.styles[key] = args;
        return proxy;
      };
    },
  });
  return proxy;
}
mock.module("gpui-kit", () => ({ View: class {}, div: element }));
mock.module("gpui-base", () => ({ h_flex: element, v_flex: element }));
const live = { agents: [], terminals: [], focused: null };
mock.module("herdr", () => ({
  theme: () => ({
    surface: "surface",
    border: "border",
    muted: "muted",
    foreground: "foreground",
    hover: "hover",
    dim: "dim",
  }),
  agents: () => live.agents,
  terminals: () => live.terminals,
  focused: () => live.focused,
  knownAgents: async () => [{ key: "claude" }, { key: "codex" }],
  hc: () => {
    throw new Error("Unexpected send");
  },
  notify: () => {},
  run: () => {
    throw new Error("Unexpected paste");
  },
}));
const { default: PromptBar } = await import("../mods/prompt-bar/main.js");
const find = (node, id) =>
  typeof node === "object" && node !== null
    ? node.styles?.id?.[0] === id
      ? node
      : node.nodes?.map((child) => find(child, id)).find(Boolean)
    : undefined;
const view = () => {
  const bar = new PromptBar();
  bar.init({}, { spawn: (fn) => fn() });
  return bar;
};

test("category clicks only change selection and redraw with neutral theme colors", () => {
  const bar = view();
  let redraws = 0;
  let tree = bar.render();
  expect(tree.nodes).toHaveLength(2);
  expect(tree.nodes.map((row) => row.styles.h[0])).toEqual([36, 36]);
  const before = tree.nodes[0].styles.id[0];
  find(tree, "category-testing").click(null, { notify: () => redraws++ });
  tree = bar.render();
  expect(redraws).toBe(1);
  expect(bar.activeGroupId).toBe("testing");
  expect(find(tree, "prompt-e2e-playwright")).toBeTruthy();
  expect(find(tree, "prompt-improve-prompt")).toBeUndefined();
  expect(find(tree, "category-testing").styles.bg).toEqual(["hover"]);
  expect(find(tree, "category-testing").styles.text_color).toEqual(["foreground"]);
  bar.selectCategory("missing", { notify: () => redraws++ });
  expect(redraws).toBe(1);
  bar.selectCategory("general", { notify: () => redraws++ });
  expect(bar.render().nodes[0].styles.id[0]).not.toBe(before);
});

test("prompt handlers preserve the selected category and existing dispatch", async () => {
  const bar = view();
  const pasted = [];
  const sent = [];
  bar.insert = async (text) => pasted.push(text);
  bar.runPrompt = async (text) => sent.push(text);
  const cx = { notify() {}, spawn: (fn) => fn(cx) };
  bar.selectCategory("spec-driven-dev", cx);
  await find(bar.render(), "prompt-spec").click(null, cx);
  expect(pasted).toEqual(["erstelle die spec"]);
  expect(bar.activeGroupId).toBe("spec-driven-dev");
  bar.selectCategory("cli", cx);
  await find(bar.render(), "prompt-git-status").click(null, cx);
  expect(sent).toEqual(["git status"]);
  expect(bar.activeGroupId).toBe("cli");
});

test("empty states preserve both rows and resolve removed selections", () => {
  const bar = view();
  bar.groups = [{ id: "empty", label: "Empty", prompts: [] }];
  let tree = bar.render();
  expect(bar.activeGroupId).toBe("empty");
  expect(tree.nodes[0].nodes[0].nodes).toEqual(["No prompts configured"]);
  expect(find(tree, "category-empty")).toBeTruthy();
  bar.groups.push({
    id: "full",
    label: "Full",
    prompts: [{ id: "p", label: "P", text: "Text", action: "paste" }],
  });
  tree = bar.render();
  expect(tree.nodes[0].nodes[0].nodes).toEqual(["No prompts in this category"]);
  bar.groups = [];
  tree = bar.render();
  expect(bar.activeGroupId).toBeNull();
  expect(tree.nodes[1].nodes.map((node) => node.styles.id[0])).toEqual(["auto-continue"]);
});

test("auto-continue toggle sits at the end of the category row and shows its state", () => {
  const bar = view();
  const cx = { notify() {}, sleep: () => new Promise(() => {}), spawn: (fn) => fn(cx) };
  let tree = bar.render();
  expect(tree.nodes[1].nodes.at(-1).styles.id).toEqual(["auto-continue"]);
  expect(find(tree, "auto-continue").nodes).toEqual(["⏱ Auto-weiter"]);
  expect(find(tree, "auto-continue").styles.bg).toBeUndefined();
  find(tree, "auto-continue").click(null, cx);
  tree = bar.render();
  expect(bar.auto.on).toBe(true);
  expect(find(tree, "auto-continue").styles.bg).toEqual(["hover"]);
  expect(find(tree, "auto-continue").styles.text_color).toEqual(["foreground"]);
});

test("paste targets agents with or without a status report, but never shells", async () => {
  const bar = view();
  await Promise.resolve(); // let init receive the known agents
  const io = bar.io({});
  // Herdr reports agent: false for a recognized agent that sends no status, as seen on Windows ARM.
  const terminal = (address, key) => ({ address, status: null, program: { key, agent: false } });
  live.terminals = [terminal("t1", "claude"), terminal("t2", "shell"), { address: "t3" }];
  live.agents = [{ address: "t3", status: "idle" }];
  const hasTarget = (focus) => {
    live.focused = focus;
    return io.hasTarget();
  };
  try {
    expect(hasTarget({ terminal: "t1", shown: null })).toBe(true);
    expect(hasTarget({ terminal: "t2", shown: null })).toBe(false);
    expect(hasTarget({ terminal: "t3", shown: null })).toBe(true);
    expect(hasTarget({ terminal: "t1", shown: "t2" })).toBe(false);
    expect(hasTarget(null)).toBe(false);
  } finally {
    Object.assign(live, { agents: [], terminals: [], focused: null });
  }
});
