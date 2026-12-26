# Writing your own experiment

The guided analyses are a starting point, not the ceiling. A notebook in the Lab is a VelloScript program,
so anything the language and its libraries can do, you can do in a cell. This page is the whole of it: the
cell model, the parts of VelloScript an experiment needs, how to bring your own data in, how to use every
core of your computer, and how to check that your numbers are right.

Every block of code here is run by `npm test`, so what you read is what runs.

## 1. The shape of a notebook

A notebook is one program cut into cells. Each cell is compiled on its own, but the names live in the
notebook: what one cell defines, the next can use.

```velo
let temperature = 36.6
fn fahrenheit(c: float) = c * 9.0 / 5.0 + 32.0
```

```velo
fahrenheit(temperature)
```

The last expression of a cell, written on a line of its own with nothing assigned to it, is the cell's
result and is shown under it. `print` shows anything, anywhere.

- **Ctrl+Enter** runs the cell *and every cell that uses its names*, so a number you change flows forward.
- **Ctrl+Shift+Enter**, or the button at the top, runs the whole notebook from the first cell.
- A cell that is behind what it depends on is marked *changed since it ran*, so you know to run it again.
- The editor underlines a mistake while you type, including a type that does not fit, a name defined twice
  and a name that only a later cell defines.

A `var` is shared, not copied: a function in cell 1 that changes a `var` changes it for cell 2 as well.

```velo
var steps = 0
fn tick() { steps += 1 }
tick()
tick()
steps
```

## 2. Enough VelloScript for an experiment

```velo
let n = 12                          # a name that cannot change
var total = 0.0                     # one that can
let xs = [1.0, 2.0, 3.0]            # a list
let point = {x: 1.0, y: 2.0}        # a map
for x in xs { total += x }          # a loop
let doubled = xs.map(v => v * 2.0)  # a lambda
let big = [v for v in xs if v > 1.5]  # a comprehension
fn mean(values) = sum(values) / float(len(values))   # a one-line function
fn described(values) {              # and a longer one
  let m = mean(values)
  return {mean: m, n: len(values)}
}
print("mean {mean(xs):.3f} of {n} points, total {total}")
described(xs)
```

Types are optional and checked when you write them: `fn decay(t: float, k: float) -> float`. A class holds
values and methods, an `enum` names a set of cases, and `type` gives a name to a kind of value.

```velo
class Sample {
  name: str = ""
  values = []
  fn mean() = sum(self.values) / float(len(self.values))
}
enum Arm { Treated, Control }
type Id = int | str

let s = Sample("plate 1", [2.0, 4.0, 6.0])
print("{s.name}: {s.mean()}")
print(Arm.Treated == Arm.Treated)
```

Numbers are strict on purpose: `"5" - 2` and `nil + 1` are errors, not surprises. Integer arithmetic above
2^53 raises rather than rounding; `bigint(x)` takes it from there.

## 3. The libraries

Five science libraries come with VelloScript. `use` them, with a short alias if you like:

```velo
use scipy as sp          # statistics, fitting, integration, signals, linear algebra
use physics as ph        # mechanics, waves, thermodynamics, quantum, orbits, constants
use chemistry as chem    # reactions, equilibria, kinetics, thermochemistry
use biology as bio       # sequences, translation, alignment, trees, population genetics
use medicine as med      # survival, trials, diagnostics, pharmacokinetics, epidemiology

print("escape velocity {ph.escape_velocity(5.9722e24, 6378137.0) / 1000.0:.3f} km/s")
print("the 97.5th percentile of a normal is {sp.norm().ppf(0.975):.4f}")
```

The **Reference** panel on the left lists every function of all five, with its signature, its comment and
its VelloScript source, and the editor completes them as you type: write `med.` and the list appears.
"Add to the notebook" drops a call into a new cell with its arguments spelled out.

The standard library is there too, and plain statistics live in `stats`:

```velo
use stats

let values = [2.1, 2.4, 2.2, 2.9, 2.3]
print("mean {stats.mean(values):.3f}, median {stats.median(values)}, sd {stats.stdev(values):.3f}")
```

`math`, `csv`, `json`, `regex`, `date` and `parallel` are there in the same way.

## 4. Showing what you found

`use "./lab"` brings in the Lab's own library: figures, tables, files and controls. The same program run
in a terminal with `velo run` prints them as text instead of drawing them.

```velo
use "./lab"

lab.show({method: "spectrophotometry", replicates: 3}, "What this run was")
lab.table([
  {sample: "A", absorbance: 0.412, concentration: 1.83},
  {sample: "B", absorbance: 0.688, concentration: 3.06},
], nil, "Standard curve", 3)
lab.describe([2.1, 2.4, 2.2, 2.9, 2.3])
```

A figure is built in layers and ends with `.show()`:

```velo
use math

let t = lab.linspace(0.0, 10.0, 200)
let fig = lab.figure("Decay of two isotopes", "Time (h)", "Activity (Bq)")
fig.line(t, t.map(v => 1000.0 * math.exp(-0.30 * v)), "fast")
fig.line(t, t.map(v => 1000.0 * math.exp(-0.08 * v)), "slow")
fig.points([1.0, 3.0, 5.0], [735.0, 405.0, 225.0], "measured", [20.0, 20.0, 20.0])
fig.band(t, t.map(v => 950.0 * math.exp(-0.30 * v)), t.map(v => 1050.0 * math.exp(-0.30 * v)), "95%")
fig.hline(500.0, "half")
fig.vline(2.31, "t½")
fig.show()
```

The layers are `line`, `steps`, `points` (with error bars and names), `band`, `bars`, `hline` and `vline`.
`lab.figure` takes `logx`, `logy`, `xrange` and `yrange`. For one curve there are shortcuts: `lab.line`,
`lab.scatter`, `lab.bars`, `lab.histogram`, `lab.heatmap`.

Some figures know a field's conventions and take the result of a library function directly:
`lab.survival`, `lab.roc`, `lab.forest`, `lab.dose_curve`, `lab.agreement`, `lab.volcano`, `lab.tree`,
`lab.network` and `lab.alignment`.

```velo
use medicine as med

let a = med.kaplan_meier([6.0, 7.0, 10.0, 13.0, 16.0, 22.0, 23.0], [1, 1, 1, 1, 1, 1, 1])
let b = med.kaplan_meier([1.0, 2.0, 3.0, 4.0, 5.0, 8.0, 11.0], [1, 1, 1, 1, 1, 1, 1])
lab.survival({treated: a, control: b}, "A small trial", "Weeks", "In remission")
```

Each figure and table has its own button to save it: a figure as SVG with the colours it has on screen, a
table as CSV.

## 5. Your own data

Drop a `.csv`, `.tsv`, `.fasta` or `.txt` file onto the **Files** panel, or pick it there. Nothing is
uploaded: the file is read in your browser and kept with the notebook.

```velo
use "./lab"

let rows = await lab.read_csv("plate.csv")
let dose = lab.column(rows, "dose")
let effect = lab.column(rows, "effect")
lab.summary(rows, "What the file holds")
lab.scatter(dose, effect, "Dose and effect", "Dose (mg/L)", "Effect (%)")
```

`read_csv` finds out whether the columns are split by comma, semicolon or tab, turns numbers into numbers
and leaves an empty cell as `nil`. For a decimal comma, `lab.read_csv("plate.csv", true)`. Text you already
have in the program goes through `lab.parse_table` instead, which is how the guided analyses carry their
published data.

```velo
let typed = lab.parse_table("dose,effect\n0.1,12\n1.0,48\n10.0,91")
lab.table(typed, nil, "Typed in, not read")
```

Sequences come back as a list of `{name, sequence}`:

```velo
use biology as bio

let seqs = await lab.read_fasta("sequences.fasta")
lab.table(seqs.map(fn(s) = {name: s["name"], bases: len(s["sequence"]), gc: bio.gc_content(s["sequence"])}), nil, "The file", 1)
```

`lab.save_csv(rows, "results.csv")` and `lab.save_text(text, "notes.txt")` write a file back into the
Files panel, so one cell can leave its results for the next notebook.

## 6. Knobs to turn

A control draws itself under the cell and gives back its current value. Moving it runs that cell and the
cells that use it, which is the fastest way to see what a parameter does.

```velo
use "./lab"
use math

let k = lab.slider("decay (1/h)", 0.01, 1.0, 0.3, 0.01)
let scale = lab.choice("axis", ["linear", "log"])
let marks = lab.toggle("show the points", true)

let t = lab.linspace(0.1, 10.0, 200)
let fig = lab.figure("Decay at k = {k}", "Time (h)", "Activity", logy: scale == "log")
fig.line(t, t.map(v => 1000.0 * math.exp(-k * v)), "model")
if marks { fig.points([1.0, 3.0, 5.0], [735.0, 405.0, 225.0], "measured") }
fig.show()
```

Random numbers are repeatable: the **seed** at the bottom of the window, with the cell's position, decides
them, so the same notebook gives the same figure tomorrow. Change the seed to see how much of a result was
luck.

```velo
let draws = [rand() for i in 0..2000]
lab.histogram(draws, 20, "2000 draws with this notebook's seed", "value")
lab.describe(draws)
```

## 7. Every core of your computer

`parallel.map` runs a function over a list across web workers, one per core. Use it when each item is slow
and independent: a temperature, a starting condition, a bootstrap sample.

```velo
use parallel
use math
use "./lab"

fn estimate(seed: int) {
  var inside = 0
  var state = seed * 7919 + 13
  for i in 0..20000 {
    state = (state * 1103515245 + 12345) % 2147483648
    let x = float(state) / 2147483648.0
    state = (state * 1103515245 + 12345) % 2147483648
    let y = float(state) / 2147483648.0
    if x * x + y * y <= 1.0 { inside += 1 }
  }
  return 4.0 * float(inside) / 20000.0
}

let runs = parallel.map([1, 2, 3, 4, 5, 6, 7, 8], estimate)
lab.table([{runs: len(runs), mean: sum(runs) / float(len(runs)), pi: math.PI}], nil, "Monte Carlo", 5)
```

Three things to know. The function must be a named function, not a closure over your data: what crosses
into a worker is the arguments and the libraries, not the notebook's values. If you need a table in there,
pass it as an argument. And `lab.progress(done, total)` draws the bar under the cell while a long loop runs.

A value you want every worker to write into, such as a big array of floats, goes through
`parallel.floats`, which is shared memory rather than a copy.

## 8. Your own tools

An experiment you repeat belongs in a file, not in a cell you copy. Make a `.velo` file in the Files panel,
mark what you want to export with `pub`, and `use` it from the notebook by name.

`tools.velo`:

```text
pub fn half_life(k: float) -> float = 0.6931471805599453 / k
pub var runs = 0
pub class Plate {
  rows = []
  fn mean(column: str) = sum(self.rows.map(r => r[column])) / float(len(self.rows))
}
```

In a cell:

```velo
use "./tools" as tools

print("{tools.half_life(0.30):.3f} h")
let plate = tools.Plate([{a: 1.0}, {a: 3.0}])
plate.mean("a")
```

The names are checked across the file boundary, so a wrong argument is a problem the editor shows you
rather than a number you trust by mistake. A `pub var` is live: change it in the file and the notebook sees
the new value.

## 9. Checking yourself

A result you cannot check is a result you cannot publish. Three habits do most of the work.

**Hold a number against one that was published.** Run your method on a data set whose answer is in a paper
or certified by a standards body, and compare. The Lab does this to itself: `tests/published.mjs` holds
twenty-two of the libraries' results against Freireich 1963, `coxph`, `metafor`, Hanley & McNeil 1982,
Bland & Altman 1986, the NIST Statistical Reference Datasets, NASA and Onsager.

```velo
use scipy as sp
use math
use "./lab"

# NIST StRD Misra1a: the certified values are 238.94212918 and 5.5015643181e-4
let x = [77.6, 114.9, 141.1, 190.8, 239.9, 289.0, 332.8, 378.4, 434.8, 477.3, 536.8, 593.1, 689.1, 760.0]
let y = [10.07, 14.73, 17.94, 23.93, 29.61, 35.18, 40.02, 44.82, 50.76, 55.05, 61.01, 66.4, 75.47, 81.78]
fn misra(t: float, b1: float, b2: float) = b1 * (1.0 - math.exp(-b2 * t))
let fit = sp.curve_fit(misra, x, y, [500.0, 0.0001])
lab.table([
  {name: "b1", found: fit.params[0], certified: 238.94212918},
  {name: "b2", found: fit.params[1], certified: 5.5015643181e-4},
], nil, "Against the certified values", 10)
```

**Say out loud what must be true.** A check that stops the cell is worth more than one you read past.

```velo
fn need(ok: bool, what: str) { if not ok { throw Error(what) } }
let concentrations = [0.5, 1.0, 2.0, 4.0]
need(concentrations.every(v => v > 0.0), "a concentration cannot be zero or negative")
need(len(concentrations) >= 3, "a standard curve needs at least three points")
"checked"
```

**Run the libraries' own checks.** The **Checks** panel runs, in your browser, the comparisons that ship
with VelloScript: `scipy` against SciPy, `biology` against Biopython, `medicine` against lifelines,
`chemistry` against chempy. If a result of yours looks wrong, that panel says whether the library or your
cell is the one to doubt.

And keep the **Sources** panel in view: it lists the papers behind the methods your notebook called, and
copies them as BibTeX.

## 10. Keeping it, sharing it, running it elsewhere

Your notebook is saved in this browser as you type. Beyond that:

- **Export > the notebook** writes a `.velo` file: the same program, cells marked with `#%%` lines, text
  cells as block comments. Open it here again, or run it in a terminal with `velo run study.velo`, where
  the figures and tables come out as text.
- **Export > the page** writes one HTML file with the code, the figures and the tables as they stand, to
  keep beside the paper or to send to someone who does not use the Lab.
- A figure saves on its own as SVG, a table as CSV.
- `dist/VelloScript-Lab.html` is the whole Lab in one file: put it on a stick, open it with a double click,
  and it works with no network at all.

The file format is plain, so a notebook can be written or generated outside the Lab:

```text
#%% notebook {"title":"Decay","seed":7}

#%% md
#[
# What this is
A sentence or two in **Markdown**.
]#

#%% code
use "./lab"
lab.line([0.0, 1.0, 2.0], [1.0, 0.5, 0.25], "Decay")
```

## 11. One experiment, from nothing

A question: *does this batch of tablets dissolve as fast as the specification says?* The specification says
80 % dissolved by 30 minutes, and dissolution is usually first order.

```velo
use scipy as sp
use stats
use math
use "./lab"

# 1. The measurements: minutes, and the percentage dissolved, three tablets at each time.
let rows = lab.parse_table(join([
  "minutes,a,b,c", "5,21,19,24", "10,38,35,41", "15,52,49,56",
  "20,63,61,67", "30,78,75,81", "45,89,87,91", "60,94,93,96",
], "\n"))
let minutes = lab.column(rows, "minutes")
let mean = rows.map(fn(r) = (float(r["a"]) + float(r["b"]) + float(r["c"])) / 3.0)
let spread = rows.map(fn(r) = stats.stdev([float(r["a"]), float(r["b"]), float(r["c"])]))
lab.table(lab.from_columns({minutes: minutes, mean_percent: mean, sd: spread}), nil, "Dissolution", 2)
```

```velo
# 2. The model: first order, with the rate as the thing to find.
fn dissolved(t: float, k: float, ceiling: float) = ceiling * (1.0 - math.exp(-k * t))
let fit = sp.curve_fit(dissolved, minutes, mean, [0.05, 100.0])
let k = fit.params[0]
let ceiling = fit.params[1]
let at30 = dissolved(30.0, k, ceiling)
lab.table([
  {name: "rate k (1/min)", value: k},
  {name: "plateau (%)", value: ceiling},
  {name: "half of the plateau (min)", value: 0.6931471805599453 / k},
  {name: "dissolved by 30 min (%)", value: at30},
  {name: "the specification (%)", value: 80.0},
], nil, "What the fit says", 3)
```

```velo
# 3. The figure, with the measurements, the fit and the specification on it.
let fine = lab.linspace(0.0, 65.0, 200)
let fig = lab.figure("Dissolution of batch 24-B", "Minutes", "Dissolved (%)")
fig.line(fine, fine.map(v => dissolved(v, k, ceiling)), "first order")
fig.points(minutes, mean, "measured", spread)
fig.hline(80.0, "specification")
fig.vline(30.0, "30 min")
fig.show()
```

```velo
# 4. The answer, and how sure it is: the interval of the fit at 30 minutes.
let residuals = minutes.map(fn(t) = mean[minutes.index_of(t)] - dissolved(t, k, ceiling))
let rms = sqrt(sum(residuals.map(r => r * r)) / float(len(residuals) - 2))
let verdict = at30 - 1.96 * rms > 80.0 ? "passes" : at30 + 1.96 * rms < 80.0 ? "fails" : "too close to call"
print("At 30 minutes the fit gives {at30:.1f} % plus or minus {1.96 * rms:.1f}, so the batch {verdict}.")
{dissolved_at_30: at30, uncertainty: 1.96 * rms, verdict: verdict}
```

Four cells: the data, the model, the picture, the decision. Any experiment you run here has the same shape.

## 12. When a cell will not run

| What you see | What it means |
| --- | --- |
| `Expected end of line but found ':'` after `=>` | A `{` straight after `=>` opens a block, not a map. Write `fn(n) = {name: n}` instead of `n => {name: n}`. |
| `'x' is not known inside parallel` | The function you sent to `parallel.map` reaches for a notebook value. Pass it as an argument instead. |
| `'x' is already defined in another cell` | Two cells define the same name. Rename one, or make the second one assign rather than declare. |
| `'x' should be float but got nil` | A column has an empty cell. `lab.column(rows, "x", true)` skips the empty ones. |
| `'x' is defined in a later cell` | Cells are read in order. Move the definition above its use. |
| A figure shows as a map | The figure was returned but never drawn. End the chain with `.show()`. |
| The number changes every run | Something used `random()` without the seed, or a loop reads a `var` another cell is changing. |

The red line under a cell names the line and the column, and clicking it puts the cursor there.

## Where to look next

- **Reference** has every function of the five libraries, with its source.
- **Analyses** writes a worked example of forty methods, with published data in place: open one, then read
  what it wrote. That is the fastest way to learn how a field's functions fit together.
- `src/velo/lab.velo` in this repository is the whole Lab library, written in VelloScript, and it is a
  reasonable model for a library of your own.
- The language itself: [VelloScript](https://github.com/iagolirapasssos/velo-lang), its cheatsheet and its
  documentation.
