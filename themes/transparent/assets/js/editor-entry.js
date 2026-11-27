import { markdown } from "@codemirror/lang-markdown";
import { basicSetup, EditorView } from "codemirror";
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

Vim.defineEx("write", "w", () => exActions.write?.());
Vim.defineEx("wq", "wq", () => exActions.writeQuit?.());
Vim.defineEx("x", "x", () => exActions.writeQuit?.());
Vim.defineEx("quit", "q", () => exActions.quit?.());
Vim.defineEx("usage", "usage", () => exActions.usage?.());
Vim.defineEx("cu", "cu", () => exActions.clearUsage?.());
Vim.defineEx("download", "download", () => exActions.download?.());
Vim.defineEx("colorscheme", "colo", (_cm, params) => exActions.colorscheme?.(params.argString));
Vim.defineEx("mode", "mode", (_cm, params) => exActions.mode?.(params.argString));
Vim.defineEx("readable", "readable", () => exActions.readable?.());
Vim.defineEx("commands", "commands", () => exActions.commands?.());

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
  return `--${String(mode).toUpperCase()}--`;
}

function createEditor(host, source, callbacks) {
  exActions = callbacks;
  const view = new EditorView({
    doc: source,
    extensions: [
      vim(),
      basicSetup,
      markdown(),
      EditorView.lineWrapping,
      EditorView.updateListener.of((update) => {
        if (update.docChanged) callbacks.onChange(update.state.doc.toString());
      }),
    ],
    parent: host,
  });
  const cm = getCM(view);
  cm.on("vim-mode-change", (event) => {
    const mode = String(event.mode || "normal").toLocaleLowerCase();
    callbacks.onModeChange?.(modeLabel(mode), mode);
  });
  cm.on("vim-keypress", (key) => recordKey(key, cm.state.vim?.insertMode, callbacks.onUsage));

  return {
    getValue: () => view.state.doc.toString(),
    setValue(value) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: value },
      });
    },
    focus: () => view.focus(),
    measure: () => view.requestMeasure(),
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
    toggleMode() {
      const state = cm.state.vim;
      if (state?.insertMode) Vim.handleKey(cm, "<Esc>");
      else {
        if (state?.visualMode) Vim.handleKey(cm, "<Esc>");
        Vim.handleKey(cm, "i");
      }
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
