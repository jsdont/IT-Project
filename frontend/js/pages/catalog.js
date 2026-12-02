import { api } from "../api.js";
import { renderHeader } from "../header.js";
import { coverImg, el, renderEmpty, renderError, renderLoading } from "../ui.js";
import { bookLink, shelfCard } from "../shelf.js";

renderHeader("catalog");
const form = document.querySelector("#filters");
const results = document.querySelector("#results");
const pagination = document.querySelector("#pagination");
const featured = document.querySelector("#featured");
const countLabel = document.querySelector("#count");
const { q, language, genre } = form.elements;
let revision = 0;
let stopSpinner = () => {};
let searchTimer;
let optionsLoaded = false;

function pageNumber() {
  return Math.max(1, Number.parseInt(new URL(location.href).searchParams.get("page"), 10) || 1);
}

function showFeature(book) {
  featured.hidden = !book;
  if (!book) { featured.replaceChildren(); return; }
  featured.replaceChildren(el("div", { class: "featured-story" }, [
    el("div", { class: "featured-caption" }, [
      el("p", { class: "featured-label" }, "Featured book"),
      el("h2", {}, el("a", { href: bookLink(book.id) }, book.title)),
      el("p", { class: "featured-author" }, `By ${book.author_name}`),
      el("a", { class: "feature-link", href: bookLink(book.id) }, "Explore book →"),
    ]),
    el("div", { class: "featured-cover", "aria-hidden": "true" }, coverImg(book.cover_url, book.title, book.author_name)),
  ]));
}

function reset() {
  form.reset();
  changePage(1);
  q.focus();
}

function changePage(page, replace = false) {
  clearTimeout(searchTimer);
  const url = new URL(location.href);
  const values = { q: q.value.trim(), language: language.value, genre: genre.value, page: page > 1 ? page : "" };
  for (const [key, value] of Object.entries(values)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  if (url.href !== location.href) history[replace ? "replaceState" : "pushState"](null, "", url);
  load();
}

function pageButton(label, enabled, goTo) {
  return el("button", { class: "btn", type: "button", disabled: !enabled, onclick: () => {
    changePage(goTo);
    document.querySelector("#collection").scrollIntoView();
  } }, label);
}

async function load() {
  const current = ++revision;
  const url = new URL(location.href);
  const query = url.searchParams.get("q") || "";
  const languageCode = url.searchParams.get("language") || "";
  const genreSlug = url.searchParams.get("genre") || "";
  const page = pageNumber();
  q.value = query;
  const filterParams = new URLSearchParams();
  for (const [key, value] of [["q",query],["language",languageCode],["genre",genreSlug],["page",page]]) {
    if (value) filterParams.set(key, value);
  }
  stopSpinner();
  const cancel = renderLoading(results);
  stopSpinner = cancel;
  pagination.replaceChildren();
  if (query || languageCode || genreSlug || page !== 1) showFeature(null);
  try {
    const [data, options] = await Promise.all([
      api.get(`/books/?${filterParams}`),
      optionsLoaded ? null : Promise.all([api.get("/languages/"), api.get("/genres/")]),
    ]);
    if (current !== revision) return;
    if (options && !optionsLoaded) {
      const [languages, genres] = options;
      language.append(...languages.map(item => el("option", { value: item.code }, item.name)));
      genre.append(...genres.map(item => el("option", { value: item.slug }, item.name)));
      optionsLoaded = true;
    }
    language.value = languageCode;
    genre.value = genreSlug;
    const books = data.results;
    countLabel.textContent = `${data.count} ${data.count === 1 ? "book" : "books"}`;
    showFeature(!query && !languageCode && !genreSlug && page === 1 ? books[0] : null);
    if (books.length) results.replaceChildren(el("div", { class: "shelf-grid" }, books.map(book => shelfCard(book))));
    else renderEmpty(results, "No books match your search.", { label: "Clear filters", onClick: reset });
    if (data.next || data.previous) pagination.replaceChildren(
      pageButton("Previous", data.previous, page - 1), el("span", {}, `Page ${page}`), pageButton("Next", data.next, page + 1)
    );
  } catch (error) {
    if (current === revision) {
      if (error.status === 404 && page > 1) {
        const firstPage = new URL(location.href);
        firstPage.searchParams.delete("page");
        history.replaceState(null, "", firstPage);
        load();
        return;
      }
      countLabel.textContent = "";
      showFeature(null);
      renderError(results, error, load);
    }
  } finally { cancel(); }
}

form.addEventListener("submit", event => { event.preventDefault(); changePage(1); });
q.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => changePage(1, true), 300);
});
language.addEventListener("change", () => changePage(1));
genre.addEventListener("change", () => changePage(1));
document.querySelector("#clear").addEventListener("click", reset);
window.addEventListener("popstate", () => { clearTimeout(searchTimer); load(); });
load();
