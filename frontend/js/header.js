// Site header with login state. Call renderHeader() on every page.
import { getUser, isLoggedIn, logout } from "./auth.js";
import { USE_MOCKS, href } from "./config.js";
import { el } from "./ui.js";

export function renderHeader(active = "") {
  const host = document.getElementById("site-header");
  if (!host) return;
  host.className = "site-header";
  const user = getUser();
  const loggedIn = isLoggedIn() && user;

  const link = (key, path, label) =>
    el("a", { href: href(path), "aria-current": active === key ? "page" : null }, label);

  const nav = el("nav", { "aria-label": "Main" }, [
    link("catalog", "index.html", "Catalog"),
    loggedIn ? link("library", "library.html", "My library") : null,
    loggedIn && user.role === "author" ? link("author", "author/index.html", "Author") : null,
  ]);

  const right = loggedIn
    ? el("div", { class: "user" }, [
        el("span", { class: "muted" }, user.display_name),
        el("button", { class: "btn btn-link", type: "button", onclick: () => logout() }, "Log out"),
      ])
    : el("div", { class: "user" }, [
        el("a", { class: "btn btn-link", href: href("login.html") }, "Log in"),
        el("a", { class: "btn btn-primary", href: href("register.html") }, "Sign up"),
      ]);

  host.replaceChildren(
    el("div", { class: "bar" }, [
      el("a", { class: "logo", href: href("index.html") }, "📚 Multilingual Books"),
      nav,
      el("span", { class: "spacer" }),
      USE_MOCKS ? el("span", { class: "badge badge-warning", title: "Mock mode: data comes from frontend/mocks" }, "MOCK") : null,
      right,
    ]),
  );
}
