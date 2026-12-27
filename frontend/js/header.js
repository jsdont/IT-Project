import { getUser, isLoggedIn, logout } from "./auth.js";
import { USE_DEMO, USE_MOCKS, href } from "./config.js";
import { avatarColor, initials } from "./avatar.js";
import { icon } from "./icons.js";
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
    link("wishlist", "wishlist.html", [icon("heart"), "Wishlist"]),
    loggedIn && user.role === "author" ? link("author", "author/index.html", "Author") : null,
  ]);
  const right = loggedIn
    ? el("div", { class: "user" }, [
        el("a", { class: "profile-link", href: href("profile.html"), title: "My profile",
          "aria-label": "My profile · " + user.display_name, "aria-current": active === "profile" ? "page" : null }, [
          el("span", { class: "user-avatar", style: "background-color:" + avatarColor(user.avatar) }, initials(user.display_name)),
          el("span", { class: "user-name" }, user.display_name),
        ]),
        el("button", { class: "logout", type: "button", title: "Log out", "aria-label": "Log out", onclick: () => logout() }, icon("logout")),
      ])
    : el("div", { class: "user" }, [
        el("a", { class: "btn btn-link", href: href("login.html") }, "Log in"),
        el("a", { class: "btn btn-primary", href: href("register.html") }, "Sign up"),
      ]);

  const hasSkip = Array.from(document.querySelectorAll('a[href="#main"]')).some(a => !host.contains(a));
  host.replaceChildren(
    ...(hasSkip ? [] : [el("a", {class:"skip-link", href:"#main"}, "Skip to content")]),
    el("div", { class: "bar" }, [
      el("a", { class: "logo", href: href("index.html") }, [icon("book"), "Multilingual Books"]),
      nav,
      el("span", { class: "spacer" }),
      USE_DEMO || USE_MOCKS ? el("span", {class:"mode-indicator"}, USE_DEMO ? "Local demo" : "Mock mode") : null,
      right,
    ]),
  );
  const footer = el("footer", { class: "site-footer" }, [
    el("div", { class: "container" }, [
      el("a", { class:"logo", href:href("index.html") }, [icon("book"),"Multilingual Books"]),
      el("span", {}, "English · Русский · Қазақша"),
      el("a", {href:href("library.html")}, "My library"),
      el("a", {href:href("wishlist.html")}, "Wishlist"),
      loggedIn ? el("a", {href:href("profile.html")}, "My profile") : null,
    ]),
  ]);
  if (document.querySelector(".site-footer")) document.querySelector(".site-footer").replaceWith(footer);
  else if (document.querySelector(".shelf-page")) document.body.append(footer);
}

window.addEventListener("mb-session-cleared", () => renderHeader(document.getElementById("site-header")?.dataset.active || ""));
