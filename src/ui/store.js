// What the browser keeps between visits: the notebook, the data files, the language and the panel.
const KEY = "vellolab.v1";
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch { return {}; } };
let cache = read();
let timer = null;
export const get = (name, fallback) => (cache[name] === undefined ? fallback : cache[name]);
export function set(name, value) {
  cache[name] = value;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { timer = null; try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* full or blocked: the notebook still works */ } }, 300);
}
export function flush() { if (timer) { clearTimeout(timer); timer = null; } try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* nothing to do */ } }
