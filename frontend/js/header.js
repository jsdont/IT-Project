// Site header with login state. Call renderHeader() on every page.
import { getUser, isLoggedIn, logout } from "./auth.js";
import { USE_DEMO, USE_MOCKS, href } from "./config.js";
import { el } from "./ui.js";

export function renderHeader(active = "") {
  const host = document.getElementById("site-header");
  if (!host) return;
  host.className = "site-header";
  host.dataset.active = active;
  const user = getUser();
  const loggedIn = isLoggedIn() && user;

  const link = (key, path, label) =>
    el("a", { href: href(path), "aria-current": active === key ? "page" : null }, label);

  const nav = el("nav", { "aria-label": "Main" }, [
    link("catalog", "index.html", "Catalog"),
    link("library", "library.html", "My library"),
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

  const skip = Array.from(document.querySelectorAll('a[href="#main"]')).some(a => !host.contains(a)) ? [] :
    [el("a", {class:"skip-link", href:"#main"}, "Skip to content")];
  host.replaceChildren(
    ...skip,
    el("div", { class: "bar" }, [
      el("a", { class: "logo", href: href("index.html") }, [
        el("span", {class:"book-mark", "aria-hidden":"true"}),
        el("span", {}, "Multilingual Books"),
      ]),
      nav,
      el("span", { class: "spacer" }),
      USE_DEMO || USE_MOCKS ? el("span", {class:"mode-indicator"}, USE_DEMO ? "Local demo" : "Mock mode") : null,
      right,
    ]),
  );
}

window.addEventListener("mb-session-cleared", () => renderHeader(document.getElementById("site-header")?.dataset.active || ""));
