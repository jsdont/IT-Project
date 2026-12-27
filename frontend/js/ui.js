// UI helpers. All user-provided strings go through textContent (never innerHTML).
import {API_BASE} from "./config.js";

export const qs = (sel, root = document) => root.querySelector(sel);
export const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/**
 * el("a", {href, class, onclick}, children)
 * children: string | Node | array of them (null/false skipped). Strings become text nodes.
 */
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (k === "class") node.className = v;
    else if (k === "dataset") Object.assign(node.dataset, v);
    else if (v === true) node.setAttribute(k, "");
    else node.setAttribute(k, String(v));
  }
  const list = Array.isArray(children) ? children : [children];
  for (const c of list) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

export function param(name) {
  return new URLSearchParams(location.search).get(name);
}

export const LANG_NAMES = { en: "English", ru: "Русский", kk: "Қазақша" };
export const langName = (code) => LANG_NAMES[code] || code;

export function formatPrice(price, currency = "USD") {
  const n = Number(price);
  if (currency === "USD") return n === 0 ? "Free" : `$${n.toFixed(2)}`;
  return `${n.toFixed(2)} ${currency}`;
}

/** Skeleton shown only if loading takes longer than 150 ms. Returns a cancel function. */
export function renderLoading(container, lines = 4) {
  const timer = setTimeout(() => {
    const box = el("div", { class: "panel", "aria-busy": "true", "aria-label": "Loading" });
    for (let i = 0; i < lines; i++) {
      box.append(el("div", { class: "skeleton", style: `width:${90 - i * 12}%` }));
    }
    container.replaceChildren(box);
  }, 150);
  return () => clearTimeout(timer);
}

export function renderEmpty(container, text, action) {
  const kids = [el("p", {}, text)];
  if (action) {
    kids.push(
      action.href
        ? el("a", { class: "btn", href: action.href }, action.label)
        : el("button", { class: "btn", type: "button", onclick: action.onClick }, action.label),
    );
  }
  container.replaceChildren(el("div", { class: "state" }, kids));
}

export function renderError(container, err, onRetry) {
  const kids = [el("p", { class: "state-error", role: "alert" }, err?.message || "Something went wrong.")];
  if (onRetry) kids.push(el("button", { class: "btn", type: "button", onclick: onRetry }, "Retry"));
  container.replaceChildren(el("div", { class: "state" }, kids));
}

let toastBox;
export function toast(message, type = "info") {
  if (!toastBox) {
    toastBox = el("div", { class: "toasts", "aria-live": "polite", role: "status" });
    document.body.append(toastBox);
  }
  const t = el("div", { class: `toast toast-${type}` }, message);
  toastBox.append(t);
  setTimeout(() => t.remove(), 3000);
}

/** Show DRF-style field errors ({field: [msg]}) under matching inputs (name=field). */
export function setFieldErrors(form, details = {}) {
  clearFieldErrors(form);
  let first = null;
  for (const [field, msgs] of Object.entries(details || {})) {
    const input = form.querySelector(`[name="${CSS.escape(field)}"]`);
    const text = Array.isArray(msgs) ? msgs.join(" ") : String(msgs);
    if (!input) {
      const general = form.querySelector(".form-error");
      if (general) general.textContent = text;
      continue;
    }
    const wrap = input.closest(".field") || input.parentElement;
    wrap.classList.add("has-error");
    const id = `${input.id || field}-error`;
    const msg = el("div", { class: "field-error", id }, text);
    wrap.append(msg);
    input.setAttribute("aria-invalid", "true");
    const hints = (input.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
    input.setAttribute("aria-describedby", [...new Set([...hints, id])].join(" "));
    first = first || input;
  }
  if (first) first.focus();
}

export function clearFieldErrors(form) {
  qsa(".field-error:not(.form-error)", form).forEach((n) => n.remove());
  qsa(".has-error", form).forEach((n) => n.classList.remove("has-error"));
  qsa("[aria-invalid]", form).forEach((n) => {
    n.removeAttribute("aria-invalid");
    const errorId = (n.id || n.name) + "-error";
    const hints = (n.getAttribute("aria-describedby") || "").split(/\s+/).filter(id => id && id !== errorId);
    if (hints.length) n.setAttribute("aria-describedby", hints.join(" "));
    else n.removeAttribute("aria-describedby");
  });
  const general = form.querySelector(".form-error");
  if (general) general.textContent = "";
}

const demoCovers = new Map([
  ["A. Nurlan/Steppe Morning", "steppe-cover.webp"],
  ["S. Bekova/Аул под звёздами", "aul-cover.webp"],
]);
let editionIndex;
export async function classicInfo(title, authorName) {
  if (!editionIndex) {
    editionIndex = fetch(new URL("../assets/classics/catalog.json", import.meta.url))
      .then(response => response.ok ? response.json() : []).catch(() => []);
  }
  return (await editionIndex).find(item => item.title === title && item.author === authorName);
}

export function coverImg(url, title, authorName) {
  const fallback = demoCovers.get(authorName + "/" + title);
  const source = url ? new URL(url, API_BASE).href :
    new URL("../assets/" + (fallback || "placeholder-cover.svg"), import.meta.url).href;
  const img = el("img", {class:"cover", src:source, alt:url || fallback ? `Cover of ${title}` : "", loading:"lazy"});
  img.addEventListener("error", () => {
    img.src = new URL("../assets/placeholder-cover.svg", import.meta.url).href;
    img.alt = "";
  }, { once: true });
  if (!url && !fallback) classicInfo(title, authorName).then(info => {
    if (!info) return;
    img.src = new URL("../assets/classics/" + info.slug + ".svg", import.meta.url).href;
    img.alt = "Cover of " + title;
  });
  return img;
}

export function debounce(fn, ms) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

/** Simple accessible modal. Returns {close}. Focus is trapped; Esc closes. */
export function openModal(content, { label, onClose } = {}) {
  const previous = document.activeElement;
  const modal = el("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-label": label || "Dialog" }, content);
  const backdrop = el("div", { class: "modal-backdrop" }, modal);
  function close() {
    backdrop.remove();
    document.removeEventListener("keydown", onKey);
    if (previous && previous.focus) previous.focus();
    if (onClose) onClose();
  }
  function onKey(e) {
    if (e.key === "Escape") close();
    if (e.key === "Tab") {
      const f = qsa("button:not([disabled]), a[href], input, select, textarea", modal);
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        last.focus();
        e.preventDefault();
      } else if (!e.shiftKey && document.activeElement === last) {
        first.focus();
        e.preventDefault();
      }
    }
  }
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
  });
  document.addEventListener("keydown", onKey);
  document.body.append(backdrop);
  const firstFocusable = modal.querySelector("button, a[href], input");
  if (firstFocusable) firstFocusable.focus();
  return { close, modal };
}
