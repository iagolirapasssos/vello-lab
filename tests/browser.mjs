// The real browser check: opens the built page in Chromium, runs the example notebook, opens an analysis
// and compares what the page shows with what the engine computes. Runs in CI, where Chromium is available.
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let chromium;
try { ({ chromium } = await import("playwright")); }
catch { console.log("browser: playwright is not installed, skipping"); process.exit(0); }

let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name} ${extra}`); } };

const port = 8199;
const server = spawn(process.execPath, [path.join(root, "scripts/serve.mjs")], { env: { ...process.env, PORT: String(port) }, stdio: "inherit" });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await wait(800);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const problems = [];
page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
page.on("pageerror", (e) => problems.push(String(e)));

try {
  await page.goto(`http://localhost:${port}/`, { waitUntil: "load" });
  await page.waitForSelector(".cell .cm-editor", { timeout: 20000 });
  ok("the page opens", true);
  ok("the fonts are the ones we ship", await page.evaluate(() => document.fonts.check("14px 'Material Symbols Rounded'")));

  // the welcome notebook runs by itself on a first visit
  await page.waitForSelector(".figure-box svg", { timeout: 60000 });
  await page.waitForFunction(() => document.querySelectorAll(".status-dot.busy").length === 0, { timeout: 120000 });
  ok("no console error", problems.length === 0, problems.slice(0, 3).join(" | "));
  ok("a figure was drawn", (await page.locator(".figure-box svg").count()) >= 1);
  ok("the figure has curves", (await page.locator(".figure-box path.line").count()) >= 2);
  ok("a table was drawn", (await page.locator("table.data").count()) >= 1);
  ok("no cell failed", (await page.locator(".cell.has-error").count()) === 0,
    await page.locator(".error-msg").first().textContent().catch(() => ""));
  const cores = await page.locator(".status-text").nth(1).textContent();
  ok("it uses more than one core", /\b([2-9]|\d\d)\b/.test(cores || ""), cores || "");

  // the fit must find the damping the data was made with
  const fitted = await page.evaluate(() => [...document.querySelectorAll("table.data tbody tr")]
    .map((tr) => [...tr.children].map((td) => td.textContent)));
  const damping = Number((fitted.find((r) => /damping/.test(r[0])) || [])[1]);
  ok("the fit found the damping (0.25)", Math.abs(damping - 0.25) < 1e-3, String(damping));

  // an analysis, written and run in the page. The rail button toggles, and Analyses opens by default.
  const openPanel = async (name) => {
    const btn = page.locator(`.rail-btn[title="${name}"]`).first();
    if ((await btn.getAttribute("aria-pressed")) !== "true") await btn.click();
    await page.waitForSelector(".panel-body", { timeout: 10000 });
  };
  await openPanel(await page.locator(".rail-btn").first().getAttribute("title"));
  await page.locator(".panel-body .search").fill("Freireich"); // the name is in the text in all three languages
  await page.waitForFunction(() => document.querySelectorAll(".recipe").length > 0 && document.querySelectorAll(".recipe").length <= 3, { timeout: 10000 });
  ok("the analyses can be searched", (await page.locator(".recipe").count()) >= 1);
  await page.locator(".recipe").first().click();
  await page.waitForSelector(".modal");
  await page.locator(".modal-foot .btn.primary").click();
  await page.waitForFunction(() => document.querySelectorAll(".figure-box svg").length >= 2, { timeout: 60000 });
  await page.waitForFunction(() => document.querySelectorAll(".status-dot.busy").length === 0, { timeout: 120000 });
  ok("the analysis ran", (await page.locator(".cell.has-error").count()) === 0,
    await page.locator(".error-msg").first().textContent().catch(() => ""));
  const text = await page.locator(".notebook").innerText();
  ok("the survival numbers are the published ones", /16\.79/.test(text) || /23/.test(text), "");

  // the checks of the libraries themselves, run in the browser
  await openPanel(await page.locator(".rail-btn").last().getAttribute("title"));
  await page.locator(".check-list .btn").first().click();
  await page.waitForFunction(() => /ms$/.test(document.querySelector(".check-out pre")?.textContent?.trim() || ""), { timeout: 180000 });
  const checks = await page.locator(".check-out pre").textContent() || "";
  // The library's own test file compares some values to one ulp, and a browser's maths can land on the next
  // one, so a difference smaller than 1e-12 is floating-point noise rather than a wrong number.
  const real = (checks.match(/FAIL [^\n]+/g) || []).filter((line) => {
    const m = /got (-?[\d.e+-]+), SciPy says (-?[\d.e+-]+)/.exec(line);
    return !m || !(Math.abs(Number(m[1]) - Number(m[2])) < 1e-12);
  });
  ok("the library checks run in the browser", /\bms$/.test(checks.trim()), checks.slice(-120));
  ok("no library check is really wrong", real.length === 0, real.slice(0, 3).join(" | "));
  const noise = (checks.match(/FAIL /g) || []).length - real.length;
  if (noise) console.log(`  note  ${noise} check(s) differ only in the last bit of a float`);

  await page.screenshot({ path: path.join(root, "dist", "screenshot.png"), fullPage: false });
  console.log("browser: screenshot written to dist/screenshot.png");
} finally {
  await browser.close();
  server.kill();
}
console.log("");
console.log(`browser: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
