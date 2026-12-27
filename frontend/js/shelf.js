import { wishButton } from "./wishlist.js";
import { href } from "./config.js";
import { coverImg, el, formatPrice } from "./ui.js";

export function bookLink(id, hash = "") { return href(`book.html?id=${encodeURIComponent(id)}${hash}`); }
export function readerLink(id, language, segment) {
  const url = new URL(href("reader.html"));
  url.searchParams.set("book", id);
  if (language) url.searchParams.set("lang", language);
  if (segment) url.hash = new URLSearchParams({ seg: segment }).toString();
  return url.href;
}

export function readingState(book) {
  const current = book.progress?.segment_order || 0;
  const count = book.segment_count;
  const percent = count ? Math.min(100, Math.round(current * 100 / count)) : null;
  const status = !book.progress ? "Not started" : count && current >= count ? "Completed" : "Reading";
  return { status, percent };
}

export function progressBar(book) {
  const { status, percent } = readingState(book);
  return el("div", {class:"book-progress"}, [
    el("div", {}, [status, el("span", {}, percent == null ? "" : percent + "%")]),
    percent == null ? null : el("progress", {max:100, value:percent, "aria-label":"Reading progress"}),
  ]);
}

export function shelfCard(book, library = false) {
  const id = book.book_id ?? book.id;
  const progress = book.progress;
  const destination = library ? readerLink(id, progress?.language, progress?.segment_key) : bookLink(id);
  const segment = progress?.segment_order ?? progress?.segment_key?.match(/-S(\d+)$/)?.[1] ?? progress?.segment_key;
  const action = progress ? `Continue · ${progress.language.toUpperCase()} · segment ${segment}` : "Start reading";
  return el("article", { class: "shelf-card" }, [
    wishButton(book),
    el("a", { class: "cover-stage", href: destination, tabindex: "-1", "aria-hidden": "true" }, coverImg(book.cover_url, book.title, book.author_name)),
    el("div", { class: "card-caption" }, [
      book.genre ? el("div", { class: "book-genre" }, book.genre.name) : null,
      el("h3", {}, el("a", { href: bookLink(id) }, book.title)),
      el("p", { class: "book-byline" }, book.author_name),
      el("div", { class: "card-facts" }, [
        el("div", { class: "edition-codes", "aria-label": "Available languages" }, book.languages.map(code => el("span", {}, code.toUpperCase()))),
        library ? null : el("strong", { class: "card-price" }, formatPrice(book.price, book.currency)),
      ]),
      library ? progressBar(book) : null,
      library ? el("a", { href: destination, class: "btn shelf-read" }, action) : null,
    ]),
  ]);
}

export function validBookId() {
  const id = new URLSearchParams(location.search).get("id");
  return id && /^[1-9]\d*$/.test(id) ? id : null;
}
