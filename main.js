// Prompt bar: buttons that paste stored prompts into the focused terminal without submitting.

import { View, div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { focused, run, theme } from "herdr";

export default class PromptBar extends View {
  init(_props, _cx) {}

  button(t, id, label, onClick) {
    return div()
      .id(id)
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
    return h_flex()
      .size_full()
      .px(12)
      .gap(8)
      .items_center()
      .bg(t.surface)
      .border_t(1)
      .border_color(t.border)
      .text_size(12)
      .child(
        this.button(t, "spike", "Spike", (_, cx) => {
          if (!focused()?.terminal) return;
          cx.write_to_clipboard("\n\nZeile 1\nZeile 2");
          run("terminal.paste");
        }),
      );
  }
}
