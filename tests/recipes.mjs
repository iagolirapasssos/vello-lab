// Writes and runs every guided analysis with its example inputs, twice in the same notebook (names must not clash).
import { start, ok, finish } from "./host.mjs";
import { RECIPES, writeRecipe } from "../src/data/recipes.js";
import { topNames, parse } from "../src/engine/compile.js";
const only = process.argv[2];
const h = start();
const taken = new Map(); let n = 1;
const run = async (src, id) => { const r = await h.cell(src, n++, { id }); if (!r.error) for (const d of topNames(parse(src, "x"))) taken.set(d.name, d); return r; };
for (const pass of [1, 2]) for (const rec of RECIPES) {
  if (only && rec.id !== only) continue;
  let w; try { w = writeRecipe(rec, null, taken); } catch (e) { ok(false, `${rec.id}: ${e.message}`); continue; }
  if (w.uses.length) { const u = await run(w.uses.join("\n"), `use-${rec.id}-${pass}`); ok(!u.error, `${rec.id} use: ${JSON.stringify(u.error)}`); }
  const t = Date.now(), r = await run(w.code, `${rec.id}-${pass}`);
  ok(!r.error, `${rec.id} (${pass}): ${JSON.stringify(r.error)}\n${r.error ? w.code.split("\n").map((l, i) => `${i + 1}  ${l}`).join("\n") : ""}`);
  if (!r.error) ok(r.out.some((o) => o.k === "figure" || o.k === "table" || o.result || o.k === "text"), `${rec.id}: no output`);
  for (const o of r.out) if (o.k === "figure") for (const l of o.spec.layers) for (const k of ["x", "y", "at"]) { const a = Array.isArray(l[k]) ? l[k] : l[k] !== undefined ? [l[k]] : []; if (["line", "points", "band", "hline", "vline", "bars"].includes(l.type) && a.length && a.every((x) => x === null)) ok(false, `${rec.id}: empty ${l.type}.${k}`); }
  const nil = (o) => o.k === "map" ? o.items.filter(([, x]) => x.k === "nil" || (x.k === "num" && x.v === null)).map(([k]) => k) : o.k === "table" ? o.columns.filter((_, i) => o.rows.every((r) => r[i] === null)) : [];
  for (const o of r.out) if (o.k === "map" || o.k === "table") { const bad = nil(o); ok(!bad.length, `${rec.id}: no value for ${bad}`); }
  if (only) { console.log(w.uses.join("\n") + "\n" + w.code + "\n"); for (const o of r.out) console.log(o.k === "figure" ? `[figure ${o.spec.kind} ${o.spec.layers.map((l) => l.type)}]` : JSON.stringify(o).slice(0, 1500)); }
  if (Date.now() - t > 4000) console.log(`  slow: ${rec.id} ${Date.now() - t} ms`);
}
h.stop();
finish("recipes");
