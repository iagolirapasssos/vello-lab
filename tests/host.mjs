// Runs dist/runner.js (the worker of the page) in Node.js, with the few names of a browser worker that it uses.
import { Worker } from "node:worker_threads";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const runner = pathToFileURL(path.join(root, "dist/runner.js")).href;
const shim = `
import { parentPort, Worker as W } from "node:worker_threads";
const handlers = [];
globalThis.self = globalThis;
globalThis.location = { href: ${JSON.stringify(runner)} };
globalThis.postMessage = (m) => parentPort.postMessage(m);
globalThis.addEventListener = () => {};
globalThis.Worker = class { constructor() { this.w = new W(new URL("data:text/javascript," + encodeURIComponent(${"globalThis.__shim"}))); this.w.on("message", (d) => this.onmessage && this.onmessage({ data: d })); this.w.on("error", (e) => this.onerror && this.onerror({ message: e.message })); this.w.unref(); } postMessage(m) { this.w.postMessage(m); } terminate() { this.w.terminate(); } };
parentPort.on("message", (d) => globalThis.onmessage ? globalThis.onmessage({ data: d }) : handlers.push(d));
await import(${JSON.stringify(runner)});
for (const d of handlers) globalThis.onmessage({ data: d });
`;
const full = `globalThis.__shim = ${JSON.stringify("")};` + shim;
export function start({ files = {}, lang = "en", seed = 1 } = {}) {
  const src = full.replace('globalThis.__shim = "";', () => `globalThis.__shim = ${JSON.stringify(full)};`);
  const w = new Worker(new URL("data:text/javascript," + encodeURIComponent(src)));
  const waits = new Map(); let ready, isReady = new Promise((r) => (ready = r)), info;
  const outs = new Map(), written = {};
  w.on("message", (m) => {
    if (m.t === "ready") { info = m; ready(); }
    if (m.t === "file") written[m.path] = m.text;
    if (m.t === "out") outs.get(m.id)?.push(...m.items);
    if (m.t === "done") { waits.get(m.id)?.({ ...m, out: outs.get(m.id) }); waits.delete(m.id); }
  });
  w.on("error", (e) => { for (const f of waits.values()) f({ error: { message: e.message }, out: [] }); });
  w.postMessage({ t: "init", files, lang, seed });
  let n = 0;
  const go = async (m) => { await isReady; const id = m.id || "x" + ++n; outs.set(id, []); return new Promise((r) => { waits.set(id, r); w.postMessage({ ...m, id }); }); };
  return {
    cell: (source, n = 1, extra = {}) => go({ t: "cell", source, n, ...extra }),
    program: (source, file) => go({ t: "program", source, file }),
    post: (m) => w.postMessage(m), written, info: () => info, stop: () => w.terminate(),
  };
}
let pass = 0, fail = 0;
export function ok(cond, what) { if (cond) pass++; else { fail++; console.log("  FAIL " + what); } }
export function finish(name) { console.log(`${name}: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); }
