// The notebook file is a VelloScript program: `velo run study.velo` runs it in the terminal.
// Lines that start with `#%%` cut it into cells, and the text cells are block comments:
//
//   #%% notebook {"title":"Study","seed":1}
//   #%% md
//   #[
//   # Title
//   ]#
//   #%% code
//   use medicine as med
let serial = 0;
export const newId = () => "c" + Date.now().toString(36) + (serial++).toString(36);
export const cell = (type, source = "", meta = {}) => ({ id: newId(), type, source, meta });

const enc = (s) => s.replace(/#\[/g, "&#35;[").replace(/\]#/g, "]&#35;");
const dec = (s) => s.replace(/&#35;\[/g, "#[").replace(/\]&#35;/g, "]#");

export function parseNotebook(text) {
  const nb = { title: "", seed: 1, cells: [] };
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  let cur = null;
  const flush = () => {
    if (!cur) return;
    let src = cur.lines.join("\n").replace(/^\n+|\s+$/g, "");
    if (cur.type === "md") src = dec(src.replace(/^#\[\n?/, "").replace(/\n?\]#$/, ""));
    if (cur.type !== "code" || src || cur.marked) nb.cells.push(cell(cur.type, src, cur.meta));
    cur = null;
  };
  for (const line of lines) {
    const m = /^#%%\s*(notebook|md|code)?\s*(\{.*\})?\s*$/.exec(line);
    if (m) {
      flush();
      let meta = {};
      try { meta = m[2] ? JSON.parse(m[2]) : {}; } catch { /* a broken header is an empty one */ }
      if (m[1] === "notebook") { if (typeof meta.title === "string") nb.title = meta.title; if (Number.isInteger(meta.seed)) nb.seed = meta.seed; }
      else cur = { type: m[1] === "md" ? "md" : "code", meta, lines: [], marked: true };
    } else {
      if (!cur) { if (!line.trim()) continue; cur = { type: "code", meta: {}, lines: [], marked: false }; }
      cur.lines.push(line);
    }
  }
  flush();
  return nb;
}

export function serializeNotebook(nb) {
  const out = [`#%% notebook ${JSON.stringify({ title: nb.title, seed: nb.seed })}`, ""];
  for (const c of nb.cells) {
    const meta = c.meta && Object.keys(c.meta).length ? " " + JSON.stringify(c.meta) : "";
    out.push(`#%% ${c.type}${meta}`);
    out.push(c.type === "md" ? `#[\n${enc(c.source)}\n]#` : c.source.replace(/\s+$/, ""), "");
  }
  return out.join("\n");
}

/** Small, stable hash of a text (FNV-1a), used to know if a cell changed and to compare two runs. */
export function hashText(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, "0");
}
