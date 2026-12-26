// What the numbers must be. Each check runs VelloScript through the Lab's own engine and holds the
// result against a value published in a paper or certified by a standards body, with the source named.
// This is the test that matters most: the medicine tools are for research, so a wrong number is a wrong paper.
import { start } from "./host.mjs";

let pass = 0, fail = 0;
const lines = [];
const show = (x) => (typeof x === "number" ? x.toPrecision(10) : String(x));
function near(name, got, want, tol, source) {
  const good = Number.isFinite(got) && Math.abs(got - want) <= tol;
  if (good) pass++; else fail++;
  lines.push(`${good ? "  ok  " : "  FAIL"} ${name.padEnd(42)} ${show(got).padStart(14)}  ${good ? "=" : "!="} ${show(want)}  (${source})`);
}
const h = start({ seed: 1 });
const nums = (r) => (r.out || []).filter((o) => o.k === "text").map((o) => o.s).join("").trim().split(/\s+/).map(Number);
async function run(source, id) {
  const r = await h.program(source, `/${id}.velo`);
  if (r.error) { fail++; lines.push(`  FAIL ${id}: ${r.error.message}`); return []; }
  return nums(r);
}

// ---------- survival: Freireich et al. 1963, the 6-mercaptopurine trial ----------
// Medians 23 and 8 weeks, log-rank chi-square 16.79 (the worked example in every survival course).
{
  const drug = "[6.0, 6.0, 6.0, 7.0, 10.0, 13.0, 16.0, 22.0, 23.0, 6.0, 9.0, 10.0, 11.0, 17.0, 19.0, 20.0, 25.0, 32.0, 32.0, 34.0, 35.0]";
  const dev = "[1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]";
  const pl = "[1.0, 1.0, 2.0, 2.0, 3.0, 4.0, 4.0, 5.0, 5.0, 8.0, 8.0, 8.0, 8.0, 11.0, 11.0, 12.0, 12.0, 15.0, 17.0, 22.0, 23.0]";
  const pev = "[1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]";
  const got = await run(`use medicine as med
use math
let a = med.kaplan_meier(${drug}, ${dev})
let b = med.kaplan_meier(${pl}, ${pev})
let lr = med.logrank_test(${drug}, ${dev}, ${pl}, ${pev})
let arm = [[0.0] for t in ${drug}] + [[1.0] for t in ${pl}]
let cox = med.cox_ph(${drug} + ${pl}, ${dev} + ${pev}, arm)
print("{a.median()} {b.median()} {lr.statistic:.6f} {cox.coefficients[0]:.6f} {cox.errors[0]:.6f} {math.exp(cox.coefficients[0]):.5f}")`, "survival");
  const src = "Freireich 1963";
  near("Kaplan-Meier median, 6-MP (weeks)", got[0], 23, 1e-9, src);
  near("Kaplan-Meier median, placebo (weeks)", got[1], 8, 1e-9, src);
  near("log-rank chi-square", got[2], 16.7929, 5e-4, src);
  near("Cox coefficient (Efron)", got[3], 1.572125, 5e-6, "R coxph on the same data");
  near("Cox standard error", got[4], 0.412397, 5e-6, "R coxph");
  near("Cox hazard ratio", got[5], 4.81687, 5e-5, "R coxph");
}

// ---------- meta-analysis: the 13 BCG vaccine trials ----------
// DerSimonian-Laird on the log risk ratios, as metafor's rma(method="DL") reports them.
{
  const got = await run(`use medicine as med
use math
# the 13 BCG trials as metafor's dat.bcg has them: treated with and without the event, then control
let trials = [[4, 119, 11, 128], [6, 300, 29, 274], [3, 228, 11, 209], [62, 13536, 248, 12619], [33, 5036, 47, 5761],
  [180, 1361, 372, 1079], [8, 2537, 10, 619], [505, 87886, 499, 87892], [29, 7470, 45, 7232], [17, 1699, 65, 1600],
  [186, 50448, 141, 27197], [5, 2493, 3, 2338], [27, 16886, 29, 17825]]
let effects = trials.map(fn(t) = math.log((float(t[0]) / float(t[0] + t[1])) / (float(t[2]) / float(t[2] + t[3]))))
let errors = trials.map(fn(t) = sqrt(1.0 / t[0] - 1.0 / (t[0] + t[1]) + 1.0 / t[2] - 1.0 / (t[2] + t[3])))
let m = med.meta_analysis(effects, errors, "random")
print("{m.estimate:.7f} {m.se:.7f} {m.tau2:.7f} {m.Q:.4f} {m.I2:.3f}")`, "meta");
  const src = "metafor rma(method=DL), Colditz 1994 data";
  near("pooled log risk ratio", got[0], -0.7141172, 5e-7, src);
  near("its standard error", got[1], 0.1787421, 5e-7, src);
  near("between-trial variance tau^2", got[2], 0.3087603, 5e-7, src);
  near("heterogeneity Q", got[3], 152.2330, 5e-4, src);
  near("I^2 (%)", got[4], 92.117, 5e-3, src);
}

// ---------- ROC: Hanley and McNeil 1982, the CT ratings ----------
{
  const got = await run(`use medicine as med
let normal = [[1, 33], [2, 6], [3, 6], [4, 11], [5, 2]]
let ill = [[1, 3], [2, 2], [3, 2], [4, 11], [5, 33]]
var scores = []
var labels = []
for pair in normal { for i in range(pair[1]) { scores.push(float(pair[0])); labels.push(false) } }
for pair in ill { for i in range(pair[1]) { scores.push(float(pair[0])); labels.push(true) } }
let r = med.roc_curve(scores, labels)
print("{r.auc:.6f} {r.se:.6f}")`, "roc");
  const src = "Hanley & McNeil 1982, Radiology 143:29";
  near("area under the ROC curve", got[0], 0.893, 5e-4, src);
  near("its standard error", got[1], 0.032, 5e-4, src);
}

// ---------- agreement: Bland and Altman 1986, the two peak flow meters ----------
{
  const got = await run(`use medicine as med
let wright = [494.0, 395.0, 516.0, 434.0, 476.0, 557.0, 413.0, 442.0, 650.0, 433.0, 417.0, 656.0, 267.0, 478.0, 178.0, 423.0, 427.0]
let mini = [512.0, 430.0, 520.0, 428.0, 500.0, 600.0, 364.0, 380.0, 658.0, 445.0, 432.0, 626.0, 260.0, 477.0, 259.0, 350.0, 451.0]
let a = med.bland_altman(wright, mini)
print("{a.bias:.4f} {a.sd:.4f} {a.lower_limit:.3f} {a.upper_limit:.3f}")`, "agreement");
  const src = "Bland & Altman 1986, Lancet 1:307";
  near("mean difference (bias)", got[0], -2.1, 5e-2, src);
  near("standard deviation of the differences", got[1], 38.8, 5e-2, src);
  // The paper draws its limits at the mean +- 2 sd; the library uses 1.96 sd, so they differ by 0.04 sd.
  near("limit of agreement, lower (1.96 sd)", got[2], -2.1176 - 1.96 * 38.765, 5e-2, "the paper's -78.4 at 2 sd");
  near("limit of agreement, upper (1.96 sd)", got[3], -2.1176 + 1.96 * 38.765, 5e-2, "the paper's 74.1 at 2 sd");
}

// ---------- curve fitting: NIST StRD Misra1a ----------
{
  const got = await run(`use scipy as sp
use math
let x = [77.6, 114.9, 141.1, 190.8, 239.9, 289.0, 332.8, 378.4, 434.8, 477.3, 536.8, 593.1, 689.1, 760.0]
let y = [10.07, 14.73, 17.94, 23.93, 29.61, 35.18, 40.02, 44.82, 50.76, 55.05, 61.01, 66.4, 75.47, 81.78]
fn misra(t: float, b1: float, b2: float) = b1 * (1.0 - math.exp(-b2 * t))
let f = sp.curve_fit(misra, x, y, [500.0, 0.0001])
var ss = 0.0
for i, t in x { let d = y[i] - misra(t, f.params[0], f.params[1]); ss += d * d }
print("{f.params[0]:.6f} {f.params[1]:.12f} {ss:.8f}")`, "misra");
  const src = "NIST StRD Misra1a, certified";
  near("b1", got[0], 238.94212918, 5e-6, src);
  near("b2", got[1], 5.5015643181e-4, 5e-13, src);
  near("residual sum of squares", got[2], 0.12455138894, 5e-8, src);
}

// ---------- physics: escape velocity of the Earth ----------
{
  const got = await run(`use physics as ph
print("{ph.escape_velocity(5.9722e24, 6378137.0) / 1000.0:.4f}")`, "escape");
  near("escape velocity of the Earth (km/s)", got[0], 11.186, 1.2e-2, "NASA Earth Fact Sheet");
}

// ---------- mathematics: the exact critical temperature of the 2D Ising model ----------
{
  const got = await run(`use math
print("{2.0 / math.log(1.0 + math.sqrt(2.0)):.6f}")`, "onsager");
  near("Onsager critical temperature (J/kB)", got[0], 2.269185, 5e-6, "Onsager 1944");
}

h.stop();
console.log("published values");
for (const line of lines) console.log(line);
console.log("");
console.log(`published: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
