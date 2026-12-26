// Turns a VelloScript value into plain data that the page can draw and that can travel from the worker.
import { str, MAP_PROTO } from "../../vendor/velo-lang/src/runtime/core.js";

const MAX_ROWS = 2000, MAX_COLS = 60, MAX_LIST = 400, MAX_TEXT = 20000;
const isMap = (x) => { const p = Object.getPrototypeOf(x); return p === MAP_PROTO || p === Object.prototype || p === null; };
const own = (x) => Object.keys(x).filter((k) => !k.startsWith("__"));
const scalar = (x) => x === null || x === undefined || ["number", "string", "boolean", "bigint"].includes(typeof x);

export function cellValue(x) {
  if (x === null || x === undefined) return null;
  if (typeof x === "number") return Number.isFinite(x) ? x : { s: Number.isNaN(x) ? "nan" : x > 0 ? "inf" : "-inf" };
  if (typeof x === "string") return x.length > 400 ? x.slice(0, 400) + "..." : x;
  if (typeof x === "boolean") return x;
  let s; try { s = str(x); } catch { s = String(x); }
  return { s: s.length > 200 ? s.slice(0, 200) + "..." : s };
}
export function table(rows, columns) {
  const cols = columns && columns.length ? columns.map(String) : [...rows.slice(0, 200).reduce((s, r) => { for (const k of own(r)) s.add(k); return s; }, new Set())];
  const use = cols.slice(0, MAX_COLS);
  return { k: "table", columns: use, rows: rows.slice(0, MAX_ROWS).map((r) => use.map((c) => (typeof r[c] === "function" ? { s: "fn" } : cellValue(r[c])))), total: rows.length, cut: rows.length > MAX_ROWS || cols.length > MAX_COLS };
}
export function toView(x, depth = 0) {
  if (x === undefined) return null;
  if (x === null) return { k: "nil" };
  if (typeof x === "number") return { k: "num", v: Number.isFinite(x) ? x : null, s: String(cellValue(x)?.s ?? x) };
  if (typeof x === "bigint" || typeof x === "boolean") return { k: "atom", s: String(x) };
  if (typeof x === "string") return { k: "str", s: x.length > MAX_TEXT ? x.slice(0, MAX_TEXT) + "\n..." : x, n: x.length };
  if (typeof x === "function") return { k: "fn", name: x.__name || x.name || "fn" };
  if (ArrayBuffer.isView(x)) return toView(Array.from(x), depth);
  if (Array.isArray(x)) {
    if (x.length && x.every((v) => typeof v === "number")) {
      return { k: "nums", n: x.length, v: x.slice(0, MAX_LIST).map((v) => cellValue(v)), stats: stats(x) };
    }
    const full = x.slice(0, 200);
    if (x.length && full.every((v) => v !== null && typeof v === "object" && !Array.isArray(v) && !ArrayBuffer.isView(v) && own(v).length)) return table(x);
    if (x.length && x.length <= MAX_ROWS && full.every((v) => Array.isArray(v) && v.length && v.length <= MAX_COLS && v.every((w) => typeof w === "number"))) {
      return { k: "matrix", rows: x.slice(0, 200).map((r) => r.map(cellValue)), total: x.length };
    }
    return { k: "list", n: x.length, items: depth > 2 ? [] : x.slice(0, 50).map((v) => toView(v, depth + 1)) };
  }
  if (x instanceof Set) return { k: "list", set: true, n: x.size, items: [...x].slice(0, 50).map((v) => toView(v, depth + 1)) };
  if (x instanceof Error) return { k: "atom", s: String(x.message) };
  if (typeof x === "object") {
    const keys = own(x), plain = isMap(x), name = plain ? null : (x.constructor && String(x.constructor.name).replace(/^__C_/, "")) || "object";
    let head = null;
    if (!plain) { try { const s = str(x); if (s && !/^\[object/.test(s)) head = s.length > 2000 ? s.slice(0, 2000) + "..." : s; } catch { /* no text form */ } }
    if (depth > 2) return { k: "atom", s: head || `{${keys.slice(0, 6).join(", ")}}` };
    return { k: "map", name, head, n: keys.length, items: keys.slice(0, 80).map((key) => [key, scalar(x[key]) ? toView(x[key], depth + 1) : toView(x[key], depth + 1)]) };
  }
  return { k: "atom", s: String(x) };
}
export function stats(x) {
  const ok = x.filter(Number.isFinite), n = ok.length;
  if (!n) return null;
  let min = Infinity, max = -Infinity, sum = 0;
  for (const v of ok) { if (v < min) min = v; if (v > max) max = v; sum += v; }
  const mean = sum / n;
  let ss = 0; for (const v of ok) ss += (v - mean) * (v - mean);
  return { min, max, mean, sd: n > 1 ? Math.sqrt(ss / (n - 1)) : null };
}
/** One line about a value, for the Variables panel. */
export function brief(x) {
  if (x === null || x === undefined) return { type: "nil", text: "nil" };
  if (typeof x === "function") return { type: /^class\b/.test(Function.prototype.toString.call(x)) ? "class" : "fn", text: "" };
  let type = Array.isArray(x) ? "list" : typeof x === "number" ? (Number.isInteger(x) ? "int" : "float") : typeof x === "string" ? "str" : typeof x === "boolean" ? "bool" : x instanceof Set ? "set" : typeof x === "bigint" ? "bigint" : isMap(x) ? "map" : String(x.constructor?.name || "object").replace(/^__C_/, "");
  let text;
  try {
    if (Array.isArray(x)) { type = `list (${x.length})`; text = str(x.slice(0, 8)) + (x.length > 8 ? " ..." : ""); }
    else text = str(x);
  } catch { text = ""; }
  text = text.replace(/\s+/g, " ");
  return { type, text: text.length > 160 ? text.slice(0, 160) + "..." : text };
}
