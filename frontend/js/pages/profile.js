import { api, getToken } from "../api.js";
import { requireAuth, setSession } from "../auth.js";
import { avatarColor, colors, initials } from "../avatar.js";
import { USE_MOCKS } from "../config.js";
import { renderHeader } from "../header.js";
import { clearFieldErrors, el, renderError, renderLoading, setFieldErrors, toast } from "../ui.js";

const byId = id => document.getElementById(id);
const personal = byId("personal");
const reading = byId("reading");
const password = byId("password");
let token = getToken();

function displayUser(user) {
  byId("name").textContent = user.display_name;
  byId("role").textContent = user.role === "author" ? "Author" : "Reader";
  byId("email").textContent = user.email;
  byId("author-link").hidden = user.role !== "author";
  personal.elements.display_name.value = user.display_name;
  personal.elements.preferred_language.value = user.preferred_language || "";
  personal.elements.avatar.value = user.avatar || "pine";
  password.elements.username.value = user.email;
  previewAvatar();
  renderHeader("profile");
}

function previewAvatar() {
  byId("portrait").textContent = initials(personal.elements.display_name.value);
  byId("portrait").style.backgroundColor = avatarColor(personal.elements.avatar.value);
}

function previewReading() {
  const values = reading.elements;
  const preview = byId("preview");
  preview.dataset.theme = values.theme.value;
  preview.style.fontFamily = "var(--font-" + values.font_family.value + ")";
  preview.style.fontSize = values.font_size.value + "px";
  preview.style.lineHeight = values.line_height.value;
  byId("size-label").value = values.font_size.value + " px";
  byId("spacing-label").value = Number(values.line_height.value).toFixed(2);
}

async function load() {
  const state = byId("load-state");
  const stop = renderLoading(state);
  try {
    const [user, settings, books] = await Promise.all([
      api.get("/auth/me/"), api.get("/reader/settings/"), api.get("/library/"),
    ]);
    if (token !== getToken()) return location.reload();
    if (!USE_MOCKS) setSession(user, token);
    displayUser(user);
    byId("count").textContent = books.length === 1 ? "1 book" : books.length + " books";
    for (const key of ["font_family", "font_size", "theme", "line_height"]) {
      reading.elements[key].value = settings[key];
    }
    previewReading();
    state.replaceChildren();
    byId("profile").hidden = false;
    if (USE_MOCKS) {
      byId("mock-note").hidden = false;
      document.querySelectorAll("#profile button").forEach(button => { button.disabled = true; });
    }
  } catch (error) {
    renderError(state, error, load);
  } finally { stop(); }
}

function onSave(form, save) {
  const button = form.querySelector("button[type=submit]");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (button.disabled || USE_MOCKS) return;
    if (token !== getToken()) return location.reload();
    clearFieldErrors(form);
    const data = Object.fromEntries(new FormData(form));
    button.disabled = true;
    try {
      await save(data);
    } catch (error) {
      if (error.code === "VALIDATION_ERROR" && Object.keys(error.details).length) {
        setFieldErrors(form, error.details);
      } else {
        form.querySelector(".form-error").textContent = error.message;
      }
    } finally { button.disabled = false; }
  });
}

onSave(personal, async data => {
  const user = await api.patch("/auth/me/", data);
  if (token !== getToken()) return location.reload();
  setSession(user, token);
  displayUser(user);
  toast("Profile saved.", "success");
});

onSave(reading, async data => {
  data.font_size = Number(data.font_size);
  const settings = await api.put("/reader/settings/", data);
  if (token !== getToken()) return location.reload();
  localStorage.setItem("mb_reader_settings", JSON.stringify(settings));
  toast("Reading preferences saved.", "success");
});

onSave(password, async ({ current_password, new_password, confirm_password }) => {
  if (new_password !== confirm_password) {
    setFieldErrors(password, { confirm_password: "Passwords do not match." });
    return;
  }
  const session = await api.post("/auth/password/", { current_password, new_password });
  if (token !== getToken()) return location.reload();
  token = session.token;
  setSession(session.user, token);
  password.reset();
  byId("security").open = false;
  toast("Password changed.", "success");
});

if (requireAuth()) {
  renderHeader("profile");
  for (const color of Object.keys(colors)) {
    const label = el("label", { title: color }, el("input", {
      type: "radio", name: "avatar", value: color, "aria-label": color,
    }));
    label.style.setProperty("--swatch", avatarColor(color));
    byId("colors").append(label);
  }
  personal.addEventListener("input", previewAvatar);
  reading.addEventListener("input", previewReading);
  load();
}
