// Draws the figures of lab.velo as SVG: curves, points, bands, bars, histograms, heat maps, forest plots,
// evolutionary trees, networks and alignments. Colours come from the CSS, so they follow the light and dark themes.
const NS = "http://www.w3.org/2000/svg";
const SERIES = 8;
export const el = (name, attrs = {}, text) => {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) n.setAttribute(k, String(v));
  if (text !== undefined) n.textContent = String(text);
  return n;
};
const fmt = (v, digits = 4) => {
  if (v === null || v === undefined || !Number.isFinite(v)) return "";
  const a = Math.abs(v);
  if (a === 0) return "0";
  if (a >= 1e5 || a < 1e-3) return v.toExponential(2).replace("e", " x 10^").replace("+", "");
  return String(Number(v.toPrecision(digits)));
};
export const number = fmt;
const near = (v) => (Number.isFinite(v) ? v : null);

/** Nice round steps for an axis. */
function ticks(lo, hi, count = 6) {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / count, mag = 10 ** Math.floor(Math.log10(raw)), norm = raw / mag;
  const step = (norm >= 7.5 ? 10 : norm >= 3.5 ? 5 : norm >= 1.5 ? 2 : 1) * mag;
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step / 1e6; v += step) out.push(Math.abs(v) < step / 1e6 ? 0 : v);
  return out;
}
function logTicks(lo, hi) {
  const out = [];
  for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) for (const m of [1, 2, 5]) { const v = m * 10 ** e; if (v >= lo / 1.001 && v <= hi * 1.001) out.push(v); }
  return out.length > 1 ? out : ticks(lo, hi);
}
const logLabel = (v) => { const e = Math.log10(v); return Number.isInteger(e) && Math.abs(e) > 2 ? `10^${e}` : fmt(v, 3); };

class Plot {
  constructor(spec, width, height) {
    this.spec = spec;
    this.logx = !!spec.logx; this.logy = !!spec.logy;
    this.pad = { l: spec.ylabel ? 62 : 52, r: 16, t: 10, b: spec.xlabel ? 48 : 34 };
    this.w = width; this.h = height;
  }
  bounds(xs, ys) {
    const f = (vals, log) => {
      const ok = vals.filter((v) => Number.isFinite(v) && (!log || v > 0));
      if (!ok.length) return [0, 1];
      let lo = Math.min(...ok), hi = Math.max(...ok);
      if (lo === hi) { const d = Math.abs(lo) || 1; lo -= d * 0.1; hi += d * 0.1; }
      return [lo, hi];
    };
    let [x0, x1] = this.spec.xrange ? this.spec.xrange : f(xs, this.logx);
    let [y0, y1] = this.spec.yrange ? this.spec.yrange : f(ys, this.logy);
    if (!this.spec.xrange && !this.logx) { const d = (x1 - x0) * 0.03; x0 -= d; x1 += d; }
    if (!this.spec.yrange) { if (this.logy) { y0 /= 1.5; y1 *= 1.5; } else { const d = (y1 - y0) * 0.06; y0 -= d; y1 += d; } }
    if (this.logx) { x0 /= 1.2; x1 *= 1.2; }
    this.x0 = x0; this.x1 = x1; this.y0 = y0; this.y1 = y1;
    if (this.spec.equal) { // one scale for both axes, for maps and orbits
      const sx = (this.w - this.pad.l - this.pad.r) / (x1 - x0), sy = (this.h - this.pad.t - this.pad.b) / (y1 - y0), s = Math.min(sx, sy);
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      this.x0 = cx - (this.w - this.pad.l - this.pad.r) / (2 * s); this.x1 = cx + (this.w - this.pad.l - this.pad.r) / (2 * s);
      this.y0 = cy - (this.h - this.pad.t - this.pad.b) / (2 * s); this.y1 = cy + (this.h - this.pad.t - this.pad.b) / (2 * s);
    }
  }
  px(v) { if (v === null || !Number.isFinite(v)) return null; const a = this.logx ? Math.log10(Math.max(v, 1e-300)) : v, lo = this.logx ? Math.log10(Math.max(this.x0, 1e-300)) : this.x0, hi = this.logx ? Math.log10(Math.max(this.x1, 1e-300)) : this.x1; return this.pad.l + (a - lo) / (hi - lo) * (this.w - this.pad.l - this.pad.r); }
  py(v) { if (v === null || !Number.isFinite(v)) return null; const a = this.logy ? Math.log10(Math.max(v, 1e-300)) : v, lo = this.logy ? Math.log10(Math.max(this.y0, 1e-300)) : this.y0, hi = this.logy ? Math.log10(Math.max(this.y1, 1e-300)) : this.y1; return this.h - this.pad.b - (a - lo) / (hi - lo) * (this.h - this.pad.t - this.pad.b); }
  axes(g, { xlabels = null } = {}) {
    const xs = xlabels ? xlabels.map((_, i) => i) : this.logx ? logTicks(this.x0, this.x1) : ticks(this.x0, this.x1, Math.max(2, Math.round(this.w / 110)));
    const ys = this.logy ? logTicks(this.y0, this.y1) : ticks(this.y0, this.y1, Math.max(2, Math.round(this.h / 60)));
    for (const v of ys) {
      const y = this.py(v);
      if (y === null) continue;
      g.append(el("line", { class: "grid", x1: this.pad.l, x2: this.w - this.pad.r, y1: y, y2: y }));
      g.append(el("text", { class: "tick", x: this.pad.l - 8, y: y + 4, "text-anchor": "end" }, this.logy ? logLabel(v) : fmt(v, 4)));
    }
    for (const v of xs) {
      const x = xlabels ? this.px(v) : this.px(v);
      if (x === null) continue;
      g.append(el("line", { class: "axis", x1: x, x2: x, y1: this.h - this.pad.b, y2: this.h - this.pad.b + 5 }));
      const label = xlabels ? xlabels[v] : this.logx ? logLabel(v) : fmt(v, 4);
      const wide = xlabels && String(label).length > 9;
      const text = el("text", { class: "tick", x: x, y: this.h - this.pad.b + (wide ? 14 : 18), "text-anchor": wide ? "end" : "middle" }, label);
      if (wide) text.setAttribute("transform", `rotate(-35 ${x} ${this.h - this.pad.b + 14})`);
      g.append(text);
    }
    g.append(el("line", { class: "axis", x1: this.pad.l, x2: this.w - this.pad.r, y1: this.h - this.pad.b, y2: this.h - this.pad.b }));
    g.append(el("line", { class: "axis", x1: this.pad.l, y1: this.pad.t, x2: this.pad.l, y2: this.h - this.pad.b }));
    if (this.spec.xlabel) g.append(el("text", { class: "axis-label", x: (this.pad.l + this.w - this.pad.r) / 2, y: this.h - 8, "text-anchor": "middle" }, this.spec.xlabel));
    if (this.spec.ylabel) { const y = el("text", { class: "axis-label", x: 14, y: (this.pad.t + this.h - this.pad.b) / 2, "text-anchor": "middle" }, this.spec.ylabel); y.setAttribute("transform", `rotate(-90 14 ${(this.pad.t + this.h - this.pad.b) / 2})`); g.append(y); }
  }
  path(xs, ys, step) {
    let d = "", pen = false;
    for (let i = 0; i < xs.length; i++) {
      const x = this.px(near(xs[i])), y = this.py(near(ys[i]));
      if (x === null || y === null) { pen = false; continue; }
      if (!pen) { d += `M${x.toFixed(1)} ${y.toFixed(1)}`; pen = true; }
      else if (step) d += `H${x.toFixed(1)}V${y.toFixed(1)}`;
      else d += `L${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    return d;
  }
}

/** The legend, under the plot: returns its height. */
function legend(root, items, width, top) {
  if (items.length < 2) return 0;
  const g = el("g", { class: "legend" });
  let x = 54, y = top + 16, rows = 1;
  for (const [name, i, dash] of items) {
    const w = 18 + Math.min(220, String(name).length * 6.6) + 16;
    if (x + w > width - 10 && x > 54) { x = 54; y += 18; rows++; }
    g.append(el("line", { class: `s${i % SERIES}${dash ? " dashed" : ""}`, x1: x, x2: x + 14, y1: y - 4, y2: y - 4, "stroke-width": 2 }));
    g.append(el("text", { class: "legend-text", x: x + 20, y: y }, name));
    x += w;
  }
  root.append(g);
  return rows * 18 + 6;
}

function drawXY(spec, width) {
  const layers = spec.layers.filter((l) => l.type !== "heatmap");
  const height = Math.max(240, Math.min(420, Math.round(width * 0.58)));
  const plot = new Plot(spec, width, height);
  const xs = [], ys = [];
  for (const l of layers) {
    if (l.type === "hist") { xs.push(...l.edges); ys.push(0, ...l.y); continue; }
    if (l.type === "hline") { ys.push(l.at); continue; }
    if (l.type === "vline") { xs.push(l.at); continue; }
    if (l.type === "bars") { ys.push(0, ...l.y.map((v, i) => v + (l.errors ? l.errors[i] : 0)), ...l.y.map((v, i) => v - (l.errors ? l.errors[i] : 0))); continue; }
    if (l.x) xs.push(...l.x);
    if (l.y) ys.push(...l.y.map((v, i) => (l.errors ? v + l.errors[i] : v)), ...(l.errors ? l.y.map((v, i) => v - l.errors[i]) : []));
    if (l.lower) ys.push(...l.lower, ...l.upper);
  }
  const bars = layers.find((l) => l.type === "bars");
  const names = bars ? bars.names : null;
  if (bars) { plot.spec = { ...spec, xrange: [-0.6, bars.names.length - 0.4] }; plot.logx = false; }
  plot.bounds(bars ? [-0.6, bars.names.length - 0.4] : xs, ys);
  const svg = el("svg", { class: "figure", viewBox: `0 0 ${width} ${height}`, width: "100%", height, role: "img" });
  const back = el("g");
  svg.append(back);
  plot.axes(back, { xlabels: names });
  const marks = el("g");
  svg.append(marks);
  const seen = new Map(), colourOf = (name) => { if (!name) return seen.size; if (!seen.has(name)) seen.set(name, seen.size); return seen.get(name); };
  const keys = [];
  for (const l of layers) {
    const c = colourOf(l.label);
    if (l.label && !keys.some(([n]) => n === l.label) && ["line", "points", "bars", "hist"].includes(l.type)) keys.push([l.label, c, l.dash]);
    switch (l.type) {
      case "band": {
        const up = l.x.map((x, i) => [plot.px(x), plot.py(l.upper[i])]).filter(([a, b]) => a !== null && b !== null);
        const down = l.x.map((x, i) => [plot.px(x), plot.py(l.lower[i])]).filter(([a, b]) => a !== null && b !== null).reverse();
        if (up.length && down.length) {
          const join = (pts) => pts.map(([x, y], i) => `${i ? (l.step ? `H${x.toFixed(1)}V${y.toFixed(1)}` : `L${x.toFixed(1)} ${y.toFixed(1)}`) : `M${x.toFixed(1)} ${y.toFixed(1)}`}`).join("");
          marks.append(el("path", { class: `band s${c % SERIES}`, d: `${join(up)}${join(down).replace("M", "L")}Z` }));
        }
        break;
      }
      case "line": marks.append(el("path", { class: `line s${c % SERIES}${l.dash ? " dashed" : ""}`, d: plot.path(l.x, l.y, l.step) })); break;
      case "points": case "ticks":
        for (let i = 0; i < l.x.length; i++) {
          const x = plot.px(near(l.x[i])), y = plot.py(near(l.y[i]));
          if (x === null || y === null) continue;
          if (l.type === "ticks") { marks.append(el("line", { class: `line s${c % SERIES}`, x1: x, x2: x, y1: y - 4, y2: y + 4 })); continue; }
          if (l.errors) { const a = plot.py(l.y[i] - l.errors[i]), b = plot.py(l.y[i] + l.errors[i]); if (a !== null && b !== null) marks.append(el("line", { class: `bar-line s${c % SERIES}`, x1: x, x2: x, y1: a, y2: b })); }
          const dot = el("circle", { class: `dot s${c % SERIES}`, cx: x, cy: y, r: l.x.length > 200 ? 1.8 : 3.4 });
          if (l.names && l.names[i]) dot.append(el("title", {}, `${l.names[i]}: ${fmt(l.x[i])}, ${fmt(l.y[i])}`));
          marks.append(dot);
        }
        break;
      case "bars": case "hist": {
        const n = l.type === "bars" ? l.y.length : l.y.length;
        for (let i = 0; i < n; i++) {
          const [a, b] = l.type === "bars" ? [plot.px(i - 0.38), plot.px(i + 0.38)] : [plot.px(l.edges[i]), plot.px(l.edges[i + 1])];
          const top = plot.py(l.y[i]), base = plot.py(Math.max(plot.y0, 0));
          if (a === null || top === null) continue;
          marks.append(el("rect", { class: `fill s${(l.type === "bars" ? c : c) % SERIES}`, x: Math.min(a, b) + 0.5, width: Math.max(1, Math.abs(b - a) - 1), y: Math.min(top, base), height: Math.abs(base - top) }));
          if (l.errors && l.errors[i]) {
            const lo = plot.py(l.y[i] - l.errors[i]), hi = plot.py(l.y[i] + l.errors[i]), mid = (a + b) / 2;
            marks.append(el("line", { class: "bar-line", x1: mid, x2: mid, y1: lo, y2: hi }));
            for (const y of [lo, hi]) marks.append(el("line", { class: "bar-line", x1: mid - 4, x2: mid + 4, y1: y, y2: y }));
          }
        }
        break;
      }
      case "hline": case "vline": {
        const at = l.type === "hline" ? plot.py(l.at) : plot.px(l.at);
        if (at === null) break;
        const line = l.type === "hline"
          ? { x1: plot.pad.l, x2: width - plot.pad.r, y1: at, y2: at }
          : { x1: at, x2: at, y1: plot.pad.t, y2: height - plot.pad.b };
        marks.append(el("line", { class: "rule", ...line }));
        if (l.label) {
          const text = l.type === "hline"
            ? el("text", { class: "rule-text", x: width - plot.pad.r - 4, y: at - 5, "text-anchor": "end" }, l.label)
            : el("text", { class: "rule-text", x: at + 4, y: plot.pad.t + 12 }, l.label);
          marks.append(text);
        }
        break;
      }
    }
  }
  const box = el("div", {});
  return { svg, plot, keys, height };
}

function drawHeatmap(spec, width) {
  const l = spec.layers.find((x) => x.type === "heatmap");
  const rows = l.z.length, cols = l.z[0].length;
  const height = Math.max(220, Math.min(460, Math.round(width * 0.62)));
  const plot = new Plot({ ...spec, xrange: [0, cols], yrange: [0, rows] }, width, height);
  plot.pad.r = 70;
  plot.bounds([0, cols], [0, rows]);
  const svg = el("svg", { class: "figure", viewBox: `0 0 ${width} ${height}`, width: "100%", height, role: "img" });
  const all = l.z.flat().filter(Number.isFinite);
  const lo = Math.min(...all), hi = Math.max(...all);
  const colour = (v) => { // prussian to white to carmine
    const t = hi === lo ? 0.5 : (v - lo) / (hi - lo);
    const mix = (a, b, k) => a.map((x, i) => Math.round(x + (b[i] - x) * k));
    const c = t < 0.5 ? mix([11, 79, 138], [246, 246, 244], t * 2) : mix([246, 246, 244], [193, 18, 31], (t - 0.5) * 2);
    return `rgb(${c.join(",")})`;
  };
  const marks = el("g");
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const x = plot.px(j), y = plot.py(rows - i), w = plot.px(j + 1) - x, h = plot.py(rows - i - 1) - y;
    const cell = el("rect", { x, y, width: w + 0.5, height: h + 0.5, fill: Number.isFinite(l.z[i][j]) ? colour(l.z[i][j]) : "none" });
    cell.append(el("title", {}, `${(l.y && l.y[i]) ?? i}, ${(l.x && l.x[j]) ?? j}: ${fmt(l.z[i][j])}`));
    marks.append(cell);
  }
  svg.append(marks);
  const labels = el("g");
  if (l.x) for (let j = 0; j < cols; j++) labels.append(el("text", { class: "tick", x: plot.px(j + 0.5), y: height - plot.pad.b + 16, "text-anchor": "middle" }, String(l.x[j])));
  if (l.y) for (let i = 0; i < rows; i++) labels.append(el("text", { class: "tick", x: plot.pad.l - 8, y: plot.py(rows - i - 0.5) + 4, "text-anchor": "end" }, String(l.y[i])));
  if (!l.x || !l.y) plot.axes(labels, {});
  labels.append(el("rect", { x: plot.pad.l, y: plot.pad.t, width: width - plot.pad.l - plot.pad.r, height: height - plot.pad.t - plot.pad.b, fill: "none", class: "axis" }));
  // the colour scale
  const bar = el("g");
  const bx = width - plot.pad.r + 18, by = plot.pad.t, bh = height - plot.pad.t - plot.pad.b;
  for (let i = 0; i < 40; i++) bar.append(el("rect", { x: bx, y: by + bh * i / 40, width: 12, height: bh / 40 + 0.5, fill: colour(lo + (hi - lo) * (1 - i / 40)) }));
  bar.append(el("text", { class: "tick", x: bx + 16, y: by + 8 }, fmt(hi, 3)));
  bar.append(el("text", { class: "tick", x: bx + 16, y: by + bh }, fmt(lo, 3)));
  if (spec.zlabel) { const z = el("text", { class: "axis-label", x: width - 6, y: by + bh / 2, "text-anchor": "middle" }, spec.zlabel); z.setAttribute("transform", `rotate(-90 ${width - 6} ${by + bh / 2})`); bar.append(z); }
  svg.append(labels, bar);
  return { svg, height };
}

function drawForest(spec, width) {
  const l = spec.layers.find((x) => x.type === "forest");
  const rows = l.rows, log = !!spec.logx;
  const rowH = 24, height = rows.length * rowH + (l.pooled ? rowH + 12 : 0) + 56;
  const names = rows.map((r) => String(r.name ?? ""));
  const labelW = Math.min(width * 0.42, 24 + Math.max(...names.map((n) => n.length)) * 6.6);
  const all = [...rows, ...(l.pooled ? [l.pooled] : [])].flatMap((r) => [r.lower, r.upper, r.estimate]).filter((v) => Number.isFinite(v) && (!log || v > 0));
  const plot = new Plot({ ...spec, ylabel: "" }, width, height);
  plot.pad.l = labelW; plot.pad.r = 74; plot.pad.t = 8; plot.pad.b = 42;
  plot.bounds(all, [0, 1]);
  const svg = el("svg", { class: "figure", viewBox: `0 0 ${width} ${height}`, width: "100%", height, role: "img" });
  const g = el("g");
  const ref = plot.px(spec.reference ?? (log ? 1 : 0));
  if (ref !== null) g.append(el("line", { class: "rule", x1: ref, x2: ref, y1: plot.pad.t, y2: height - plot.pad.b }));
  const line = (r, y, diamond) => {
    const a = plot.px(r.lower), b = plot.px(r.upper), m = plot.px(r.estimate);
    if (m === null) return;
    if (a !== null && b !== null) g.append(el("line", { class: "ci", x1: a, x2: b, y1: y, y2: y }));
    if (diamond) g.append(el("path", { class: "diamond", d: `M${m} ${y - 7}L${(b ?? m)} ${y}L${m} ${y + 7}L${(a ?? m)} ${y}Z` }));
    else { const s = 3.5 + 4 * Math.sqrt(r.weight ?? 0.25); g.append(el("rect", { class: "marker", x: m - s, y: y - s, width: 2 * s, height: 2 * s })); }
    g.append(el("text", { class: "tick", x: width - 4, y: y + 4, "text-anchor": "end" }, `${fmt(r.estimate, 3)} (${fmt(r.lower, 3)}, ${fmt(r.upper, 3)})`));
  };
  rows.forEach((r, i) => {
    const y = plot.pad.t + rowH * (i + 0.5);
    g.append(el("text", { class: "row-name", x: labelW - 10, y: y + 4, "text-anchor": "end" }, names[i]));
    line(r, y);
  });
  if (l.pooled) {
    const y = plot.pad.t + rowH * (rows.length + 0.5) + 10;
    g.append(el("line", { class: "axis", x1: plot.pad.l, x2: width - plot.pad.r, y1: y - rowH / 2 - 2, y2: y - rowH / 2 - 2 }));
    g.append(el("text", { class: "row-name strong", x: labelW - 10, y: y + 4, "text-anchor": "end" }, String(l.pooled.name ?? "Pooled")));
    line(l.pooled, y, true);
  }
  const axis = el("g");
  plot.axes(axis, {});
  axis.querySelectorAll(".grid").forEach((n) => n.remove());
  svg.append(axis, g);
  return { svg, height };
}

function drawTree(spec, width) {
  const root = spec.layers.find((x) => x.type === "tree").root;
  const leaves = [];
  const depth = (n, d) => { const total = d + (n.length || 0); if (!n.children.length) { leaves.push(n); n.d = total; return total; } return Math.max(...n.children.map((c) => depth(c, total))); };
  const span = depth(root, 0) || 1;
  const height = Math.max(160, leaves.length * 26 + 40);
  const nameW = Math.min(width * 0.35, 16 + Math.max(...leaves.map((l) => String(l.name).length)) * 7);
  const right = width - nameW - 10, left = 10;
  const svg = el("svg", { class: "figure", viewBox: `0 0 ${width} ${height}`, width: "100%", height, role: "img" });
  const g = el("g");
  let row = 0;
  const x = (d) => left + (right - left) * (d / span);
  const place = (n, d) => {
    const total = d + (n.length || 0);
    if (!n.children.length) { const y = 20 + row++ * 26; g.append(el("line", { class: "branch", x1: x(d), x2: x(total), y1: y, y2: y })); g.append(el("text", { class: "row-name", x: x(total) + 8, y: y + 4 }, String(n.name))); return y; }
    const ys = n.children.map((c) => place(c, total));
    const y = (Math.min(...ys) + Math.max(...ys)) / 2;
    g.append(el("line", { class: "branch", x1: x(total), x2: x(total), y1: Math.min(...ys), y2: Math.max(...ys) }));
    g.append(el("line", { class: "branch", x1: x(d), x2: x(total), y1: y, y2: y }));
    if (n.name) g.append(el("text", { class: "tick", x: x(total) + 4, y: y - 5 }, String(n.name)));
    return y;
  };
  place(root, 0);
  const scale = el("g");
  const unit = ticks(0, span, 4)[1] || span;
  scale.append(el("line", { class: "axis", x1: x(0), x2: x(unit), y1: height - 14, y2: height - 14 }));
  scale.append(el("text", { class: "tick", x: x(0), y: height - 20 }, "0"));
  scale.append(el("text", { class: "tick", x: x(unit), y: height - 20, "text-anchor": "middle" }, fmt(unit, 3)));
  svg.append(g, scale);
  return { svg, height };
}

function drawNetwork(spec, width) {
  const l = spec.layers.find((x) => x.type === "network");
  const height = Math.max(260, Math.min(460, width * 0.7));
  const nodes = l.nodes.map((n, i) => ({ ...n, i }));
  const index = new Map(nodes.map((n) => [n.name, n]));
  const edges = l.edges.map(([a, b]) => [index.get(a), index.get(b)]).filter(([a, b]) => a && b);
  // the nodes start on a circle and are moved by their links and by each other (a small spring layout)
  const R = Math.min(width, height) * 0.34;
  for (const n of nodes) { const a = 2 * Math.PI * n.i / nodes.length; n.x = width / 2 + R * Math.cos(a); n.y = height / 2 + R * Math.sin(a); }
  for (let step = 0; step < 300; step++) {
    const k = 1 - step / 300;
    for (const n of nodes) { n.dx = (width / 2 - n.x) * 0.01; n.dy = (height / 2 - n.y) * 0.01; }
    for (const a of nodes) for (const b of nodes) {
      if (a === b) continue;
      const dx = a.x - b.x, dy = a.y - b.y, d2 = Math.max(100, dx * dx + dy * dy);
      a.dx += dx / d2 * 900 * k; a.dy += dy / d2 * 900 * k;
    }
    for (const [a, b] of edges) {
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, pull = (d - R * 0.7) * 0.02 * k;
      a.dx += dx / d * pull; a.dy += dy / d * pull; b.dx -= dx / d * pull; b.dy -= dy / d * pull;
    }
    for (const n of nodes) { n.x = Math.max(24, Math.min(width - 24, n.x + n.dx)); n.y = Math.max(20, Math.min(height - 20, n.y + n.dy)); }
  }
  const svg = el("svg", { class: "figure", viewBox: `0 0 ${width} ${height}`, width: "100%", height, role: "img" });
  const g = el("g");
  for (const [a, b] of edges) g.append(el("line", { class: "branch", x1: a.x, y1: a.y, x2: b.x, y2: b.y }));
  const big = Math.max(1, ...nodes.map((n) => n.size || 0));
  for (const n of nodes) {
    g.append(el("circle", { class: "node", cx: n.x, cy: n.y, r: 5 + 9 * Math.sqrt((n.size || 0) / big) }));
    g.append(el("text", { class: "row-name", x: n.x, y: n.y - 10 - 9 * Math.sqrt((n.size || 0) / big), "text-anchor": "middle" }, String(n.name)));
  }
  svg.append(g);
  return { svg, height };
}

function drawAlignment(spec) {
  const l = spec.layers.find((x) => x.type === "alignment");
  const box = document.createElement("div");
  box.className = "alignment";
  const head = document.createElement("p");
  head.className = "alignment-head";
  head.textContent = `score ${fmt(l.score, 6)}, identity ${(100 * l.identity).toFixed(1)}%`;
  box.append(head);
  const width = 60;
  for (let at = 0; at < l.a.length; at += width) {
    const chunk = document.createElement("div");
    chunk.className = "alignment-block";
    const mid = [...l.a.slice(at, at + width)].map((c, i) => (c === l.b[at + i] ? "|" : c === "-" || l.b[at + i] === "-" ? " " : "."));
    for (const [name, text] of [[l.names[0], l.a.slice(at, at + width)], ["", mid.join("")], [l.names[1], l.b.slice(at, at + width)]]) {
      const row = document.createElement("div");
      row.className = "alignment-row";
      const who = document.createElement("span");
      who.className = "alignment-name";
      who.textContent = String(name).slice(0, 14);
      const seq = document.createElement("span");
      seq.className = "alignment-seq";
      seq.textContent = text;
      row.append(who, seq);
      chunk.append(row);
    }
    const at1 = document.createElement("div");
    at1.className = "alignment-at";
    at1.textContent = `${at + 1}`;
    chunk.prepend(at1);
    box.append(chunk);
  }
  return box;
}

/** Draws a figure into a container that redraws itself when its width changes. */
export function figureElement(spec) {
  const box = document.createElement("figure");
  box.className = "figure-box";
  if (spec.title) { const cap = document.createElement("figcaption"); cap.textContent = spec.title; box.append(cap); }
  const canvas = document.createElement("div");
  canvas.className = "figure-canvas";
  box.append(canvas);
  if (spec.kind === "alignment") { canvas.append(drawAlignment(spec)); return box; }
  const draw = () => {
    const width = Math.max(320, Math.round(canvas.clientWidth || 640));
    canvas.textContent = "";
    let out;
    if (spec.kind === "heatmap") out = drawHeatmap(spec, width);
    else if (spec.kind === "forest") out = drawForest(spec, width);
    else if (spec.kind === "tree") out = drawTree(spec, width);
    else if (spec.kind === "network") out = drawNetwork(spec, width);
    else {
      out = drawXY(spec, width);
      const extra = legend(out.svg, out.keys, width, out.height - out.plot.pad.b + 18);
      if (extra) { out.svg.setAttribute("viewBox", `0 0 ${width} ${out.height + extra}`); out.svg.setAttribute("height", out.height + extra); }
    }
    canvas.append(out.svg);
    box.svg = out.svg;
  };
  draw();
  const watch = new ResizeObserver(() => draw());
  watch.observe(canvas);
  box.redraw = draw;
  return box;
}

/** The figure as a standalone SVG file, with the colours it has on screen. */
export function figureSvg(svgNode) {
  const copy = svgNode.cloneNode(true);
  const style = getComputedStyle(svgNode);
  copy.setAttribute("xmlns", NS);
  const css = `text{font-family:Inter,system-ui,sans-serif}` + [...document.styleSheets].flatMap((sheet) => { try { return [...sheet.cssRules]; } catch { return []; } })
    .filter((r) => r.selectorText && /\.figure|\.s\d|\.grid|\.axis|\.tick|\.line|\.dot|\.band|\.rule|\.ci|\.diamond|\.marker|\.branch|\.node|\.fill|\.legend|\.row-name|\.bar-line/.test(r.selectorText))
    .map((r) => r.cssText.replace(/var\((--[\w-]+)\)/g, (_, v) => style.getPropertyValue(v).trim() || "#333")).join("\n");
  const tag = el("style", {}, css);
  copy.prepend(tag);
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(copy);
}
