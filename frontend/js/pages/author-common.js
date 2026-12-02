import { renderRoleRequired, requireAuth } from "../auth.js";
import { renderHeader } from "../header.js";
import { clearFieldErrors, el, renderError, renderLoading, setFieldErrors } from "../ui.js";

export function startAuthorPage(container, load) {
  renderHeader("author");
  if (!requireAuth("author")) return;
  async function refresh() {
    const stop = renderLoading(container);
    try {
      await load();
    } catch (error) {
      if (!handleAccessError(error)) renderError(container, error, refresh);
    } finally {
      stop();
    }
  }
  refresh();
}

export function handleAccessError(error) {
  const main = document.getElementById("main");
  if (error.code === "ROLE_REQUIRED") {
    renderRoleRequired(main);
    return true;
  }
  if (error.code === "NOT_OWNER") {
    main.replaceChildren(el("h1", {}, "You cannot edit this book"), el("a", {href: "index.html"}, "Back to my books"));
    return true;
  }
  return false;
}

export function statusBadge(status) {
  const published = status === "published";
  return el("span", {class: "author-status " + (published ? "is-published" : "is-draft")}, published ? "Published" : "Draft");
}

export function showFormError(form, error) {
  if (handleAccessError(error)) return;
  setFieldErrors(form, error.details || {});
  if (!form.querySelector("[aria-invalid]") && !form.querySelector(".form-error").textContent) {
    form.querySelector(".form-error").textContent = error.message || "Please try again.";
  }
}

export function validateForm(form, errors = {}) {
  clearFieldErrors(form);
  for (const control of form.elements) {
    if (!control.name || control.disabled || !control.validity) continue;
    if (!control.validity.valid || (control.required && !control.value.trim())) {
      errors[control.name] ||= control.validationMessage || "This field is required.";
    }
  }
  if (!Object.keys(errors).length) return true;
  setFieldErrors(form, errors);
  return false;
}
