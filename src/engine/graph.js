// Reads all the cells of a notebook: which names each one defines and uses, and which problems it has.
import { compileCell, parse, topNames, VeloError } from "./compile.js";

/** cells: [{id, type, source}] -> Map id -> {defs, uses, error, warnings, dup} */
export function analyse(cells) {
  const code = cells.filter((c) => c.type === "code");
  const asts = new Map(), owner = new Map(), info = new Map();
  for (const [i, c] of code.entries()) {
    const it = { n: i + 1, defs: [], uses: [], error: null, warnings: [], dup: [] };
    info.set(c.id, it);
    try {
      it.defs = topNames(parse(c.source, `cell ${i + 1}`));
      asts.set(c.id, true);
      for (const d of it.defs) {
        if (owner.has(d.name)) it.dup.push({ name: d.name, line: d.line, cell: owner.get(d.name).n });
        else owner.set(d.name, { id: c.id, n: i + 1, def: d });
      }
    } catch (e) { it.error = e instanceof VeloError ? e : new VeloError(String(e.message || e), 1, 1, ""); }
  }
  for (const [i, c] of code.entries()) {
    const it = info.get(c.id);
    if (!asts.has(c.id)) continue;
    const known = new Map();
    for (const [name, o] of owner) if (o.id !== c.id) known.set(name, o.def);
    try {
      const r = compileCell(c.source, { file: `cell ${i + 1}`, known });
      it.uses = r.uses;
      it.warnings = r.warnings;
    } catch (e) { it.error = e instanceof VeloError ? e : new VeloError(String(e.message || e), 1, 1, ""); continue; }
    // a cell runs after the cells whose names it uses: a name that comes later is a problem when all cells run in order
    it.late = it.uses.filter((u) => owner.get(u).n > it.n).map((name) => ({ name, cell: owner.get(name).n }));
  }
  return { info, owner };
}

/** The cells that depend on `id`, directly or not (ids, in the order of the notebook). */
export function dependents(cells, { info, owner }, id) {
  const out = new Set(), todo = [id];
  while (todo.length) {
    const from = todo.pop();
    for (const c of cells) {
      const it = info.get(c.id);
      if (!it || out.has(c.id) || c.id === id) continue;
      if (it.uses.some((u) => owner.get(u) && owner.get(u).id === from)) { out.add(c.id); todo.push(c.id); }
    }
  }
  return cells.filter((c) => out.has(c.id)).map((c) => c.id);
}
