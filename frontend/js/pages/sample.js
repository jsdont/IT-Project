import { api } from "../api.js";
import { href } from "../config.js";
import { renderHeader } from "../header.js";
import { bookLink, readerLink, validBookId } from "../shelf.js";
import { el, renderEmpty, renderError, renderLoading, toast } from "../ui.js";

renderHeader("catalog");
const id = validBookId();
const host = document.querySelector("#sample");
let book;
let revision = 0;
let stopSpinner = () => {};

async function showSample() {
  const current = ++revision;
  const url = new URL(location.href);
  const requested = url.searchParams.get("lang");
  const language = book.editions.some(edition => edition.language === requested) ? requested : book.original_language;
  if (language !== requested) {
    if (requested) toast("This language is unavailable. Showing the original edition.", "info");
    url.searchParams.set("lang", language);
    history.replaceState(null, "", url);
  }
  const select = document.querySelector("#sample-language");
  const body = document.querySelector("#sample-text");
  select.value = language;
  stopSpinner();
  const cancel = renderLoading(body);
  stopSpinner = cancel;
  try {
    const sample = await api.get(`/books/${id}/sample/?lang=${encodeURIComponent(language)}`);
    if (current !== revision) return;
    const article = el("article", { lang: sample.language, class: "sample-prose" },
      sample.segments.map(segment => el("p", { "data-key": segment.key }, segment.text)));
    body.replaceChildren(article);
    if (!sample.segments.length) renderEmpty(article, "This sample has no passages.");
    if (sample.locked) {
      const access = book.owned || book.is_mine;
      body.append(el("aside", { class: "sample-lock" }, [
        el("h2", {}, access ? "Continue with the full book" : "The rest of the book is locked."),
        access ? null : el("p", {}, "Buy once — read in all languages."),
        el("a", { class: "btn btn-primary", href: access ? readerLink(id, sample.language) : bookLink(id, "#buy") }, access ? "Open in reader" : "Buy"),
      ]));
    } else if (sample.segments.length) {
      body.append(el("p", { class: "muted" }, "This sample contains the whole text."));
    }
  } catch (error) {
    if (current === revision) {
      renderError(body, error, showSample);
      if (error.code === "EDITION_NOT_FOUND") body.append(el("button", {
        class: "btn", type: "button", onclick: () => switchLanguage(book.original_language),
      }, "Read original edition"));
    }
  } finally { cancel(); }
}

function switchLanguage(language) {
  const url = new URL(location.href);
  url.searchParams.set("lang", language);
  history.pushState(null, "", url);
  showSample();
}

async function load() {
  if (!id) { renderEmpty(host, "Book not found.", { label: "Browse catalog", href: href("index.html") }); return; }
  const cancel = renderLoading(host);
  try {
    book = await api.get(`/books/${id}/`);
    document.title = `Sample · ${book.title}`;
    const select = el("select", {
      id: "sample-language", class: "input", onchange: event => switchLanguage(event.target.value),
    }, book.editions.map(edition => el("option", { value: edition.language }, edition.language_name)));
    host.replaceChildren(
      el("a", { href: bookLink(id), class: "back-link" }, "← Book details"),
      el("div", { class: "sample-layout" }, [
        el("header", { class: "sample-heading" }, [
          el("p", { class: "book-genre" }, "Free sample"),
          el("h1", {}, book.title),
          el("p", { class: "detail-author" }, `By ${book.author_name}`),
          el("div", { class: "field sample-language" }, [el("label", { for: "sample-language" }, "Edition language"), select]),
        ]),
        el("div", { id: "sample-text" }),
      ])
    );
    showSample();
  } catch (error) { renderError(host, error, load); }
  finally { cancel(); }
}
window.addEventListener("popstate", () => { if (book) showSample(); });
load();
