import { start, ok, finish } from "./host.mjs";
import { parseNotebook, serializeNotebook } from "../src/engine/notebook.js";
import { analyse, dependents } from "../src/engine/graph.js";

const text = (r) => r.out.filter((o) => o.k === "text").map((o) => o.s).join("");
const last = (r) => r.out.filter((o) => o.result).pop();

// ---------- names that live between cells ----------
let h = start();
let r = await h.cell("let xs = [1.0, 2.0, 3.0]\nvar n = 1\nfn bump() { n += 1 }\nfn sq(x) = x * x", 1, { id: "a" });
ok(!r.error, "cell 1: " + JSON.stringify(r.error));
r = await h.cell("bump()\nbump()\nn", 2, { id: "b" });
ok(last(r)?.v === 3, "a var changed by a function of another cell is seen: " + JSON.stringify(last(r)));
r = await h.cell("n = n + 10\nbump()\n[n, sq(4)]", 3, { id: "c" });
ok(JSON.stringify(last(r)?.v) === "[14,16]", "assign to the var of another cell: " + JSON.stringify(r));
r = await h.cell("let q = sum(xs)\nfn n2(n) = n * 2\n{q: q, inner: n2(21)}", 4, { id: "d" });
ok(last(r)?.items?.[1][1].v === 42, "a parameter hides a name of another cell: " + JSON.stringify(last(r)));
r = await h.cell("print(\"{n} e {xs[0]:.2f}\")\nfor x in xs { print(x) }", 5, { id: "e" });
ok(text(r) === "14 e 1.00\n1\n2\n3\n", "interpolation: " + JSON.stringify(text(r)));
r = await h.cell("class P { x: float = 1.0\n fn twice() = self.x * 2 }\nenum C { A, B }\ntype Id = int | str", 6, { id: "f" });
ok(!r.error, "class, enum and type: " + JSON.stringify(r.error));
r = await h.cell("fn f(p: P, i: Id) = p.twice()\nlet p = P(4.0)\nprint(f(p, \"a\"), C.A == C.A, p is P)", 7, { id: "g" });
ok(text(r) === "8 true true\n", "types of another cell: " + JSON.stringify([r.error, text(r)]));
r = await h.cell("f(p, [1])", 8, { id: "g2" });
ok(/should be/.test(r.error?.message || ""), "a type of another cell is checked: " + JSON.stringify(r.error));
r = await h.cell("class Q extends P { y = 2 }\nQ(3.0).twice()", 9, { id: "g3" });
ok(last(r)?.v === 6, "extend a class of another cell: " + JSON.stringify([r.error, last(r)]));

r = await h.cell("var i = 100\nlet w = [7, 8]\nlet e = 5", 9, { id: "g4" });
r = await h.cell("var out = 0\nfor i in 0..3 { out += i }\nfor i, w in w { out += i * w }\nfor w in [1] { out += w }\ntry { throw Error(\"x\") } catch e { out += len(e.message) }\nlet sqs = [i for e, i in {a: 2}]\n[out, i, e, len(w)]", 9, { id: "g5" });
ok(JSON.stringify(last(r)?.v) === "[13,100,5,2]", "loop names hide names of other cells: " + JSON.stringify([r.error, last(r)]));

// ---------- errors ----------
r = await h.cell("let a1 = 1\nlet b1 = a1 +\n", 10, { id: "h" });
ok(r.error?.kind === "compile" && r.error.line >= 2, "compile error has a line: " + JSON.stringify(r.error));
r = await h.cell("let z = [1]\n\nprint(z[5])", 11, { id: "i" });
ok(r.error?.line === 3, "run error has a line: " + JSON.stringify(r.error));
r = await h.cell("let xs = 1", 12, { id: "j" });
ok(/already defined/.test(r.error?.message || ""), "a name has one cell: " + JSON.stringify(r.error));
r = await h.cell("let xs = [5.0]", 1, { id: "a" });
ok(!r.error, "the same cell can run again");
r = await h.cell("bump()", 13, { id: "k" });
ok(r.error, "a name that the new version of the cell lost is an error");
r = await h.cell("nothere + 1", 14, { id: "l" });
ok(/nothere/.test(r.error?.message || ""), "unknown name: " + JSON.stringify(r.error));
r = await h.cell("let ten = 0..10\nawait sleep(0.01)\nsum([x for x in ten])", 15, { id: "m" });
ok(last(r)?.v === 45, "await at the top of a cell: " + JSON.stringify([r.error, last(r)]));

// ---------- the science libraries ----------
r = await h.cell("use scipy as sp\nuse physics as ph\nuse medicine as med\nuse biology as bio\nuse chemistry as chem", 16, { id: "lib" });
ok(!r.error, "libraries: " + JSON.stringify(r.error));
r = await h.cell("let area = sp.quad(fn(x) = x * x, 0.0, 3.0)\narea.value", 17, { id: "lib2" });
ok(Math.abs(last(r)?.v - 9) < 1e-12, "quad: " + JSON.stringify([r.error, last(r)]));
r = await h.cell("chem.molar_mass(\"H2O\")", 18, { id: "lib3" });
ok(Math.abs(last(r)?.v - 18.015) < 0.001, "molar mass: " + JSON.stringify(last(r)));
r = await h.cell("med.kaplan_meier([6, 6, 7], [true, false, true])", 19, { id: "lib4" });
ok(last(r)?.k === "map" && last(r).name === "SurvivalCurve", "an object of a library: " + JSON.stringify(last(r))?.slice(0, 200));

// ---------- parallel, on real workers ----------
r = await h.cell("use parallel\nlet mags = await parallel.map(fn(T) = ph.ising_2d(8, T, 30).magnetization, [1.0, 2.0, 3.0, 4.0])\nlen(mags)", 20, { id: "par" });
ok(last(r)?.v === 4, "parallel.map with a library: " + JSON.stringify([r.error, last(r)]));
r = await h.cell("let same = [ph.ising_2d(8, T, 30).magnetization for T in [1.0, 2.0, 3.0, 4.0]]\nsame == mags", 21, { id: "par2" });
ok(last(r)?.s === "true", "parallel gives the numbers of one core: " + JSON.stringify([r.error, r.out]));
r = await h.cell("let k0 = 3\nlet bad = await parallel.map(fn(x) = x * area.value, [1, 2, 3])", 22, { id: "par3" });
ok(/area/.test(r.error?.message || ""), "a name from outside in parallel: " + JSON.stringify(r.error));
r = await h.cell("let grid = parallel.floats(8)\nawait parallel.ranges(0, 8, fn(a, b, g) { for i in a..b { g[i] = i * 1.5 }\n return nil }, grid)\nsum(list(grid))", 23, { id: "par4" });
ok(last(r)?.v === 42, "parallel.floats is written: " + JSON.stringify([r.error, last(r)]));

// ---------- lab: figures, tables, files, controls ----------
r = await h.cell("use \"./lab\"\nlab.line([1, 2, 3], [1, 4, 9], title: \"squares\")\nlab.table([{a: 1, b: \"x\"}])\nlet T = lab.slider(\"Temperature\", 1.0, 4.0, 2.0)\nT", 24, { id: "fig", controls: { Temperature: 3.5 } });
ok(r.out.some((o) => o.k === "figure" && o.spec.layers[0].y[2] === 9), "figure: " + JSON.stringify(r).slice(0, 300));
ok(r.out.some((o) => o.k === "table" && o.columns.join() === "a,b"), "table");
ok(last(r)?.v === 3.5, "the slider gives the saved value: " + JSON.stringify(last(r)));
r = await h.cell("lab.figure(\"f\").line([1, 2], [3, 4])", 25, { id: "fig2" });
ok(r.out.length === 1 && r.out[0].k === "figure", "a figure at the end of a cell is drawn: " + JSON.stringify(r.out).slice(0, 200));
h.post({ t: "files", files: { "/data.csv": "dose,resp\n1,9.5\n10,5\n", "/tools.velo": "pub let k = 7\npub var hits = 0\npub fn triple(x) { hits += 1\n return x * 3 }\n", "/seq.fasta": ">a\nACGT\n" } });
r = await h.cell("let rows = await lab.read_csv(\"data.csv\")\nlab.column(rows, \"dose\")", 26, { id: "file" });
ok(JSON.stringify(last(r)?.v) === "[1,10]", "read_csv: " + JSON.stringify([r.error, last(r)]));
r = await h.cell("await lab.read_text(\"nope.txt\")", 27, { id: "file2" });
ok(/nope\.txt/.test(r.error?.message || "") && /data\.csv/.test(r.error.message), "a missing file says which ones exist: " + JSON.stringify(r.error));
r = await h.cell("use \"./tools\"\ntools.triple(tools.k)\ntools.triple(1)\ntools.hits", 28, { id: "mod" });
ok(last(r)?.v === 2, "a .velo file of the workspace, with a live pub var: " + JSON.stringify([r.error, last(r)]));
r = await h.cell("await lab.save_csv(\"out.csv\", [{a: 1, b: \"x,y\"}])", 29, { id: "save" });
await new Promise((q) => setTimeout(q, 30));
ok(h.written["/out.csv"] === 'a,b\n1,"x,y"\n', "save_csv: " + JSON.stringify([r.error, h.written]));

// ---------- the same seed gives the same numbers, in any order ----------
r = await h.cell("use random\nlet draws = [random.gauss(0, 1), rand(), random.int(1, 1000)]\ndraws", 30, { id: "rnd" });
const first = JSON.stringify(last(r));
r = await h.cell("use random\nlet draws = [random.gauss(0, 1), rand(), random.int(1, 1000)]\ndraws", 30, { id: "rnd" });
ok(!r.error && JSON.stringify(last(r)) === first, "random numbers repeat: " + JSON.stringify([r.error, first]));
h.stop();

// ---------- the notebook file ----------
const src = `#%% notebook {"title":"T","seed":4}\n\n#%% md\n#[\n# Title\ntext #x\n]#\n\n#%% code {"hide":true}\nlet a = 1\n\n#%% code\na + 1\n`;
const nb = parseNotebook(src);
ok(nb.title === "T" && nb.seed === 4 && nb.cells.length === 3 && nb.cells[0].source === "# Title\ntext #x" && nb.cells[1].meta.hide, "parse: " + JSON.stringify(nb));
ok(serializeNotebook(parseNotebook(serializeNotebook(nb))) === serializeNotebook(nb), "round trip");
nb.cells[0].source = "a ]# b #[ c";
ok(parseNotebook(serializeNotebook(nb)).cells[0].source === "a ]# b #[ c", "comment marks inside a text cell");
ok(parseNotebook("print(1)\nprint(2)").cells.length === 1, "a plain program is one cell");

const cells = [["a", "let x = 1"], ["b", "let y = x + 1"], ["c", "let z = 5"], ["d", "y + z"], ["e", "let x = 2"], ["f", "let w ="], ["g", "late"], ["i", "let late = 1"]].map(([id, source]) => ({ id, type: "code", source }));
const g = analyse(cells);
ok(dependents(cells, g, "a").join() === "b,d", "dependents: " + dependents(cells, g, "a"));
ok(g.info.get("e").dup.length === 1 && g.info.get("f").error && g.info.get("g").late.length === 1, "repeated names, errors and names that come later");
finish("engine");
