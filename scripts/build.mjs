// npm run build -> dist/ (the site) and dist/VelloScript-Lab.html (everything in one file, opens with a double click)
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
// a fresh checkout has no vendor/velo-lang yet
if (!fs.existsSync(new URL("../vendor/velo-lang/SOURCE.json", import.meta.url))) {
  const { execFileSync } = await import("node:child_process");
  execFileSync(process.execPath, [fileURLToPath(new URL("vendor.mjs", import.meta.url))], { stdio: "inherit" });
}
await import("./gen.mjs");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist"), R = (...p) => path.join(root, ...p);
const pkg = JSON.parse(fs.readFileSync(R("package.json"), "utf8"));
const source = JSON.parse(fs.readFileSync(R("vendor/velo-lang/SOURCE.json"), "utf8"));
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

const common = {
  bundle: true, minify: true, legalComments: "none", target: ["chrome110", "firefox115", "safari16"], logLevel: "warning", absWorkingDir: root,
  define: { __LAB_VERSION__: JSON.stringify(pkg.version), __VELO_SOURCE__: JSON.stringify(source) },
  // code of the runtime that only the terminal uses
  external: ["node:*"],
};
await build({ ...common, entryPoints: [R("src/engine/runner.js")], outfile: path.join(dist, "runner.js"), format: "esm", target: ["chrome110", "firefox115", "safari16.4", "node20"] });
if (process.argv.includes("--engine")) process.exit(0);
await build({ ...common, entryPoints: { app: R("src/ui/main.js") }, outdir: dist, format: "iife", loader: { ".woff2": "dataurl", ".woff": "empty", ".ttf": "empty", ".svg": "text", ".velo": "text" } });
const read = (f) => fs.readFileSync(path.join(dist, f), "utf8");
const html = fs.readFileSync(R("src/index.html"), "utf8");
fs.writeFileSync(path.join(dist, "index.html"), html);
for (const f of ["icon.svg", "manifest.webmanifest", "sw.js", "google329f8a729a90c0e3.html"]) {
  const text = fs.readFileSync(R("src/static", f), "utf8");
  fs.writeFileSync(path.join(dist, f), text.replaceAll("__VERSION__", `${pkg.version}-${(source.commit || source.version).slice(0, 7)}`));
}
for (const f of ["icon-192.png", "icon-512.png", "maskable-512.png", "apple-touch-icon.png"]) fs.copyFileSync(R("src/static", f), path.join(dist, f));
// one file: the styles, the program and the worker inside the page
const safe = (s) => s.replace(/<\/(script|style)/gi, "<\\/$1");
const icon = "data:image/svg+xml," + encodeURIComponent(fs.readFileSync(R("src/static/icon.svg"), "utf8"));
const one = html
  .replace(/<link rel="(?:manifest|apple-touch-icon)"[^>]*>\s*/g, "")
  .replace(/href="icon.svg"/g, () => `href="${icon}"`)
  .replace(/<link rel="stylesheet" href="app.css">/, () => `<style>${safe(read("app.css"))}</style>`)
  .replace(/<script src="app.js"><\/script>/, () => `<script type="text/plain" id="runner-source">${safe(read("runner.js"))}</script>\n<script>${safe(read("app.js"))}</script>`);
fs.writeFileSync(path.join(dist, "VelloScript-Lab.html"), one);
const mb = (f) => (fs.statSync(path.join(dist, f)).size / 1048576).toFixed(2) + " MB";
console.log(`dist: app.js ${mb("app.js")}, app.css ${mb("app.css")}, runner.js ${mb("runner.js")}, VelloScript-Lab.html ${mb("VelloScript-Lab.html")}`);
