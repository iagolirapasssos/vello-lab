// Draws what a cell printed and what it gave back: text, numbers, lists, tables, maps, objects and figures.
import { figureElement, number } from "./figure.js";
import { t } from "./i18n.js";

const node = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = String(text); return n; };
const cellText = (v, digits) => {
  if (v === null || v === undefined) return "";
  if (typeof v === "object") return String(v.s ?? "");
  if (typeof v === "number") return digits === undefined || digits === null ? number(v, 6) : v.toFixed(digits);
  return String(v);
};
const isNum = (v) => typeof v === "number" || (v && typeof v === "object" && /^-?(inf|nan)$/.test(String(v.s)));

export function tableElement(out) {
  const box = node("div", "table-box");
  if (out.title) box.append(node("p", "out-title", out.title));
  const scroll = node("div", "scroll");
  const table = node("table", out.columns.length > 4 ? "data scroll-table" : "data");
  const head = node("thead");
  const hr = node("tr");
  for (const c of out.columns) hr.append(node("th", null, c));
  head.append(hr);
  table.append(head);
  const body = node("tbody");
  const digits = out.digits;
  for (const row of out.rows) {
    const tr = node("tr");
    row.forEach((v, i) => {
      const td = node("td", isNum(v) ? "num" : null, cellText(v, digits));
      if (i === 0 && !isNum(v)) td.classList.add("name");
      tr.append(td);
    });
    body.append(tr);
  }
  table.append(body);
  scroll.append(table);
  box.append(scroll);
  if (out.rows.length < out.total || out.cut) box.append(node("p", "out-note", `${t("rows", out.total)}, ${t("showing", out.rows.length)}`));
  box.table = table;
  return box;
}

function numbersElement(out) {
  const box = node("div", "nums");
  const line = node("div", "nums-line");
  const shown = out.v.slice(0, 120);
  line.textContent = "[" + shown.map((v) => cellText(v)).join(", ") + (out.n > shown.length ? ", ..." : "") + "]";
  box.append(line);
  if (out.stats && out.n > 2) {
    const s = node("p", "out-note");
    s.textContent = `n ${out.n} · min ${number(out.stats.min)} · mean ${number(out.stats.mean)} · max ${number(out.stats.max)}${out.stats.sd !== null ? ` · sd ${number(out.stats.sd)}` : ""}`;
    box.append(s);
  }
  return box;
}

function mapElement(out, depth = 0) {
  const box = node("div", "map-box");
  if (out.name && out.head) box.append(node("p", "out-head", out.head));
  else if (out.name) box.append(node("p", "out-head", out.name));
  const list = node("dl", "pairs");
  for (const [key, value] of out.items) {
    list.append(node("dt", null, key));
    const dd = node("dd");
    dd.append(valueElement(value, depth + 1));
    list.append(dd);
  }
  box.append(list);
  if (out.items.length < out.n) box.append(node("p", "out-note", t("outOf", out.items.length, out.n)));
  return box;
}

export function valueElement(out, depth = 0) {
  if (!out) return node("span", "nil", "nil");
  switch (out.k) {
    case "nil": return node("span", "nil", "nil");
    case "num": return node("span", "value-num", out.s);
    case "atom": return node("span", "value-num", out.s);
    case "str": return depth === 0 && /\n/.test(out.s) ? node("pre", "out-text", out.s) : node("span", "value-str", out.s);
    case "fn": return node("span", "nil", `fn ${out.name}`);
    case "nums": return numbersElement(out);
    case "table": return tableElement(out);
    case "matrix": {
      const box = node("div", "scroll");
      const table = node("table", "data matrix");
      for (const row of out.rows) { const tr = node("tr"); for (const v of row) tr.append(node("td", "num", cellText(v))); table.append(tr); }
      box.append(table);
      if (out.rows.length < out.total) box.append(node("p", "out-note", t("outOf", out.rows.length, out.total)));
      return box;
    }
    case "list": {
      if (depth > 1) return node("span", "nil", `[${out.n}]`);
      const box = node("div", "list-box");
      for (const item of out.items) { const row = node("div", "list-item"); row.append(valueElement(item, depth + 1)); box.append(row); }
      if (out.items.length < out.n) box.append(node("p", "out-note", t("outOf", out.items.length, out.n)));
      return box;
    }
    case "map": return mapElement(out, depth);
    case "figure": return figureElement(out.spec);
    default: return node("span", "value-str", out.s || "");
  }
}

/** One item of a cell's output. */
export function outputElement(out, { onControl } = {}) {
  if (out.k === "text") {
    const pre = node("pre", out.err ? "out-text err" : "out-text", out.s.replace(/\n$/, ""));
    return pre;
  }
  if (out.k === "control") return controlElement(out, onControl);
  const box = node("div", out.result ? "out result" : "out");
  if (out.title && out.k !== "table" && out.k !== "figure") box.append(node("p", "out-title", out.title));
  box.append(valueElement(out));
  return box;
}

function controlElement(out, onControl) {
  const box = node("div", "control");
  const id = "c" + Math.random().toString(36).slice(2, 8);
  const label = node("label", "control-label", out.label);
  label.htmlFor = id;
  box.append(label);
  let input;
  if (out.kind === "choice") {
    input = document.createElement("select");
    for (const o of out.options) { const opt = document.createElement("option"); opt.value = String(o); opt.textContent = String(o); input.append(opt); }
    input.value = String(out.value);
    input.onchange = () => onControl && onControl(out.label, out.options.find((o) => String(o) === input.value));
  } else if (out.kind === "toggle") {
    input = document.createElement("input");
    input.type = "checkbox";
    input.checked = !!out.value;
    input.onchange = () => onControl && onControl(out.label, input.checked);
  } else {
    input = document.createElement("input");
    input.type = "range";
    input.min = out.min; input.max = out.max; input.step = out.step || (out.max - out.min) / 100; input.value = out.value;
    const shown = node("output", "control-value", number(out.value, 5));
    input.oninput = () => { shown.textContent = number(Number(input.value), 5); };
    input.onchange = () => onControl && onControl(out.label, Number(input.value));
    input.id = id;
    box.append(input, shown);
    return box;
  }
  input.id = id;
  input.className = "control-input";
  box.append(input);
  return box;
}
