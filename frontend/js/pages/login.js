// US-01: login. Redirects to ?next= after success.
import { api } from "../api.js";
import { clearSession, setSession } from "../auth.js";
import { href } from "../config.js";
import { renderHeader } from "../header.js";
import { clearFieldErrors, el, param, setFieldErrors } from "../ui.js";

renderHeader();

const main = document.getElementById("main");
const formError = el("p", { class: "form-error field-error", role: "alert" });
const form = el("form", { class: "form", novalidate: true }, [
  el("h1", {}, "Log in"),
  formError,
  el("div", { class: "field" }, [
    el("label", { for: "f-email" }, "Email"),
    el("input", { id: "f-email", name: "email", type: "email", autocomplete: "email", required: true }),
  ]),
  el("div", { class: "field" }, [
    el("label", { for: "f-password" }, "Password"),
    el("input", { id: "f-password", name: "password", type: "password", autocomplete: "current-password", required: true }),
  ]),
  el("button", { class: "btn btn-primary", type: "submit" }, "Log in"),
  el("p", { class: "muted" }, ["No account yet? ", el("a", { href: href("register.html") }, "Sign up")]),
]);
main.replaceChildren(form);

function safeNext() {
  const next = param("next");
  // Only same-origin relative paths
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearFieldErrors(form);
  const data = Object.fromEntries(new FormData(form));
  if (!data.email || !data.password) {
    return setFieldErrors(form, {
      ...(data.email ? {} : { email: ["Email is required."] }),
      ...(data.password ? {} : { password: ["Password is required."] }),
    });
  }
  const btn = form.querySelector("button[type=submit]");
  btn.disabled = true;
  try {
    const res = await api.post("/auth/login/", data);
    setSession(res.user, res.token);
    location.href = safeNext() || href("index.html");
  } catch (err) {
    clearSession();
    if (err.code === "VALIDATION_ERROR") setFieldErrors(form, err.details);
    else formError.textContent = err.code === "INVALID_CREDENTIALS" ? "Invalid email or password." : err.message;
  } finally {
    btn.disabled = false;
  }
});
