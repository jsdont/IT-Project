import { api } from "../api.js";
import { toast } from "../ui.js";
import { showFormError, startAuthorPage, validateForm } from "./author-common.js";

const area = document.getElementById("profile-area");
startAuthorPage(area, async () => {
  const profile = await api.get("/author/profile/");
  const fragment = document.getElementById("profile-template").content.cloneNode(true);
  const form = fragment.querySelector("form");
  const {pen_name, bio} = form.elements;
  pen_name.value = profile.pen_name;
  bio.value = profile.bio || "";
  form.querySelector("#author-email").value = profile.email;
  const counter = form.querySelector("#bio-count");
  const updateCount = () => { counter.textContent = bio.value.length + " / 2000 characters"; };
  bio.addEventListener("input", updateCount);
  updateCount();
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (form.inert || !validateForm(form)) return;
    form.inert = true;
    try {
      const saved = await api.patch("/author/profile/", {pen_name: pen_name.value.trim(), bio: bio.value.trim()});
      pen_name.value = saved.pen_name;
      bio.value = saved.bio;
      updateCount();
      toast("Profile saved.", "success");
    } catch (error) {
      form.inert = false;
      showFormError(form, error);
    } finally {
      form.inert = false;
    }
  });
  area.replaceChildren(fragment);
});
