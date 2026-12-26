// Runs every example in docs/writing-experiments.md, so the guide cannot drift from the app.
// Each section of the guide reads as one notebook, so its blocks run as cells that share their names.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { start } from "./host.mjs";
import { parseNotebook } from "../src/engine/notebook.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const doc = fs.readFileSync(path.join(root, "docs/writing-experiments.md"), "utf8");
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { if (cond) pass++; else { fail++; console.log(`  FAIL ${name} ${extra}`); } };

// the sections, and the code blocks in each
const sections = [];
for (const line of doc.split("\n")) {
  const head = /^## (.+)$/.exec(line);
  if (head) { sections.push({ name: head[1], lines: [] }); continue; }
  if (sections.length) sections[sections.length - 1].lines.push(line);
}
const blocksOf = (section, lang) => {
  const out = [];
  let cur = null;
  for (const line of section.lines) {
    if (cur === null && line.trim() === "```" + lang) { cur = []; continue; }
    if (cur !== null && line.trim() === "```") { out.push(cur.join("\n")); cur = null; continue; }
    if (cur !== null) cur.push(line);
  }
  return out;
};

// the files the guide's examples read
const files = {
  "/plate.csv": "dose,effect\n0.1,12\n0.3,24\n1.0,48\n3.0,71\n10.0,91\n30.0,97\n",
  "/sequences.fasta": ">seq1 a short one\nATGGCCCTGTGGATGCGCCTCCTGCCCCTGCTGGCG\n>seq2 another\nTTTGTGAACCAACACCTGTGCGGCTCACACCTGGTG\n",
  // the guide's own `tools.velo` block, so the file the reader is told to make is the file that is tested
  "/tools.velo": (blocksOf(sections.find((s) => /Your own tools/.test(s.name)), "text")[0] || "") + "\n",
};
ok("the guide ships its tools.velo example", /pub fn half_life/.test(files["/tools.velo"]), "");

console.log("the examples in docs/writing-experiments.md");
let total = 0;
for (const section of sections) {
  const blocks = blocksOf(section, "velo");
  if (!blocks.length) continue;
  const h = start({ files, seed: 7 });
  let n = 0;
  for (const source of blocks) {
    const r = await h.cell(source, ++n, { id: `${section.name.slice(0, 12)}-${n}` });
    total++;
    ok(`${section.name} (block ${n})`, !r.error, r.error ? `${r.error.message}${r.error.line ? " at line " + r.error.line : ""}\n--- the block ---\n${source}\n---` : "");
    const empty = !r.error && !(r.out || []).length && !/^\s*(#|use |let |var |fn |class |enum |type )/.test(source.trim());
    ok(`${section.name} (block ${n}) shows something`, !empty, "");
  }
  h.stop();
}
ok("the guide has enough examples", total >= 18, String(total));

// the notebook file the guide describes must really parse
const format = blocksOf(sections.find((s) => /Keeping it/.test(s.name)), "text").pop() || "";
const nb = parseNotebook(format);
ok("the file format in the guide parses", nb.title === "Decay" && nb.seed === 7 && nb.cells.length === 2, JSON.stringify({ title: nb.title, seed: nb.seed, cells: nb.cells.length }));
ok("its text cell is text", nb.cells[0]?.type === "md" && /Markdown/.test(nb.cells[0].source), "");
ok("its code cell is code", nb.cells[1]?.type === "code" && /lab\.line/.test(nb.cells[1].source), "");

console.log("");
console.log(`guide: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
