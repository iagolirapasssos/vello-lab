// Copies the VelloScript compiler, runtime and libraries into vendor/velo-lang.
//   npm run vendor                  from a fresh clone of main (the science libraries are not on npm yet)
//   npm run vendor -- ../velo-lang  from a checkout you already have
//   npm run vendor -- 1.7.0         from npm, once that version is published
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "vendor/velo-lang");
const REPO = "https://github.com/iagolirapasssos/velo-lang.git";
const args = process.argv.slice(2).filter((a) => a !== "--from");
const want = args[0] || process.env.VELO_SOURCE || "main";

let src, commit = null, origin;
if (fs.existsSync(path.join(path.resolve(want), "package.json"))) {
  src = path.resolve(want);
  try { commit = execFileSync("git", ["-C", src, "rev-parse", "HEAD"], { encoding: "utf8" }).trim(); } catch { /* not a checkout */ }
  origin = "github.com/iagolirapasssos/velo-lang";
} else if (/^\d+\.\d+\.\d+/.test(want)) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "velo-npm-"));
  const tgz = execFileSync("npm", ["pack", `velo-lang@${want}`, "--silent", "--pack-destination", tmp], { encoding: "utf8" }).trim().split("\n").pop();
  execFileSync("tar", ["-xzf", path.join(tmp, tgz), "-C", tmp]);
  src = path.join(tmp, "package");
  origin = `npm velo-lang@${want}`;
} else {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "velo-git-"));
  execFileSync("git", ["clone", "--depth", "1", "--branch", want, REPO, tmp], { stdio: "inherit" });
  commit = execFileSync("git", ["-C", tmp, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  src = tmp;
  origin = `github.com/iagolirapasssos/velo-lang#${want}`;
}

// 1.7.0 renamed the libraries: scipy.velo became velloscience.velo, and `use scipy` still works
const SCIENCE = ["libs/science/velloscience.velo", "libs/science/scipy.velo"];
if (!SCIENCE.some((f) => fs.existsSync(path.join(src, f))))
  throw new Error(`this VelloScript (${origin}) has no science libraries (libs/science)`);

fs.rmSync(out, { recursive: true, force: true });
for (const p of ["src/compiler", "src/runtime", "libs/science", "libs/extra", "libs/qiskit", "libs/velloquantum"]) {
  const at = path.join(src, p);
  if (fs.existsSync(at)) fs.cpSync(at, path.join(out, p), { recursive: true });
}
fs.rmSync(path.join(out, "libs/science/tools"), { recursive: true, force: true });
// a library may use a file of a folder that the Lab does not carry (since 1.11 velloscience uses two of tightbinding):
// bring only those files, and the ones that they use
const files = fs.readdirSync(path.join(out, "libs"), { recursive: true }).filter((f) => f.endsWith(".velo") && !f.endsWith("_test.velo")).map((f) => path.join("libs", f));
for (const f of files) for (const [, to] of fs.readFileSync(path.join(out, f), "utf8").matchAll(/^use "(\.[^"]+)"/gm)) {
  const need = path.join(path.dirname(f), to.replace(/\.velo$/, "") + ".velo");
  if (files.includes(need) || !fs.existsSync(path.join(src, need))) continue;
  fs.mkdirSync(path.dirname(path.join(out, need)), { recursive: true });
  fs.copyFileSync(path.join(src, need), path.join(out, need));
  files.push(need);
}
for (const f of ["LICENSE", "NOTICE"]) if (fs.existsSync(path.join(src, f))) fs.copyFileSync(path.join(src, f), path.join(out, f));
const { version, dependencies } = JSON.parse(fs.readFileSync(path.join(src, "package.json"), "utf8"));
fs.writeFileSync(path.join(out, "package.json"), JSON.stringify({ name: "velo-lang", version, type: "module", license: "Apache-2.0", dependencies }, null, 2) + "\n");
fs.writeFileSync(path.join(out, "SOURCE.json"), JSON.stringify({ version, commit, origin }, null, 2) + "\n");
console.log(`velo-lang ${version}${commit ? " @ " + commit.slice(0, 7) : ""} from ${origin}`);
