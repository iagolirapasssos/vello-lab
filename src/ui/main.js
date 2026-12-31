// VelloScript Lab: a research notebook. The page keeps the cells, the files and the panels; runner.js runs
// VelloScript in a worker; lab.velo draws the figures and tables.
import { h, icon, button, clear, dialog } from "./dom.js";
import { t, setLang, getLang, pick, LANGS } from "./i18n.js";
import * as store from "./store.js";
import { makeEditor } from "./editor.js";
import { outputElement } from "./output.js";
import { figureSvg } from "./figure.js";
import { parseNotebook, serializeNotebook, cell as makeCell, hashText } from "../engine/notebook.js";
import { analyse, dependents } from "../engine/graph.js";
import { RECIPES, FIELDS, writeRecipe } from "../data/recipes.js";
import { REFS } from "../data/refs.js";
import CATALOG from "../../gen/catalog.json";
import CHECKS from "../../gen/checks.json";
import NOTEBOOKS from "../data/notebooks.js";
import "./fonts.css";
import "./icons.css";
import "./style.css";

const VERSION = __LAB_VERSION__, SOURCE = __VELO_SOURCE__;
const app = { nb: null, cells: new Map(), worker: null, running: null, queue: [], files: {}, vars: [], cites: new Set(), panel: null, ready: false, cores: 1 };

// ---------- the worker ----------
function workerUrl() {
  const inline = document.getElementById("runner-source"); // the single-file build carries the worker inside the page
  if (inline) return URL.createObjectURL(new Blob([inline.textContent], { type: "text/javascript" }));
  return new URL("runner.js", location.href).href;
}
function startWorker() {
  if (app.worker) { app.worker.terminate(); }
  app.worker = new Worker(workerUrl(), { type: "module" });
  app.worker.onmessage = (e) => onWorker(e.data);
  app.worker.onerror = (e) => { e.preventDefault?.(); if (app.running) finishCell(app.running, { message: String(e.message || "the program stopped") }, 0); };
  app.worker.postMessage({ t: "init", files: app.files, lang: getLang(), seed: app.nb.seed });
}
function onWorker(m) {
  switch (m.t) {
    case "ready": app.ready = true; app.cores = m.cores || 1; paintStatus(); break;
    case "out": { const c = app.cells.get(m.id); if (c) { c.out.push(...m.items); paintOutputs(c); } break; }
    case "done": {
      const c = app.cells.get(m.id);
      if (c) { c.defs = m.defs; c.uses = m.uses; finishCell(c, m.error, m.ms); }
      app.vars = m.vars || [];
      if (app.panel === "values") paintPanel();
      next();
      break;
    }
    case "file": app.files[m.path] = m.text; store.set("files", app.files); if (app.panel === "files") paintPanel(); break;
    case "progress": { const c = app.cells.get(m.id); if (c && c.el) { const bar = c.el.querySelector(".cell-progress"); if (bar) { bar.hidden = false; bar.value = m.done; bar.max = m.total; } } break; }
  }
}

// ---------- running cells ----------
function run(cell, { chain = false } = {}) {
  if (cell.type === "md") { cell.editing = false; paintCell(cell); return; }
  const ids = chain ? [cell.id, ...dependents(app.nb.cells, analyse(app.nb.cells), cell.id)] : [cell.id];
  for (const id of ids) if (!app.queue.includes(id) && id !== (app.running && app.running.id)) app.queue.push(id);
  for (const id of ids) { const c = app.cells.get(id); if (c) { c.state = "waiting"; paintCell(c); } }
  next();
}
function runAll() {
  app.queue = app.nb.cells.filter((c) => c.type === "code" && c.source.trim()).map((c) => c.id);
  for (const id of app.queue) { const c = app.cells.get(id); c.state = "waiting"; paintCell(c); }
  next();
}
function next() {
  if (app.running || !app.queue.length) { if (!app.queue.length && !app.running) paintStatus(); return; }
  const id = app.queue.shift(), cell = app.cells.get(id);
  if (!cell || cell.type !== "code") return next();
  app.running = cell;
  cell.state = "running"; cell.out = []; cell.error = null;
  paintCell(cell);
  paintStatus();
  const n = app.nb.cells.filter((c) => c.type === "code").indexOf(cell) + 1;
  app.worker.postMessage({ t: "cell", id, n, source: cell.source, controls: cell.controls || {}, runId: ++cell.runId });
}
function finishCell(cell, error, ms) {
  app.running = null;
  cell.state = error ? "error" : "done";
  cell.error = error || null;
  cell.ms = ms;
  cell.ranHash = hashText(cell.source);
  if (!error) for (const name of cell.uses || []) noteCites(name);
  for (const name of cell.defs || []) noteCites(name);
  noteCitesFromSource(cell.source);
  paintCell(cell);
  paintStatus();
  if (app.panel === "sources") paintPanel();
  save();
}
function stop() {
  app.queue = [];
  const cell = app.running;
  app.running = null;
  startWorker();
  if (cell) { cell.state = "idle"; paintCell(cell); }
  for (const c of app.cells.values()) if (c.state === "waiting") { c.state = "idle"; paintCell(c); }
  paintStatus();
}

// ---------- citations ----------
const CITE_OF = new Map();
for (const r of REFS) for (const u of r.uses) CITE_OF.set(u, [...(CITE_OF.get(u) || []), r.key]);
function noteCites(name) { for (const key of CITE_OF.get(name) || []) app.cites.add(key); }
function noteCitesFromSource(src) {
  const aliases = new Map();
  for (const m of src.matchAll(/^\s*use\s+(?:"\.\/)?(\w+)"?(?:\s+as\s+(\w+))?/gm)) aliases.set(m[2] || m[1], m[1]);
  for (const [alias, lib] of aliases) {
    for (const m of src.matchAll(new RegExp("\\b" + alias + "\\.(\\w+)", "g"))) {
      for (const key of CITE_OF.get(`${lib}.${m[1]}`) || []) app.cites.add(key);
      for (const key of CITE_OF.get(`${lib}.*`) || []) app.cites.add(key);
    }
  }
  for (const r of RECIPES) if (r.tags) for (const tag of r.tags) if (src.includes(tag)) for (const ref of REFS) if (ref.uses.includes(tag)) app.cites.add(ref.key);
}

// ---------- the notebook ----------
function save() { store.set("notebook", serializeNotebook(app.nb)); store.set("files", app.files); }
function setNotebook(nb, { run: autorun = false } = {}) {
  app.nb = nb;
  app.cells = new Map();
  app.cites = new Set();
  app.vars = [];
  for (const c of nb.cells) app.cells.set(c.id, { ...c, state: "idle", out: [], runId: 0 });
  app.nb.cells = nb.cells.map((c) => app.cells.get(c.id));
  startWorker();
  paintAll();
  if (autorun) setTimeout(runAll, 150);
  save();
}
const codeNumber = (cell) => app.nb.cells.filter((c) => c.type === "code").indexOf(cell) + 1;
function addCell(type, at = app.nb.cells.length, source = "") {
  const cell = { ...makeCell(type, source), state: "idle", out: [], runId: 0, editing: type === "md" };
  app.nb.cells.splice(at, 0, cell);
  app.cells.set(cell.id, cell);
  paintCells();
  save();
  setTimeout(() => cell.editor && cell.editor.focus(), 30);
  return cell;
}
function removeCell(cell) {
  const at = app.nb.cells.indexOf(cell);
  app.nb.cells.splice(at, 1);
  app.cells.delete(cell.id);
  app.worker.postMessage({ t: "drop", id: cell.id });
  if (cell.editor) cell.editor.destroy();
  paintCells();
  save();
}
function moveCell(cell, by) {
  const at = app.nb.cells.indexOf(cell), to = at + by;
  if (to < 0 || to >= app.nb.cells.length) return;
  app.nb.cells.splice(at, 1);
  app.nb.cells.splice(to, 0, cell);
  paintCells();
  save();
}
/** Every name the notebook defines: for completion and for the analyses. */
function knownNames() {
  const out = new Map();
  for (const c of app.nb.cells) if (c.type === "code") for (const d of (c.defs || [])) out.set(d, { kind: "?", source: null });
  try {
    const g = analyse(app.nb.cells);
    for (const [, info] of g.info) for (const d of info.defs) out.set(d.name, d);
  } catch { /* a cell that does not parse yet */ }
  return out;
}

// ---------- drawing ----------
const root = document.getElementById("app");
let notebookBox, cellsBox, panelBox, statusBox, titleInput;

function paintAll() {
  clear(root);
  root.append(shell());
  paintCells();
  paintPanel();
  paintStatus();
}

function shell() {
  titleInput = h("input", { class: "title-input", value: app.nb.title || "", placeholder: t("untitled"), "aria-label": t("notebook"),
    oninput: () => { app.nb.title = titleInput.value; save(); } });
  const head = h("header", { class: "top" },
    h("div", { class: "brand" }, h("img", { src: "icon.svg", alt: "", width: 26, height: 26, class: "logo" }), h("span", { class: "brand-name", text: "VelloScript Lab" })),
    titleInput,
    h("div", { class: "top-actions" },
      button(t("runAll"), { class: "btn primary", onclick: runAll, title: "Ctrl+Shift+Enter" }, "play_arrow"),
      button("", { class: "icon-btn", onclick: stop, title: t("stop") }, "stop"),
      menuButton(),
      h("select", { class: "lang", "aria-label": t("language"), onchange: (e) => { setLang(e.target.value); store.set("lang", e.target.value); location.reload(); } },
        ...Object.entries(LANGS).map(([code, name]) => h("option", { value: code, text: name, selected: code === getLang() })))));
  cellsBox = h("div", { class: "cells" });
  notebookBox = h("main", { class: "notebook" }, cellsBox, h("div", { class: "add-row" },
    button(t("addCode"), { class: "btn ghost", onclick: () => addCell("code") }, "add"),
    button(t("addText"), { class: "btn ghost", onclick: () => addCell("md") }, "notes")));
  panelBox = h("aside", { class: "panel", hidden: true });
  statusBox = h("footer", { class: "status" });
  return h("div", { class: "shell" }, head, h("div", { class: "middle" }, sidebar(), panelBox, notebookBox), statusBox);
}

const PANELS = [["analyses", "science"], ["reference", "menu_book"], ["files", "database"], ["values", "data_object"], ["sources", "format_quote"], ["checks", "fact_check"]];
function sidebar() {
  return h("nav", { class: "rail", "aria-label": t("analyses") },
    ...PANELS.map(([name, ic]) => h("button", { class: "rail-btn", type: "button", title: t(name), "aria-pressed": String(app.panel === name),
      onclick: (e) => { app.panel = app.panel === name ? null : name; store.set("panel", app.panel); for (const b of e.currentTarget.parentNode.children) b.setAttribute("aria-pressed", "false"); if (app.panel) e.currentTarget.setAttribute("aria-pressed", "true"); paintPanel(); } },
      icon(ic), h("span", { class: "rail-label", text: t(name) }))));
}

function menuButton() {
  const items = [
    [t("newNotebook"), "note_add", () => { if (app.nb.cells.length && !confirm(t("newNotebook") + "?")) return; setNotebook(parseNotebook("")); addCell("code"); }],
    [t("examples"), "folder_open", openExamples],
    [t("open"), "upload_file", openFile],
    [t("export"), "download", exportMenu],
    [t("tour"), "help", showTour],
  ];
  const menu = h("div", { class: "menu", hidden: true }, ...items.map(([label, ic, fn]) => h("button", { class: "menu-item", type: "button", onclick: () => { menu.hidden = true; fn(); } }, icon(ic), h("span", { text: label }))));
  const btn = h("div", { class: "menu-wrap" },
    h("button", { class: "icon-btn", type: "button", title: t("notebook"), onclick: () => { menu.hidden = !menu.hidden; } }, icon("more_vert")), menu);
  document.addEventListener("click", (e) => { if (!btn.contains(e.target)) menu.hidden = true; });
  return btn;
}

function paintStatus() {
  if (!statusBox) return;
  clear(statusBox);
  const busy = app.running || app.queue.length;
  statusBox.append(
    h("span", { class: "status-dot" + (busy ? " busy" : app.ready ? " ok" : "") }),
    h("span", { class: "status-text", text: busy ? `${t("running")} ${app.running ? codeNumber(app.running) : ""}${app.queue.length ? ` (+${app.queue.length})` : ""}` : app.ready ? t("version", SOURCE.version) : t("loading") }),
    h("span", { class: "status-sep" }),
    h("span", { class: "status-text", text: t("cores", app.cores) }),
    h("span", { class: "status-sep" }),
    h("label", { class: "seed", title: t("seedHint") }, h("span", { text: t("seed") }),
      h("input", { type: "number", min: 0, value: app.nb.seed, class: "seed-input",
        onchange: (e) => { app.nb.seed = Math.max(0, parseInt(e.target.value) || 0); save(); startWorker(); } })),
    h("span", { class: "grow" }),
    h("span", { class: "status-text quiet", text: t("keptHere") }));
}

function paintCells() {
  clear(cellsBox);
  for (const cell of app.nb.cells) cellsBox.append(cellElement(cell));
  markProblems();
}

function cellElement(cell) {
  const body = h("div", { class: "cell-body" });
  const outs = h("div", { class: "cell-out" });
  const side = h("div", { class: "cell-side" });
  const box = h("section", { class: "cell", dataset: { id: cell.id } }, side, h("div", { class: "cell-main" }, body, outs));
  cell.el = box; cell.outsEl = outs; cell.sideEl = side; cell.bodyEl = body;
  paintCell(cell);
  return box;
}

function paintCell(cell) {
  if (!cell.el) return;
  const { el, sideEl, bodyEl } = cell;
  el.className = `cell ${cell.type}${cell.state === "error" ? " has-error" : ""}${cell.state === "running" ? " is-running" : ""}`;
  // the side: number and state
  clear(sideEl);
  if (cell.type === "code") {
    sideEl.append(h("button", { class: "run-btn", type: "button", title: `${t("run")} (Ctrl+Enter)`, onclick: () => run(cell, { chain: true }) },
      icon(cell.state === "running" ? "hourglass_top" : cell.state === "waiting" ? "pending" : "play_arrow")));
    sideEl.append(h("span", { class: "cell-number", text: codeNumber(cell) }));
  } else sideEl.append(h("span", { class: "cell-number", text: "" }));
  // the body
  if (cell.type === "md" && !cell.editing) {
    clear(bodyEl);
    bodyEl.append(h("div", { class: "prose", onclick: () => { cell.editing = true; paintCell(cell); setTimeout(() => cell.editor && cell.editor.focus(), 20) } }, ...markdown(cell.source || t("empty"))));
    if (cell.editor) { cell.editor.destroy(); cell.editor = null; }
  } else if (!cell.editor) {
    clear(bodyEl);
    const host = h("div", { class: "editor" });
    bodyEl.append(host, toolbar(cell));
    cell.editor = makeEditor({
      parent: host, doc: cell.source, type: cell.type, names: knownNames,
      placeholderText: cell.type === "md" ? "# Title" : "use medicine as med",
      onChange: (text) => { cell.source = text; markProblems(); save(); paintState(cell); },
      onRun: () => run(cell, { chain: true }),
      onRunAll: runAll,
      onFocus: () => el.classList.add("focus"),
      onBlur: () => { el.classList.remove("focus"); if (cell.type === "md" && cell.source.trim()) { cell.editing = false; paintCell(cell); } },
    });
  } else {
    cell.editor.setText(cell.source);
    if (!bodyEl.querySelector(".cell-tools")) bodyEl.append(toolbar(cell));
  }
  paintState(cell);
  paintOutputs(cell);
}

function toolbar(cell) {
  return h("div", { class: "cell-tools" },
    h("span", { class: "cell-state" }),
    h("progress", { class: "cell-progress", hidden: true, value: 0, max: 1 }),
    h("span", { class: "grow" }),
    cell.type === "code" ? button("", { class: "icon-btn small", title: t("copyCode"), onclick: (e) => copy(cell.source, e.currentTarget) }, "content_copy") : null,
    button("", { class: "icon-btn small", title: t("moveUp"), onclick: () => moveCell(cell, -1) }, "arrow_upward"),
    button("", { class: "icon-btn small", title: t("moveDown"), onclick: () => moveCell(cell, 1) }, "arrow_downward"),
    button("", { class: "icon-btn small", title: t("duplicate"), onclick: () => addCell(cell.type, app.nb.cells.indexOf(cell) + 1, cell.source) }, "content_copy_2"),
    button("", { class: "icon-btn small danger", title: t("deleteCell"), onclick: () => removeCell(cell) }, "delete"));
}

function paintState(cell) {
  const label = cell.el && cell.el.querySelector(".cell-state");
  if (!label) return;
  const stale = cell.state === "done" && cell.ranHash && cell.ranHash !== hashText(cell.source);
  clear(label);
  if (cell.state === "running") label.append(icon("hourglass_top"), h("span", { text: t("running") }));
  else if (cell.state === "waiting") label.append(icon("pending"), h("span", { text: t("waiting") }));
  else if (cell.state === "error") label.append(icon("error", "danger"), h("span", { class: "danger", text: cell.error ? cell.error.message.split("\n")[0].slice(0, 80) : "" }));
  else if (stale) label.append(icon("update"), h("span", { text: t("staleHint") }));
  else if (cell.state === "done") label.append(icon("check"), h("span", { text: t("ran", Math.round(cell.ms || 0)) }));
  const bar = cell.el.querySelector(".cell-progress");
  if (bar && cell.state !== "running") bar.hidden = true;
}

function paintOutputs(cell) {
  const box = cell.outsEl;
  if (!box) return;
  clear(box);
  for (const out of cell.out) {
    const node = outputElement(out, { onControl: (label, value) => { cell.controls = { ...(cell.controls || {}), [label]: value }; run(cell, { chain: true }); } });
    if (out.k === "figure" || out.k === "table") box.append(withSave(node, out));
    else box.append(node);
  }
  if (cell.error) {
    const where = cell.error.file ? `${cell.error.file}:${cell.error.fileLine}` : cell.error.line ? `${t("fromCell", codeNumber(cell))}:${cell.error.line}` : "";
    box.append(h("div", { class: "error-box" }, icon("error"), h("div", {},
      h("p", { class: "error-msg", text: cell.error.message }),
      where ? h("button", { class: "link", type: "button", text: where, onclick: () => cell.editor && cell.editor.at(cell.error.line, cell.error.col) }) : null)));
  }
  paintState(cell);
}

function withSave(node, out) {
  const label = out.k === "figure" ? t("exportFigure") : t("exportTable");
  const act = h("button", { class: "icon-btn small float-save", type: "button", title: label, onclick: () => {
    if (out.k === "figure" && node.svg) download(`${(out.spec.title || "figure").replace(/[^\w-]+/g, "-").toLowerCase()}.svg`, figureSvg(node.svg), "image/svg+xml");
    else if (out.k === "table") download(`${(out.title || "table").replace(/[^\w-]+/g, "-").toLowerCase()}.csv`, csvOf(out), "text/csv");
  } }, icon("download"));
  return h("div", { class: "out with-save" }, act, node);
}
const csvCell = (v) => { const s = v === null || v === undefined ? "" : typeof v === "object" ? String(v.s ?? "") : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csvOf = (out) => [out.columns.map(csvCell).join(","), ...out.rows.map((r) => r.map(csvCell).join(","))].join("\n") + "\n";

/** Problems the compiler finds while typing, plus repeated names and names from a later cell. */
function markProblems() {
  let g;
  try { g = analyse(app.nb.cells); } catch { return; }
  for (const cell of app.nb.cells) {
    if (cell.type !== "code" || !cell.editor) continue;
    const info = g.info.get(cell.id);
    const list = [];
    if (info) {
      if (info.error) list.push({ line: info.error.line, col: info.error.col, message: info.error.message });
      for (const w of info.warnings || []) list.push({ line: w.line, col: w.col, message: w.message, severity: "warning" });
      for (const d of info.dup) list.push({ line: d.line, col: 1, message: t("alsoIn", d.name, d.cell), severity: "warning" });
      for (const late of info.late || []) list.push({ line: 1, col: 1, message: t("laterCell", late.name, late.cell), severity: "warning" });
    }
    cell.editor.problems(list);
  }
}

// ---------- a very small Markdown, for the text cells ----------
function inline(text) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|\$[^$]+\$)/g;
  let at = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > at) out.push(text.slice(at, m.index));
    const s = m[0];
    if (s.startsWith("**")) out.push(h("strong", { text: s.slice(2, -2) }));
    else if (s.startsWith("`")) out.push(h("code", { text: s.slice(1, -1) }));
    else if (s.startsWith("[")) { const [, label, url] = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/.exec(s); out.push(h("a", { href: url, target: "_blank", rel: "noopener", text: label })); }
    else if (s.startsWith("$")) out.push(h("em", { class: "math", text: s.slice(1, -1) }));
    else out.push(h("em", { text: s.slice(1, -1) }));
    at = m.index + s.length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}
function markdown(src) {
  const out = [];
  let list = null;
  for (const raw of String(src).split("\n")) {
    const line = raw.replace(/\s+$/, "");
    const head = /^(#{1,4})\s+(.*)$/.exec(line);
    const item = /^\s*[-*]\s+(.*)$/.exec(line);
    if (!item && list) { out.push(list); list = null; }
    if (head) out.push(h(`h${head[1].length + 1}`, {}, ...inline(head[2])));
    else if (item) { list = list || h("ul", {}); list.append(h("li", {}, ...inline(item[1]))); }
    else if (line.trim()) {
      const last = out[out.length - 1];
      if (last && last.tagName === "P") { last.append(" "); last.append(...inline(line)); }
      else out.push(h("p", {}, ...inline(line)));
    } else out.push(null);
  }
  if (list) out.push(list);
  return out.filter(Boolean);
}

// ---------- panels ----------
function paintPanel() {
  if (!panelBox) return;
  panelBox.hidden = !app.panel;
  clear(panelBox);
  if (!app.panel) return;
  panelBox.append(h("header", { class: "panel-head" }, h("h2", { text: t(app.panel) }),
    button("", { class: "icon-btn small", title: t("sidebarHide"), onclick: () => { app.panel = null; store.set("panel", null); paintPanel(); paintSidebarState(); } }, "close")));
  const body = h("div", { class: "panel-body" });
  panelBox.append(body);
  ({ analyses: panelAnalyses, reference: panelReference, files: panelFiles, values: panelValues, sources: panelSources, checks: panelChecks })[app.panel](body);
}
function paintSidebarState() { for (const b of root.querySelectorAll(".rail-btn")) b.setAttribute("aria-pressed", String(b.title === t(app.panel))); }

function panelAnalyses(body) {
  const search = h("input", { class: "search", type: "search", placeholder: t("searchRecipes"), oninput: () => paintList() });
  const list = h("div", { class: "recipe-list" });
  body.append(search, list);
  const paintList = () => {
    clear(list);
    const q = search.value.trim().toLowerCase();
    for (const [field, label, ic] of FIELDS) {
      const items = RECIPES.filter((r) => r.f === field && (!q || (pick(r.t) + " " + pick(r.d)).toLowerCase().includes(q)));
      if (!items.length) continue;
      list.append(h("h3", { class: "panel-group" }, icon(ic), h("span", { text: pick(label) })));
      for (const r of items) list.append(h("button", { class: "recipe", type: "button", onclick: () => recipeDialog(r) },
        h("span", { class: "recipe-title", text: pick(r.t) }), h("span", { class: "recipe-desc", text: pick(r.d) })));
    }
    if (!list.children.length) list.append(h("p", { class: "quiet", text: t("nothingFound") }));
  };
  paintList();
}

function panelReference(body) {
  const search = h("input", { class: "search", type: "search", placeholder: t("searchLibs"), oninput: () => paintList() });
  const list = h("div", { class: "ref-list" });
  body.append(search, list);
  const paintList = () => {
    clear(list);
    const q = search.value.trim().toLowerCase();
    for (const lib of CATALOG) {
      const items = lib.items.filter((it) => !q || (it.name + " " + it.doc + " " + it.section).toLowerCase().includes(q));
      if (!items.length) continue;
      const group = h("details", { class: "ref-lib", open: !!q || lib.name === "lab" });
      group.append(h("summary", {}, h("code", { text: lib.name === "lab" ? 'use "./lab"' : `use ${lib.name}` }), h("span", { class: "quiet", text: ` ${items.length}` })));
      let section = null;
      for (const it of items) {
        if (it.section !== section) { section = it.section; if (section) group.append(h("p", { class: "ref-section", text: section })); }
        const entry = h("details", { class: "ref-item" },
          h("summary", {}, h("code", { class: "ref-name", text: `${it.name}${it.kind === "fn" ? `(${(it.params || []).map((p) => p.split(":")[0].split(" =")[0]).join(", ")})` : ""}` })),
          h("div", { class: "ref-doc" },
            it.doc ? h("p", { text: it.doc }) : null,
            it.kind === "fn" ? h("code", { class: "ref-sig", text: `${it.name}(${(it.params || []).join(", ")})${it.returns ? " -> " + it.returns : ""}` }) : null,
            it.kind === "const" && it.value ? h("code", { class: "ref-sig", text: `${it.name} = ${it.value}` }) : null,
            it.kind === "class" ? h("ul", { class: "ref-members" }, ...(it.fields || []).map((f) => h("li", {}, h("code", { text: f.name }), f.doc ? ` ${f.doc}` : "")),
              ...(it.methods || []).map((m) => h("li", {}, h("code", { text: `${m.name}(${(m.params || []).join(", ")})` }), m.doc ? ` ${m.doc.split("\n")[0]}` : ""))) : null,
            h("div", { class: "ref-actions" },
              button(t("insert"), { class: "btn ghost small", onclick: () => insertSnippet(lib, it) }, "add"),
              it.source ? button(t("code"), { class: "btn ghost small", onclick: () => dialog(`${lib.name}.${it.name}`, h("pre", { class: "code-block", text: it.source }), (close) => [button(t("copyCode"), { class: "btn", onclick: (e) => copy(it.source, e.currentTarget) }, "content_copy"), button(t("cancel"), { class: "btn primary", onclick: close })]) }, "code") : null)));
        group.append(entry);
      }
      list.append(group);
    }
    if (!list.children.length) list.append(h("p", { class: "quiet", text: t("nothingFound") }));
  };
  paintList();
}
function insertSnippet(lib, it) {
  const names = knownNames();
  let alias = null;
  for (const [name, d] of names) if (d.kind === "use" && String(d.source).replace(/^\.\//, "") === lib.name) alias = name;
  const head = alias ? "" : (lib.name === "lab" ? 'use "./lab"\n' : `use ${lib.name} as ${{ scipy: "sp", velloscience: "sp", physics: "ph", chemistry: "chem", biology: "bio", medicine: "med" }[lib.name] || lib.name}\n`);
  const use = alias || { scipy: "sp", velloscience: "sp", physics: "ph", chemistry: "chem", biology: "bio", medicine: "med", lab: "lab" }[lib.name] || lib.name;
  const call = it.kind === "fn" ? `${use}.${it.name}(${(it.params || []).filter((p) => !p.includes("=")).map((p) => p.split(":")[0].trim()).join(", ")})` : `${use}.${it.name}`;
  addCell("code", app.nb.cells.length, head + call);
}

function panelFiles(body) {
  const drop = h("div", { class: "drop" }, icon("upload_file"), h("p", { text: t("noFiles") }),
    button(t("pickFiles"), { class: "btn", onclick: () => input.click() }, "folder_open"));
  const input = h("input", { type: "file", multiple: true, hidden: true, accept: ".csv,.tsv,.txt,.fasta,.fa,.velo,.vello,.json,.dat", onchange: (e) => addFiles(e.target.files) });
  const list = h("div", { class: "file-list" });
  body.append(list, drop, input);
  const paintList = () => {
    clear(list);
    for (const [path, text] of Object.entries(app.files)) {
      const name = path.slice(1);
      list.append(h("div", { class: "file" },
        icon(/\.(csv|tsv|dat)$/.test(name) ? "table_view" : /\.(fa|fasta)$/.test(name) ? "genetics" : /\.vell?o$/.test(name) ? "code" : "description"),
        h("div", { class: "file-main" }, h("p", { class: "file-name", text: name }), h("p", { class: "quiet", text: `${(text.length / 1024).toFixed(1)} kB, ${text.split("\n").length} lines` })),
        button("", { class: "icon-btn small", title: t("useFile"), onclick: () => addCell("code", app.nb.cells.length, fileSnippet(name)) }, "add"),
        button("", { class: "icon-btn small danger", title: t("removeFile"), onclick: () => { delete app.files[path]; store.set("files", app.files); app.worker.postMessage({ t: "files", files: app.files }); paintList(); } }, "delete")));
    }
    drop.hidden = false;
  };
  paintList();
  for (const type of ["dragover", "drop"]) drop.addEventListener(type, (e) => { e.preventDefault(); if (type === "drop") addFiles(e.dataTransfer.files); drop.classList.toggle("over", type === "dragover"); });
  async function addFiles(files) {
    for (const f of [...files]) {
      if (f.size > 25e6) { alert(`${f.name}: ${(f.size / 1e6).toFixed(0)} MB`); continue; }
      app.files["/" + f.name.replace(/[^\w.\-]+/g, "_")] = await f.text();
    }
    store.set("files", app.files);
    app.worker.postMessage({ t: "files", files: app.files });
    paintList();
  }
}
const fileSnippet = (name) => (/\.(fa|fasta)$/.test(name)
  ? `use "./lab"\nlet seqs = await lab.read_fasta(${JSON.stringify(name)})\nlab.table(seqs.map(fn(s) = {name: s["name"], bases: len(s["sequence"])}))`
  : /\.vell?o$/.test(name) ? `use "./${name.replace(/\.vell?o$/, "")}" as tools` : /\.(csv|tsv|dat)$/.test(name)
    ? `use "./lab"\nlet rows = await lab.read_csv(${JSON.stringify(name)})\nlab.summary(rows)`
    : `use "./lab"\nlet text = await lab.read_text(${JSON.stringify(name)})\nprint(len(text))`);

function panelValues(body) {
  if (!app.vars.length) { body.append(h("p", { class: "quiet", text: t("noValues") }), h("button", { class: "btn ghost", type: "button", onclick: runAll, text: t("runAll") })); return; }
  const list = h("div", { class: "var-list" });
  for (const v of app.vars) {
    const cellOf = app.nb.cells.findIndex((c) => c.id === v.cell);
    list.append(h("button", { class: "var", type: "button", title: t("fromCell", cellOf + 1), onclick: () => peek(v) },
      h("code", { class: "var-name", text: v.name }),
      h("span", { class: "var-type", text: v.type }),
      h("span", { class: "var-text", text: v.text })));
  }
  body.append(list);
}
function peek(v) {
  const box = h("div", { class: "peek" }, h("p", { class: "quiet", text: `${v.type} · ${t("fromCell", app.nb.cells.findIndex((c) => c.id === v.cell) + 1)}` }));
  const close = dialog(v.name, box, (done) => [button(t("cancel"), { class: "btn primary", onclick: done })]);
  const onMsg = (e) => {
    if (e.data.t !== "peek" || e.data.name !== v.name) return;
    app.worker.removeEventListener("message", onMsg);
    box.append(e.data.view ? outputElement({ ...e.data.view }) : h("p", { class: "quiet", text: "nil" }));
  };
  app.worker.addEventListener("message", onMsg);
  app.worker.postMessage({ t: "peek", name: v.name });
  return close;
}

function panelSources(body) {
  body.append(h("p", { class: "quiet", text: t("citeHint") }));
  const used = REFS.filter((r) => app.cites.has(r.key));
  if (!used.length) { body.append(h("p", { class: "quiet", text: t("noCites") })); return; }
  const list = h("ol", { class: "cite-list" });
  for (const r of used) list.append(h("li", {}, h("span", { text: `${r.authors} (${r.year}). ${r.title}. ` }), h("em", { text: r.where }),
    r.doi ? h("span", {}, ". ", h("a", { href: `https://doi.org/${r.doi}`, target: "_blank", rel: "noopener", text: `doi:${r.doi}` })) : null));
  body.append(list, button(t("copyBib"), { class: "btn", onclick: (e) => copy(bibtex(used), e.currentTarget) }, "content_copy"));
}
const bibtex = (refs) => refs.map((r) => `@article{${r.key}${r.year},\n  author = {${r.authors.replace(/, /g, " and ")}},\n  title = {${r.title}},\n  journal = {${r.where.replace(/ \d+.*$/, "")}},\n  year = {${r.year}}${r.doi ? `,\n  doi = {${r.doi}}` : ""}\n}`).join("\n\n") + "\n";

function panelChecks(body) {
  body.append(h("p", { class: "quiet", text: t("checksHint") }));
  const out = h("div", { class: "check-out" });
  body.append(h("div", { class: "check-list" }, ...Object.keys(CHECKS).map((name) =>
    button(name, { class: "btn ghost", onclick: () => runCheck(name, out) }, "play_arrow"))), out);
}
function runCheck(name, out) {
  clear(out);
  const pre = h("pre", { class: "out-text", text: "" });
  out.append(pre);
  const id = "check-" + name;
  const onMsg = (e) => {
    const m = e.data;
    if (m.id !== id) return;
    if (m.t === "out") pre.textContent += m.items.filter((i) => i.k === "text").map((i) => i.s).join("");
    if (m.t === "done") { app.worker.removeEventListener("message", onMsg); if (m.error) pre.textContent += "\n" + m.error.message; pre.textContent += `\n${Math.round(m.ms)} ms`; }
  };
  app.worker.addEventListener("message", onMsg);
  app.worker.postMessage({ t: "program", id, source: CHECKS[name], file: `/${name}_test.velo` });
}

// ---------- the dialog of an analysis ----------
function recipeDialog(recipe) {
  const values = {};
  const body = h("div", { class: "recipe-form" }, h("p", { class: "recipe-desc", text: pick(recipe.d) }),
    recipe.note ? h("p", { class: "note" }, icon("info"), h("span", { text: pick(recipe.note) })) : null,
    recipe.f === "medicine" ? h("p", { class: "note" }, icon("warning"), h("span", { text: t("researchOnly") })) : null);
  const fields = h("div", { class: "fields" });
  body.append(fields);
  const columnsOf = (name) => { // the columns of the table that a "col" field points at
    const first = recipe.in.find(([, , kind]) => kind === "table");
    if (!first) return [];
    const v = values[first[0]];
    const text = v && v.file ? app.files["/" + v.file] || "" : String(v || "");
    const head = text.trim().split("\n")[0] || "";
    void name;
    return head.split(/[,;\t]/).map((c) => c.trim()).filter(Boolean);
  };
  const colFields = [];
  for (const [name, label, kind, def, options] of recipe.in) {
    values[name] = kind === "bool" ? !!def : def;
    const id = `f-${recipe.id}-${name}`;
    let input;
    if (kind === "table" || kind === "fasta" || kind === "lines") {
      const area = h("textarea", { id, class: "field-area", rows: kind === "lines" ? 4 : 7, spellcheck: "false", oninput: () => { values[name] = area.value; refreshCols(); } }, String(def));
      area.value = String(def);
      const files = Object.keys(app.files).filter((p) => (kind === "fasta" ? /\.(fa|fasta|txt)$/i : kind === "table" ? /\.(csv|tsv|txt|dat)$/i : /./).test(p));
      if (files.length && kind !== "lines") {
        const choose = h("select", { class: "field-select", onchange: () => {
          if (choose.value) { values[name] = { file: choose.value.slice(1) }; area.disabled = true; } else { values[name] = area.value; area.disabled = false; }
          refreshCols();
        } }, h("option", { value: "", text: t("typed") }), ...files.map((p) => h("option", { value: p, text: p.slice(1) })));
        input = h("div", { class: "field-stack" }, choose, area);
      } else input = area;
    } else if (kind === "choice") {
      input = h("select", { id, class: "field-input", onchange: () => { values[name] = input.value; } }, ...(options || []).map((o) => h("option", { value: o, text: o, selected: o === def })));
    } else if (kind === "bool") {
      input = h("input", { id, type: "checkbox", checked: !!def, onchange: () => { values[name] = input.checked; } });
    } else if (kind === "col") {
      input = h("select", { id, class: "field-input", onchange: () => { values[name] = input.value; } });
      colFields.push([name, input, def]);
    } else {
      input = h("input", { id, class: "field-input", type: kind === "num" || kind === "int" ? "number" : "text", step: kind === "int" ? 1 : "any", value: String(def),
        oninput: () => { values[name] = input.value; } });
    }
    fields.append(h("div", { class: `field field-${kind}` }, h("label", { for: id, text: pick(label) }), input));
  }
  const refreshCols = () => {
    const cols = columnsOf();
    for (const [name, select, def] of colFields) {
      const keep = values[name];
      clear(select);
      for (const c of cols.length ? cols : [def]) select.append(h("option", { value: c, text: c }));
      select.value = cols.includes(keep) ? keep : cols.includes(def) ? def : cols[0] || def;
      values[name] = select.value;
    }
  };
  refreshCols();
  dialog(pick(recipe.t), body, (close) => [
    button(t("cancel"), { class: "btn ghost", onclick: close }),
    button(t("insert"), { class: "btn primary", onclick: () => { close(); insertRecipe(recipe, values); } }, "add"),
  ]);
}
function insertRecipe(recipe, values) {
  const written = writeRecipe(recipe, values, knownNames());
  const at = app.nb.cells.length;
  if (written.uses.length) addCell("code", at, written.uses.join("\n"));
  const title = addCell("md", app.nb.cells.length, `## ${pick(recipe.t)}\n${pick(recipe.d)}`);
  title.editing = false;
  const code = addCell("code", app.nb.cells.length, written.code);
  if (recipe.cite) for (const key of recipe.cite) app.cites.add(key);
  paintCells();
  setTimeout(() => { code.el.scrollIntoView({ behavior: "smooth", block: "center" }); runAll(); }, 60);
}

// ---------- open, save, examples ----------
function openFile() {
  const input = h("input", { type: "file", accept: ".velo,.vello,.txt", hidden: true, onchange: async () => {
    const file = input.files[0];
    if (!file) return;
    const nb = parseNotebook(await file.text());
    nb.title = nb.title || file.name.replace(/\.vell?o$/, "");
    setNotebook(nb);
  } });
  document.body.append(input);
  input.click();
  setTimeout(() => input.remove(), 60000);
}
function openExamples() {
  const list = h("div", { class: "recipe-list" }, ...NOTEBOOKS.map((nb) => h("button", { class: "recipe", type: "button", onclick: () => { close(); openNotebook(nb); } },
    h("span", { class: "recipe-title", text: pick(nb.title) }), h("span", { class: "recipe-desc", text: pick(nb.about) }))));
  const close = dialog(t("examples"), list, (done) => [button(t("cancel"), { class: "btn primary", onclick: done })]);
}
function openNotebook(example) {
  const nb = parseNotebook(example.source(getLang()));
  nb.title = pick(example.title);
  for (const [name, text] of Object.entries(example.files || {})) app.files["/" + name] = text;
  store.set("files", app.files);
  setNotebook(nb, { run: true });
}
function exportMenu() {
  const body = h("div", { class: "export-list" },
    button(t("exportNotebook"), { class: "btn ghost", onclick: () => { close(); download(fileName("velo"), serializeNotebook(app.nb), "text/plain"); } }, "code"),
    button(t("exportHtml"), { class: "btn ghost", onclick: () => { close(); download(fileName("html"), reportHtml(), "text/html"); } }, "article"),
    h("p", { class: "quiet", text: t("downloadHint") }));
  const close = dialog(t("export"), body, (done) => [button(t("cancel"), { class: "btn primary", onclick: done })]);
}
const fileName = (ext) => `${(app.nb.title || "notebook").replace(/[^\w-]+/g, "-").toLowerCase()}.${ext}`;

/** The notebook and its results as one page to keep or print. */
function reportHtml() {
  const box = document.createElement("div");
  for (const cell of app.nb.cells) {
    if (cell.type === "md") { const d = h("div", { class: "prose" }, ...markdown(cell.source)); box.append(d); continue; }
    if (!cell.source.trim()) continue;
    box.append(h("pre", { class: "code-block", text: cell.source }));
    const outs = h("div", { class: "cell-out" });
    for (const out of cell.out) {
      if (out.k === "figure") { const fig = outputElement(out); outs.append(fig); }
      else outs.append(outputElement(out));
    }
    if (cell.error) outs.append(h("pre", { class: "out-text err", text: cell.error.message }));
    box.append(outs);
  }
  const css = [...document.styleSheets].flatMap((s) => { try { return [...s.cssRules].map((r) => r.cssText); } catch { return []; } }).join("\n");
  const cites = REFS.filter((r) => app.cites.has(r.key));
  return `<!DOCTYPE html>
<html lang="${getLang()}"><head><meta charset="utf-8"><title>${escape(app.nb.title || "VelloScript Lab")}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>${css}</style></head>
<body class="report"><main class="notebook"><h1>${escape(app.nb.title || "")}</h1>${box.innerHTML}
${cites.length ? `<h2>${escape(t("sources"))}</h2><ol>${cites.map((r) => `<li>${escape(`${r.authors} (${r.year}). ${r.title}. ${r.where}.`)}${r.doi ? ` <a href="https://doi.org/${r.doi}">doi:${escape(r.doi)}</a>` : ""}</li>`).join("")}</ol>` : ""}
<p class="quiet">VelloScript Lab ${VERSION} · VelloScript ${SOURCE.version}</p></main></body></html>`;
}
const escape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

async function download(name, text, type) {
  const caps = window.claude && typeof window.claude.use === "function" ? await window.claude.use("downloads").catch(() => null) : null;
  if (caps && caps.save) { try { await caps.save({ filename: name, data: text }); return; } catch { /* the viewer said no */ } }
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h("a", { href: url, download: name });
  document.body.append(a);
  a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 4000);
}
async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); if (btn) { const was = btn.title; btn.title = t("copied"); btn.classList.add("done"); setTimeout(() => { btn.title = was; btn.classList.remove("done"); }, 1200); } }
  catch { dialog(t("copyCode"), h("textarea", { class: "field-area", rows: 12, text }), (close) => [button(t("cancel"), { class: "btn primary", onclick: close })]); }
}

function showTour() {
  const body = h("div", { class: "prose tour" },
    ...markdown(pick([
      `**VelloScript Lab** is a notebook: every cell is a piece of a VelloScript program, and the whole notebook is a \`.velo\` file that also runs in the terminal with \`velo run\`.\n\n- **Analyses** writes the cells of a ready analysis for you, from survival curves to the Ising model, with its data in place.\n- **Reference** has every function of the five science libraries, with its signature, its comment and its source.\n- **Files** takes your .csv, .tsv and .fasta files; \`lab.read_csv\` reads them.\n- **Values** shows what each name holds right now.\n- **Sources** lists the papers behind the methods your notebook called.\n- **Checks** runs, here in your browser, the comparisons of the libraries against SciPy, Biopython, lifelines and chempy.\n\nCtrl+Enter runs a cell and the cells that use it. The seed at the bottom keeps the random numbers the same.\n\nNothing leaves your browser: VelloScript is compiled and run here, on every core of your computer.\n\nTo write an experiment of your own, from your own data to the figure and the check against a published number, read [Writing your own experiment](https://github.com/iagolirapasssos/vello-lab/blob/main/docs/writing-experiments.md).`,
      `O **VelloScript Lab** é um caderno: cada célula é um pedaço de um programa VelloScript, e o caderno inteiro é um arquivo \`.velo\` que também roda no terminal com \`velo run\`.\n\n- **Análises** escreve para você as células de uma análise pronta, de curvas de sobrevida ao modelo de Ising, com os dados no lugar.\n- **Referência** traz cada função das cinco bibliotecas de ciência, com assinatura, comentário e código.\n- **Arquivos** recebe seus .csv, .tsv e .fasta; \`lab.read_csv\` lê.\n- **Valores** mostra o que cada nome guarda agora.\n- **Fontes** lista os artigos por trás dos métodos que o caderno usou.\n- **Conferências** roda, aqui no seu navegador, as comparações das bibliotecas com SciPy, Biopython, lifelines e chempy.\n\nCtrl+Enter roda a célula e as que dependem dela. A semente lá embaixo mantém os mesmos números aleatórios.\n\nNada sai do seu navegador: a VelloScript é compilada e executada aqui, em todos os núcleos do computador.\n\nPara escrever um experimento seu, dos seus dados ao gráfico e à conferência contra um valor publicado, leia [Writing your own experiment](https://github.com/iagolirapasssos/vello-lab/blob/main/docs/writing-experiments.md).`,
      `**VelloScript Lab** es un cuaderno: cada celda es parte de un programa VelloScript, y el cuaderno entero es un archivo \`.velo\` que también se ejecuta en la terminal con \`velo run\`.\n\n- **Análisis** escribe por ti las celdas de un análisis listo, desde curvas de supervivencia hasta el modelo de Ising, con sus datos.\n- **Referencia** tiene cada función de las cinco bibliotecas de ciencia, con firma, comentario y código.\n- **Archivos** recibe tus .csv, .tsv y .fasta; \`lab.read_csv\` los lee.\n- **Valores** muestra lo que guarda cada nombre ahora.\n- **Fuentes** enumera los artículos detrás de los métodos que usó el cuaderno.\n- **Comprobaciones** ejecuta, aquí en tu navegador, las comparaciones de las bibliotecas con SciPy, Biopython, lifelines y chempy.\n\nCtrl+Enter ejecuta la celda y las que dependen de ella. La semilla de abajo mantiene los mismos números aleatorios.\n\nNada sale de tu navegador: VelloScript se compila y se ejecuta aquí, en todos los núcleos.\n\nPara escribir un experimento propio, de tus datos al gráfico y a la comprobación contra un valor publicado, lee [Writing your own experiment](https://github.com/iagolirapasssos/vello-lab/blob/main/docs/writing-experiments.md).`,
    ])));
  dialog("VelloScript Lab", body, (close) => [button(t("cancel"), { class: "btn primary", onclick: close })]);
}

// ---------- start ----------
function boot() {
  setLang(store.get("lang", (navigator.language || "en").slice(0, 2)));
  app.files = store.get("files", {});
  app.panel = store.get("panel", "analyses");
  const saved = store.get("notebook", null);
  const nb = saved ? parseNotebook(saved) : parseNotebook(NOTEBOOKS[0].source(getLang()));
  if (!saved) { nb.title = pick(NOTEBOOKS[0].title); Object.assign(app.files, Object.fromEntries(Object.entries(NOTEBOOKS[0].files || {}).map(([k, v]) => ["/" + k, v]))); }
  setNotebook(nb);
  if (!nb.cells.length) addCell("code");
  window.addEventListener("beforeunload", () => store.flush());
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); save(); store.flush(); }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === "Enter") { e.preventDefault(); runAll(); }
  });
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
  if (!saved) setTimeout(runAll, 200);
}
boot();
