// US-03A book page; US-06 purchase (payment simulator); US-10A/US-10B translation demand.
import { api } from "../api.js";
import { isLoggedIn, loginUrl } from "../auth.js";
import { href } from "../config.js";
import { renderHeader } from "../header.js";
import { coverImg, el, formatPrice, openModal, param, renderError, renderLoading, toast } from "../ui.js";

renderHeader("catalog");
const main = document.getElementById("main");
const bookId = param("id");
let book = null;

load();

async function load() {
  if (!bookId) return renderError(main, { message: "No book selected." });
  const stop = renderLoading(main, 6);
  try {
    book = await api.get(`/books/${bookId}/`);
    stop();
    render();
    if (location.hash === "#buy") {
      history.replaceState(null, "", location.pathname + location.search); // open the modal only once
      if (canBuy()) startPurchase();
    }
  } catch (err) {
    stop();
    if (err.status === 404) {
      main.replaceChildren(
        el("div", { class: "state" }, [
          el("h1", {}, "Book not found"),
          el("a", { class: "btn", href: href("index.html") }, "Back to catalog"),
        ]),
      );
    } else renderError(main, err, load);
  }
}

const canBuy = () => !book.owned && !book.is_mine;
const canRead = () => book.owned || book.is_mine;

function render() {
  document.title = `${book.title} · Multilingual Books`;
  main.replaceChildren(
    el("p", {}, el("a", { href: href("index.html") }, "← Catalog")),
    el("article", { class: "book-layout" }, [
      el("div", { class: "book-cover" }, coverImg(book.cover_url, book.title)),
      el("div", { class: "stack" }, [
        el("div", {}, [
          el("h1", {}, book.title),
          el("p", { class: "muted" }, [`by ${book.author_name} · `, book.genre.name]),
          el("p", { class: "price", style: "font-size:1.3rem" }, formatPrice(book.price, book.currency)),
          book.status === "draft" ? el("span", { class: "badge badge-warning" }, "Draft — only you can see this page") : null,
        ]),
        actions(),
        el("p", {}, book.description),
        languagesBlock(),
      ]),
    ]),
  );
}

function actions() {
  return el("div", { class: "row", id: "book-actions" }, [
    el("a", { class: "btn", href: href(`sample.html?id=${book.id}`) }, "Read sample"),
    canBuy()
      ? el("button", { class: "btn btn-primary", type: "button", onclick: startPurchase }, `Buy for ${formatPrice(book.price, book.currency)}`)
      : null,
    canRead() ? el("a", { class: "btn btn-primary", href: href(`reader.html?book=${book.id}`) }, "Open in reader") : null,
    book.owned ? el("span", { class: "badge badge-success" }, "In your library") : null,
  ]);
}

function languagesBlock() {
  const available = book.editions.map((ed) =>
    el("li", { class: "row" }, [
      el("span", { class: "badge" }, ed.language_name),
      ed.is_original ? el("span", { class: "badge badge-muted" }, "Original") : null,
      el("span", { class: "muted" }, ed.edition_title),
    ]),
  );
  const missing = book.missing_languages.map((m) => el("li", { class: "row", dataset: { lang: m.language } }, missingRow(m)));
  return el("section", { class: "panel", "aria-labelledby": "lang-title" }, [
    el("h2", { id: "lang-title" }, "Languages"),
    el("ul", { class: "stack", style: "list-style:none;padding:0;margin:0" }, [...available, ...missing]),
    el("p", { class: "muted" }, "One purchase unlocks every available language edition."),
  ]);
}

function missingRow(m) {
  return [
    el("span", { class: "badge badge-muted", "aria-disabled": "true" }, `${m.language_name} · Unavailable`),
    el("span", { class: "muted demand-count", "aria-live": "polite" }, demandText(m.request_count)),
    requestButton(m),
  ];
}

function demandText(n) {
  return `${n} ${n === 1 ? "reader wants" : "readers want"} this`;
}

function requestButton(m) {
  if (m.requested_by_me) {
    return el("button", { class: "btn", type: "button", disabled: true }, "Requested ✓");
  }
  return el("button", { class: "btn", type: "button", onclick: (e) => requestTranslation(m, e.currentTarget) },
    `Request ${m.language_name} translation`);
}

async function requestTranslation(m, btn) {
  if (!isLoggedIn()) {
    location.href = loginUrl();
    return;
  }
  btn.disabled = true;
  try {
    const res = await api.post(`/books/${book.id}/translation-requests/`, { language: m.language });
    m.requested_by_me = true;
    m.request_count = res.request_count;
    await refreshDemand();
    toast(res.created ? "Request saved — thank you!" : "You have already requested this translation.", "success");
  } catch (err) {
    btn.disabled = false;
    toast(err.message, "error");
  }
}

async function refreshDemand() {
  try {
    const demand = await api.get(`/books/${book.id}/demand/`);
    for (const d of demand) {
      const m = book.missing_languages.find((x) => x.language === d.language);
      if (m) Object.assign(m, d);
    }
  } catch {
    /* keep local values */
  }
  for (const m of book.missing_languages) {
    const li = main.querySelector(`li[data-lang="${m.language}"]`);
    if (li) li.replaceChildren(...missingRow(m));
  }
}

/* ---------- US-06: payment simulator ---------- */
async function startPurchase() {
  if (!isLoggedIn()) {
    location.href = loginUrl();
    return;
  }
  let order;
  try {
    order = await api.post("/orders/", { book_id: book.id });
  } catch (err) {
    if (err.code === "ALREADY_OWNED") {
      toast("You already own this book.", "info");
      return load();
    }
    return toast(err.message, "error");
  }

  const status = el("p", { role: "status", "aria-live": "polite" });
  const buttons = [
    ["success", "Pay (success)", "btn btn-primary"],
    ["failure", "Simulate failure", "btn"],
    ["cancelled", "Cancel", "btn"],
  ].map(([result, label, cls]) => el("button", { class: cls, type: "button", onclick: () => simulate(result) }, label));
  const actionsBox = el("div", { class: "actions" }, buttons);
  const { close, modal } = openModal(
    [
      el("h2", {}, "Test payment — no real money"),
      el("p", {}, [`${book.title}: `, el("strong", {}, formatPrice(order.amount, order.currency))]),
      el("p", { class: "muted" }, `Reference ${order.payment_ref}`),
      status,
      actionsBox,
    ],
    { label: "Test payment", onClose: () => load() },
  );

  let busy = false;
  async function simulate(result) {
    if (busy) return;
    busy = true;
    buttons.forEach((b) => (b.disabled = true));
    status.textContent = "Processing…";
    try {
      const res = await api.post(`/orders/${order.id}/simulate/`, { result });
      if (res.status === "success") {
        const n = book.editions.length;
        status.textContent = "";
        actionsBox.replaceChildren(
          el("p", { class: "banner banner-success" }, `Purchase complete — all ${n} editions unlocked.`),
          el("a", { class: "btn btn-primary", href: href(`reader.html?book=${book.id}`) }, "Open in reader"),
          el("a", { class: "btn", href: href("library.html") }, "Go to library"),
        );
        modal.querySelector("a")?.focus();
      } else {
        status.textContent = "";
        actionsBox.replaceChildren(
          el("p", { class: "banner banner-error", role: "alert" },
            `Payment ${res.status === "cancelled" ? "cancelled" : "failed"}. You were not charged.`),
          el("button", { class: "btn", type: "button", onclick: close }, "Close"),
        );
        actionsBox.querySelector("button").focus();
      }
    } catch (err) {
      status.textContent = err.message;
      buttons.forEach((b) => (b.disabled = false));
      busy = false;
    }
  }
}

