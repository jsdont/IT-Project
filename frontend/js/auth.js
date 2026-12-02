// Session helpers: token + user in localStorage.
import { api } from "./api.js";
import { href } from "./config.js";
import { el } from "./ui.js";

export function getUser() {
  try {
    return JSON.parse(localStorage.getItem("mb_user") || "null");
  } catch {
    return null;
  }
}

export function isLoggedIn() {
  return Boolean(localStorage.getItem("mb_token"));
}

export function setSession(user, token) {
  localStorage.setItem("mb_token", token);
  localStorage.setItem("mb_user", JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem("mb_token");
  localStorage.removeItem("mb_user");
}

export function loginUrl() {
  const next = encodeURIComponent(location.pathname + location.search + location.hash);
  return href(`login.html?next=${next}`);
}

/**
 * Ensure the visitor is logged in (and has `role` if given).
 * Returns true when the page may continue; otherwise redirects or renders a role message into `main`.
 */
export function requireAuth(role, main = document.getElementById("main")) {
  if (!isLoggedIn()) {
    location.href = loginUrl();
    return false;
  }
  const user = getUser();
  if (role && (!user || user.role !== role)) {
    renderRoleRequired(main);
    return false;
  }
  return true;
}

export function renderRoleRequired(main) {
  main.replaceChildren(
    el("div", { class: "state", role: "alert" }, [
      el("h1", {}, "Author account required"),
      el("p", {}, "This area is only for author accounts. Sign up as an author to publish books."),
      el("a", { class: "btn", href: href("index.html") }, "Back to catalog"),
    ]),
  );
}

export async function logout({ silent = false } = {}) {
  if (!silent) {
    try {
      await api.post("/auth/logout/");
    } catch {
      /* token may already be invalid */
    }
  }
  clearSession();
  if (!silent) location.href = href("index.html");
}
