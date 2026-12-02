// US-08 reader (settings, progress) and US-09 language switch on the same segment (plan §6.3, §6.4).
import { api, getToken } from "../api.js";
import { requireAuth } from "../auth.js";
import { API_BASE, USE_MOCKS, href } from "../config.js";
import { debounce, el, langName, param, renderError, renderLoading, toast } from "../ui.js";

const DEFAULT_SETTINGS = { font_family: "serif", font_size: 18, theme: "light", line_height: "1.60" };
const FONTS = { serif: "var(--font-serif)", sans: "var(--font-sans)", mono: "var(--font-mono)" };
const SETTINGS_KEY = "mb_reader_settings";

const bar = document.getElementById("reader-bar");
const main = document.getElementById("main");
const statusLine = document.getElementById("reader-status");
const bookId = param("book");

const state = {
  book: null, // GET /books/{id}/
  lang: null, // language currently on screen
  editions: {}, // lang -> content response (cache)
  anchorKey: null, // first visible segment (§6.3 p.1)
  settings: { ...DEFAULT_SETTINGS, ...readCachedSettings() },
  savedKey: null, // last progress sent to the server
};

let observer = null;
let langSelect = null;
let panel = null;

applySettings(state.settings);
if (requireAuth(null, main)) open();

/* ---------- opening (§6.4) ---------- */
async function open() {
  if (!bookId) return renderError(main, { message: "No book selected." });
  const stop = renderLoading(main, 8);
  try {
    const [settings, progress, book] = await Promise.all([
      api.get("/reader/settings/").catch(() => null),
      api.get(`/reader/${bookId}/progress/`).catch(() => null), // NOT_OWNED surfaces via content below
      api.get(`/books/${bookId}/`),
    ]);
    state.book = book;
    if (settings) {
      state.settings = { ...DEFAULT_SETTINGS, ...settings };
      cacheSettings();
      applySettings(state.settings);
    }
    document.title = `${book.title} · Reader`;

    const urlLang = param("lang");
    let lang = urlLang || progress?.language || book.original_language;
    let content;
    try {
      content = await loadEdition(lang);
    } catch (err) {
      if (err.code !== "EDITION_NOT_FOUND") throw err;
      toast(`No ${langName(lang)} edition — opening the original.`, "info");
      lang = book.original_language;
      content = await loadEdition(lang);
    }
    stop();
    renderBar();
    renderText(content);

    const hashKey = decodeURIComponent((location.hash.match(/^#seg=(.+)$/) || [])[1] || "");
    const target = [hashKey, progress?.segment_key].find((k) => k && hasKey(content, k));
    if (target) scrollToKey(target, false);
    state.savedKey = progress ? `${progress.language}:${progress.segment_key}` : null;
    updateUrl();
    prefetchEditions();
  } catch (err) {
    stop();
    if (err.code === "NOT_OWNED") return renderNotOwned();
    renderBarMinimal();
    renderError(main, err, open);
  }
}

async function loadEdition(lang) {
  if (state.editions[lang]) return state.editions[lang];
  const content = await api.get(`/reader/${bookId}/content/?lang=${encodeURIComponent(lang)}`);
  state.editions[content.language] = content;
  return content;
}

function prefetchEditions() {
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 300));
  idle(async () => {
    for (const ed of state.book.editions) {
      if (!state.editions[ed.language]) await loadEdition(ed.language).catch(() => {});
    }
  });
}

const hasKey = (content, key) => content.segments.some((s) => s.key === key);

/* ---------- rendering ---------- */
function renderNotOwned() {
  renderBarMinimal();
  main.replaceChildren(
    el("div", { class: "state" }, [
      el("h1", {}, "You don't own this book"),
      el("p", {}, "Buy it once to read every language edition."),
      el("a", { class: "btn btn-primary", href: href(`book.html?id=${bookId}#buy`) }, "Buy"),
      el("a", { class: "btn", href: href(`sample.html?id=${bookId}`) }, "Read sample"),
    ]),
  );
  statusLine.textContent = "";
}

function renderBarMinimal() {
  bar.replaceChildren(el("a", { class: "btn btn-link", href: href("library.html") }, "← Library"));
}

function renderBar() {
  langSelect = el("select", { id: "reader-lang", class: "input", "aria-label": "Language (Alt+L)" }, [
    ...state.book.editions.map((e) => el("option", { value: e.language }, e.language_name)),
    ...state.book.missing_languages.map((m) => el("option", { value: m.language, disabled: true }, missingLabel(m))),
  ]);
  langSelect.addEventListener("change", () => switchLanguage(langSelect.value));

  const aa = el("button", { class: "btn", type: "button", "aria-expanded": "false", "aria-controls": "settings-panel", title: "Text settings" }, "Aa");
  panel = buildSettingsPanel();
  aa.addEventListener("click", () => togglePanel(aa));

  let req = null;
  if (state.book.missing_languages.length) {
    req = el("button", { class: "btn", type: "button", "aria-expanded": "false", "aria-controls": "request-panel", title: "Request a translation" }, [
      el("span", { "aria-hidden": "true" }, "＋"),
      el("span", { class: "hide-narrow" }, " Request translation"),
      el("span", { class: "visually-hidden show-narrow-sr" }, "Request translation"),
    ]);
    requestPanel = el("div", { id: "request-panel", class: "settings-panel", role: "dialog", "aria-label": "Request a translation", hidden: true });
    req.addEventListener("click", () => toggleRequestPanel(req));
    renderRequestPanel();
  }

  bar.replaceChildren(...[
    el("a", { class: "btn btn-link", href: href("library.html"), "aria-label": "Back to library" }, ["←", el("span", { class: "hide-narrow" }, " Library")]),
    el("span", { class: "reader-title", title: state.book.title }, state.book.title),
    el("label", { for: "reader-lang", class: "visually-hidden" }, "Language"),
    langSelect,
    req,
    aa,
    panel,
    requestPanel,
  ].filter(Boolean));
}

/* ---------- translation demand in the reader (US-10A, US-10B) ---------- */
let requestPanel = null;

function missingLabel(m) {
  return `${m.language_name} — Unavailable · ${m.request_count} ${m.request_count === 1 ? "request" : "requests"}`;
}

function renderRequestPanel() {
  requestPanel.replaceChildren(
    el("p", { class: "muted" }, "Not available yet. Tell the author you want it — the text you are reading stays on screen."),
    ...state.book.missing_languages.map((m) =>
      el("div", { class: "stack", style: "margin-bottom:var(--space-3)" }, [
        el("div", {}, [el("strong", {}, m.language_name), " · ",
          el("span", { class: "demand-count", "aria-live": "polite" }, `${m.request_count} ${m.request_count === 1 ? "reader wants" : "readers want"} this`)]),
        m.requested_by_me
          ? el("button", { class: "btn", type: "button", disabled: true }, "Requested ✓")
          : el("button", { class: "btn btn-primary", type: "button", onclick: (e) => requestTranslation(m, e.currentTarget) },
              `Request ${m.language_name} translation`),
      ]),
    ),
  );
}

async function requestTranslation(m, btn) {
  btn.disabled = true;
  try {
    const res = await api.post(`/books/${bookId}/translation-requests/`, { language: m.language });
    m.requested_by_me = true;
    m.request_count = res.request_count;
    try {
      for (const d of await api.get(`/books/${bookId}/demand/`)) {
        const x = state.book.missing_languages.find((y) => y.language === d.language);
        if (x) Object.assign(x, d);
      }
    } catch {
      /* keep the POST's numbers */
    }
    for (const x of state.book.missing_languages) {
      const opt = langSelect.querySelector(`option[value="${x.language}"]`);
      if (opt) opt.textContent = missingLabel(x);
    }
    renderRequestPanel();
    requestPanel.querySelector("button")?.focus();
    toast(res.created ? "Request saved — thank you!" : "You have already requested this translation.", "success");
  } catch (err) {
    btn.disabled = false;
    toast(err.code === "LANGUAGE_AVAILABLE" ? "This language is already available." : err.message, "error");
  }
}

function toggleRequestPanel(button, force) {
  const open = force ?? requestPanel.hidden;
  if (open && panel && !panel.hidden) togglePanel(bar.querySelector('[aria-controls="settings-panel"]'), false);
  requestPanel.hidden = !open;
  button.setAttribute("aria-expanded", String(open));
  if (open) requestPanel.querySelector("button:not([disabled])")?.focus();
  else button.focus();
}

function renderText(content) {
  state.lang = content.language;
  if (langSelect) langSelect.value = content.language;
  document.documentElement.lang = content.language;
  const article = el("article", { class: "reader-text", lang: content.language, "aria-label": content.edition_title || state.book.title },
    content.segments.map((s) =>
      el("section", { class: "seg", id: `seg-${s.key}`, dataset: { key: s.key, order: s.order } },
        s.text.split(/\n\n+/).map((p) => el("p", {}, p))),
    ),
  );
  const alert = main.querySelector(".reader-alert");
  main.replaceChildren(...[alert, article].filter(Boolean));
  observeAnchors(article);
  if (!state.anchorKey || !hasKey(content, state.anchorKey)) state.anchorKey = content.segments[0]?.key || null;
  updateStatus();
}

/* ---------- anchor tracking (§6.3 p.1) ---------- */
function observeAnchors(article) {
  if (observer) observer.disconnect();
  const visible = new Set();
  observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target));
      const first = [...article.children].find((s) => visible.has(s));
      if (first && first.dataset.key !== state.anchorKey) {
        state.anchorKey = first.dataset.key;
        updateStatus();
        updateUrl();
        saveProgressSoon();
      }
    },
    { rootMargin: "-64px 0px -60% 0px" },
  );
  [...article.children].forEach((s) => observer.observe(s));
}

/** Same rule as the observer, computed synchronously (IO callbacks can lag behind a fast scroll). */
function measureAnchor() {
  const top = 64;
  const bottom = window.innerHeight * 0.4;
  const segs = document.querySelectorAll(".reader-text .seg");
  for (const s of segs) {
    const r = s.getBoundingClientRect();
    if (r.bottom > top && r.top < bottom) return s.dataset.key;
  }
  return state.anchorKey;
}

function updateStatus() {
  const content = state.editions[state.lang];
  if (!content) return;
  const seg = content.segments.find((s) => s.key === state.anchorKey);
  const n = seg ? content.segments.indexOf(seg) + 1 : 1;
  statusLine.textContent = `Segment ${n} / ${content.segments.length} · ${langName(state.lang)}`;
}

function updateUrl() {
  const key = state.anchorKey ? `#seg=${encodeURIComponent(state.anchorKey)}` : "";
  const extra = USE_MOCKS && param("mock") ? "&mock=1" : "";
  history.replaceState(null, "", `?book=${bookId}&lang=${state.lang}${extra}${key}`);
}

function scrollToKey(key, flash = true) {
  const node = document.getElementById(`seg-${key}`);
  if (!node) return;
  node.scrollIntoView({ block: "start" });
  state.anchorKey = key;
  updateStatus();
  if (flash) {
    node.classList.add("seg--flash");
    setTimeout(() => node.classList.remove("seg--flash"), 1500);
  }
}

/* ---------- language switch (§6.3 p.2) ---------- */
let switching = false;
async function switchLanguage(to) {
  const from = state.lang;
  if (to === from || switching) return;
  switching = true;
  const key = (state.anchorKey = measureAnchor());
  const t0 = performance.now();
  langSelect.disabled = true;
  try {
    let content = state.editions[to];
    let present;
    if (content) {
      present = hasKey(content, key);
    } else {
      try {
        await api.get(`/reader/${bookId}/segments/${encodeURIComponent(key)}/?lang=${encodeURIComponent(to)}`);
        present = true;
      } catch (err) {
        if (err.code !== "SEGMENT_NOT_FOUND") throw err;
        present = false;
      }
      if (present) content = await loadEdition(to);
    }

    if (!present) {
      showAlignmentError(to);
      langSelect.value = from;
      return;
    }
    clearAlignmentError();
    renderText(content);
    scrollToKey(key, true);
    updateUrl();
    saveProgressNow();
  } catch (err) {
    langSelect.value = from;
    toast(err.message, "error");
  } finally {
    const ms = Math.round(performance.now() - t0);
    console.info("[switch]", from, to, key, `${ms}ms`);
    if (ms > 2000) toast(`Switching took ${(ms / 1000).toFixed(1)} s`, "error");
    langSelect.disabled = false;
    langSelect.focus();
    switching = false;
  }
}

function showAlignmentError(lang) {
  clearAlignmentError();
  main.prepend(
    el("div", { class: "banner banner-error reader-alert", role: "alert" }, [
      `Alignment error: this passage is missing in ${langName(lang)}. You stay on the current text. `,
      el("button", { class: "btn btn-link", type: "button", onclick: clearAlignmentError }, "Dismiss"),
    ]),
  );
}

function clearAlignmentError() {
  main.querySelector(".reader-alert")?.remove();
}

/* ---------- progress (§6.4) ---------- */
function progressBody() {
  return { language: state.lang, segment_key: state.anchorKey };
}

async function saveProgressNow() {
  if (!state.anchorKey || !state.lang) return;
  const sig = `${state.lang}:${state.anchorKey}`;
  if (sig === state.savedKey) return;
  try {
    await api.put(`/reader/${bookId}/progress/`, progressBody());
    state.savedKey = sig;
  } catch {
    /* retried on the next anchor change */
  }
}

const saveProgressSoon = debounce(saveProgressNow, 1500);

window.addEventListener("pagehide", () => {
  if (USE_MOCKS || !state.anchorKey || !getToken()) return;
  if (`${state.lang}:${state.anchorKey}` === state.savedKey) return;
  fetch(`${API_BASE}/reader/${bookId}/progress/`, {
    method: "PUT",
    keepalive: true,
    headers: { "Content-Type": "application/json", Authorization: `Token ${getToken()}` },
    body: JSON.stringify(progressBody()),
  });
});

/* ---------- settings (§6.4) ---------- */
function readCachedSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") || {};
  } catch {
    return {};
  }
}

function cacheSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
}

function applySettings(s) {
  const body = document.body;
  body.style.setProperty("--reader-font", FONTS[s.font_family] || FONTS.serif);
  body.style.setProperty("--reader-size", `${s.font_size}px`);
  body.style.setProperty("--reader-lh", String(Number(s.line_height)));
  body.classList.remove("theme-sepia", "theme-dark");
  if (s.theme !== "light") body.classList.add(`theme-${s.theme}`);
  document.documentElement.classList.remove("pre-theme-sepia", "pre-theme-dark");
}

const pushSettings = debounce(async () => {
  try {
    await api.put("/reader/settings/", state.settings);
  } catch (err) {
    toast(err.message, "error");
  }
}, 500);

function changeSetting(patch) {
  const anchor = state.anchorKey;
  Object.assign(state.settings, patch);
  applySettings(state.settings);
  cacheSettings();
  pushSettings();
  if (anchor) document.getElementById(`seg-${anchor}`)?.scrollIntoView({ block: "start" });
  refreshPanel();
}

function buildSettingsPanel() {
  const group = (legend, items) =>
    el("fieldset", {}, [el("legend", {}, legend), el("div", { class: "seg-group" }, items)]);
  const choice = (name, value, label) =>
    el("button", { class: "btn", type: "button", dataset: { name, value }, onclick: () => changeSetting({ [name]: value }) }, label);

  const sizeOut = el("output", { id: "size-out", "aria-live": "polite" });
  const lh = el("input", { id: "lh", type: "range", min: "1.2", max: "2", step: "0.1" });
  lh.addEventListener("input", () => changeSetting({ line_height: Number(lh.value).toFixed(2) }));

  const p = el("div", { id: "settings-panel", class: "settings-panel", role: "dialog", "aria-label": "Text settings", hidden: true }, [
    group("Font", [choice("font_family", "serif", "Serif"), choice("font_family", "sans", "Sans"), choice("font_family", "mono", "Mono")]),
    group("Size", [
      el("button", { class: "btn", type: "button", "aria-label": "Smaller text", onclick: () => changeSetting({ font_size: Math.max(14, state.settings.font_size - 2) }) }, "A−"),
      sizeOut,
      el("button", { class: "btn", type: "button", "aria-label": "Larger text", onclick: () => changeSetting({ font_size: Math.min(28, state.settings.font_size + 2) }) }, "A+"),
    ]),
    group("Theme", [choice("theme", "light", "Light"), choice("theme", "sepia", "Sepia"), choice("theme", "dark", "Dark")]),
    el("fieldset", {}, [el("legend", {}, el("label", { for: "lh" }, "Line height")), lh]),
  ]);
  p._refs = { sizeOut, lh };
  return p;
}

function refreshPanel() {
  if (!panel) return;
  panel.querySelectorAll("button[data-name]").forEach((b) => {
    b.setAttribute("aria-pressed", String(String(state.settings[b.dataset.name]) === b.dataset.value));
  });
  panel._refs.sizeOut.textContent = `${state.settings.font_size}px`;
  panel._refs.lh.value = String(Number(state.settings.line_height));
}

function togglePanel(button, force) {
  const open = force ?? panel.hidden;
  if (open && requestPanel && !requestPanel.hidden) toggleRequestPanel(bar.querySelector('[aria-controls="request-panel"]'), false);
  panel.hidden = !open;
  button.setAttribute("aria-expanded", String(open));
  if (open) {
    refreshPanel();
    panel.querySelector("button")?.focus();
  } else button.focus();
}

/* ---------- keyboard (§6.3 p.5) ---------- */
document.addEventListener("keydown", (e) => {
  if (e.altKey && (e.key === "l" || e.key === "L" || e.code === "KeyL")) {
    e.preventDefault();
    langSelect?.focus();
  } else if (e.key === "Escape" && panel && !panel.hidden) {
    togglePanel(bar.querySelector('[aria-controls="settings-panel"]'), false);
  } else if (e.key === "Escape" && requestPanel && !requestPanel.hidden) {
    toggleRequestPanel(bar.querySelector('[aria-controls="request-panel"]'), false);
  }
});
