import { api } from "../api.js";
import { href, USE_MOCKS } from "../config.js";
import { clearFieldErrors, el, langName, openModal, setFieldErrors, toast } from "../ui.js";
import { handleAccessError, showFormError, startAuthorPage, statusBadge, validateForm } from "./author-common.js";

const byId = id => document.getElementById(id);
const editor = byId("editor");
const detailForm = byId("details-form");
const editionForm = byId("edition-form");
const publishButton = byId("publish-book");
const mappingOutput = byId("mapping-output");
const mappingError = byId("publish-error");
const fields = detailForm.elements;
let book;
let languages = [];
let previewUrl;
let detailsDirty = false;
const bookPath = () => "/author/books/" + encodeURIComponent(book.id) + "/";
const blockers = {
  NOT_ENOUGH_EDITIONS: "Add at least two editions, including the original language.",
  MAPPING_MISMATCH: "Correct the missing segment IDs before publishing.",
  RIGHTS_NOT_DECLARED: "Confirm the publication rights in Book details.",
  MISSING_FIELDS: "Complete the required book details, including the description.",
};

function currentStep() {
  const hash = location.hash || "#details";
  for (const link of document.querySelectorAll(".author-steps a")) {
    if (link.hash === hash) link.setAttribute("aria-current", "step");
    else link.removeAttribute("aria-current");
  }
}
window.addEventListener("hashchange", currentStep);

function options(select, items, key, placeholder) {
  const nodes = items.map(item => el("option", {value: item[key]}, item.name));
  if (placeholder) nodes.unshift(el("option", {value: ""}, placeholder));
  select.replaceChildren(...nodes);
}

function repaintHeader() {
  byId("heading").textContent = book ? book.title : "New book";
  byId("book-status").replaceChildren(...(book ? [statusBadge(book.status)] : []));
  document.title = byId("heading").textContent + " · Multilingual Books";
}

function setPreview(url, localFile = false) {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = localFile ? url : null;
  const preview = byId("cover-preview");
  if (url) preview.src = url;
  else preview.removeAttribute("src");
  preview.hidden = !url;
}

function showDetails() {
  repaintHeader();
  if (!book) return;
  for (const key of ["title", "description", "original_language", "price", "sample_segments", "rights_note"]) {
    fields.namedItem(key).value = book[key] ?? "";
  }
  fields.genre.value = book.genre?.slug || book.genre;
  fields.rights_declared.checked = book.rights_declared;
  fields.original_language.disabled = book.status === "published";
  fields.cover.value = "";
  setPreview(book.cover_url);
  byId("save-details").textContent = "Save details";
  for (const id of ["editions", "editions-link", "publish", "publish-link"]) byId(id).hidden = false;
  detailsDirty = false;
}

function coverProblem(file) {
  if (!file) return "";
  if (file.size > 2 * 1024 * 1024) return "Choose an image of 2 MB or less.";
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return "Choose a JPG, PNG or WebP image.";
  return "";
}

fields.cover.addEventListener("change", () => {
  const file = fields.cover.files[0];
  const reason = coverProblem(file);
  if (reason) setFieldErrors(detailForm, {cover: reason});
  else clearFieldErrors(detailForm);
  if (file && !reason) setPreview(URL.createObjectURL(file), true);
  else setPreview(book?.cover_url);
});

function updatePublish() {
  const published = book.status === "published";
  publishButton.hidden = published;
  publishButton.disabled = detailsDirty || !book.can_publish;
  byId("public-link").hidden = !published;
  byId("public-link").href = href("book.html?id=" + encodeURIComponent(book.id));
  byId("publish-help").textContent = published ? "This book is available in the catalog. Its published editions are locked."
    : detailsDirty ? "Save your book details before publishing."
    : "Compare segment IDs across editions before publishing.";
  const reasons = published || mappingOutput.childNodes.length ? [] : (book.publish_blockers || []);
  byId("publish-blockers").replaceChildren(...reasons.map(reason => el("li", {}, blockers[reason] || reason)));
  byId("publish-blockers").hidden = reasons.length === 0;
}

function paintEditions() {
  const draft = book.status === "draft";
  const editions = book.editions || [];
  const list = byId("editions-list");
  list.replaceChildren(editions.length ? el("ul", {class: "author-editions"}, editions.map(item => {
    const count = item.segment_count;
    return el("li", {}, [
      el("div", {}, [
        el("strong", {}, (item.language_name || langName(item.language)) + (item.is_original ? " · Original" : "")),
        el("div", {class: "hint"}, [item.edition_title, count + (count === 1 ? " segment" : " segments")].filter(Boolean).join(" · ")),
      ]),
      draft ? el("button", {type: "button", class: "btn author-delete", "aria-label": "Delete " + langName(item.language) + " edition", onclick: () => askDelete(item)}, "Delete") : null,
    ]);
  })) : el("p", {class: "hint"}, "No editions yet."));
  const available = languages.filter(item => !editions.some(ed => ed.language === item.code));
  editionForm.hidden = !draft || !available.length;
  options(editionForm.elements.language, available, "code", "Choose a language");
  updatePublish();
}

function showMapping(report) {
  const unmatched = report.unmatched || {};
  const codes = report.editions || Object.keys(unmatched);
  const reasons = report.reasons || [];
  mappingOutput.replaceChildren(el("p", {class: "author-result"}, report.ok ? "Mapping complete" : "Still a draft"));
  if (codes.length) {
    mappingOutput.append(el("table", {class: "author-mapping", "aria-label": "Mapping results by language"}, [
      el("thead", {}, el("tr", {}, [el("th", {scope: "col"}, "Language"), el("th", {scope: "col"}, "Segment check")])),
      el("tbody", {}, codes.map(code => {
        const missing = unmatched[code] || [];
        return el("tr", {}, [el("th", {scope: "row"}, langName(code)), el("td", {class: missing.length ? "author-missing" : ""}, missing.length ? "Missing: " + missing.join(", ") : "All IDs present")]);
      })),
    ]));
  }
  for (const reason of reasons) mappingOutput.append(el("p", {class: "hint"}, blockers[reason] || reason));
}

function clearMapping() {
  book.can_publish = false;
  book.publish_blockers = [];
  mappingError.textContent = "";
  mappingOutput.replaceChildren();
}

async function refreshEditions() {
  clearMapping();
  // File fixtures stay fixed after writes. The demo and Django return the saved book.
  if (!USE_MOCKS) {
    try {
      const saved = await api.get(bookPath());
      book = saved;
      repaintHeader();
    } catch (error) {
      if (handleAccessError(error)) return;
      mappingError.textContent = "The edition change was saved. Check mapping to refresh publication status.";
    }
  }
  paintEditions();
}

async function lockEditor(work) {
  if (editor.inert) return;
  editor.inert = true;
  editor.setAttribute("aria-busy", "true");
  try {
    await work();
  } finally {
    editor.inert = false;
    editor.removeAttribute("aria-busy");
    editor.querySelector("[aria-invalid=true]")?.focus();
  }
}

function askDelete(item) {
  const cancel = el("button", {class: "btn", type: "button"}, "Cancel");
  const remove = el("button", {class: "btn author-delete", type: "button"}, "Delete edition");
  const dialog = openModal([
    el("h2", {}, "Delete this edition?"),
    el("p", {}, langName(item.language) + " and its uploaded segments will be removed from this draft."),
    el("div", {class: "author-actions"}, [cancel, remove]),
  ], {label: "Delete edition"});
  cancel.addEventListener("click", dialog.close);
  remove.addEventListener("click", () => {
    dialog.close();
    lockEditor(async () => {
      try {
        await api.del(bookPath() + "editions/" + encodeURIComponent(item.language) + "/");
        book.editions = book.editions.filter(ed => ed.language !== item.language);
        await refreshEditions();
        toast("Edition deleted.", "success");
      } catch (error) {
        if (!handleAccessError(error)) toast(error.message, "error");
      }
    });
  });
}

detailForm.addEventListener("input", () => {
  detailsDirty = true;
  if (book) updatePublish();
});
detailForm.addEventListener("submit", event => {
  event.preventDefault();
  const cover = fields.cover.files[0];
  const problem = coverProblem(cover);
  const errors = problem ? {cover: problem} : {};
  if (!fields.rights_declared.checked) errors.rights_declared = "Confirm that you have permission to publish this text.";
  if (!validateForm(detailForm, errors)) return;
  lockEditor(async () => {
    const data = new FormData(detailForm);
    for (const key of ["title", "description", "rights_note"]) data.set(key, String(data.get(key)).trim());
    data.set("rights_declared", "true");
    if (!cover) data.delete("cover");
    const creating = !book;
    try {
      book = creating ? await api.postForm("/author/books/", data) : await api.patchForm(bookPath(), data);
      if (creating) {
        const url = new URL(location.href);
        url.searchParams.set("id", book.id);
        url.hash = "editions";
        history.replaceState(null, "", url);
      }
      showDetails();
      mappingOutput.replaceChildren();
      mappingError.textContent = "";
      paintEditions();
      if (creating) {
        currentStep();
        byId("editions").scrollIntoView();
      }
      toast(creating ? "Draft saved. You can now add editions." : "Book details saved.", "success");
    } catch (error) {
      showFormError(detailForm, error);
    }
  });
});

editionForm.addEventListener("submit", event => {
  event.preventDefault();
  const file = editionForm.elements.file.files[0];
  const errors = {};
  if (file && !/\.txt$/i.test(file.name)) errors.file = "Choose a .txt file.";
  if (file && file.size > 1024 * 1024) errors.file = "Choose a file of 1 MB or less.";
  if (!validateForm(editionForm, errors)) return;
  lockEditor(async () => {
    try {
      const added = await api.postForm(bookPath() + "editions/", new FormData(editionForm));
      book.editions = [...book.editions, added];
      editionForm.reset();
      await refreshEditions();
      toast("Edition added.", "success");
    } catch (error) {
      if (error.code === "DUPLICATE_LANGUAGE") setFieldErrors(editionForm, {language: "An edition in this language already exists."});
      else showFormError(editionForm, error);
    }
  });
});

byId("check-mapping").addEventListener("click", () => lockEditor(async () => {
  clearMapping();
  try {
    const report = await api.get(bookPath() + "mapping-check/");
    book.can_publish = Boolean(report.ok);
    showMapping(report);
  } catch (error) {
    if (!handleAccessError(error)) mappingError.textContent = error.message;
  } finally {
    updatePublish();
  }
}));

publishButton.addEventListener("click", () => lockEditor(async () => {
  if (detailsDirty || !book.can_publish) return;
  mappingError.textContent = "";
  try {
    book = await api.post(bookPath() + "publish/");
    showDetails();
    paintEditions();
    mappingOutput.replaceChildren();
    toast("Book published.", "success");
  } catch (error) {
    if (error.code === "PUBLISH_BLOCKED") {
      book.can_publish = false;
      book.publish_blockers = error.details?.reasons || [];
      showMapping({...error.details, ok: false});
      updatePublish();
    } else if (!handleAccessError(error)) {
      mappingError.textContent = error.message;
    }
  }
}));

startAuthorPage(byId("page-state"), async () => {
  const id = new URLSearchParams(location.search).get("id");
  const [loadedLanguages, genres, loadedBook] = await Promise.all([
    api.get("/languages/"), api.get("/genres/"), id === null ? null : api.get("/author/books/" + encodeURIComponent(id || "invalid") + "/"),
  ]);
  languages = loadedLanguages;
  book = loadedBook;
  options(fields.genre, genres, "slug", "Choose a genre");
  options(fields.original_language, languages, "code", "Choose a language");
  showDetails();
  if (book) paintEditions();
  currentStep();
  byId("page-state").replaceChildren();
  editor.hidden = false;
});
