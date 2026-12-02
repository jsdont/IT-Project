// US-04: author profile (pen name, bio).
import { api } from "../api.js";
import { requireAuth } from "../auth.js";
import { href } from "../config.js";
import { renderHeader } from "../header.js";
import { clearFieldErrors, el, renderError, renderLoading, setFieldErrors, toast } from "../ui.js";

renderHeader("author");
const main = document.getElementById("main");

if (requireAuth("author", main)) load();

async function load() {
  const stop = renderLoading(main);
  try {
    const profile = await api.get("/author/profile/");
    stop();
    render(profile);
  } catch (err) {
    stop();
    renderError(main, err, load);
  }
}

function render(profile) {
  const bio = el("textarea", { id: "f-bio", name: "bio", maxlength: 2000 });
  bio.value = profile.bio || "";
  const counter = el("span", { class: "hint", "aria-live": "polite" });
  const updateCounter = () => (counter.textContent = `${bio.value.length} / 2000`);
  bio.addEventListener("input", updateCounter);
  updateCounter();
  const pen = el("input", { id: "f-pen", name: "pen_name", type: "text", required: true, maxlength: 120 });
  pen.value = profile.pen_name || "";

  const form = el("form", { class: "form", novalidate: true }, [
    el("h1", {}, "Author profile"),
    el("p", { class: "muted" }, profile.email),
    el("p", { class: "form-error field-error", role: "alert" }),
    el("div", { class: "field" }, [el("label", { for: "f-pen" }, "Pen name"), pen]),
    el("div", { class: "field" }, [el("label", { for: "f-bio" }, "Bio"), bio, counter]),
    el("div", { class: "row" }, [
      el("button", { class: "btn btn-primary", type: "submit" }, "Save"),
      el("a", { class: "btn", href: href("author/index.html") }, "Back to my books"),
    ]),
  ]);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearFieldErrors(form);
    if (!pen.value.trim()) return setFieldErrors(form, { pen_name: ["Pen name is required."] });
    try {
      await api.patch("/author/profile/", { pen_name: pen.value.trim(), bio: bio.value });
      toast("Profile saved", "success");
    } catch (err) {
      if (err.code === "VALIDATION_ERROR") setFieldErrors(form, err.details);
      else form.querySelector(".form-error").textContent = err.message;
    }
  });
  main.replaceChildren(form);
}
