// Prepares what the page needs from VelloScript, into gen/:
//   libs/*.js + libs.js   the libraries, compiled to JavaScript (the worker loads each one when a cell uses it)
//   catalog.json          every function of the science libraries with its signature, comments and source
//   api.json              keywords, built-ins and standard modules, for completion
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const velo = path.join(root, "vendor/velo-lang"), gen = path.join(root, "gen");
const imp = (p) => import(pathToFileURL(path.join(velo, p)).href);
const { compile, VERSION } = await imp("src/compiler/index.js");
const { KEYWORDS } = await imp("src/compiler/lexer.js");
const { BUILTINS, TYPE_NAMES, VELO_LIBS } = await imp("src/compiler/names.js");
const { STD, b, createRuntime } = await imp("src/runtime/runtime.js");

fs.rmSync(gen, { recursive: true, force: true });
fs.mkdirSync(path.join(gen, "libs"), { recursive: true });

// ---------- libraries ----------
const use = Object.fromEntries(Object.entries(VELO_LIBS).filter(([, p]) => fs.existsSync(path.join(velo, "libs", p))));
const sources = { "lab/lab.velo": path.join(root, "src/velo/lab.velo") };
for (const p of Object.values(use)) sources[p] = path.join(velo, "libs", p);
// and the files that the libraries use but that have no name of their own
for (const p of Object.keys(sources)) (function follow(p) {
  for (const [, to] of fs.readFileSync(sources[p], "utf8").matchAll(/^use "(\.[^"]+)"/gm)) {
    const need = path.posix.join(path.posix.dirname(p), to.replace(/\.velo$/, "") + ".velo"), file = path.join(velo, "libs", need);
    if (!sources[need] && fs.existsSync(file)) { sources[need] = file; follow(need); }
  }
})(p);
const lines = [];
for (const [p, file] of Object.entries(sources)) {
  const res = compile(fs.readFileSync(file, "utf8"), { file: p, target: "node", libPath: p, checks: true });
  const out = p.replace(/\//g, "__").replace(/\.velo$/, ".js");
  fs.writeFileSync(path.join(gen, "libs", out), res.code.replaceAll("import.meta.url", "null"));
  lines.push(`  ${JSON.stringify(p)}: () => import("./libs/${out}"),`);
}
fs.writeFileSync(path.join(gen, "libs.js"), `// made by scripts/gen.mjs\nexport const LIBS = {\n${lines.join("\n")}\n};\n`);

// ---------- catalogue ----------
const SECTION_PT = {};
void SECTION_PT;
function signature(src, at) { // from "fn name(" to the ")" that closes it, and the result type
  let i = src.indexOf("(", at), depth = 0, q = null;
  const from = i;
  for (; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === '"') q = c; else if ("([{".includes(c)) depth++; else if (")]}".includes(c) && --depth === 0) break;
  }
  const ret = /^\)\s*->\s*([\w?\[\]| .]+?)\s*(?==|\{|$)/m.exec(src.slice(i, i + 80));
  return { params: src.slice(from + 1, i).replace(/#[^\n]*/g, "").replace(/\s+/g, " ").trim(), returns: ret ? ret[1].trim() : "", end: i };
}
function split(s) {
  const out = []; let d = 0, cur = "", q = null;
  for (const c of s) { if (q) { if (c === q) q = null; cur += c; continue; } if (c === '"') q = c; if ("([{".includes(c)) d++; if (")]}".includes(c)) d--; if (c === "," && !d) { out.push(cur.trim()); cur = ""; } else cur += c; }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
function body(src, at, end) { // the whole declaration, for "see the source"
  const nl = src.indexOf("\n", end), first = src.slice(end, nl < 0 ? undefined : nl);
  const open = first.lastIndexOf("{");
  if (open < 0 || /}\s*$/.test(first)) return src.slice(at, nl < 0 ? undefined : nl);
  let d = 0, i = end, q = null, com = false;
  for (; i < src.length; i++) {
    const c = src[i];
    if (com) { if (c === "\n") com = false; continue; }
    if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === "#") com = true; else if (c === '"') q = c; else if (c === "{") d++; else if (c === "}" && --d === 0) break;
  }
  return src.slice(at, i + 1);
}
const isRule = (l) => /^#\s*[=-]{8,}\s*$/.test(l);
const clean = (s) => s.replace(/^#\s?/, "").trim();
function readLib(name, file) {
  const src = fs.readFileSync(file, "utf8"), ls = src.split("\n"), items = [];
  const offs = []; { let o = 0; for (const l of ls) { offs.push(o); o += l.length + 1; } }
  let section = "";
  const intro = []; for (const l of ls) { if (!l.startsWith("#")) break; intro.push(clean(l)); }
  let cls = null;
  for (let i = 0; i < ls.length; i++) {
    const l = ls[i];
    if (isRule(l) && ls[i + 1]?.startsWith("#") && isRule(ls[i + 2] || "")) { section = clean(ls[i + 1]).replace(/^\d+\.\s*/, ""); i += 2; cls = null; continue; }
    const s = /^#\s*-{2,}\s*(.+?)\s*-{2,}\s*$/.exec(l);
    if (s) { section = s[1]; continue; }
    const doc = () => { const d = []; for (let j = i - 1; j >= 0 && ls[j].trim().startsWith("#") && !isRule(ls[j]) && !/^#\s*-{2,}/.test(ls[j]); j--) d.unshift(clean(ls[j].trim())); return d.join("\n"); };
    let m;
    if ((m = /^pub (?:async )?fn (\w+)/.exec(l))) {
      cls = null;
      const g = signature(src, offs[i]);
      items.push({ name: m[1], kind: "fn", section, params: split(g.params), returns: g.returns, doc: doc(), line: i + 1, source: body(src, offs[i], g.end) });
    } else if ((m = /^pub class (\w+)/.exec(l))) {
      cls = { name: m[1], kind: "class", section, params: [], methods: [], fields: [], doc: doc(), line: i + 1, source: body(src, offs[i], offs[i]) };
      items.push(cls);
    } else if ((m = /^pub let (\w+)(?::[^=]+)?\s*=\s*(.+?)(?:\s+#\s*(.*))?$/.exec(l))) {
      cls = null;
      items.push({ name: m[1], kind: "const", section, params: [], doc: m[3] || "", value: m[2].length < 40 ? m[2] : "", line: i + 1, source: l });
    } else if (cls && (m = /^ {2}fn (\w+)/.exec(l))) {
      const g = signature(src, offs[i]);
      cls.methods.push({ name: m[1], params: split(g.params), returns: g.returns, doc: doc() });
    } else if (cls && (m = /^ {2}(\w+)(?::\s*[\w?\[\]]+)?\s*=\s*[^#]*(?:#\s*(.*))?$/.exec(l))) cls.fields.push({ name: m[1], doc: m[2] || "" });
    else if (/^}/.test(l)) cls = null;
  }
  return { name, version: VERSION, intro: intro.join("\n"), items };
}
// velloscience since VelloScript 1.7.0, scipy before it; `use scipy` works in both
const NUMERIC = fs.existsSync(path.join(velo, "libs/science/velloscience.velo")) ? "velloscience" : "scipy";
const catalog = [NUMERIC, "physics", "chemistry", "biology", "medicine"].map((n) => readLib(n, path.join(velo, "libs/science", n + ".velo")));
catalog.push(readLib("lab", path.join(root, "src/velo/lab.velo")));
fs.writeFileSync(path.join(gen, "catalog.json"), JSON.stringify(catalog));

// ---------- standard modules ----------
createRuntime({ out() {}, err() {} });
const params = (fn) => { const s = Function.prototype.toString.call(fn); if (/\[native code\]/.test(s)) return Array.from({ length: fn.length }, (_, i) => "x" + (i ? i + 1 : "")); const m = /^(?:async\s*)?(?:function\s*\*?\s*[\w$]*\s*|[\w$]+\s*)?\(([^)]*)\)/.exec(s) || /^(?:async\s*)?([\w$]+)\s*=>/.exec(s); return m ? m[1].split(",").map((p) => p.trim()).filter(Boolean) : []; };
const HIDE = new Set(["ui", "g3d", "dom", "fs", "path", "os", "env", "http", "process", "term", "storage", "default"]);
const modules = {};
for (const [name, mod] of Object.entries(STD)) if (!HIDE.has(name) && /^[a-z]\w*$/.test(name)) modules[name] = Object.keys(mod).filter((k) => !k.startsWith("_")).sort().map((k) => (typeof mod[k] === "function" ? { name: k, params: params(mod[k]) } : { name: k }));
fs.writeFileSync(path.join(gen, "api.json"), JSON.stringify({ version: VERSION, keywords: [...KEYWORDS], types: TYPE_NAMES, modules, libs: Object.keys(use),
  builtins: BUILTINS.map((n) => (typeof b[n] === "function" ? { name: n, params: params(b[n]) } : { name: n })) }));

// ---------- the tests that come with the libraries, to run inside the Lab ----------
const checks = {};
for (const n of ["science", "physics", "chemistry", "biology", "medicine"]) checks[n] = fs.readFileSync(path.join(velo, `libs/science/${n}_test.velo`), "utf8");
fs.writeFileSync(path.join(gen, "checks.json"), JSON.stringify(checks));
console.log(`VelloScript ${VERSION}: ${catalog.map((c) => `${c.name} ${c.items.length}`).join(", ")}; ${Object.keys(use).length} libraries`);
