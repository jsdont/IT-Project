import { api } from "../api.js";
import { el, langName, renderEmpty } from "../ui.js";
import { startAuthorPage, statusBadge } from "./author-common.js";

const list = document.getElementById("book-list");
const headings = ["Title", "Status", "Languages", "Updated", ""];
const dateFormat = new Intl.DateTimeFormat("en", {year: "numeric", month: "short", day: "numeric"});
startAuthorPage(list, async () => {
  const books = await api.get("/author/books/");
  if (!books.length) {
    renderEmpty(list, "You have no books yet", {label: "Create your first book", href: "book-edit.html"});
    return;
  }
  const rows = books.map(book => {
    const editUrl = "book-edit.html?id=" + encodeURIComponent(book.id);
    const date = new Date(book.updated_at);
    const cells = [
      el("a", {href: editUrl, class: "author-table-title"}, book.title),
      statusBadge(book.status),
      book.languages.map(langName).join(", ") || "No editions yet",
      Number.isNaN(date.getTime()) ? "—" : el("time", {datetime: book.updated_at}, dateFormat.format(date)),
      el("a", {href: editUrl, "aria-label": "Edit " + book.title}, "Edit"),
    ];
    return el("tr", {}, cells.map((cell, i) => el("td", {"data-label": headings[i]}, cell)));
  });
  list.replaceChildren(el("table", {class: "author-books-table", "aria-label": "My books"}, [
    el("thead", {}, el("tr", {}, headings.map(h => el("th", {scope: "col"}, h || "Actions")))),
    el("tbody", {}, rows),
  ]));
});
