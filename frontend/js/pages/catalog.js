// US-02: catalog with search, language/genre filters, URL sync and pagination.
import { api } from "../api.js";
import { href } from "../config.js";
import { renderHeader } from "../header.js";
import { coverImg, debounce, el, formatPrice, langName, renderEmpty, renderError, renderLoading } from "../ui.js";

renderHeader("catalog");
const main = document.getElementById("main");

const state = readUrl();
let seq = 0; // guards against out-of-order responses
const q = el("input", { id: "f-q", type: "search", class: "input", placeholder: "Title or author", maxlength: 100, autocomplete: "off" });
const language = el("select", { id: "f-language", class: "input" }, el("option", { value: "" }, "All languages"));
const genre = el("select", { id: "f-genre", class: "input" }, el("option", { value: "" }, "All genres"));
const clearBtn = el("button", { class: "btn", type: "button", onclick: clearFilters }, "Clear filters");
const results = el("div", { id: "results", "aria-live": "polite" });

main.replaceChildren(
  el("h1", {}, "Catalog"),
  el("form", { class: "filters", role: "search", onsubmit: (e) => { e.preventDefault(); apply({ q: q.value.trim(), page: 1 }); } }, [
    el("div", { class: "field" }, [el("label", { for: "f-q" }, "Search"), q]),
    el("div", { class: "field" }, [el("label", { for: "f-language" }, "Language"), language]),
    el("div", { class: "field" }, [el("label", { for: "f-genre" }, "Genre"), genre]),
    el("div", { class: "field" }, [el("span", { class: "label-spacer", "aria-hidden": "true" }, " "), clearBtn]),
  ]),
  results,
);

q.value = state.q;
q.addEventListener("input", debounce(() => apply({ q: q.value.trim(), page: 1 }), 300));
language.addEventListener("change", () => apply({ language: language.value, page: 1 }));
genre.addEventListener("change", () => apply({ genre: genre.value, page: 1 }));
window.addEventListener("popstate", () => {
  Object.assign(state, readUrl());
  syncInputs();
  search();
});

loadFilters();
search();

function readUrl() {
  const p = new URLSearchParams(location.search);
  return {
    q: p.get("q") || "",
    language: p.get("language") || "",
    genre: p.get("genre") || "",
    page: Math.max(1, parseInt(p.get("page") || "1", 10) || 1),
  };
}

function writeUrl() {
  const p = new URLSearchParams(location.search);
  for (const k of ["q", "language", "genre", "page"]) {
    const v = state[k];
    if (v && !(k === "page" && v === 1)) p.set(k, v);
    else p.delete(k);
  }
  const qs = p.toString();
  history.pushState(null, "", qs ? `?${qs}` : location.pathname);
}

function syncInputs() {
  if (document.activeElement !== q) q.value = state.q;
  language.value = state.language;
  genre.value = state.genre;
}

async function loadFilters() {
  try {
    const [langs, genres] = await Promise.all([api.get("/languages/"), api.get("/genres/")]);
    language.append(...langs.map((l) => el("option", { value: l.code }, l.name)));
    genre.append(...genres.map((g) => el("option", { value: g.slug }, g.name)));
    syncInputs();
  } catch {
    /* filters stay usable as "All" */
  }
}

function apply(patch) {
  Object.assign(state, patch);
  writeUrl();
  search();
}

function clearFilters() {
  Object.assign(state, { q: "", language: "", genre: "", page: 1 });
  syncInputs();
  writeUrl();
  search();
  q.focus();
}

async function search() {
  const mine = ++seq;
  const p = new URLSearchParams();
  for (const k of ["q", "language", "genre"]) if (state[k]) p.set(k, state[k]);
  if (state.page > 1) p.set("page", state.page);
  const stop = renderLoading(results, 4);
  try {
    const data = await api.get(`/books/${p.toString() ? `?${p}` : ""}`);
    stop();
    if (mine !== seq) return;
    render(data);
  } catch (err) {
    stop();
    if (mine !== seq) return;
    if (err.status === 404 && state.page > 1) return apply({ page: 1 });
    renderError(results, err, search);
  }
}

function render(data) {
  if (!data.results.length) {
    return renderEmpty(results, "No books match your search.", { label: "Clear filters", onClick: clearFilters });
  }
  const cards = data.results.map((b) =>
    el("article", { class: "card" }, [
      el("a", { href: href(`book.html?id=${b.id}`), tabindex: "-1", "aria-hidden": "true" }, coverImg(b.cover_url, b.title)),
      el("div", { class: "card-body" }, [
        el("a", { class: "card-title", href: href(`book.html?id=${b.id}`) }, b.title),
        el("span", { class: "muted" }, b.author_name),
        el("span", { class: "price" }, formatPrice(b.price, b.currency)),
        el("div", { class: "badges", "aria-label": "Languages" },
          b.languages.map((l) => el("span", { class: "badge", title: langName(l) }, l.toUpperCase()))),
      ]),
    ]),
  );
  const pages = Math.max(1, Math.ceil(data.count / 12));
  results.replaceChildren(...[
    el("p", { class: "muted" }, `${data.count} ${data.count === 1 ? "book" : "books"}`),
    el("div", { class: "grid" }, cards),
    pages > 1
      ? el("nav", { class: "pagination", "aria-label": "Pages" }, [
          el("button", { class: "btn", type: "button", disabled: !data.previous, onclick: () => apply({ page: state.page - 1 }) }, "← Prev"),
          el("span", {}, `Page ${state.page} of ${pages}`),
          el("button", { class: "btn", type: "button", disabled: !data.next, onclick: () => apply({ page: state.page + 1 }) }, "Next →"),
        ])
      : null,
  ].filter(Boolean));
}
