import { api } from "./api.js";
import { isLoggedIn, loginUrl } from "./auth.js";
import { USE_MOCKS } from "./config.js";
import { icon } from "./icons.js";
import { el, toast } from "./ui.js";

let list;
const pending = new Set();

// Each page loads the signed-in reader's list once. No saved titles are shared between accounts.
export function wishlist() {
  if (!isLoggedIn() || USE_MOCKS) return Promise.resolve([]);
  if (!list) list = api.get("/wishlist/").catch(error => { list = null; throw error; });
  return list;
}

function paint(button, saved) {
  const label = saved ? "Remove from wishlist" : "Add to wishlist";
  button.title = label;
  button.setAttribute("aria-label", label + " · " + button.dataset.title);
  button.setAttribute("aria-pressed", String(saved));
  button.disabled = pending.has(button.dataset.wish);
}

async function toggle(book) {
  if (!isLoggedIn()) { location.assign(loginUrl()); return; }
  const id = String(book.book_id ?? book.id);
  if (pending.has(id)) return;
  const buttons = () => document.querySelectorAll('[data-wish="' + id + '"]');
  pending.add(id);
  buttons().forEach(button => { button.disabled = true; });
  try {
    const books = await wishlist();
    const index = books.findIndex(item => String(item.id) === id);
    if (index === -1) {
      await api.put("/wishlist/" + id + "/", {});
      books.unshift({...book, id:Number(id)});
    } else {
      await api.del("/wishlist/" + id + "/");
      books.splice(index, 1);
    }
    buttons().forEach(button => paint(button, index === -1));
    document.dispatchEvent(new CustomEvent("wishlist-change"));
    toast(index === -1 ? "Saved to your wishlist." : "Removed from your wishlist.", "success");
  } catch (error) {
    toast(error.message, "error");
  } finally {
    pending.delete(id);
    buttons().forEach(button => { button.disabled = false; });
  }
}

export function wishButton(book) {
  if (USE_MOCKS) return null;
  const id = String(book.book_id ?? book.id);
  const button = el("button", {class:"wish-button", type:"button", dataset:{wish:id, title:book.title},
    disabled:true, onclick:() => toggle(book)}, icon("heart"));
  wishlist().then(books => paint(button, books.some(item => String(item.id) === id)))
    .catch(() => { button.title = "Wishlist unavailable. Reload to retry."; });
  return button;
}

window.addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
