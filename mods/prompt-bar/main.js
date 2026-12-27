// Prompt bar: buttons that paste stored prompts into the focused terminal without submitting,
// or run prompts with action "run" there (text plus Enter).

import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, focused, hc, knownAgents, notify, run, terminals, theme } from "herdr";
import {
  AUTO_CONTINUE,
  createAutoContinue,
  createInserter,
  createRunner,
  focusTarget,
  normalizeGroups,
  selectGroup,
} from "./prompts.js";
import catalog from "./prompt-data.js";

const GROUPS = normalizeGroups(catalog);

const RUN_IO = {
  terminal: () => focusTarget(focused()),
  send: (terminal, text) => hc(["send", terminal, text]),
  notify: (message) => notify({ title: "Prompt bar", body: message, level: "error" }),
};

const autoIo = (cx) => ({
  agents: () => agents(),
  read: (terminal) => hc(["read", terminal, "--lines", String(AUTO_CONTINUE.lines)]),
  send: RUN_IO.send,
  notify: RUN_IO.notify,
  sleep: (ms) => cx.sleep(ms),
});

export default class PromptBar extends View {
  init(_props, cx) {
    this.groups = GROUPS;
    this.activeGroupId = selectGroup(this.groups, null)?.id ?? null;
    this.categoryRevision = 0;
    this.insert = createInserter();
    this.runPrompt = createRunner();
    this.auto = createAutoContinue();
    this.agentKeys = new Set();
    cx.spawn(async () => {
      try {
        this.agentKeys = new Set((await knownAgents()).map(({ key }) => key));
      } catch (err) {
        RUN_IO.notify(String(err));
      }
    });
  }

  selectCategory(groupId, cx) {
    if (groupId === this.activeGroupId || !this.groups.some(({ id }) => id === groupId)) return;
    this.activeGroupId = groupId;
    this.categoryRevision++;
    cx.notify();
  }

  // terminal.paste is the only non-submitting insert, so the prompt goes through the clipboard.
  // Agents only: a plain shell without bracketed paste would run each pasted line.
  io(cx) {
    return {
      // agents() only lists terminals that report a status, which Claude Code on Windows may not do;
      // program.key names the running process, but program.agent stays false without a status.
      hasTarget: () => {
        const target = focusTarget(focused());
        return (
          agents().some((a) => a.address === target) ||
          terminals().some(
            (term) => term.address === target && this.agentKeys.has(term.program?.key),
          )
        );
      },
      read: () => cx.read_from_clipboard(),
      write: (text) => cx.write_to_clipboard(text),
      paste: () => run("terminal.paste"),
      sleep: (ms) => cx.sleep(ms),
    };
  }

  button(t, id, label, onClick) {
    return div()
      .id(id)
      .flex_none()
      .px(8)
      .py(2)
      .rounded(5)
      .text_color(t.muted)
      .cursor_pointer()
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .on_click(onClick)
      .child(label);
  }

  render() {
    const t = theme();
    const active = selectGroup(this.groups, this.activeGroupId);
    this.activeGroupId = active?.id ?? null;
    const row = (id) =>
      h_flex().id(id).h(36).flex_none().px(12).gap(8).items_center().overflow_x_scroll();
    const bar = v_flex().id("prompt-bar").size_full().bg(t.surface).text_size(12);
    const prompts = row(`prompt-row-${active?.id ?? "none"}-${this.categoryRevision}`)
      .border_t(1)
      .border_color(t.border);
    if (!active?.prompts.length) {
      const message = this.groups.some(({ prompts }) => prompts.length)
        ? "No prompts in this category"
        : "No prompts configured";
      prompts.child(div().text_color(t.dim).child(message));
    } else
      prompts.children(
        active.prompts.map((item) =>
          item.action === "run"
            ? this.button(t, `prompt-${item.id}`, "▶ " + item.label, (_, cx) =>
                cx.spawn(() => this.runPrompt(item.text, RUN_IO)),
              )
            : this.button(t, `prompt-${item.id}`, item.label, (_, cx) =>
                cx.spawn((cx) => this.insert(item.text, this.io(cx))),
              ),
        ),
      );
    const categories = row("prompt-categories").border_t(1).border_color(t.border);
    categories.children(
      this.groups.map((group) => {
        const button = this.button(
          t,
          `category-${group.id}`,
          `${group.label}  ${group.prompts.length}`,
          (_, cx) => this.selectCategory(group.id, cx),
        );
        button.border_1().border_color(group.id === active?.id ? t.border : t.surface);
        if (group.id === active?.id) button.bg(t.hover).text_color(t.foreground);
        return button;
      }),
    );
    const auto = this.button(t, "auto-continue", "⏱ Auto-weiter", (_, cx) =>
      cx.spawn((cx) => {
        const loop = this.auto.toggle(autoIo(cx));
        cx.notify();
        return loop;
      }),
    );
    auto.border_1().border_color(this.auto.on ? t.border : t.surface);
    if (this.auto.on) auto.bg(t.hover).text_color(t.foreground);
    categories.child(auto);
    return bar.children([prompts, categories]);
  }
}
