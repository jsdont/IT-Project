import { api } from "../api.js";
import { getUser, requireAuth } from "../auth.js";
import { USE_DEMO, href } from "../config.js";
import { rememberReaderEdit } from "../demo/reader-recovery.js";
import { renderDemand } from "../demand.js";
import { el, langName, renderEmpty, renderError, renderLoading, toast } from "../ui.js";

const byId = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const bookId = query.get("book");
const readerPath = `/reader/${encodeURIComponent(bookId)}/`;
const defaults = { font_family: "serif", font_size: 18, line_height: "1.60", theme: "light" };
const fonts = {
  serif: 'Georgia, Cambria, "Times New Roman", serif',
  sans: 'system-ui, "Segoe UI", Arial, sans-serif',
  mono: 'ui-monospace, Consolas, "Courier New", monospace',
};
const languageSelect = byId("language");
const article = byId("passages");
const segmentsToggle = byId("segments-toggle");
const editions = new Map();
const loadingEditions = new Map();
let book;
let current;
let settings = { ...defaults };
let anchorKey = null;
let observer;
let scrollFrame;
let switchVersion = 0;
let flashTimer;
let ready = false;

// Serialize debounced writes so a slow, older save cannot overwrite the latest passage or settings.
function savesFor(path, delay, label) {
  const demoOwner = USE_DEMO && getUser()?.id;
  let pending = null;
  let timer;
  let active = false;
  async function flush() {
    clearTimeout(timer);
    if (active || !pending) return;
    const edit = pending;
    pending = null;
    active = true;
    try {
      await api.put(path, edit.body, { keepalive: true, demoReaderOwner: edit.owner });
    } catch (error) {
      if (!pending) {
        pending = edit;
        toast(`Could not save ${label}. ${error.message}`, "error");
        active = false;
        return;
      }
    }
    active = false;
    if (pending) void flush();
  }
  return {
    set(body, immediate = false) {
      const recorded = demoOwner && rememberReaderEdit(demoOwner, path, body);
      pending = { body: { ...body }, owner: recorded ? demoOwner : null };
      clearTimeout(timer);
      if (immediate) void flush();
      else timer = setTimeout(flush, delay);
    },
    onExit() {
      clearTimeout(timer);
      if (pending) {
        // Start the actual keepalive fetch inside the lifecycle event, before the document goes away.
        const edit = pending;
        pending = null;
        void api.put(path, edit.body, { keepalive: true, demoReaderOwner: edit.owner }).catch(() => {});
      }
    },
  };
}
const saveProgress = savesFor(readerPath + "progress/", 1500, "your reading position");
const saveSettings = savesFor("/reader/settings/", 500, "your reading settings");

function normalizeSettings(value = {}) {
  const family = Object.hasOwn(fonts, value.font_family) ? value.font_family : defaults.font_family;
  const size = Number(value.font_size);
  const height = Number(value.line_height);
  return {
    font_family: family,
    font_size: Number.isInteger(size) && size >= 14 && size <= 28 ? size : defaults.font_size,
    line_height: height >= 1.2 && height <= 2 ? height.toFixed(2) : defaults.line_height,
    theme: ["light", "sepia", "dark"].includes(value.theme) ? value.theme : defaults.theme,
  };
}

function applySettings(value) {
  settings = normalizeSettings(value);
  const page = document.body;
  page.classList.remove("theme-light", "theme-sepia", "theme-dark");
  page.classList.add("theme-" + settings.theme);
  page.style.setProperty("--reader-font", fonts[settings.font_family]);
  page.style.setProperty("--reader-size", settings.font_size + "px");
  page.style.setProperty("--reader-lh", settings.line_height);
  byId("font-family").value = settings.font_family;
  byId("font-size").value = settings.font_size + " px";
  byId("smaller").disabled = settings.font_size <= 14;
  byId("larger").disabled = settings.font_size >= 28;
  byId("line-height").value = settings.line_height;
  byId("line-value").value = settings.line_height;
  document.querySelector(`input[name="theme"][value="${settings.theme}"]`).checked = true;
}
function changeSettings(change) {
  applySettings({ ...settings, ...change });
  try { localStorage.setItem("mb_reader_settings", JSON.stringify(settings)); } catch { /* storage unavailable */ }
  saveSettings.set(settings);
}

function showNotice(message, retry) {
  const box = byId("switch-error");
  box.replaceChildren(el("span", {}, message));
  if (retry) box.append(el("button", { type: "button", onclick: retry }, "Retry"));
  box.append(el("button", { type: "button", "aria-label": "Dismiss message", onclick: () => { box.hidden = true; } }, "×"));
  box.hidden = false;
}

async function getEdition(language) {
  if (editions.has(language)) return editions.get(language);
  if (!loadingEditions.has(language)) {
    const load = api.get(`${readerPath}content/?lang=${encodeURIComponent(language)}`).then((data) => {
      editions.set(data.language, data);
      return data;
    }).finally(() => loadingEditions.delete(language));
    loadingEditions.set(language, load);
  }
  return loadingEditions.get(language);
}

function languageOptions(missing) {
  const available = current.available_languages.map((code) => el("option", { value: code }, langName(code)));
  const unavailable = missing.map((item) => el("option", { value: item.language, disabled: true },
    `${item.language_name || langName(item.language)} · Unavailable · ${item.request_count} requests`));
  languageSelect.replaceChildren(...available, ...unavailable);
  languageSelect.value = current.language;
  byId("demand-button").hidden = byId("footer-demand").hidden = !missing.length;
}

function recordAnchor(key, immediate = false) {
  if (!key || (!immediate && key === anchorKey)) return;
  const index = current.segments.findIndex((segment) => segment.key === key);
  if (index < 0) return;
  anchorKey = key;
  const count = current.segments.length;
  byId("position-number").textContent = `${index + 1} / ${count}`;
  byId("position-meter").max = count;
  byId("position-meter").value = index + 1;
  byId("prev-segment").disabled = index === 0;
  byId("next-segment").disabled = index + 1 === count;
  const url = new URL(location.href);
  url.searchParams.set("lang", current.language);
  url.hash = new URLSearchParams({ seg: key }).toString();
  history.replaceState(history.state, "", url);
  saveProgress.set({ language: current.language, segment_key: key }, immediate);
}

// Select the first passage beginning in the observation band. A long passage spanning the whole
// band stays active until the following one reaches it. Binary search also handles book-length text.
function visibleKey() {
  if (!article.children.length) return null;
  const segments = article.children;
  let left = 0;
  let right = segments.length;
  while (left < right) {
    const middle = (left + right) >>> 1;
    if (segments[middle].getBoundingClientRect().top < 63) left = middle + 1;
    else right = middle;
  }
  const next = segments[left];
  if (next && next.getBoundingClientRect().top <= Math.max(65, innerHeight * .4)) return next.dataset.key;
  return segments[Math.max(0, left - 1)].dataset.key;
}
function trackScroll() {
  if (!ready || scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    if (ready) recordAnchor(visibleKey());
  });
}

function drawEdition(edition) {
  observer?.disconnect();
  current = edition;
  article.lang = edition.language;
  const nodes = edition.segments.map((segment) => el("section", {
    class: "seg", id: "seg-" + segment.key, dataset: { key: segment.key },
  }, [
    el("div", { class: "segment-label", lang: "en" }, `Segment ${segment.order}`),
    el("p", {}, segment.text),
  ]));
  article.replaceChildren(...nodes);
  byId("book-title").textContent = edition.edition_title || book.title;
  byId("book-title").lang = edition.language;
  byId("bar-title").textContent = edition.edition_title || book.title;
  byId("bar-title").lang = edition.language;
  byId("edition-caption").textContent = langName(edition.language);
  byId("edition-count").textContent = ` · ${edition.segments.length} ${edition.segments.length === 1 ? "segment" : "segments"}`;
  document.title = `${edition.edition_title || book.title} · Reader`;
  languageSelect.value = edition.language;
  if (observer) nodes.forEach((node) => observer.observe(node));
}

function toggleSegments() {
  // Keep the active passage in place when labels above it change the page height.
  const segment = byId("seg-" + visibleKey());
  const reference = segment.getBoundingClientRect().top < 63 ? segment.querySelector("p") : segment;
  const before = reference.getBoundingClientRect().top;
  const visible = document.body.classList.toggle("show-segments");
  segmentsToggle.setAttribute("aria-pressed", String(visible));
  segmentsToggle.title = visible ? "Hide segment boundaries" : "Show segment boundaries";
  window.scrollBy(0, reference.getBoundingClientRect().top - before);
}

function scrollToKey(key, highlight = false) {
  const segment = document.getElementById("seg-" + key);
  if (!segment) return;
  segment.scrollIntoView({ block: "start", behavior: "instant" });
  if (highlight) {
    clearTimeout(flashTimer);
    article.querySelector(".seg--flash")?.classList.remove("seg--flash");
    segment.classList.add("seg--flash");
    flashTimer = setTimeout(() => segment.classList.remove("seg--flash"), 1500);
  }
}

async function switchTo(target) {
  const version = ++switchVersion;
  const started = performance.now();
  const from = current.language;
  if (from === target || !anchorKey) {
    languageSelect.removeAttribute("aria-busy");
    return;
  }
  const key = visibleKey() || anchorKey;
  byId("switch-error").hidden = true;
  languageSelect.setAttribute("aria-busy", "true");
  try {
    const next = await getEdition(target);
    if (version !== switchVersion) return;
    if (next.language !== target || !next.segments.some((segment) => segment.key === key)) {
      showNotice(`Alignment error: this passage is missing in ${langName(target)}. You stay on the current text.`);
      return;
    }
    drawEdition(next);
    scrollToKey(key, true);
    recordAnchor(key, true);
    await new Promise(requestAnimationFrame);
    const elapsed = Math.round(performance.now() - started);
    console.info("[switch]", from, target, key, elapsed + "ms");
    if (elapsed > 2000) toast("Language switching took longer than two seconds.", "info");
  } catch (error) {
    if (version !== switchVersion) return;
    if (error.code === "SEGMENT_NOT_FOUND") {
      showNotice(`Alignment error: this passage is missing in ${langName(target)}. You stay on the current text.`);
    } else {
      showNotice(error.message, () => switchTo(target));
    }
  } finally {
    if (version === switchVersion) {
      languageSelect.value = current.language;
      languageSelect.removeAttribute("aria-busy");
    }
  }
}

function step(direction) {
  const index = current.segments.findIndex((segment) => segment.key === anchorKey);
  const target = current.segments[index + direction];
  if (target) {
    scrollToKey(target.key);
    recordAnchor(target.key);
  }
}

async function start() {
  if (!requireAuth()) return;
  const state = byId("load-state");
  if (!bookId) {
    renderEmpty(state, "Choose a book from your library to start reading.", { href: href("library.html"), label: "My library" });
    return;
  }
  const cancelLoading = renderLoading(state);
  try {
    const [profile, progress, detail] = await Promise.all([
      api.get("/reader/settings/"), api.get(readerPath + "progress/"), api.get(`/books/${encodeURIComponent(bookId)}/`),
    ]);
    book = detail;
    applySettings(profile);
    try { localStorage.setItem("mb_reader_settings", JSON.stringify(settings)); } catch { /* storage unavailable */ }
    const preferred = getUser()?.preferred_language;
    const preferredEdition = book.editions?.find(item => item.language === preferred);
    const targetLanguage = query.get("lang") || progress?.language || preferredEdition?.language || book.original_language;
    let edition;
    try {
      edition = await getEdition(targetLanguage);
    } catch (error) {
      if (error.code !== "EDITION_NOT_FOUND" || targetLanguage === book.original_language) throw error;
      edition = await getEdition(book.original_language);
      toast("That edition is unavailable. Showing the original edition.", "info");
    }
    if (!edition.segments.length) {
      renderEmpty(state, "This edition has no passages yet.", { href: href(`book.html?id=${encodeURIComponent(bookId)}`), label: "Book details" });
      return;
    }
    const initialKey = new URLSearchParams(location.hash.slice(1)).get("seg") || progress?.segment_key;
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(trackScroll, { rootMargin: "-64px 0px -60% 0px" });
    }
    state.replaceChildren();
    byId("reading").hidden = byId("reader-footer").hidden = byId("tools").hidden = false;
    byId("author-name").textContent = book.author_name;
    drawEdition(edition);
    languageOptions(book.missing_languages || []);
    if (book.missing_languages?.length) {
      void renderDemand(byId("demand-list"), bookId, book.missing_languages, languageOptions);
    }
    const found = edition.segments.some((segment) => segment.key === initialKey);
    if (found) scrollToKey(initialKey);
    ready = true;
    recordAnchor(found ? initialKey : edition.segments[0].key);
    const prefetch = () => edition.available_languages.filter((code) => code !== edition.language)
      .forEach((code) => { void getEdition(code).catch(() => {}); });
    if ("requestIdleCallback" in window) window.requestIdleCallback(prefetch, { timeout: 700 });
    else setTimeout(prefetch, 0);
  } catch (error) {
    if (error.code === "NOT_OWNED") {
      renderEmpty(state, "You don't own this book.", { href: href(`book.html?id=${encodeURIComponent(bookId)}#buy`), label: "Buy" });
    } else {
      renderError(state, error, start);
    }
  } finally {
    cancelLoading();
  }
}

try { applySettings(JSON.parse(localStorage.getItem("mb_reader_settings")) || defaults); }
catch { applySettings(defaults); }
languageSelect.addEventListener("change", () => switchTo(languageSelect.value));
segmentsToggle.addEventListener("click", toggleSegments);
byId("type-button").addEventListener("click", () => byId("settings-dialog").showModal());
for (const id of ["demand-button", "footer-demand"]) {
  byId(id).addEventListener("click", () => byId("demand-dialog").showModal());
}
document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
});
byId("font-family").addEventListener("change", (event) => changeSettings({ font_family: event.target.value }));
byId("smaller").addEventListener("click", () => changeSettings({ font_size: settings.font_size - 1 }));
byId("larger").addEventListener("click", () => changeSettings({ font_size: settings.font_size + 1 }));
byId("line-height").addEventListener("input", (event) => changeSettings({ line_height: event.target.value }));
document.querySelectorAll('input[name="theme"]').forEach((input) =>
  input.addEventListener("change", () => changeSettings({ theme: input.value })));
byId("prev-segment").addEventListener("click", () => step(-1));
byId("next-segment").addEventListener("click", () => step(1));
document.addEventListener("keydown", (event) => {
  if (ready && event.altKey && event.key.toLowerCase() === "l" && !document.querySelector("dialog[open]")) {
    event.preventDefault();
    languageSelect.focus();
  }
});
window.addEventListener("scroll", trackScroll, { passive: true });
window.addEventListener("resize", trackScroll);
window.addEventListener("pagehide", () => {
  if (ready) recordAnchor(visibleKey());
  saveProgress.onExit();
  saveSettings.onExit();
});
void start();
