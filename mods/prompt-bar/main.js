// Prompt bar: buttons that paste stored prompts into the focused terminal without submitting,
// or run prompts with action "run" there (text plus Enter), and a button that opens its folder in an editor.

import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex, Popover } from "gpui-base";
import {
  agents,
  exec,
  focused,
  hc,
  knownAgents,
  notify,
  run,
  setShared,
  shared,
  terminals,
  theme,
} from "herdr";
import { findEditors, openEditor, selectEditor, terminalFolder } from "./editors.js";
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

const EDITOR_KEY = "prompt-bar.editor";
const EDITOR_IO = { exec, notify: RUN_IO.notify };
const editorIcon = (editor) => svg(`mods/prompt-bar/icons/${editor.id}.svg`).size(16).flex_none();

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
    this.editors = [];
    this.editorMenuOpen = false;
    this.editorTarget = null;
    this.editorFocus = cx.focus_handle();
    cx.spawn(async (cx) => {
      this.editors = await findEditors(exec);
      cx.notify();
    });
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

  toggleEditorMenu(open, cx) {
    // The open menu takes the keyboard, so remember the terminal's folder first.
    if (open) this.editorTarget = terminalFolder(focused(), terminals());
    this.editorMenuOpen = open;
    cx.notify();
  }

  editorMenu(t, selected) {
    return v_flex()
      .id("editor-menu-body")
      .w(160)
      .p(5)
      .gap(1)
      .rounded(8)
      .border_1()
      .border_color(t.border)
      .bg(t.popover)
      .text_color(t.foreground)
      .text_size(12)
      .track_focus(this.editorFocus)
      .on_key_down((event, cx) => {
        if (event.key !== "escape") return;
        cx.stop_propagation();
        this.toggleEditorMenu(false, cx);
      })
      .children(
        this.editors.map((editor) => {
          const option = h_flex()
            .id(`editor-${editor.id}`)
            .px(8)
            .py(4)
            .gap(8)
            .items_center()
            .rounded(5)
            .cursor_pointer()
            .role("menu_item_radio")
            .aria_selected(editor === selected)
            .hover((s) => s.bg(t.hover))
            .on_click((_, cx) => {
              setShared(EDITOR_KEY, editor.id);
              this.toggleEditorMenu(false, cx);
              return cx.spawn(() => openEditor(editor, this.editorTarget, EDITOR_IO));
            })
            .child(editorIcon(editor))
            .child(div().flex_1().child(editor.label));
          if (editor === selected) option.child("✓");
          return option;
        }),
      );
  }

  editorButton(t, selected) {
    const title = `In ${selected.label} öffnen · Rechtsklick: Editor wechseln`;
    const trigger = this.button(t, "open-editor", editorIcon(selected), (_, cx) =>
      cx.spawn(() => openEditor(selected, terminalFolder(focused(), terminals()), EDITOR_IO)),
    )
      .tooltip(title)
      .accessibility_label(title);
    const popover = Popover.new("editor-menu")
      .open(this.editorMenuOpen)
      .anchor("bottom_left")
      .mouse_button("right")
      .track_focus(this.editorFocus)
      .on_open_change((open, cx) => this.toggleEditorMenu(open, cx))
      .trigger(trigger);
    if (this.editorMenuOpen) popover.content(this.editorMenu(t, selected));
    return popover;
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
    const editor = selectEditor(this.editors, shared(EDITOR_KEY));
    if (!editor) return bar.children([prompts, categories]);
    const cell = h_flex()
      .h(36)
      .flex_none()
      .pl(12)
      .items_center()
      .border_t(1)
      .border_color(t.border);
    cell.child(this.editorButton(t, editor));
    const bottom = h_flex().h(36).flex_none();
    return bar.children([prompts, bottom.children([cell, categories.flex_1().min_w(0)])]);
  }
}
