// Prompt bar: buttons that paste stored prompts into the focused terminal without submitting,
// or run `{run}` prompts there (text plus Enter).

import { View, div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { agents, appHome, checking, focused, hc, notify, readTextFile, run, theme, watchFolder } from "herdr";
import { createInserter, createRunner, focusTarget, parsePrompts } from "./prompts.js";

const RUN_IO = {
  terminal: () => focusTarget(focused()),
  send: (terminal, text) => hc(["send", terminal, text]),
  notify: (message) => notify({ title: "Prompt bar", body: message, level: "error" }),
};

const DIR = appHome() + "/mods/prompt-bar";
const FILE = DIR + "/prompts.md";

export default class PromptBar extends View {
  init(_props, cx) {
    this.items = [];
    this.insert = createInserter();
    this.runPrompt = createRunner();
    cx.spawn(async (cx) => {
      await this.reload();
      cx.notify();
      if (checking()) return;
      for (;;) {
        this.watch = watchFolder(DIR);
        await this.watch;
        if (this.closed) return;
        await this.reload();
        cx.notify();
      }
    });
  }

  close(_cx) {
    this.closed = true;
    this.watch?.cancel();
  }

  async reload() {
    this.items = parsePrompts(await readTextFile(FILE));
  }

  // terminal.paste is the only non-submitting insert, so the prompt goes through the clipboard.
  // Agents only: a plain shell without bracketed paste would run each pasted line.
  io(cx) {
    return {
      // focused().agent only names agent blocks; agents() lists every terminal that reports a status
      hasTarget: () => agents().some((a) => a.address === focusTarget(focused())),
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
    const bar = h_flex()
      .id("prompt-bar")
      .size_full()
      .px(12)
      .gap(8)
      .items_center()
      .overflow_x_scroll()
      .bg(t.surface)
      .border_t(1)
      .border_color(t.border)
      .text_size(12);
    if (!this.items.length) return bar.child(div().text_color(t.dim).child("No prompts in prompts.md"));
    return bar.children(
      this.items.map((item, i) =>
        item.run
          ? this.button(t, `prompt-${i}`, "▶ " + item.label, (_, cx) => cx.spawn(() => this.runPrompt(item.text, RUN_IO)))
          : this.button(t, `prompt-${i}`, item.label, (_, cx) => cx.spawn((cx) => this.insert(item.text, this.io(cx)))),
      ),
    );
  }
}
