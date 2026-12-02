// US-03B: free sample — only the sample segments are ever fetched or rendered.
import { api } from "../api.js";
import { href } from "../config.js";
import { renderHeader } from "../header.js";
import { el, param, renderError, renderLoading, toast } from "../ui.js";

renderHeader("catalog");
const main = document.getElementById("main");
const bookId = param("id");
let book = null;

load(param("lang"));

async function load(lang) {
  if (!bookId) return renderError(main, { message: "No book selected." });
  const stop = renderLoading(main, 6);
  try {
    book = book || (await api.get(`/books/${bookId}/`));
    const chosen = lang && book.editions.some((e) => e.language === lang) ? lang : book.original_language;
    if (lang && chosen !== lang) toast("This language is not available — showing the original.", "info");
    const sample = await api.get(`/books/${bookId}/sample/?lang=${encodeURIComponent(chosen)}`);
    stop();
    render(sample);
    const url = new URL(location.href);
    url.searchParams.set("lang", sample.language);
    history.replaceState(null, "", url);
  } catch (err) {
    stop();
    renderError(main, err, () => load(lang));
  }
}

function render(sample) {
  document.title = `Sample: ${book.title} · Multilingual Books`;
  const select = el("select", { id: "sample-lang", class: "input" },
    book.editions.map((e) => el("option", { value: e.language, selected: e.language === sample.language }, e.language_name)));
  select.addEventListener("change", () => load(select.value));

  const segments = sample.segments.map((s) =>
    el("section", { class: "seg", dataset: { key: s.key } },
      s.text.split(/\n\n+/).map((p) => el("p", {}, p))),
  );

  const own = book.owned || book.is_mine;
  const lock = sample.locked
    ? el("div", { class: "panel lock", role: "note" }, [
        el("p", {}, el("strong", {}, "🔒 The rest of the book is locked. Buy once — read in all languages.")),
        el("p", { class: "muted" }, `${sample.segments.length} of ${sample.total_segments} segments shown.`),
        own
          ? el("a", { class: "btn btn-primary", href: href(`reader.html?book=${book.id}&lang=${sample.language}`) }, "Open in reader")
          : el("a", { class: "btn btn-primary", href: href(`book.html?id=${book.id}#buy`) }, "Buy"),
      ])
    : el("p", { class: "muted" }, "This sample contains the whole text.");

  main.replaceChildren(
    el("p", {}, el("a", { href: href(`book.html?id=${book.id}`) }, `← ${book.title}`)),
    el("div", { class: "row" }, [
      el("h1", {}, `Sample: ${book.title}`),
      el("span", { class: "spacer" }),
      el("label", { for: "sample-lang" }, "Language"),
      select,
    ]),
    el("article", { class: "sample-text", lang: sample.language }, segments),
    lock,
  );
}
