import { api } from "../api.js";
import { requireAuth } from "../auth.js";
import { href } from "../config.js";
import { renderHeader } from "../header.js";
import { el, renderEmpty, renderError, renderLoading } from "../ui.js";
import { readingState, shelfCard } from "../shelf.js";

renderHeader("library");
const library = document.querySelector("#library");
const tabs = document.querySelector("#reading-states");

function show(books, filter) {
  const matching = filter === "All books" ? books : books.filter(book => readingState(book).status === filter);
  for (const tab of tabs.children) tab.setAttribute("aria-pressed", String(tab.dataset.filter === filter));
  if (matching.length) library.replaceChildren(el("div", {class:"shelf-grid"}, matching.map(book => shelfCard(book, true))));
  else renderEmpty(library, "No books in this section yet.", {label:"Show all books",onClick:()=>show(books,"All books")});
}

async function load() {
  if (!requireAuth()) return;
  const cancel = renderLoading(library);
  try {
    const data = await api.get("/library/");
    const books = [...new Map(data.map(book => [book.book_id,book])).values()];
    if (!books.length) {
      renderEmpty(library, "Your library is empty", {label:"Browse catalog",href:href("index.html")});
      return;
    }
    tabs.hidden = false;
    for (const filter of ["All books","Reading","Not started","Completed"]) {
      const count = books.filter(book => filter === "All books" || readingState(book).status === filter).length;
      tabs.append(el("button", {type:"button",dataset:{filter},onclick:()=>show(books,filter)},
        [filter,el("span",{},String(count))]));
    }
    show(books,"All books");
  } catch (error) {renderError(library,error,load);}
  finally {cancel();}
}
load();
