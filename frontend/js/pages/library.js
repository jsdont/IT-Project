import { api } from "../api.js";
import { requireAuth } from "../auth.js";
import { href } from "../config.js";
import { renderHeader } from "../header.js";
import { el, renderEmpty, renderError, renderLoading } from "../ui.js";
import { shelfCard } from "../shelf.js";

renderHeader("library");
const library = document.querySelector("#library");
async function load() {
  if (!requireAuth()) return;
  const cancel = renderLoading(library);
  try {
    const books = await api.get("/library/");
    if (!books.length) {
      renderEmpty(library, "Your library is empty", { label: "Browse catalog", href: href("index.html") });
      return;
    }
    const uniqueBooks = [...new Map(books.map(book => [book.book_id, book])).values()];
    library.replaceChildren(el("div", { class: "shelf-grid" }, uniqueBooks.map(book => shelfCard(book, true))));
  } catch (error) { renderError(library, error, load); }
  finally { cancel(); }
}
load();
