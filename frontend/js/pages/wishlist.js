import { api } from "../api.js";
import { getUser, requireAuth } from "../auth.js";
import { href } from "../config.js";
import { renderHeader } from "../header.js";
import { el, formatPrice, renderEmpty, renderError, renderLoading } from "../ui.js";
import { bookLink, readerLink, shelfCard } from "../shelf.js";
import { wishlist } from "../wishlist.js";

renderHeader("wishlist");
const host = document.querySelector("#saved");
// Readers can open purchases and authors can always open their own published titles.
let library;
function savedCard(book) {
  const card = shelfCard(book);
  const owned = library.get(book.id);
  const path = owned ? readerLink(book.id, owned.progress?.language, owned.progress?.segment_key) : bookLink(book.id, "#buy");
  const label = owned ? "Open in reader" : "Buy for " + formatPrice(book.price, book.currency);
  card.append(el("a", {class:"btn shelf-read",href:path},label));
  return card;
}

async function load() {
  if (!requireAuth()) return;
  const cancel = renderLoading(host);
  try {
    const books = await wishlist();
    if (books.length && !library) {
      const [purchases, originals] = await Promise.all([
        api.get("/library/"),
        getUser()?.role === "author" ? api.get("/author/books/") : [],
      ]);
      library = new Map(purchases.map(entry => [entry.book_id, entry]));
      for (const book of originals) library.set(book.id, book);
    }
    document.querySelector("#count").textContent = books.length + (books.length === 1 ? " saved book" : " saved books");
    if (books.length) host.replaceChildren(el("div", {class:"shelf-grid"}, books.map(savedCard)));
    else renderEmpty(host, "Save a book with the heart on its cover.", {href:href("index.html"),label:"Browse catalog"});
  } catch (error) {renderError(host,error,load);}
  finally {cancel();}
}
document.addEventListener("wishlist-change",load);
load();
