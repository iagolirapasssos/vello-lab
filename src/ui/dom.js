// Small helpers: no framework, so every element here is made by hand.
export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = String(v);
    else if (k === "html") node.innerHTML = v; // only for text written in this file
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (k === "dataset") Object.assign(node.dataset, v);
    else if (v === true) node.setAttribute(k, "");
    else node.setAttribute(k, String(v));
  }
  for (const c of children.flat(3)) if (c !== null && c !== undefined && c !== false) node.append(c.nodeType ? c : document.createTextNode(String(c)));
  return node;
}
/** A Material Symbols icon (never an emoji). */
export const icon = (name, cls) => h("span", { class: "icon" + (cls ? " " + cls : ""), "aria-hidden": "true", text: name });
export const button = (label, props = {}, name) => h("button", { type: "button", ...props, class: (props.class || "btn") }, name ? icon(name) : null, label ? h("span", { text: label }) : null);
export const clear = (node) => { while (node.firstChild) node.firstChild.remove(); return node; };
export function dialog(title, body, actions) {
  const back = h("div", { class: "modal-back", onclick: (e) => { if (e.target === back) close(); } });
  const close = () => { back.remove(); document.removeEventListener("keydown", esc); };
  const esc = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", esc);
  const box = h("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-label": title },
    h("header", { class: "modal-head" }, h("h2", { text: title }), h("button", { class: "icon-btn", type: "button", onclick: close, title: "Close" }, icon("close"))),
    h("div", { class: "modal-body" }, body),
    actions ? h("footer", { class: "modal-foot" }, actions(close)) : null);
  back.append(box);
  document.body.append(back);
  const first = box.querySelector("input, select, textarea, button.primary");
  if (first) setTimeout(() => first.focus(), 30);
  return close;
}
