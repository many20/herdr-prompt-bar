// Prompt bar: buttons that paste stored prompts into the focused terminal without submitting.

import { View, div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { appHome, checking, focused, readTextFile, run, theme, watchFolder } from "herdr";
import { blockText, parsePrompts } from "./prompts.js";

const DIR = appHome() + "/mods/prompt-bar";
const FILE = DIR + "/prompts.md";

export default class PromptBar extends View {
  init(_props, cx) {
    this.items = [];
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
  async insert(text, cx) {
    if (!focused()?.terminal) return;
    const saved = cx.read_from_clipboard();
    cx.write_to_clipboard(blockText(text));
    run("terminal.paste");
    await cx.sleep(300); // let the paste read the clipboard before restoring it
    // shortcut: restores text only; an image or empty clipboard keeps the prompt, upgrade if that bothers in practice
    if (saved !== undefined) cx.write_to_clipboard(saved);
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
        this.button(t, `prompt-${i}`, item.label, (_, cx) => cx.spawn((cx) => this.insert(item.text, cx))),
      ),
    );
  }
}
