import { api } from "../api.js";
import { isLoggedIn, loginUrl } from "../auth.js";
import { href } from "../config.js";
import { renderDemand } from "../demand.js";
import { renderHeader } from "../header.js";
import { readerLink, validBookId } from "../shelf.js";
import { wishButton } from "../wishlist.js";
import { classicInfo, coverImg, el, formatPrice, renderEmpty, renderError, renderLoading } from "../ui.js";

renderHeader("catalog");
const id = validBookId();
const host = document.querySelector("#book");
const notice = el("div", { class: "purchase-notice", role: "status", "aria-live": "polite" });
const actions = el("div", { class: "purchase-actions row" });
let book;
let ordering = false;

function showActions() {
  const hasAccess = book.owned || book.is_mine;
  actions.replaceChildren(
    ...(hasAccess ? [el("a", { class: "btn btn-primary", href: readerLink(id) }, "Open in reader")] : []),
    el("a", { class: "btn", href: href(`sample.html?id=${id}`) }, "Read sample"),
    ...(!hasAccess && book.status === "published" ? [el("button", {
      type: "button", id: "buy", class: "btn btn-primary", disabled: ordering, onclick: beginOrder,
    }, `Buy for ${formatPrice(book.price, book.currency)}`)] : [])
  );
}

function forgetBuyHash() {
  if (location.hash === "#buy") history.replaceState(null, "", location.pathname + location.search);
}

function showNotice(message, success = false) {
  notice.replaceChildren(el("p", { class: success ? "banner banner-success" : "banner" }, message));
  if (success) notice.append(el("a", { href: href("library.html"), class: "btn btn-link" }, "Go to library →"));
}

async function beginOrder() {
  if (ordering || book.owned || book.is_mine) return;
  if (!isLoggedIn()) {
    if (location.hash !== "#buy") history.replaceState(null, "", location.pathname + location.search + "#buy");
    location.assign(loginUrl());
    return;
  }
  ordering = true;
  const button = actions.querySelector("#buy");
  if (button) button.disabled = true;
  notice.replaceChildren();
  try {
    const order = await api.post("/orders/", { book_id: Number(id) });
    showPayment(order);
  } catch (error) {
    ordering = false;
    if (error.code === "ALREADY_OWNED") {
      book.owned = true;
      showNotice("This book is already in your library.", true);
    } else showNotice(error.message);
    showActions();
    forgetBuyHash();
  }
}

function showPayment(order) {
  const dialog = el("dialog", { class: "payment-dialog", "aria-labelledby": "pay-title" });
  const feedback = el("p", { class: "payment-error", role: "alert" });
  let submitting = false;
  const results = [["success", "Pay (success)"], ["failure", "Simulate failure"], ["cancelled", "Cancel"]];
  const buttons = results.map(([result, label]) => el("button", {
    class: result === "success" ? "btn btn-primary" : "btn", type: "button", onclick: () => settle(result),
  }, label));
  dialog.append(
    el("h2", { id: "pay-title" }, "Test payment — no real money"),
    el("p", { class: "payment-line" }, [el("span", {}, book.title), el("strong", {}, formatPrice(order.amount, order.currency))]),
    feedback, el("div", { class: "payment-buttons" }, buttons)
  );
  document.body.append(dialog);
  dialog.addEventListener("cancel", event => { event.preventDefault(); settle("cancelled"); });
  dialog.showModal();
  async function settle(result) {
    if (submitting) return;
    submitting = true;
    buttons.forEach(button => { button.disabled = true; });
    feedback.textContent = "";
    try {
      const reply = await api.post(`/orders/${order.id}/simulate/`, { result });
      if (reply.status === "success") {
        book.owned = true;
        showNotice(`Purchase complete — all ${book.editions.length} editions unlocked.`, true);
      } else {
        showNotice(`Payment ${reply.status === "cancelled" ? "cancelled" : "failed"}. You were not charged.`);
      }
      finish();
    } catch (error) {
      if (error.code === "ORDER_FINAL") {
        finish();
        await load();
        showNotice(error.message);
      } else {
        // A retry with the same result is idempotent if the earlier response was lost.
        feedback.textContent = error.message;
        buttons.forEach(button => { button.disabled = false; });
        submitting = false;
        buttons[0].focus();
      }
    }
  }
  function finish() {
    dialog.close();
    dialog.remove();
    forgetBuyHash();
    ordering = false;
    showActions();
    (actions.querySelector("#buy") || actions.querySelector("a")).focus();
  }
}

async function load() {
  if (!id) { renderEmpty(host, "Book not found.", { label: "Browse catalog", href: href("index.html") }); return; }
  const cancel = renderLoading(host);
  try {
    book = await api.get(`/books/${id}/`);
    document.title = `${book.title} · Multilingual Books`;
    const demand = el("div", { class: "demand-list" });
    showActions();
    host.replaceChildren(
      el("section", { class: "detail-layout" }, [
        el("div", { class: "cover-stage detail-cover" }, coverImg(book.cover_url, book.title, book.author_name)),
        el("div", { class: "detail-info" }, [
          el("p", { class: "book-genre" }, book.genre.name),
          book.status === "draft" ? el("p", { class: "badge" }, "Draft · Only visible to you") : null,
          el("h1", { lang: book.original_language }, book.title),
          el("p", { class: "detail-author" }, `By ${book.author_name}`),
          el("p", { class: "detail-price" }, formatPrice(book.price, book.currency)),
          el("p", { class: "book-description" }, book.description),
          el("div", { class: "shop-actions" }, [
            actions, book.status === "published" ? wishButton(book) : null,
          ]), notice,
        ]),
      ]),
      el("section", { class: "language-section" }, [
        el("h2", {}, "Languages"),
        el("div", { class: "edition-list" }, book.editions.map(edition => el("div", { class: "edition-row" }, [
          el("strong", { lang: edition.language }, edition.language_name),
          edition.is_original ? el("span", { class: "badge" }, "Original") : null,
          el("span", { class: "edition-title", lang: edition.language }, edition.edition_title),
        ]))),
        demand,
      ])
    );
    classicInfo(book.title, book.author_name).then(info => {
      if (!info) return;
      const link = (url, label) => el("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, label);
      host.querySelector(".detail-info").append(el("p", {class:"book-sources"}, [
        link(info.source, "Text source"), " · ",
        info.translation_source ? link(info.translation_source, "English edition") : "Second-language text translated for this demo",
      ]));
    });
    if (book.status === "published") renderDemand(demand, id, book.missing_languages);
    if (location.hash === "#buy") {
      if (isLoggedIn() || book.owned || book.is_mine) forgetBuyHash();
      if (!book.owned && !book.is_mine && book.status === "published") beginOrder();
    }
  } catch (error) {
    if (error.status === 404) renderEmpty(host, "Book not found.", { label: "Browse catalog", href: href("index.html") });
    else renderError(host, error, load);
  }
  finally { cancel(); }
}
load();
