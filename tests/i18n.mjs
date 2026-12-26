// Every text the person reads must exist in the three languages, and every key the code asks for must exist.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { if (cond) pass++; else { fail++; console.log(`  FAIL ${name} ${extra}`); } };

const i18n = await import(path.join(root, "src/ui/i18n.js"));
const { RECIPES, FIELDS } = await import(path.join(root, "src/data/recipes.js"));
const NOTEBOOKS = (await import(path.join(root, "src/data/notebooks.js"))).default;
const text = fs.readFileSync(path.join(root, "src/ui/i18n.js"), "utf8");
const KEYS = [...text.matchAll(/^ {2}(\w+): \[/gm)].map((m) => m[1]);

console.log("the interface");
ok("there are texts", KEYS.length > 50, String(KEYS.length));
const missing = [];
for (const key of KEYS) {
  for (const lang of ["en", "pt", "es"]) {
    i18n.setLang(lang);
    const s = i18n.t(key, 1, 2);
    if (!s || !String(s).trim() || /^\[/.test(String(s))) missing.push(`${key}.${lang}`);
  }
}
ok("every text has its three languages", missing.length === 0, missing.join(", "));

// every t("key") the code asks for
const used = new Set();
for (const file of fs.readdirSync(path.join(root, "src/ui")).filter((f) => f.endsWith(".js"))) {
  const src = fs.readFileSync(path.join(root, "src/ui", file), "utf8");
  for (const m of src.matchAll(/\bt\("(\w+)"/g)) used.add(m[1]);
}
const unknown = [...used].filter((k) => !KEYS.includes(k));
ok("every key the code asks for exists", unknown.length === 0, unknown.join(", "));
// the panels are asked for by name, so the code never spells these out
const dynamic = ["analyses", "reference", "files", "values", "sources", "checks"];
const unusedKeys = KEYS.filter((k) => !used.has(k) && !dynamic.includes(k));
ok("no text is left over", unusedKeys.length === 0, unusedKeys.join(", "));

console.log("the analyses");
const triple = (v) => Array.isArray(v) && v.length === 3 && v.every((s) => typeof s === "string" && s.trim());
const bad = [];
for (const r of RECIPES) {
  if (!triple(r.t)) bad.push(`${r.id}.title`);
  if (!triple(r.d)) bad.push(`${r.id}.about`);
  if (r.note && !triple(r.note)) bad.push(`${r.id}.note`);
  // a label that is the same in every language, such as "pKa" or "Mg2+ (mM)", may be a plain string
  for (const [name, label] of r.in) if (!triple(label) && !(typeof label === "string" && label.trim())) bad.push(`${r.id}.${name}`);
}
ok("every analysis is in three languages", bad.length === 0, bad.join(", "));
ok("every field has its three languages", FIELDS.every(([, label]) => triple(label)), "");
ok("every analysis belongs to a field", RECIPES.every((r) => FIELDS.some(([f]) => f === r.f)), "");
ok("the ids are unique", new Set(RECIPES.map((r) => r.id)).size === RECIPES.length, "");

console.log("the example notebooks");
const nbBad = [];
for (const nb of NOTEBOOKS) {
  if (!triple(nb.title)) nbBad.push(`${nb.id}.title`);
  if (!triple(nb.about)) nbBad.push(`${nb.id}.about`);
  for (const lang of ["en", "pt", "es"]) {
    const src = nb.source(lang);
    if (!src.includes("#%% notebook")) nbBad.push(`${nb.id}.${lang}.header`);
    if (!src.includes("#%% code")) nbBad.push(`${nb.id}.${lang}.code`);
  }
}
ok("every notebook is in three languages", nbBad.length === 0, nbBad.join(", "));

console.log("what the person reads");
// no emoji anywhere in the interface: this app uses Material Symbols
const files = [];
const walk = (dir) => { for (const f of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, f.name); if (f.isDirectory()) walk(p); else if (/\.(js|css|html|velo)$/.test(f.name)) files.push(p); } };
walk(path.join(root, "src"));
const emoji = files.filter((f) => /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u.test(fs.readFileSync(f, "utf8")));
ok("no emoji in the sources", emoji.length === 0, emoji.map((f) => path.relative(root, f)).join(", "));

console.log("");
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
