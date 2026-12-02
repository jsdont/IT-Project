// US-07: my library — each purchased book exactly once.
import { api } from "../api.js";
import { requireAuth } from "../auth.js";
import { href } from "../config.js";
import { renderHeader } from "../header.js";
import { coverImg, el, langName, renderEmpty, renderError, renderLoading } from "../ui.js";

renderHeader("library");
const main = document.getElementById("main");

if (requireAuth(null, main)) load();

async function load() {
  const body = el("div");
  main.replaceChildren(el("h1", {}, "My library"), body);
  const stop = renderLoading(body);
  try {
    const items = await api.get("/library/");
    stop();
    if (!items.length) {
      return renderEmpty(body, "Your library is empty.", { label: "Browse catalog", href: href("index.html") });
    }
    body.replaceChildren(el("div", { class: "grid" }, items.map(card)));
  } catch (err) {
    stop();
    renderError(body, err, load);
  }
}

function card(item) {
  const p = item.progress;
  const readerUrl = p
    ? href(`reader.html?book=${item.book_id}&lang=${p.language}#seg=${encodeURIComponent(p.segment_key)}`)
    : href(`reader.html?book=${item.book_id}`);
  return el("article", { class: "card", dataset: { book: item.book_id } }, [
    el("a", { href: readerUrl, tabindex: "-1", "aria-hidden": "true" }, coverImg(item.cover_url, item.title)),
    el("div", { class: "card-body" }, [
      el("a", { class: "card-title", href: href(`book.html?id=${item.book_id}`) }, item.title),
      el("span", { class: "muted" }, item.author_name),
      el("div", { class: "badges", "aria-label": "Languages" },
        item.languages.map((l) => el("span", { class: "badge", title: langName(l) }, l.toUpperCase()))),
      el("a", { class: "btn btn-primary", href: readerUrl },
        p ? `Continue · ${p.language.toUpperCase()} · segment ${p.segment_key}` : "Start reading"),
    ]),
  ]);
}
