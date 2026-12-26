// The code editor: CodeMirror 6 with VelloScript colours, completion of the libraries and the notebook's own names.
import { EditorView, keymap, highlightSpecialChars, drawSelection, rectangularSelection, crosshairCursor, lineNumbers, highlightActiveLine, placeholder as cmPlaceholder } from "@codemirror/view";
import { EditorState, Compartment } from "@codemirror/state";
import { defaultKeymap, history, historyKeymap, indentWithTab, insertNewlineAndIndent } from "@codemirror/commands";
import { searchKeymap, highlightSelectionMatches } from "@codemirror/search";
import { autocompletion, completionKeymap, closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { StreamLanguage, HighlightStyle, syntaxHighlighting, indentUnit, bracketMatching, foldGutter, foldKeymap } from "@codemirror/language";
import { tags } from "@lezer/highlight";
import { lintGutter, setDiagnostics } from "@codemirror/lint";
import { markdown } from "@codemirror/lang-markdown";
import API from "../../gen/api.json";
import CATALOG from "../../gen/catalog.json";

const KEYWORDS = new Set(API.keywords);
const BUILTINS = new Set(API.builtins.map((b) => b.name));
const TYPES = new Set(API.types);

// A small scanner for VelloScript, enough for colours while typing.
const velo = StreamLanguage.define({
  name: "velo",
  startState: () => ({ block: 0, str: null }),
  token(stream, state) {
    if (state.block) { // #[ ... ]#
      if (stream.match("#[")) state.block++;
      else if (stream.match("]#")) state.block--;
      else stream.next();
      return "comment";
    }
    if (state.str) {
      if (stream.match("\\", true)) { stream.next(); return "string2"; }
      if (stream.match(state.str)) { state.str = null; return "string"; }
      stream.next();
      return "string";
    }
    if (stream.eatSpace()) return null;
    if (stream.match("#[")) { state.block = 1; return "comment"; }
    if (stream.match("#%%")) { stream.skipToEnd(); return "meta"; }
    if (stream.match("#")) { stream.skipToEnd(); return "comment"; }
    if (stream.match(/^r?"""/) || stream.match(/^r?'''/)) { state.str = stream.string.slice(stream.start, stream.pos).slice(-3); return "string"; }
    if (stream.match(/^r?["']/)) { state.str = stream.string[stream.pos - 1]; return "string"; }
    if (stream.match(/^0[xXbBoO][0-9a-fA-F_]+/) || stream.match(/^\d[\d_]*(\.\d[\d_]*)?([eE][+-]?\d+)?/)) return "number";
    const word = stream.match(/^[A-Za-z_\u00C0-\u024F][\w\u00C0-\u024F]*/);
    if (word) {
      const w = word[0];
      if (["true", "false", "nil", "self", "super"].includes(w)) return "atom";
      if (KEYWORDS.has(w)) return "keyword";
      if (TYPES.has(w)) return "typeName";
      if (BUILTINS.has(w)) return "standard";
      if (/^[A-Z]/.test(w)) return "className";
      if (stream.peek() === "(") return "function";
      return "variableName";
    }
    if (stream.match(/^[-+*/%<>=!&|^~?:.]+/)) return "operator";
    stream.next();
    return null;
  },
  languageData: { commentTokens: { line: "#" } },
});

const colours = HighlightStyle.define([
  { tag: tags.keyword, color: "var(--code-keyword)", fontWeight: "600" },
  { tag: tags.atom, color: "var(--code-atom)" },
  { tag: tags.number, color: "var(--code-number)" },
  { tag: [tags.string, tags.special(tags.string)], color: "var(--code-string)" },
  { tag: tags.comment, color: "var(--code-comment)", fontStyle: "italic" },
  { tag: tags.standard(tags.variableName), color: "var(--code-builtin)" },
  { tag: tags.function(tags.variableName), color: "var(--code-fn)" },
  { tag: tags.className, color: "var(--code-type)" },
  { tag: tags.typeName, color: "var(--code-type)" },
  { tag: tags.operator, color: "var(--code-op)" },
  { tag: tags.meta, color: "var(--code-meta)" },
  { tag: tags.heading, fontWeight: "700", color: "var(--ink)" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strong, fontWeight: "700" },
  { tag: tags.link, color: "var(--accent-2)" },
]);

// ---------- completion ----------
const LIB = new Map(CATALOG.map((l) => [l.name, l]));
const signature = (it) => `(${(it.params || []).join(", ")})${it.returns ? " -> " + it.returns : ""}`;
const docOf = (it) => (it.doc || "").split("\n").slice(0, 4).join("\n");

function completions(context, names) {
  const dotted = context.matchBefore(/[A-Za-z_]\w*\s*\.\s*\w*/);
  if (dotted) {
    const [, alias, typed] = /^([A-Za-z_]\w*)\s*\.\s*(\w*)$/.exec(dotted.text) || [];
    const use = names.get(alias);
    const libName = use && use.kind === "use" ? String(use.source || "").replace(/^\.\//, "") : null;
    const lib = LIB.get(libName) || LIB.get(alias);
    const std = API.modules[libName] || API.modules[alias];
    if (lib) return { from: dotted.from + dotted.text.length - typed.length, options: lib.items.map((it) => ({ label: it.name, type: it.kind === "fn" ? "function" : it.kind === "class" ? "class" : "constant", detail: it.kind === "const" ? it.value : signature(it), info: docOf(it), boost: it.kind === "fn" ? 1 : 0 })) };
    if (std) return { from: dotted.from + dotted.text.length - typed.length, options: std.map((m) => ({ label: m.name, type: m.params ? "function" : "constant", detail: m.params ? `(${m.params.join(", ")})` : "" })) };
    return null;
  }
  const word = context.matchBefore(/[A-Za-z_]\w*/);
  if (!word && !context.explicit) return null;
  const options = [
    ...[...names].filter(([, d]) => d.kind !== "type").map(([name, d]) => ({ label: name, type: d.kind === "fn" ? "function" : d.kind === "class" ? "class" : d.kind === "use" ? "namespace" : "variable", detail: d.kind === "fn" ? `(${(d.params || []).map((p) => p.name).join(", ")})` : d.kind === "use" ? String(d.source || "") : "", boost: 2 })),
    ...API.builtins.map((b) => ({ label: b.name, type: b.params ? "function" : "constant", detail: b.params ? `(${b.params.join(", ")})` : "", boost: 1 })),
    ...API.keywords.map((k) => ({ label: k, type: "keyword" })),
    ...Object.keys(API.modules).map((m) => ({ label: `use ${m}`, type: "namespace", apply: `use ${m}` })),
    ...CATALOG.filter((l) => l.name !== "lab").map((l) => ({ label: `use ${l.name}`, type: "namespace", apply: l.name === "lab" ? 'use "./lab"' : `use ${l.name}` })),
    { label: 'use "./lab"', type: "namespace" },
  ];
  return { from: word ? word.from : context.pos, options, validFor: /^\w*$/ };
}

const theme = EditorView.theme({
  "&": { fontSize: "13.5px", backgroundColor: "transparent", color: "var(--ink)" },
  ".cm-content": { fontFamily: "'JetBrains Mono', ui-monospace, monospace", padding: "10px 0", caretColor: "var(--ink)" },
  ".cm-gutters": { backgroundColor: "transparent", border: "none", color: "var(--ink-faint)", fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "12px" },
  ".cm-activeLine": { backgroundColor: "var(--surface-2)" },
  ".cm-lineNumbers .cm-gutterElement": { padding: "0 6px 0 10px", minWidth: "28px" },
  "&.cm-focused": { outline: "none" },
  ".cm-selectionBackground, ::selection": { backgroundColor: "var(--select) !important" },
  ".cm-cursor": { borderLeftColor: "var(--ink)" },
  ".cm-tooltip": { backgroundColor: "var(--surface-1)", border: "1px solid var(--border)", borderRadius: "8px", color: "var(--ink)", fontFamily: "Inter, system-ui, sans-serif" },
  ".cm-tooltip-autocomplete ul li[aria-selected]": { backgroundColor: "var(--accent-2)", color: "#fff" },
  ".cm-completionDetail": { color: "var(--ink-soft)", fontStyle: "normal", marginLeft: "8px" },
  ".cm-completionInfo": { maxWidth: "340px", whiteSpace: "pre-wrap", lineHeight: 1.45 },
  ".cm-lint-marker": { width: "11px", height: "11px" },
  ".cm-panels": { backgroundColor: "var(--surface-1)", color: "var(--ink)" },
});

/** Makes an editor for one cell. */
export function makeEditor({ parent, doc, type, names, onChange, onRun, onRunAll, onBlur, onFocus, placeholderText }) {
  const language = new Compartment();
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [
        lineNumbers({ formatNumber: (n) => (type === "md" ? "" : String(n)) }),
        history(), drawSelection(), highlightSpecialChars(), bracketMatching(), closeBrackets(), highlightActiveLine(),
        rectangularSelection(), crosshairCursor(), highlightSelectionMatches(), foldGutter(), lintGutter(),
        indentUnit.of("  "), EditorState.tabSize.of(2), EditorView.lineWrapping,
        autocompletion({ override: type === "md" ? [] : [(c) => completions(c, names())], icons: false, closeOnBlur: true }),
        syntaxHighlighting(colours),
        language.of(type === "md" ? markdown() : velo),
        keymap.of([
          { key: "Mod-Enter", run: () => (onRun(), true), preventDefault: true },
          { key: "Shift-Enter", run: () => (onRun(), true), preventDefault: true },
          { key: "Mod-Shift-Enter", run: () => (onRunAll(), true), preventDefault: true },
          { key: "Enter", run: insertNewlineAndIndent },
          ...closeBracketsKeymap, ...completionKeymap, ...searchKeymap, ...historyKeymap, ...defaultKeymap, indentWithTab,
        ]),
        cmPlaceholder(placeholderText || ""),
        theme,
        EditorView.updateListener.of((u) => { if (u.docChanged) onChange(u.state.doc.toString()); if (u.focusChanged) (u.view.hasFocus ? onFocus : onBlur)(); }),
      ],
    }),
  });
  return {
    view,
    text: () => view.state.doc.toString(),
    setText(text) { if (text !== view.state.doc.toString()) view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }); },
    focus() { view.focus(); },
    at(line, col) { const l = view.state.doc.line(Math.max(1, Math.min(view.state.doc.lines, line || 1))); view.dispatch({ selection: { anchor: Math.min(l.to, l.from + (col || 1) - 1) }, scrollIntoView: true }); view.focus(); },
    problems(list) {
      const doc = view.state.doc;
      view.dispatch(setDiagnostics(view.state, list.map((p) => {
        const line = doc.line(Math.max(1, Math.min(doc.lines, p.line || 1)));
        const from = Math.min(line.to, line.from + Math.max(0, (p.col || 1) - 1));
        return { from, to: line.to > from ? line.to : from, severity: p.severity || "error", message: p.message };
      })));
    },
    destroy() { view.destroy(); },
  };
}
