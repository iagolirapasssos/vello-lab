// The worker that runs VelloScript, away from the page. The page can stop it at any moment by ending the worker.
// It keeps the names of the cells between runs. The same file is also the worker of each core (role "core")
// when a program uses parallel.map or parallel.ranges.
import { compileCell, compileFile, lineOf, VeloError, setLang, VERSION } from "./compile.js";
import { createRuntime, STD, installPq } from "../../vendor/velo-lang/src/runtime/runtime.js";
import { str, veloMaps, toWire, fromWire, modsOf, R } from "../../vendor/velo-lang/src/runtime/core.js";
import { toView, table, brief, cellValue } from "./view.js";
import { LIBS } from "../../gen/libs.js";

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const post = self.postMessage.bind(self);
const SELF = self.location && self.location.href;
const timers = { set: self.setTimeout.bind(self), clear: self.clearTimeout.bind(self) };
void installPq;

let files = {}, lang = "en", seed = 1;
let current = null;               // the cell that is running
const names = new Map();          // name -> {kind, params, node, cell}
const nb = Object.create(null);   // the live values of those names
let v;

// ---------- output ----------
let buf = [], timer = null, chars = 0;
const LIMIT = 300000;
function flush() { if (timer) timers.clear(timer); timer = null; if (buf.length) { post({ t: "out", id: current?.id ?? lastId, items: buf }); buf = []; } }
let lastId = null;
function put(item) {
  const last = buf[buf.length - 1];
  if (item.k === "text") {
    if (chars > LIMIT) return;
    chars += item.s.length;
    if (chars > LIMIT) item = { ...item, s: item.s + "\n...\n" };
    if (last && last.k === "text" && last.err === item.err) { last.s += item.s; if (last.s.length > 16000) flush(); else schedule(); return; }
  }
  buf.push(item);
  schedule();
}
const schedule = () => { if (!timer) timer = timers.set(flush, 40); };

// ---------- what `use "./lab"` calls ----------
const lab = {
  show(x, title) { put({ ...toView(x), title: title || undefined }); },
  table(rows, columns, title, digits) { put({ ...table(rows, columns), title: title || undefined, digits: digits ?? undefined }); },
  figure(spec) { put({ k: "figure", spec: plain(spec) }); },
  control(spec) {
    const c = plain(spec), key = String(c.label);
    const saved = current && current.controls ? current.controls[key] : undefined;
    const ok = saved !== undefined && (c.kind === "choice" ? c.options.some((o) => o === saved) : c.kind === "toggle" ? typeof saved === "boolean" : typeof saved === "number" && saved >= c.min && saved <= c.max);
    const value = ok ? saved : c.value;
    put({ k: "control", ...c, value });
    return value;
  },
  read(name) {
    const f = files["/" + String(name).replace(/^\.?\//, "")];
    if (f === undefined) throw new Error(L(`There is no file "${name}" in this workspace. Files here: ${listFiles()}`, `Não há arquivo "${name}" neste espaço. Arquivos aqui: ${listFiles()}`, `No hay archivo "${name}" en este espacio. Archivos aquí: ${listFiles()}`));
    return f;
  },
  write(name, text) { const p = "/" + String(name).replace(/^\.?\//, ""); files[p] = String(text); post({ t: "file", path: p, text: String(text) }); },
  progress(done, total, label) { post({ t: "progress", id: current?.id, done: +done, total: +total, label: label ? String(label) : "" }); },
  inside: true,
};
const L = (en, pt, es) => ({ en, pt, es })[lang] || en;
const listFiles = () => Object.keys(files).map((f) => f.slice(1)).join(", ") || "-";
function plain(x, d = 0) {
  if (x === undefined || typeof x === "function") return null;
  if (x === null || typeof x !== "object") return typeof x === "number" && !Number.isFinite(x) ? null : typeof x === "bigint" ? String(x) : x;
  if (ArrayBuffer.isView(x)) return Array.from(x, (w) => (Number.isFinite(w) ? w : null));
  if (d > 12) return null;
  if (Array.isArray(x)) return x.map((w) => plain(w, d + 1));
  if (x instanceof Set) return [...x].map((w) => plain(w, d + 1));
  const o = {}; for (const k of Object.keys(x)) o[k] = plain(x[k], d + 1); return o;
}

// ---------- modules ----------
const loaded = new Map();
const dirOf = (p) => p.slice(0, p.lastIndexOf("/")) || "";
const norm = (p) => { const o = []; for (const s of p.split("/")) { if (!s || s === ".") continue; if (s === "..") o.pop(); else o.push(s); } return "/" + o.join("/"); };
const SCIENCE = { scipy: 1, physics: 1, chemistry: 1, biology: 1, medicine: 1 };
async function importVelo(spec, base) {
  if (spec.startsWith("std:")) return STD[spec.slice(4)];
  if (spec.startsWith("velo-lib:")) return library(spec.slice(9));
  const name = spec.replace(/^\.\//, "").replace(/\.vell?o$/, "");
  if (spec.startsWith("./") && name === "lab") return library("lab/lab.velo");
  const from = typeof base === "string" && base.startsWith("/") ? base : "/x";
  const p = norm(dirOf(from) + "/" + spec);
  const hit = [p, p + ".velo", p + ".vello"].find((f) => files[f] !== undefined);
  if (!hit) {
    if (spec.startsWith("./") && SCIENCE[name]) return library(`science/${name}.velo`);
    throw new Error(L(`use "${spec}": there is no such file in this workspace`, `use "${spec}": esse arquivo não está neste espaço`, `use "${spec}": ese archivo no está en este espacio`));
  }
  if (!loaded.has(hit)) loaded.set(hit, (async () => {
    const r = compileFile(files[hit], hit);
    const tag = `velo:${hit}`;
    try { return await new AsyncFunction(`${r.code}\n//# sourceURL=${tag}`)(); }
    catch (e) { const line = lineOf(e, r.map, tag); if (line && e && typeof e === "object" && !e.veloFile) { e.veloFile = hit.slice(1); e.veloLine = line; } throw e; }
  })());
  try { return await loaded.get(hit); } catch (e) { loaded.delete(hit); throw e; }
}
function library(p) {
  if (!LIBS[p]) throw new Error(`use: ${p} is not part of VelloScript Lab`);
  if (!loaded.has(p)) loaded.set(p, LIBS[p]());
  return loaded.get(p);
}

// ---------- parallel: one worker per core ----------
class Cores {
  constructor(n) { this.size = Math.max(1, Math.min(32, Math.floor(n || cpus()))); this.workers = []; this.wait = new Map(); this.next = 0; }
  start() {
    if (this.workers.length) return;
    for (let i = 0; i < this.size; i++) {
      const w = new Worker(SELF, { type: "module" });
      w.onmessage = (e) => { const m = e.data, p = this.wait.get(m.id); if (!p) return; this.wait.delete(m.id); if (m.ok) p.ok(veloMaps(m.wire ? fromWire(m.value) : m.value)); else p.no(new Error(m.error)); };
      w.onerror = (e) => { e.preventDefault?.(); for (const p of this.wait.values()) p.no(new Error(e.message || "a worker stopped")); this.wait.clear(); };
      w.postMessage({ t: "core", files, lang, id: i });
      this.workers.push(w);
    }
  }
  send(i, msg) {
    this.start();
    return new Promise((ok, no) => {
      const id = this.next++;
      this.wait.set(id, { ok, no });
      const w = toWire(msg);
      try { this.workers[i % this.workers.length].postMessage({ t: "job", id, wire: w !== msg, msg: w, seed: (Math.random() * 2 ** 31) | 0 }); }
      catch (e) { this.wait.delete(id); no(new TypeError(e.message)); }
    });
  }
  close() { for (const w of this.workers) w.terminate(); this.workers = []; return null; }
  async map(f, items) {
    const list = Array.from(items);
    if (list.length < 2 || !canSpread(list)) { const out = []; for (const x of list) out.push(await f(x)); return out; }
    const { src, mods } = pack(f);
    // small pieces, so that a slow item does not hold the others back
    const out = new Array(list.length); let next = 0, done = 0;
    await Promise.all(Array.from({ length: Math.min(this.size, list.length) }, async (_, i) => {
      while (next < list.length) {
        const at = next++;
        out[at] = (await this.send(i, { kind: "map", src, items: [list[at]], mods }))[0];
        lab.progress(++done, list.length, "");
      }
    }));
    return out;
  }
  async ranges(start, end, f, ...args) {
    const total = Math.max(0, end - start), k = Math.max(1, Math.min(this.size, total || 1));
    const parts = Array.from({ length: k }, (_, i) => [start + Math.floor(total * i / k), start + Math.floor(total * (i + 1) / k)]).filter(([a, b]) => b > a || total === 0);
    if (!canSpread(args)) { const out = []; for (const [a, b] of parts) out.push(await f(a, b, ...args)); return out; }
    const { src, mods } = pack(f);
    return Promise.all(parts.map(([a, b], i) => this.send(i, { kind: "ranges", src, start: a, end: b, args, mods })));
  }
  async each(f, ...args) { return [await f(0, 1, ...args)]; }
  get workers_count() { return this.size; }
  to_str() { return `Pool(${this.size} workers)`; }
}
const cpus = () => (self.navigator && self.navigator.hardwareConcurrency) || 1;
// Memory made with parallel.floats is written in place: without shared memory (most sites do not have it) that
// work has to stay in this worker, or its results would be lost. The same holds where there are no workers.
// a function written in one cell names what other cells define as __v.nb.name: modules go along, values do not
function pack(f) {
  let src = f.toString();
  const extra = [];
  src = src.replace(/__v\.nb\.([A-Za-z_$][\w$]*)/g, (all, name) => {
    const i = names.get(name);
    if (!i || i.kind !== "use") throw new Error(outside(name));
    if (!extra.some((x) => x.name === name)) {
      const m = R.useMods[name];
      extra.push(m ? { name, spec: m.spec, base: m.base } : { name, spec: "std:" + i.source });
    }
    return name;
  });
  const mods = modsOf(src).map((m) => ({ name: m.name, spec: m.spec, base: m.base })).filter((m) => !extra.some((x) => x.name === m.name));
  return { src, mods: [...mods, ...extra] };
}
const outside = (n) => L(`'${n}' is not known inside parallel: pass it as an argument`, `'${n}' não é conhecido dentro do parallel: passe como argumento`, `'${n}' no se conoce dentro de parallel: pásalo como argumento`);
function canSpread(args) {
  if (R.inWorker || typeof Worker === "undefined" || !SELF) return false;
  return !args.some((a) => ArrayBuffer.isView(a) && !(typeof SharedArrayBuffer !== "undefined" && a.buffer instanceof SharedArrayBuffer));
}
let pool = null;
function setupParallel() {
  const p = STD.parallel, main = () => (pool ??= new Cores());
  p.map = (f, items) => main().map(f, items);
  p.ranges = (...a) => main().ranges(...a);
  p.each = (...a) => main().each(...a);
  p.pool = (n = null) => new Cores(n && n.o ? n.o.workers ?? n.o.n : n);
}
const jobs = new Map();
async function core(m) {
  const { id } = m;
  try {
    const msg = m.wire ? fromWire(m.msg) : m.msg;
    seedMath(m.seed);
    const key = msg.src + "\u0000" + msg.mods.map((x) => x.name + x.spec).join();
    let f = jobs.get(key);
    if (!f) {
      const std = Object.keys(STD).filter((n) => /^[a-z]\w*$/.test(n) && !msg.mods.some((x) => x.name === n));
      const mods = []; for (const x of msg.mods) mods.push(await importVelo(x.spec, x.base));
      f = new Function("__v", ...std, ...msg.mods.map((x) => x.name), `"use strict"; return (${msg.src});`)(v, ...std.map((n) => STD[n]), ...mods);
      jobs.set(key, f);
    }
    let value;
    if (msg.kind === "map") { value = []; for (const x of msg.items) value.push(await f(veloMaps(x))); }
    else value = await f(msg.start, msg.end, ...msg.args);
    const w = toWire(value, true);
    post({ id, ok: true, value: w, wire: w !== value });
  } catch (e) {
    let error = e && e.message !== undefined ? e.message : String(e);
    const free = /^(\w+) is not defined/.exec(error);
    if (free) error = outside(free[1]);
    post({ id, ok: false, error });
  }
}

// ---------- random numbers that repeat ----------
const realRandom = Math.random;
function seedMath(s) {
  if (!s) { Math.random = realRandom; return; }
  let a = s | 0;
  Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- cells ----------
function start(m) {
  files = m.files || {}; lang = m.lang || "en"; seed = m.seed ?? 1;
  setLang(lang);
  v = createRuntime({ out: (s) => put({ k: "text", s }), err: (s) => put({ k: "text", s, err: true }), node: null, lang, web: false, inWorker: m.t === "core",
    readLine: () => { throw new Error(L("input() does not work in the Lab: write the value in the cell, or use lab.slider", "input() não funciona no Lab: escreva o valor na célula, ou use lab.slider", "input() no funciona en el Lab: escribe el valor en la celda, o usa lab.slider")); } });
  v.importVelo = importVelo;
  v.nb = nb;
  v.nbLet = (name, value) => Object.defineProperty(nb, name, { value, writable: true, configurable: true, enumerable: true });
  v.nbVar = (name, get, set) => Object.defineProperty(nb, name, { get, set, configurable: true, enumerable: true });
  self.__lab = lab;
  if (m.t !== "core") setupParallel();
}

function drop(id) { for (const [n, i] of names) if (i.cell === id) { names.delete(n); delete nb[n]; } }

async function runCell(m) {
  const { id, n, source } = m, file = `cell ${n}`;
  current = lastId = null; flush();
  current = m; lastId = id; chars = 0; buf = [];
  drop(id);
  const t0 = performance.now();
  let error = null, defs = [], uses = [];
  try {
    const known = new Map(names);
    const r = compileCell(source, { file, known, check: false });
    uses = r.uses; defs = r.defs.map((d) => d.name);
    const clash = r.defs.find((d) => names.has(d.name));
    if (clash) throw new VeloError(L(`'${clash.name}' is already defined in another cell`, `'${clash.name}' já é definido em outra célula`, `'${clash.name}' ya se define en otra celda`), clash.line, 1, file);
    const missing = uses.find((u) => !(u in nb) && names.get(u)?.kind !== "type");
    if (missing) throw new Error(L(`'${missing}' has no value yet: run the cell that defines it first`, `'${missing}' ainda não tem valor: rode antes a célula que o define`, `'${missing}' aún no tiene valor: ejecuta antes la celda que lo define`));
    seedMath(seed ? (seed * 7919 + n * 104729) | 0 || 1 : 0);
    if (STD.random && seed) STD.random.seed((seed * 7919 + n * 104729) | 0);
    const tag = `velo:cell-${id}`;
    try {
      const value = await new AsyncFunction(`${r.code}\n//# sourceURL=${tag}`)();
      for (const d of r.defs) names.set(d.name, { kind: d.kind, source: d.source, params: d.params, node: d.node, cell: id });
      const figure = value && value.spec && Array.isArray(value.spec.layers) && typeof value.show === "function";
      if (figure && !value.shown) value.show();
      const view = value === undefined || value === null || figure ? null : toView(value);
      if (view) put({ ...view, result: true });
    } catch (e) {
      error = { message: e && e.message !== undefined ? String(e.message) : str(e), line: e && e.veloLine && e.veloFile ? null : lineOf(e, r.map, tag), file: e && e.veloFile, fileLine: e && e.veloLine, kind: "run" };
      if (/Maximum call stack|too much recursion/i.test(error.message)) error.message = L("A function called itself too many times", "Uma função chamou a si mesma vezes demais", "Una función se llamó a sí misma demasiadas veces");
    }
  } catch (e) {
    error = e instanceof VeloError ? { message: e.message, line: e.line, col: e.col, kind: "compile" } : { message: String(e.message || e), line: null, kind: "run" };
  }
  flush();
  const ms = performance.now() - t0;
  post({ t: "done", id, runId: m.runId, error, ms, defs: error ? [] : defs, uses, vars: variables() });
}

function variables() {
  const out = [];
  for (const [name, i] of names) {
    if (i.kind === "use" || i.kind === "type") continue;
    let b; try { b = i.kind === "fn" ? { type: "fn", text: "(" + (i.params || []).map((p) => p.name).join(", ") + ")" } : i.kind === "class" || i.kind === "enum" ? { type: i.kind, text: "" } : brief(nb[name]); } catch { b = { type: "?", text: "" }; }
    out.push({ name, kind: i.kind, cell: i.cell, ...b });
  }
  return out;
}

// a whole VelloScript program, such as a test file
async function runProgram(m) {
  current = lastId = null; flush();
  current = { id: m.id }; lastId = m.id; chars = 0;
  let error = null;
  const t0 = performance.now();
  try { const r = compileFile(m.source, m.file || "/program.velo"); await new AsyncFunction(r.code)(); }
  catch (e) { error = { message: String(e && e.message || e), line: e.line || null }; }
  flush();
  post({ t: "done", id: m.id, runId: m.runId, error, ms: performance.now() - t0, vars: [] });
}

let queue = Promise.resolve();
self.onmessage = (e) => {
  const m = e.data;
  switch (m.t) {
    case "init": start(m); post({ t: "ready", version: VERSION, cores: cpus() }); break;
    case "core": start(m); break;
    case "job": core(m); break;
    case "cell": queue = queue.then(() => runCell(m)); break;
    case "program": queue = queue.then(() => runProgram(m)); break;
    case "drop": queue = queue.then(() => drop(m.id)); break;
    case "files": files = m.files; loaded.forEach((_, k) => { if (k.startsWith("/")) loaded.delete(k); }); if (pool) { pool.close(); pool = null; } break;
    case "peek": { let view = null; try { view = m.name in nb ? toView(nb[m.name]) : null; } catch { /* the value cannot be read */ } post({ t: "peek", name: m.name, view }); break; }
  }
};
self.addEventListener?.("unhandledrejection", (e) => { e.preventDefault?.(); put({ k: "text", s: String(e.reason && e.reason.message || e.reason) + "\n", err: true }); });
void cellValue;
