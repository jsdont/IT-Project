// US-04: author's own books list.
import { api } from "../api.js";
import { requireAuth } from "../auth.js";
import { href } from "../config.js";
import { renderHeader } from "../header.js";
import { el, langName, renderEmpty, renderError, renderLoading } from "../ui.js";

renderHeader("author");
const main = document.getElementById("main");

if (requireAuth("author", main)) load();

async function load() {
  const top = el("div", { class: "row" }, [
    el("h1", {}, "My books"),
    el("span", { class: "spacer" }),
    el("a", { class: "btn", href: href("author/profile.html") }, "Profile"),
    el("a", { class: "btn btn-primary", href: href("author/book-edit.html") }, "New book"),
  ]);
  const body = el("div");
  main.replaceChildren(top, body);
  const stop = renderLoading(body);
  try {
    const books = await api.get("/author/books/");
    stop();
    if (!books.length) {
      return renderEmpty(body, "You have no books yet.", { label: "Create your first book", href: href("author/book-edit.html") });
    }
    const rows = books.map((b) =>
      el("tr", {}, [
        el("td", {}, el("a", { href: href(`author/book-edit.html?id=${b.id}`) }, b.title)),
        el("td", {}, el("span", { class: `badge ${b.status === "published" ? "badge-success" : "badge-warning"}` },
          b.status === "published" ? "Published" : "Draft")),
        el("td", {}, b.languages.length ? b.languages.map(langName).join(", ") : "—"),
        el("td", {}, new Date(b.updated_at).toLocaleString()),
        el("td", {}, el("a", { class: "btn", href: href(`author/book-edit.html?id=${b.id}`) }, "Edit")),
      ]),
    );
    body.replaceChildren(
      el("div", { class: "table-wrap" },
        el("table", { class: "table" }, [
          el("thead", {}, el("tr", {}, ["Title", "Status", "Languages", "Updated", ""].map((h) => el("th", { scope: "col" }, h)))),
          el("tbody", {}, rows),
        ]),
      ),
    );
  } catch (err) {
    stop();
    renderError(body, err, load);
  }
}
