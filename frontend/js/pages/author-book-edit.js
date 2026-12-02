// US-04 (details), US-05A (editions), US-05B (check & publish).
import { api } from "../api.js";
import { requireAuth } from "../auth.js";
import { USE_MOCKS, href } from "../config.js";
import { renderHeader } from "../header.js";
import { clearFieldErrors, el, langName, param, renderError, renderLoading, setFieldErrors, toast } from "../ui.js";

renderHeader("author");
const main = document.getElementById("main");
const bookId = param("id");
const MAX_COVER = 2 * 1024 * 1024;
const MAX_TEXT = 1024 * 1024;
const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];

const REASONS = {
  RIGHTS_NOT_DECLARED: "Rights are not declared (step 1).",
  MISSING_FIELDS: "Title, description, genre or price is missing (step 1).",
  NOT_ENOUGH_EDITIONS: "Add at least two editions, including the original language (step 2).",
  MAPPING_MISMATCH: "Segment IDs do not match across editions.",
};

let state = { languages: [], genres: [], book: null };

if (requireAuth("author", main)) init();

async function init() {
  const stop = renderLoading(main);
  try {
    const [languages, genres, book] = await Promise.all([
      api.get("/languages/"),
      api.get("/genres/"),
      bookId ? api.get(`/author/books/${bookId}/`) : Promise.resolve(null),
    ]);
    stop();
    state = { languages, genres, book };
    render();
  } catch (err) {
    stop();
    if (err.code === "NOT_OWNER") {
      main.replaceChildren(
        el("div", { class: "state", role: "alert" }, [
          el("h1", {}, "You cannot edit this book"),
          el("p", {}, "This book belongs to another author."),
          el("a", { class: "btn", href: href("author/index.html") }, "Back to my books"),
        ]),
      );
    } else renderError(main, err, init);
  }
}

function render() {
  const { book } = state;
  const title = book ? book.title : "New book";
  const statusBadge = book
    ? el("span", { class: `badge ${book.status === "published" ? "badge-success" : "badge-warning"}` },
        book.status === "published" ? "Published" : "Draft")
    : null;
  const steps = el("nav", { class: "steps", "aria-label": "Steps" }, [
    el("a", { href: "#details" }, "1 · Details"),
    book ? el("a", { href: "#editions" }, "2 · Editions") : null,
    book ? el("a", { href: "#publish" }, "3 · Check & publish") : null,
  ]);
  main.replaceChildren(
    el("p", {}, el("a", { href: href("author/index.html") }, "← My books")),
    el("div", { class: "row" }, [el("h1", {}, title), statusBadge]),
    steps,
    el("div", { class: "stack" }, [detailsSection(), book ? editionsSection() : null, book ? publishSection() : null]),
  );
  markStep();
}

function markStep() {
  const hash = location.hash || "#details";
  main.querySelectorAll(".steps a").forEach((a) => a.setAttribute("aria-current", a.getAttribute("href") === hash ? "step" : "false"));
}
window.addEventListener("hashchange", markStep);

/* ---------- Step 1: details ---------- */
function detailsSection() {
  const b = state.book || {};
  const input = (name, label, attrs = {}, value = "") => {
    const id = `f-${name}`;
    const node = el("input", { id, name, ...attrs });
    node.value = value ?? "";
    return el("div", { class: "field" }, [el("label", { for: id }, label), node]);
  };
  const select = (name, label, options, value) => {
    const id = `f-${name}`;
    const s = el("select", { id, name, required: true }, options.map(([v, t]) => el("option", { value: v }, t)));
    if (value) s.value = value;
    return el("div", { class: "field" }, [el("label", { for: id }, label), s]);
  };
  const desc = el("textarea", { id: "f-description", name: "description", maxlength: 3000 });
  desc.value = b.description || "";
  const preview = el("img", { class: "cover", alt: "", style: "max-width:140px", hidden: !b.cover_url, src: b.cover_url || null });
  const coverInput = el("input", { id: "f-cover", name: "cover", type: "file", accept: "image/jpeg,image/png,image/webp" });
  coverInput.addEventListener("change", () => {
    const f = coverInput.files[0];
    if (f) {
      preview.src = URL.createObjectURL(f);
      preview.alt = "Selected cover preview";
      preview.hidden = false;
    }
  });
  const rights = el("input", { id: "f-rights", name: "rights_declared", type: "checkbox", checked: Boolean(b.rights_declared) });

  const form = el("form", { class: "form panel", id: "details", novalidate: true }, [
    el("h2", {}, "1 · Details"),
    el("p", { class: "form-error field-error", role: "alert" }),
    input("title", "Title", { type: "text", required: true, maxlength: 200 }, b.title),
    el("div", { class: "field" }, [el("label", { for: "f-description" }, "Description"), desc]),
    select("genre", "Genre", state.genres.map((g) => [g.slug, g.name]), b.genre?.slug),
    select("original_language", "Original language", state.languages.map((l) => [l.code, l.name]), b.original_language),
    input("price", "Price (USD, test only)", { type: "number", min: 0, step: "0.01", required: true }, b.price ?? "0.00"),
    el("div", { class: "field" }, [
      el("label", { for: "f-cover" }, "Cover (JPG, PNG or WEBP, up to 2 MB)"),
      coverInput,
      preview,
    ]),
    el("div", { class: "field checkbox" }, [
      rights,
      el("label", { for: "f-rights" }, "I confirm I own or have permission to publish this text and its translations."),
    ]),
    input("rights_note", "Rights note (source or permission)", { type: "text", maxlength: 300 }, b.rights_note),
    input("sample_segments", "Free sample: number of first segments", { type: "number", min: 1, max: 10, step: 1 }, b.sample_segments ?? 2),
    el("button", { class: "btn btn-primary", type: "submit" }, state.book ? "Save details" : "Create draft"),
  ]);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearFieldErrors(form);
    const fd = new FormData(form);
    const errors = {};
    if (!String(fd.get("title") || "").trim()) errors.title = ["Title is required."];
    const price = Number(fd.get("price"));
    if (fd.get("price") === "" || Number.isNaN(price) || price < 0) errors.price = ["Price must be 0 or more."];
    if (!rights.checked) errors.rights_declared = ["Confirm that you have the rights to publish this text."];
    const cover = coverInput.files[0];
    if (cover && cover.size > MAX_COVER) errors.cover = ["Cover must be 2 MB or smaller."];
    if (cover && !COVER_TYPES.includes(cover.type)) errors.cover = ["Cover must be JPG, PNG or WEBP."];
    if (Object.keys(errors).length) return setFieldErrors(form, errors);

    fd.set("rights_declared", rights.checked ? "true" : "false");
    if (!cover) fd.delete("cover");
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      if (state.book) {
        state.book = await api.patchForm(`/author/books/${state.book.id}/`, fd);
        toast("Details saved", "success");
        render();
      } else {
        const created = await api.postForm("/author/books/", fd);
        location.href = href(`author/book-edit.html?id=${created.id}${USE_MOCKS ? "&mock=1" : ""}#editions`);
      }
    } catch (err) {
      if (err.code === "VALIDATION_ERROR") setFieldErrors(form, err.details);
      else form.querySelector(".form-error").textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  });
  return form;
}

/* ---------- Step 2: editions ---------- */
function editionsSection() {
  const { book } = state;
  const isDraft = book.status === "draft";
  const list = book.editions.length
    ? el("div", { class: "table-wrap" },
        el("table", { class: "table" }, [
          el("thead", {}, el("tr", {}, ["Language", "Edition title", "Segments", ""].map((h) => el("th", { scope: "col" }, h)))),
          el("tbody", {}, book.editions.map((ed) =>
            el("tr", {}, [
              el("td", {}, [ed.language_name, ed.is_original ? el("span", { class: "badge", style: "margin-left:6px" }, "Original") : null]),
              el("td", {}, ed.edition_title || "—"),
              el("td", {}, String(ed.segment_count)),
              el("td", {}, isDraft
                ? el("button", { class: "btn btn-danger", type: "button", onclick: () => deleteEdition(ed) }, `Delete ${ed.language_name}`)
                : null),
            ]),
          )),
        ]),
      )
    : el("p", { class: "muted" }, "No editions yet. Add the original language first, then a translation.");

  const used = new Set(book.editions.map((e) => e.language));
  const available = state.languages.filter((l) => !used.has(l.code));
  let form = null;
  if (isDraft && available.length) {
    const fileInput = el("input", { id: "f-file", name: "file", type: "file", accept: ".txt,text/plain", required: true });
    form = el("form", { class: "form", novalidate: true }, [
      el("h3", {}, "Add edition"),
      el("p", { class: "form-error field-error", role: "alert" }),
      el("div", { class: "field" }, [
        el("label", { for: "f-language" }, "Language"),
        el("select", { id: "f-language", name: "language" }, available.map((l) => el("option", { value: l.code }, l.name))),
      ]),
      el("div", { class: "field" }, [
        el("label", { for: "f-edition-title" }, "Edition title (in this language)"),
        el("input", { id: "f-edition-title", name: "edition_title", type: "text", maxlength: 200 }),
      ]),
      el("div", { class: "field" }, [
        el("label", { for: "f-file" }, "Text file (.txt, UTF-8, up to 1 MB)"),
        fileInput,
        el("span", { class: "hint" }, "Each segment starts with a line '##SEG <key>', for example '##SEG B1-S1'. Use the same keys in every language."),
      ]),
      el("button", { class: "btn btn-primary", type: "submit" }, "Upload edition"),
    ]);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearFieldErrors(form);
      const f = fileInput.files[0];
      if (!f) return setFieldErrors(form, { file: ["Choose a .txt file."] });
      if (f.size > MAX_TEXT) return setFieldErrors(form, { file: ["The file is larger than 1 MB."] });
      const btn = form.querySelector("button[type=submit]");
      btn.disabled = true;
      try {
        const ed = await api.postForm(`/author/books/${book.id}/editions/`, new FormData(form));
        toast(`${ed.language_name} edition added: ${ed.segment_count} segments`, "success");
        await reload("#editions");
      } catch (err) {
        if (err.code === "DUPLICATE_LANGUAGE") setFieldErrors(form, { language: ["An edition in this language already exists."] });
        else if (err.code === "VALIDATION_ERROR") setFieldErrors(form, err.details);
        else form.querySelector(".form-error").textContent = err.message;
      } finally {
        btn.disabled = false;
      }
    });
  }
  return el("section", { class: "panel", id: "editions" }, [
    el("h2", {}, "2 · Editions"),
    list,
    !isDraft ? el("p", { class: "muted" }, "Editions of a published book cannot be changed.") : null,
    form,
  ]);
}

async function deleteEdition(ed) {
  if (!confirm(`Delete the ${ed.language_name} edition?`)) return;
  try {
    await api.del(`/author/books/${state.book.id}/editions/${ed.language}/`);
    toast("Edition deleted", "success");
    await reload("#editions");
  } catch (err) {
    toast(err.message, "error");
  }
}

/* ---------- Step 3: check & publish ---------- */
function publishSection() {
  const { book } = state;
  const result = el("div", { "aria-live": "polite" });
  const published = book.status === "published";
  const publishBtn = el("button", {
    class: "btn btn-primary",
    type: "button",
    disabled: published || !book.can_publish,
    onclick: () => doPublish(result),
  }, "Publish");
  const blockers = !published && book.publish_blockers?.length
    ? el("ul", {}, book.publish_blockers.map((r) => el("li", {}, REASONS[r] || r)))
    : null;
  return el("section", { class: "panel", id: "publish" }, [
    el("h2", {}, "3 · Check & publish"),
    published
      ? el("div", { class: "banner banner-success" }, [
          "Published. ",
          el("a", { href: href(`book.html?id=${book.id}`) }, "Open the public book page"),
        ])
      : el("p", { class: "muted" }, "Publishing needs declared rights, at least two editions (including the original) and matching segment IDs."),
    blockers,
    el("div", { class: "row" }, [
      el("button", { class: "btn", type: "button", onclick: () => doCheck(result) }, "Check mapping"),
      publishBtn,
    ]),
    result,
  ]);
}

function mappingTable(unmatched) {
  return el("table", { class: "table" }, [
    el("thead", {}, el("tr", {}, ["Edition", "Result", "Missing segment IDs"].map((h) => el("th", { scope: "col" }, h)))),
    el("tbody", {}, Object.entries(unmatched).map(([lang, keys]) =>
      el("tr", {}, [
        el("td", {}, langName(lang)),
        el("td", {}, keys.length ? "❌ Mismatch" : "✅ OK"),
        el("td", {}, keys.length ? keys.join(", ") : "—"),
      ]),
    )),
  ]);
}

async function doCheck(result) {
  try {
    const r = await api.get(`/author/books/${state.book.id}/mapping-check/`);
    result.replaceChildren(
      el("p", {}, r.ok ? "✅ Ready to publish." : `Not ready: ${r.reasons.map((x) => REASONS[x] || x).join(" ")}`),
      Object.keys(r.unmatched).length ? mappingTable(r.unmatched) : null,
    );
  } catch (err) {
    result.replaceChildren(el("p", { class: "field-error", role: "alert" }, err.message));
  }
}

async function doPublish(result) {
  try {
    state.book = await api.post(`/author/books/${state.book.id}/publish/`);
    toast("Book published", "success");
    render();
    location.hash = "#publish";
  } catch (err) {
    if (err.code === "PUBLISH_BLOCKED") {
      result.replaceChildren(
        el("div", { class: "banner banner-error", role: "alert" }, [
          el("span", { class: "badge badge-warning" }, "Still a draft"),
          " ",
          (err.details.reasons || []).map((x) => REASONS[x] || x).join(" "),
        ]),
        err.details.unmatched && Object.keys(err.details.unmatched).length ? mappingTable(err.details.unmatched) : null,
      );
    } else result.replaceChildren(el("p", { class: "field-error", role: "alert" }, err.message));
  }
}

async function reload(hash) {
  state.book = await api.get(`/author/books/${state.book.id}/`);
  render();
  if (hash) {
    location.hash = hash;
    document.querySelector(hash)?.scrollIntoView();
  }
}
