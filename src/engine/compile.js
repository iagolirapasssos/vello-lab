// Compiles the cells of a notebook with the real VelloScript compiler.
//
// A notebook is one VelloScript program cut into cells. Each cell is compiled on its own, and the names that
// other cells define are reached through `__v.nb`, a table of live names: a `var` that a function of cell 1
// changes is seen changed in cell 2. The compiler itself is not modified, only extended here.
import { parse, typecheck, VeloError } from "../../vendor/velo-lang/src/compiler/index.js";
import { CodeGen } from "../../vendor/velo-lang/src/compiler/codegen.js";
import { VELO_LIBS } from "../../vendor/velo-lang/src/compiler/names.js";

export { VeloError };
export { setLang, formatError, VERSION } from "../../vendor/velo-lang/src/compiler/index.js";

class CellGen extends CodeGen {
  constructor(opts) { super(opts); this.nbUsed = new Set(); this.asked = new Set(); this.inType = false; }
  // The generator writes a name in two situations: where it reads or changes it (always right after resolve, or
  // inside a type) and where it declares it (a loop variable, a parameter). Only the first can mean another cell.
  id(name) {
    if (this.inType || this.asked.has(name)) {
      this.asked.delete(name);
      const v = this.ctx.scope.lookup(name);
      if (v && v.nb) { this.nbUsed.add(name); return `__v.nb.${super.id(name)}`; }
    }
    return super.id(name);
  }
  resolve(name, node) {
    const v = super.resolve(name, node);
    if (v && v.nb) { this.nbUsed.add(name); this.asked.add(name); }
    return v;
  }
  typeSpec(ann) {
    const was = this.inType;
    this.inType = true;
    try { return super.typeSpec(ann); } finally { this.inType = was; }
  }
  stmt(s) { this.asked.clear(); return super.stmt(s); }
}

/** The names a cell defines at its top level: [{name, kind, line, params}] */
export function topNames(ast) {
  const g = new CodeGen({}), out = [];
  for (const s of ast.body) {
    if (["FnDecl", "ClassDecl", "EnumDecl", "TypeDecl"].includes(s.type)) out.push({ name: s.name, kind: { FnDecl: "fn", ClassDecl: "class", EnumDecl: "enum", TypeDecl: "type" }[s.type], line: s.line, params: s.params, node: s });
    else if (s.type === "VarDecl") for (const name of g.patternNames(s.target)) out.push({ name, kind: s.kind, line: s.line });
    else if (s.type === "Use") for (const name of g.useNames(s)) out.push({ name, kind: "use", line: s.line, source: s.source, lang: s.lang });
  }
  return out;
}

export { parse };

/**
 * Compile one cell.
 * known: Map name -> {kind, params?, node?} of the names other cells define
 * returns {code, map, defs, uses, warnings}. The code is the body of an async function that returns the value of
 * the last expression (or undefined), and that registers its names in __v.nb.
 */
export function compileCell(src, { file = "cell", known = new Map(), check = true } = {}) {
  const ast = parse(src, file);
  const defs = topNames(ast);
  const own = new Set(defs.map((d) => d.name));
  // types are written again in the cells that use them: they leave nothing behind when the program runs
  const types = [...known].filter(([n, i]) => i.kind === "type" && i.node && !own.has(n));
  const mentions = new Set(src.match(/[A-Za-z_][A-Za-z0-9_]*/g) || []);
  const usedTypes = types.filter(([n]) => mentions.has(n));
  const predeclared = Object.create(null);
  for (const [n, i] of known) if (!own.has(n) && i.kind !== "type") {
    predeclared[n] = { kind: i.kind === "var" ? "var" : i.kind === "fn" ? "fn" : i.kind === "enum" ? "enum" : "let", nb: true, ...(i.params ? { params: i.params } : {}) };
  }
  const program = usedTypes.length ? { ...ast, body: [...usedTypes.map(([, i]) => i.node), ...ast.body] } : ast;
  const gen = new CellGen({ file, target: "web", repl: true, predeclared, checks: true });
  const res = gen.compile(program);
  const kinds = new Map(defs.map((d) => [d.name, d.kind]));
  // the REPL code generator publishes names on globalThis: publish them in the notebook's table instead
  let code = res.code.replace(/globalThis\["([^"\\]+)"\] = ([^;\s]+);/g, (_, name, js) =>
    kinds.get(name) === "var" ? `__v.nbVar("${name}", () => ${js}, (__x) => { ${js} = __x; });` : `__v.nbLet("${name}", ${js});`);
  let map = res.map;
  if (gen.typeRefLines.length) { // const __ty0 = __v.typeRef(...) lines go to the top, as in a normal program
    const lines = code.split("\n");
    lines.splice(1, 0, ...gen.typeRefLines);
    code = lines.join("\n");
    map = [map[0] || 1, ...gen.typeRefLines.map(() => map[0] || 1), ...map.slice(1)];
  }
  const uses = [...gen.nbUsed, ...usedTypes.map(([n]) => n)];
  let warnings = [];
  if (check) {
    try { warnings = typecheck(ast, { file, modules: undefined }).filter((w) => !mentionsKnown(w, known)); }
    catch { warnings = []; }
  }
  return { code, map, defs, uses, warnings, ast };
}
// the type checker reads one cell alone, so a warning about a name of another cell is not reliable
function mentionsKnown(w, known) {
  for (const m of String(w.message).matchAll(/'([A-Za-z_]\w*)'/g)) if (known.has(m[1])) return true;
  return false;
}

/** Compile a .velo file of the workspace that a cell brings in with `use "./tools"`. */
export function compileFile(src, file) {
  const ast = parse(src, file);
  const gen = new CodeGen({ file, target: "web", checks: true });
  const res = gen.compile(ast);
  const vars = new Set();
  for (const s of ast.body) if (s.type === "VarDecl" && s.kind === "var") for (const n of gen.patternNames(s.target)) vars.add(n);
  // local files are found from the folder of the file that names them
  const code = res.code.replace(/__v\.importVelo\((".*?"), null\)/g, (_, s) => `__v.importVelo(${s}, ${JSON.stringify(file)})`)
    .replace(/(__v\.useMod\(".*?", ".*?"), null\)/g, (_, a) => `${a}, ${JSON.stringify(file)})`);
  const ret = res.exports.map((n) => (vars.has(n) ? `get ${n}() { return ${n}; }` : `${JSON.stringify(n)}: ${new CodeGen({}).id(n)}`)).join(", ");
  return { code: code + `\nreturn { ${ret} };\n`, map: res.map, exports: res.exports };
}

/** JavaScript line of an error's stack -> VelloScript line, for code made with new AsyncFunction (2 lines in front). */
export function lineOf(error, map, tag) {
  const stack = String((error && error.stack) || "");
  const m = new RegExp(tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ":(\\d+)").exec(stack);
  return m ? map[+m[1] - 3] || null : null;
}

export const LIB_NAMES = Object.keys(VELO_LIBS);
