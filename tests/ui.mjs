// Opens dist/VelloScript-Lab.html in jsdom and checks the page builds itself: the panels, a cell,
// an analysis dialog and the exported report. The worker is a stub here; tests/engine.mjs runs the real one.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { if (cond) { pass++; } else { fail++; console.log(`  FAIL ${name} ${extra}`); } };

const html = fs.readFileSync(path.join(root, "dist", "VelloScript-Lab.html"), "utf8");
const quiet = new VirtualConsole();
const errors = [];
quiet.on("jsdomError", (e) => errors.push(e.message));
quiet.on("error", (...a) => errors.push(a.join(" ")));

const stub = (window) => {
  window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  window.matchMedia = () => ({ matches: false, media: "", addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  window.Worker = class {
    constructor() { this.onmessage = null; this.onerror = null; this.listeners = []; made.push(this); }
    postMessage(m) {
      posted.push(m);
      if (m.t === "init") setTimeout(() => this.deliver({ t: "ready", cores: 4 }), 0);
      // the real worker answers every cell; without that the queue would never move on
      if (m.t === "cell") setTimeout(() => this.deliver({ t: "done", id: m.id, defs: [], uses: [], vars: [], ms: 1 }), 0);
    }
    addEventListener(_, fn) { this.listeners.push(fn); }
    removeEventListener(_, fn) { this.listeners = this.listeners.filter((f) => f !== fn); }
    terminate() {}
    deliver(data) { const e = { data }; if (this.onmessage) this.onmessage(e); for (const fn of this.listeners) fn(e); }
  };
  window.URL.createObjectURL = () => "blob:stub";
  window.URL.revokeObjectURL = () => {};
  Object.defineProperty(window.navigator, "clipboard", { value: { writeText: async () => {} }, configurable: true });
  window.Range.prototype.getBoundingClientRect = () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 });
  window.Range.prototype.getClientRects = () => ({ length: 0, item: () => null, [Symbol.iterator]: function* () {} });
  window.scrollTo = () => {};
  window.Element.prototype.scrollIntoView = () => {};
};
const posted = [], made = [];
const dom = new JSDOM(html, { runScripts: "dangerously", pretendToBeVisual: true, url: "https://example.org/lab/", virtualConsole: quiet, beforeParse: stub });
const { window } = dom;
await new Promise((r) => window.addEventListener("load", r, { once: true }));

const d = window.document;
const q = (s) => d.querySelector(s);
const qa = (s) => [...d.querySelectorAll(s)];
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
await tick(30);

console.log("the page");
ok("no script error", errors.length === 0, errors.join(" | "));
ok("the shell is there", !!q(".shell") && !!q(".notebook"), "");
ok("the rail has six panels", qa(".rail-btn").length === 6, String(qa(".rail-btn").length));
ok("the worker was started", posted.some((m) => m.t === "init"), "");
ok("cells were drawn", qa(".cell").length >= 4, String(qa(".cell").length));
ok("a code cell has an editor", !!q(".cell.code .cm-editor"), "");
ok("a text cell is prose", !!q(".cell.md .prose"), "");
ok("the title is the example's", /First steps|Primeiros|Primeros/.test(q(".title-input").value), q(".title-input").value);
ok("no emoji anywhere", !/[\u{1F300}-\u{1FAFF}\u{2190}-\u{21FF}\u{2600}-\u{27BF}]/u.test(d.body.textContent), "");
ok("icons are Material Symbols", qa(".icon").length > 10 && qa(".icon").every((e) => /^[a-z0-9_]+$/.test(e.textContent)), "");

console.log("the panels");
const panelOf = (name) => {
  const btn = q(`.rail-btn[title="${name}"]`);
  if (btn.getAttribute("aria-pressed") !== "true") btn.click();
  return q(".panel-body");
};
const labels = qa(".rail-btn").map((b) => b.title);
for (const label of labels) {
  const body = panelOf(label);
  ok(`${label} opens`, !!body && body.children.length > 0, "");
}
// the analyses panel lists every recipe
panelOf(labels[0]);
ok("every analysis is listed", qa(".recipe").length >= 40, String(qa(".recipe").length));
ok("the fields have their five groups", qa(".panel-group").length === 5, String(qa(".panel-group").length));
q(".panel-body .search").value = "survival";
q(".panel-body .search").dispatchEvent(new window.Event("input"));
ok("search narrows the list", qa(".recipe").length > 0 && qa(".recipe").length < 40, String(qa(".recipe").length));

console.log("an analysis");
q(".panel-body .search").value = "";
q(".panel-body .search").dispatchEvent(new window.Event("input"));
const before = qa(".cell").length;
qa(".recipe").find((r) => /Kaplan|sobrevid|supervivencia|Survival/i.test(r.textContent)).click();
await tick(40);
ok("the dialog opens", !!q(".modal"), "");
ok("it has fields", qa(".modal .field").length >= 2, String(qa(".modal .field").length));
ok("medicine shows the warning", /diagnos/i.test(q(".modal-body").textContent), q(".modal-body").textContent.slice(0, 80));
qa(".modal-foot .btn").find((b) => b.classList.contains("primary")).click();
await tick(200);
ok("cells were added", qa(".cell").length > before, `${before} -> ${qa(".cell").length}`);
ok("the dialog closed", !q(".modal"), "");
ok("cells were queued to run", posted.some((m) => m.t === "cell"), "");
const sent = posted.filter((m) => m.t === "cell").map((m) => m.source).join("\n");
ok("the code it sent uses the library", /medicine/.test(sent), sent.slice(0, 60));
ok("the code it sent calls kaplan_meier", /kaplan_meier/.test(sent), "");
ok("a text cell came with it", qa(".cell.md .prose").length >= 2, String(qa(".cell.md .prose").length));

console.log("the reference");
panelOf(labels[1]);
ok("every library is listed", qa(".ref-lib").length >= 6, String(qa(".ref-lib").length));
q(".panel-body .search").value = "kaplan";
q(".panel-body .search").dispatchEvent(new window.Event("input"));
ok("a function is found", /kaplan_meier/.test(q(".panel-body").textContent), "");

console.log("what a cell shows");
const target = qa(".cell.code").pop();
const worker = made[made.length - 1];
const figure = { kind: "xy", title: "Decay", xlabel: "Time", ylabel: "Counts", logx: false, logy: false, layers: [
  { type: "line", x: [0, 1, 2, 3], y: [10, 7, 5, 3], label: "run 1" },
  { type: "points", x: [0, 1, 2, 3], y: [10.2, 6.8, 5.1, 2.9], label: "measured", errors: [0.4, 0.4, 0.4, 0.4] },
  { type: "band", x: [0, 1, 2, 3], lower: [9, 6, 4, 2], upper: [11, 8, 6, 4], label: "95%" },
  { type: "hline", at: 5, label: "half" },
] };
worker.deliver({ t: "out", id: target.dataset.id, items: [
  { k: "text", s: "hello from the worker\n" },
  { k: "figure", spec: figure },
  { k: "table", title: "Results", columns: ["name", "value"], rows: [["mean", 3.5], ["sd", 0.4]], total: 2, cut: false },
  { k: "control", kind: "slider", label: "temperature", low: 1, high: 3, step: 0.1, value: 2 },
] });
await tick(20);
const out = target.querySelector(".cell-out");
ok("the text is shown", /hello from the worker/.test(out.textContent), "");
ok("the figure is drawn", !!out.querySelector(".figure-box svg"), "");
ok("the figure has curves", out.querySelectorAll(".figure-box path.line").length >= 1, String(out.querySelectorAll(".figure-box path").length));
ok("the figure has its title", /Decay/.test(out.querySelector(".figure-box").textContent), "");
ok("the figure has a legend", /run 1/.test(out.querySelector(".figure-box").textContent), "");
ok("the series have colours", out.querySelectorAll(".figure-box .s0, .figure-box .s1").length >= 2, "");
ok("the table is drawn", out.querySelectorAll("table.data tbody tr").length === 2, "");
ok("numbers are right-aligned", !!out.querySelector("table.data td.num"), "");
ok("the control is drawn", !!out.querySelector(".control input[type=\"range\"]"), "");
ok("the figure can be saved", !!out.querySelector(".float-save"), "");

console.log("export");
let saved = "";
window.URL.createObjectURL = (blob) => { saved = blob; return "blob:stub"; };
const text = async (blob) => (blob && blob.text ? await blob.text() : String(blob));
qa(".menu-wrap .icon-btn")[0].click();
await tick(10);
qa(".menu-item").find((m) => /export|exportar/i.test(m.textContent)).click();
await tick(20);
ok("the export dialog opens", !!q(".modal"), "");
const asPage = qa(".modal .btn").find((b) => /page|página|pagina/i.test(b.textContent));
ok("it offers the page", !!asPage, qa(".modal .btn").map((b) => b.textContent).join(" | "));
asPage.click();
await tick(30);
const page = await text(saved);
ok("the page is html", /^<!DOCTYPE html>/.test(page), page.slice(0, 40));
ok("the page carries the figure", /<svg/.test(page), "");
ok("the page carries the code", /kaplan_meier/.test(page), "");
ok("the page carries its styles", /<style>/.test(page) && /--carmine/.test(page), "");
const asNotebook = (() => { qa(".menu-wrap .icon-btn")[0].click(); return null; })();
void asNotebook;

console.log("the notebook file");
window.dispatchEvent(new window.Event("beforeunload"));
const stored = window.localStorage.getItem("vellolab.v1");
ok("it was kept here", !!stored && /#%% notebook/.test(JSON.parse(stored).notebook), "");
ok("the file is VelloScript", /#%% code/.test(JSON.parse(stored).notebook), "");

console.log("");
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
