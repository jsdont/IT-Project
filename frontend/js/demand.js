import { api } from "./api.js";
import { isLoggedIn, loginUrl } from "./auth.js";
import { el, toast } from "./ui.js";

// The book and reader use the same public count and authenticated request.
export function renderDemand(container, bookId, initialRows = [], onChange = () => {}) {
  const path = `/books/${bookId}/`;
  let rows = initialRows;
  let revision = 0;
  const busy = new Set();

  function draw(focusLanguage) {
    container.replaceChildren(...rows.map((row) => {
      const requested = row.requested_by_me;
      const btn = el("button", {
        type: "button", class: "btn", disabled: requested || busy.has(row.language),
        "data-request": row.language,
        "aria-label": requested ? `Requested ${row.language_name} translation` : `Request translation in ${row.language_name}`,
        onclick: () => requestTranslation(row.language),
      }, requested ? "Requested ✓" : "Request translation");
      const count = Number(row.request_count);
      return el("div", { class: "demand-row row" }, [
        el("strong", { lang: row.language }, row.language_name),
        el("span", { class: "badge badge-muted" }, "Unavailable"),
        el("span", { class: "muted", "aria-live": "polite" }, `${count} ${count === 1 ? "reader wants" : "readers want"} this`),
        btn,
      ]);
    }));
    onChange(rows);
    if (focusLanguage) {
      const target = [...container.querySelectorAll("[data-request]")].find(btn => btn.dataset.request === focusLanguage);
      if (target && !target.disabled) target.focus();
    }
  }

  async function refresh() {
    const current = ++revision;
    const fresh = await api.get(path + "demand/");
    if (current === revision) { rows = fresh; draw(); }
  }

  async function requestTranslation(language) {
    if (!isLoggedIn()) { location.assign(loginUrl()); return; }
    if (busy.has(language)) return;
    busy.add(language);
    ++revision;
    draw();
    try {
      const updated = await api.post(path + "translation-requests/", { language });
      rows = rows.map(row => row.language === language ? { ...row, ...updated } : row);
      draw();
      toast(updated.created ? "Translation requested." : "You already requested this translation.", "success");
      await refresh();
    } catch (error) {
      if (error.code === "LANGUAGE_AVAILABLE") {
        toast("This language is already available.", "info");
        try { await refresh(); } catch (refreshError) { toast(refreshError.message, "error"); }
      } else {
        toast(error.message, "error");
      }
    } finally { busy.delete(language); draw(language); }
  }

  draw();
}
