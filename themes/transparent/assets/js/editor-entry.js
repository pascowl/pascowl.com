import { markdown } from "@codemirror/lang-markdown";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { Compartment, EditorSelection, EditorState } from "@codemirror/state";
import { minimalSetup } from "codemirror";
import { EditorView, highlightActiveLineGutter, lineNumbers } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { getCM, Vim, vim } from "@replit/codemirror-vim";
import DOMPurify from "dompurify";
import { marked } from "marked";

const trackedKeys = new Set([
  "h", "j", "k", "l", "w", "W", "b", "B", "e", "E", "0", "^", "$", "G", "g",
  "d", "y", "p", "P", "c", "x", "X", "u", "U", "i", "a", "I", "A", "o", "O",
  "v", "V", "<Esc>", "/", "?", "n", "N", "%", "s", "S", "J", "~", ".", "f",
  "F", "t", "T", "r", "m",
]);
const literalArgumentKeys = new Set(["f", "F", "t", "T", "r", "m"]);
const usageStorageKey = "pascowl:vim-key-usage";
let exActions = {};
let ignoreLiteralArgument = false;

function isCaseToggleKey(event) {
  return !event.ctrlKey && !event.metaKey && !event.altKey &&
    (event.key === "~" || event.shiftKey && (event.key === "#" || event.code === "Digit3"));
}

function toggleCaseText(text) {
  return Array.from(text, (character) => {
    const upper = character.toLocaleUpperCase();
    const lower = character.toLocaleLowerCase();
    if (upper === lower || upper.length !== character.length || lower.length !== character.length) {
      return character;
    }
    return character === upper ? lower : upper;
  }).join("");
}

function textCharacterLength(text, position) {
  if (position >= text.length) return 0;
  return text.codePointAt(position) > 0xffff ? 2 : 1;
}

const markdownHighlightStyle = HighlightStyle.define([
  { tag: tags.contentSeparator, color: "var(--accent-warm)", fontWeight: "700" },
  { tag: tags.processingInstruction, color: "var(--accent-warm)", fontWeight: "700" },
  { tag: tags.heading, color: "var(--accent-warm)", fontWeight: "700" },
  { tag: tags.strong, color: "var(--accent-warm)", fontWeight: "700" },
  { tag: tags.link, color: "var(--type-pages)", textDecoration: "underline" },
  { tag: tags.url, color: "var(--muted)" },
  { tag: tags.monospace, color: "var(--type-notes)" },
]);

Vim.defineEx("write", "w", () => exActions.write?.());
Vim.defineEx("wq", "wq", () => exActions.writeQuit?.());
Vim.defineEx("x", "x", () => exActions.writeQuit?.());
Vim.defineEx("quit", "q", () => exActions.quit?.());
Vim.defineEx("new", "n", () => exActions.newNote?.());
Vim.defineEx("vi", "vi", () => exActions.newNote?.());
Vim.defineEx("usage", "usage", () => exActions.usage?.());
Vim.defineEx("cu", "cu", () => exActions.clearUsage?.());
Vim.defineEx("study", "study", (_cm, params) => exActions.study?.(params.argString));
Vim.defineEx("download", "download", () => exActions.download?.());
Vim.defineEx("colorscheme", "colo", (_cm, params) => exActions.colorscheme?.(params.argString));
Vim.defineEx("mode", "mode", (_cm, params) => exActions.mode?.(params.argString));
Vim.defineEx("readable", "readable", () => exActions.readable?.());
Vim.defineEx("commands", "commands", () => exActions.commands?.());
Vim.defineAction("middleScreen", (cm) => {
  const view = cm.cm6;
  const scroller = view?.scrollDOM;
  if (!view || !scroller) return;
  const bounds = scroller.getBoundingClientRect();
  const offset = view.posAtCoords({
    x: bounds.left + bounds.width / 2,
    y: bounds.top + bounds.height / 2,
  });
  if (offset === null) return;
  const position = cm.posFromIndex(offset);
  const current = cm.getCursor();
  cm.setCursor(position.line, Math.min(current.ch, cm.getLine(position.line).length));
});
Vim.mapCommand("gm", "action", "middleScreen", {}, { context: "normal" });
function scrollCursorIntoView(cm, alignment) {
  const view = cm.cm6;
  if (!view) return;
  view.dispatch({
    effects: EditorView.scrollIntoView(view.state.selection.main.head, {
      y: alignment,
      yMargin: 8,
    }),
  });
}
Vim.defineAction("centerCursor", (cm) => scrollCursorIntoView(cm, "center"));
Vim.defineAction("topCursor", (cm) => scrollCursorIntoView(cm, "start"));
Vim.defineAction("bottomCursor", (cm) => scrollCursorIntoView(cm, "end"));
Vim.mapCommand("zz", "action", "centerCursor", {}, { context: "normal" });
Vim.mapCommand("zt", "action", "topCursor", {}, { context: "normal" });
Vim.mapCommand("zb", "action", "bottomCursor", {}, { context: "normal" });

function readUsage() {
  try {
    const parsed = JSON.parse(localStorage.getItem(usageStorageKey) || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function recordKey(key, insertMode, onUsage) {
  if (insertMode) {
    ignoreLiteralArgument = false;
    return;
  }
  if (ignoreLiteralArgument) {
    ignoreLiteralArgument = false;
    return;
  }
  if (!trackedKeys.has(key)) return;
  if (literalArgumentKeys.has(key)) ignoreLiteralArgument = true;

  const usage = readUsage();
  usage[key] = (Number.isSafeInteger(usage[key]) ? usage[key] : 0) + 1;
  try {
    localStorage.setItem(usageStorageKey, JSON.stringify(usage));
  } catch (error) {
    console.error("Could not save local Vim key usage counts:", error);
    return;
  }
  onUsage?.(usage);
}

function modeLabel(mode = "normal") {
  return String(mode).toUpperCase();
}

function createEditor(host, source, callbacks) {
  exActions = callbacks;
  let blockSelection = null;
  const editable = new Compartment();
  let scheduleInsertCursorGlyph = () => {};
  const view = new EditorView({
    doc: source,
    extensions: [
      vim(),
      minimalSetup,
      editable.of([EditorState.readOnly.of(false), EditorView.editable.of(true)]),
      lineNumbers({
        formatNumber(lineNumber, state) {
          const currentLine = state.doc.lineAt(state.selection.main.head).number;
          return String(lineNumber === currentLine ? lineNumber : Math.abs(lineNumber - currentLine));
        },
      }),
      EditorState.allowMultipleSelections.of(true),
      highlightActiveLineGutter(),
      markdown(),
      syntaxHighlighting(markdownHighlightStyle),
      EditorView.lineWrapping,
      EditorView.updateListener.of((update) => {
        if (update.docChanged) callbacks.onChange(update.state.doc.toString());
        if (update.docChanged || update.selectionSet) scheduleInsertCursorGlyph();
      }),
    ],
    parent: host,
  });
  const cm = getCM(view);
  let insertCursorFrame = 0;
  scheduleInsertCursorGlyph = () => {
    if (insertCursorFrame) window.cancelAnimationFrame(insertCursorFrame);
    insertCursorFrame = window.requestAnimationFrame(() => {
      insertCursorFrame = window.requestAnimationFrame(() => {
        insertCursorFrame = 0;
        if (!cm.state.vim?.insertMode) return;
        const cursors = view.scrollDOM.querySelectorAll(
          ".cm-cursorLayer:not(.cm-vimCursorLayer) .cm-cursor",
        );
        if (!cursors.length) return;
        const selections = view.state.selection.ranges;
        const style = window.getComputedStyle(view.contentDOM);
        cursors.forEach((cursor, index) => {
          const position = selections[index]?.head ?? view.state.selection.main.head;
          const remaining = view.state.doc.sliceString(position, Math.min(position + 2, view.state.doc.length));
          const characterLength = remaining.codePointAt(0) > 0xffff ? 2 : 1;
          const character = remaining.slice(0, characterLength);
          cursor.textContent = character && !/[\r\n\t]/u.test(character) ? character : "\u00a0";
          cursor.style.font = style.font;
          cursor.style.lineHeight = style.lineHeight;
          cursor.style.color = "var(--ink)";
          cursor.style.whiteSpace = "pre";
        });
      });
    });
  };
  view.dom.addEventListener("keyup", scheduleInsertCursorGlyph);
  view.dom.addEventListener("input", scheduleInsertCursorGlyph);
  function updateBlockSelection() {
    if (!blockSelection) return;
    const top = Math.min(blockSelection.anchor.line, blockSelection.head.line);
    const bottom = Math.max(blockSelection.anchor.line, blockSelection.head.line);
    const left = Math.min(blockSelection.anchor.ch, blockSelection.head.ch);
    const right = Math.max(blockSelection.anchor.ch, blockSelection.head.ch) + 1;
    const ranges = [];
    for (let lineNumber = top; lineNumber <= bottom; lineNumber += 1) {
      const line = view.state.doc.line(lineNumber + 1);
      const from = line.from + Math.min(left, line.length);
      const to = line.from + Math.min(right, line.length);
      ranges.push(EditorSelection.range(from, to));
    }
    view.dispatch({ selection: EditorSelection.create(ranges, ranges.length - 1) });
  }

  function exitBlockSelection() {
    if (!blockSelection) return false;
    const head = blockSelection.head;
    blockSelection = null;
    const line = view.state.doc.line(head.line + 1);
    const position = line.from + Math.min(head.ch, line.length);
    view.dispatch({ selection: EditorSelection.cursor(position) });
    callbacks.onModeChange?.("NORMAL", "normal");
    return true;
  }

  function moveBlockSelection(key) {
    if (!blockSelection) return false;
    const { head } = blockSelection;
    const lineCount = view.state.doc.lines;
    const currentLine = view.state.doc.line(head.line + 1);
    if (key === "h" || key === "ArrowLeft") head.ch = Math.max(0, head.ch - 1);
    else if (key === "l" || key === "ArrowRight") head.ch = Math.min(currentLine.length, head.ch + 1);
    else if (key === "0" || key === "Home") head.ch = 0;
    else if (key === "$" || key === "End") head.ch = currentLine.length;
    else if (key === "j" || key === "ArrowDown") head.line = Math.min(lineCount - 1, head.line + 1);
    else if (key === "k" || key === "ArrowUp") head.line = Math.max(0, head.line - 1);
    else return false;
    const nextLine = view.state.doc.line(head.line + 1);
    head.ch = Math.min(head.ch, nextLine.length);
    updateBlockSelection();
    return true;
  }

  function toggleSelectedCase() {
    const source = view.state.doc.toString();
    let ranges;
    if (blockSelection) {
      const top = Math.min(blockSelection.anchor.line, blockSelection.head.line);
      const bottom = Math.max(blockSelection.anchor.line, blockSelection.head.line);
      const left = Math.min(blockSelection.anchor.ch, blockSelection.head.ch);
      const right = Math.max(blockSelection.anchor.ch, blockSelection.head.ch) + 1;
      ranges = [];
      for (let lineNumber = top; lineNumber <= bottom; lineNumber += 1) {
        const line = view.state.doc.line(lineNumber + 1);
        const from = line.from + Math.min(left, line.length);
        const to = line.from + Math.min(right, line.length);
        if (from < to) ranges.push({ from, to });
      }
    } else if (cm.state.vim?.visualMode) {
      const selection = view.state.selection.main;
      ranges = selection.empty ? [] : [{ from: selection.from, to: selection.to }];
    } else {
      const position = view.state.selection.main.head;
      const end = position + textCharacterLength(source, position);
      ranges = position < end ? [{ from: position, to: end }] : [];
    }

    const changes = ranges.map(({ from, to }) => ({
      from,
      to,
      insert: toggleCaseText(source.slice(from, to)),
    })).filter(({ from, to, insert }) => insert !== source.slice(from, to));
    if (changes.length) {
      view.dispatch({ changes });
      if (blockSelection) updateBlockSelection();
    }
    return changes.length > 0;
  }

  view.dom.addEventListener("keydown", (event) => {
    const vimState = cm.state.vim;
    if (vimState?.insertMode) return;
    if (isCaseToggleKey(event)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      toggleSelectedCase();
      recordKey("~", false, callbacks.onUsage);
      return;
    }
    if (event.ctrlKey && !event.metaKey && event.key.toLocaleLowerCase() === "v") {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (blockSelection) {
        exitBlockSelection();
        return;
      }
      if (vimState?.visualMode) Vim.handleKey(cm, "<Esc>");
      const cursor = cm.getCursor();
      const line = view.state.doc.line(cursor.line + 1);
      const position = { line: cursor.line, ch: Math.min(cursor.ch, line.length) };
      blockSelection = { anchor: { ...position }, head: { ...position } };
      updateBlockSelection();
      callbacks.onModeChange?.("VISUAL BLOCK", "visual");
      view.focus();
      return;
    }
    if (blockSelection && (event.key === "Escape" || (event.ctrlKey && event.key === "["))) {
      event.preventDefault();
      event.stopImmediatePropagation();
      exitBlockSelection();
      return;
    }
    if (blockSelection && !event.ctrlKey && !event.metaKey && !event.altKey && moveBlockSelection(event.key)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);

  cm.on("vim-mode-change", (event) => {
    const candidate = typeof event.mode === "string" ? event.mode.toLocaleLowerCase() : "normal";
    const mode = ["normal", "insert", "visual"].includes(candidate) ? candidate : "normal";
    if (!blockSelection) callbacks.onModeChange?.(modeLabel(mode), mode);
    scheduleInsertCursorGlyph();
  });
  cm.on("vim-keypress", (key) => recordKey(key, cm.state.vim?.insertMode, callbacks.onUsage));

  function escapeMode() {
    if (exitBlockSelection()) return;
    const state = cm.state.vim;
    if (state?.insertMode || state?.visualMode) Vim.handleKey(cm, "<Esc>");
  }

  return {
    getValue: () => view.state.doc.toString(),
    getSelectedText() {
      const selected = view.state.selection.main;
      return selected.empty ? "" : view.state.sliceDoc(selected.from, selected.to);
    },
    getSelectionBounds() {
      const selected = view.state.selection.main;
      if (selected.empty) return null;
      const from = view.coordsAtPos(selected.from);
      const to = view.coordsAtPos(selected.to);
      if (!from || !to) return null;
      const left = Math.min(from.left, to.left);
      const right = Math.max(from.right, to.right);
      const top = Math.min(from.top, to.top);
      const bottom = Math.max(from.bottom, to.bottom);
      return { left, right, top, bottom, width: right - left, height: bottom - top };
    },
    getMode() {
      if (blockSelection) return "visual-block";
      const state = cm.state.vim;
      if (state?.insertMode) return "insert";
      if (state?.visualMode) return "visual";
      return "normal";
    },
    setValue(value) {
      blockSelection = null;
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: value },
      });
    },
    focus: () => view.focus(),
    measure: () => view.requestMeasure(),
    setReadOnly(readOnly) {
      view.dispatch({
        effects: editable.reconfigure([
          EditorState.readOnly.of(readOnly),
          EditorView.editable.of(!readOnly),
        ]),
      });
    },
    wrapSelectionAsWikiLink() {
      const selected = view.state.selection.main;
      let from = selected.from;
      let to = selected.to;
      if (selected.empty) {
        const line = view.state.doc.lineAt(from);
        const offset = from - line.from;
        const word = [...line.text.matchAll(/[\p{Letter}\p{Number}\p{Mark}_]+/gu)]
          .find((match) => {
            const start = match.index ?? 0;
            return offset >= start && offset <= start + match[0].length;
          });
        if (!word) return "";
        from = line.from + (word.index ?? 0);
        to = from + word[0].length;
      }
      let text = view.state.doc.sliceString(from, to);
      if (!text.trim()) return "";
      if (!/[\p{Letter}\p{Number}]/u.test(text)) {
        const word = view.state.wordAt(from) ||
          (from > 0 ? view.state.wordAt(from - 1) : null) ||
          (to < view.state.doc.length ? view.state.wordAt(to) : null);
        if (!word) return "";
        from = word.from;
        to = word.to;
        text = view.state.doc.sliceString(from, to);
      }
      if (!text.trim() || /^\[\[[\s\S]*\]\]$/u.test(text)) return "";
      if (view.state.doc.sliceString(Math.max(0, from - 2), from) === "[[" &&
          view.state.doc.sliceString(to, to + 2) === "]]") return "";
      view.dispatch({
        changes: { from, to, insert: `[[${text}]]` },
        selection: { anchor: from + text.length + 4 },
      });
      view.focus();
      return text;
    },
    getWikiLinkAtCursor() {
      const position = view.state.selection.main.head;
      const source = view.state.doc.toString();
      for (const match of source.matchAll(/\[\[([^\]]+)\]\]/gu)) {
        const from = match.index;
        const to = from + match[0].length;
        if (position < from || position > to) continue;
        return match[1].split("|", 1)[0].split("#", 1)[0].trim();
      }
      return "";
    },
    escapeMode,
    toggleMode() {
      if (exitBlockSelection()) {
        view.focus();
        return;
      }
      const state = cm.state.vim;
      if (state?.insertMode || state?.visualMode) escapeMode();
      else Vim.handleKey(cm, "i");
      view.focus();
    },
  };
}

function markdownBody(source) {
  return source.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/u, "");
}

function renderMarkdown(source) {
  return DOMPurify.sanitize(marked.parse(markdownBody(source)));
}

window.PascowlEditor = {
  createEditor,
  modeLabel,
  readUsage,
  renderMarkdown,
  usageStorageKey,
};
