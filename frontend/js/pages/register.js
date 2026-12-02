// US-01: registration.
import { api } from "../api.js";
import { setSession } from "../auth.js";
import { href } from "../config.js";
import { renderHeader } from "../header.js";
import { clearFieldErrors, el, param, setFieldErrors } from "../ui.js";

renderHeader();

const main = document.getElementById("main");
const form = el("form", { class: "form", novalidate: true }, [
  el("h1", {}, "Create an account"),
  el("p", { class: "form-error field-error", role: "alert" }),
  field("email", "Email", { type: "email", autocomplete: "email", required: true }),
  field("password", "Password", { type: "password", autocomplete: "new-password", required: true, minlength: 8 },
    "At least 8 characters; not only digits and not too common."),
  field("display_name", "Display name", { type: "text", autocomplete: "nickname", required: true, maxlength: 80 }),
  el("fieldset", { class: "field" }, [
    el("legend", {}, "I want to"),
    el("label", { class: "row" }, [el("input", { type: "radio", name: "role", value: "reader", checked: true }), "Read books (Reader)"]),
    el("label", { class: "row" }, [el("input", { type: "radio", name: "role", value: "author" }), "Publish my books (Author)"]),
  ]),
  el("button", { class: "btn btn-primary", type: "submit" }, "Sign up"),
  el("p", { class: "muted" }, ["Already have an account? ", el("a", { href: href("login.html") }, "Log in")]),
]);
main.replaceChildren(form);

function field(name, label, attrs, hint) {
  const id = `f-${name}`;
  return el("div", { class: "field" }, [
    el("label", { for: id }, label),
    el("input", { id, name, ...attrs }),
    hint ? el("span", { class: "hint" }, hint) : null,
  ]);
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearFieldErrors(form);
  const data = Object.fromEntries(new FormData(form));
  const local = {};
  if (!/^\S+@\S+\.\S+$/.test(data.email || "")) local.email = ["Enter a valid email address."];
  if ((data.password || "").length < 8) local.password = ["Password must be at least 8 characters."];
  if (!(data.display_name || "").trim()) local.display_name = ["Display name is required."];
  if (Object.keys(local).length) return setFieldErrors(form, local);

  const btn = form.querySelector("button[type=submit]");
  btn.disabled = true;
  try {
    const res = await api.post("/auth/register/", data);
    setSession(res.user, res.token);
    const next = param("next");
    const safe = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
    location.href = safe || href(res.user.role === "author" ? "author/index.html" : "index.html");
  } catch (err) {
    if (err.code === "EMAIL_TAKEN") {
      setFieldErrors(form, { email: ["This email is already registered. Log in instead?"] });
    } else if (err.code === "VALIDATION_ERROR") {
      setFieldErrors(form, err.details);
    } else {
      form.querySelector(".form-error").textContent = err.message;
    }
  } finally {
    btn.disabled = false;
  }
});
