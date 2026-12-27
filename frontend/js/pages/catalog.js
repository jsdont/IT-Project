import { api } from "../api.js";
import { isLoggedIn } from "../auth.js";
import { href } from "../config.js";
import { renderHeader } from "../header.js";
import { icon } from "../icons.js";
import { coverImg, el, renderEmpty, renderError, renderLoading } from "../ui.js";
import { bookLink, progressBar, readerLink, readingState, shelfCard } from "../shelf.js";

renderHeader("catalog");
const form = document.querySelector("#filters");
const results = document.querySelector("#results");
const pagination = document.querySelector("#pagination");
const featured = document.querySelector("#featured");
const resume = document.querySelector("#resume");
const tabs = document.querySelector("#genres");
const { q, language, genre } = form.elements;
const clear = document.querySelector("#clear");
form.querySelector(".search-field").prepend(icon("search"));
let revision = 0;
let stopSpinner = () => {};
let searchTimer;
let optionsLoaded = false;
let newest = false;

function highlight(books) {
  const picks = books.slice(0, 6);
  // Keep the original walkthrough available even when the two demo books share a timestamp.
  const example = picks.findIndex(item => item.title === "Steppe Morning" && item.author_name === "A. Nurlan");
  if (example === 1 && picks[0].title === "Аул под звёздами") picks.unshift(...picks.splice(example, 1));
  let index = 0;
  const title = el("a");
  const byline = el("p", {class:"featured-author"});
  const explore = el("a", {class:"feature-link"}, ["Explore book", icon("right")]);
  const stack = el("div", {class:"feature-stack", "aria-hidden":"true"});
  const controls = el("div", {class:"feature-controls"});

  function show(i) {
    index = (i + picks.length) % picks.length;
    const book = picks[index];
    title.textContent = book.title;
    title.lang = book.original_language;
    title.href = explore.href = bookLink(book.id);
    byline.textContent = "By " + book.author_name;
    stack.replaceChildren();
    // Leave the two neighbouring covers visible behind the selected title.
    for (const offset of [-1,1,0]) {
      if (offset && picks.length < 3) continue;
      const b = picks[(index + offset + picks.length) % picks.length];
      const img = coverImg(b.cover_url,b.title,b.author_name);
      img.loading = "eager";
      stack.append(el("span", {class:"jacket " + (offset < 0 ? "behind-left" : offset ? "behind-right" : "front")},img));
    }
    controls.querySelector("span").textContent = (index+1) + " / " + picks.length;
  }
  controls.hidden = picks.length < 2;
  controls.append(el("button",{type:"button","aria-label":"Previous featured book",onclick:()=>show(index-1)},icon("left")),
    el("span",{}, ""), el("button",{type:"button","aria-label":"Next featured book",onclick:()=>show(index+1)},icon("right")));
  featured.replaceChildren(el("div",{class:"featured-story"},[
    el("div",{class:"featured-caption"},[
      el("p",{class:"featured-label"},[icon("star"), "Featured book"]),
      el("h2",{"aria-live":"polite"},title), byline, explore,
    ]), stack, controls,
  ]));
  show(0);
}

async function continueReading() {
  if (!isLoggedIn()) return;
  try {
    const books = await api.get("/library/");
    const current = books.filter(b => readingState(b).status === "Reading").slice(0,3);
    if (!current.length) return;
    resume.replaceChildren(el("div",{class:"section-heading"},[
      el("h2",{},"Continue reading"),
      el("a",{class:"browse-link",href:href("library.html")},"My library →"),
    ]),el("div",{class:"resume-row"},current.map(book =>
      el("a",{class:"resume-book",href:readerLink(book.book_id,book.progress.language,book.progress.segment_key)},[
        coverImg(book.cover_url,book.title,book.author_name),
        el("div",{},[el("strong",{},book.title),progressBar(book)]), icon("right"),
      ])
    )));
    resume.hidden = featured.hidden;
  } catch { /* The public catalog is still available when reading progress cannot load. */ }
}

function reset() {
  newest = false;
  form.reset();
  changePage(1);
  q.focus();
}

function changePage(page, replace = false) {
  clearTimeout(searchTimer);
  const url = new URL(location.href);
  const values = {q:q.value.trim(), language:language.value, genre:genre.value, page:page > 1 ? page : "", view:newest ? "new" : ""};
  for (const [key, value] of Object.entries(values)) {
    if (value) url.searchParams.set(key,value);
    else url.searchParams.delete(key);
  }
  if (url.href !== location.href) history[replace ? "replaceState" : "pushState"](null,"",url);
  load();
}

function pageButton(label, enabled, goTo) {
  return el("button", {class:"btn",type:"button",disabled:!enabled,onclick:()=>{
    changePage(goTo);
    document.querySelector("#collection").scrollIntoView();
  }},label);
}

function setOptions([langs, genres]) {
  language.append(...langs.map(item=>el("option",{value:item.code},item.name)));
  genre.append(...genres.map(item=>el("option",{value:item.slug},item.name)));
  // All genre options remain available in the full filter, including author-created titles.
  const choices = [{slug:"",name:"All books"},{slug:"new",name:"New arrivals"},
    ...genres.filter(item => ["fiction","fairy-tale","poetry"].includes(item.slug))];
  for (const item of choices) {
    tabs.append(el("button",{type:"button",dataset:{choice:item.slug},onclick:()=>{
      newest = item.slug === "new";
      genre.value = newest ? "" : item.slug;
      changePage(1);
    }},item.name));
  }
  optionsLoaded = true;
}

async function load() {
  const current = ++revision;
  const params = new URL(location.href).searchParams;
  const query = params.get("q") || "";
  const languageCode = params.get("language") || "";
  const genreSlug = params.get("genre") || "";
  newest = params.get("view") === "new" && !genreSlug;
  const page = newest ? 1 : Math.max(1,Number.parseInt(params.get("page"),10) || 1);
  q.value = query;
  const filterParams = new URLSearchParams({page});
  if (query) filterParams.set("q",query);
  if (languageCode) filterParams.set("language",languageCode);
  if (genreSlug) filterParams.set("genre",genreSlug);
  stopSpinner();
  const cancel = renderLoading(results);
  stopSpinner = cancel;
  pagination.replaceChildren();
  const filtering = Boolean(query || languageCode || genreSlug || newest || page > 1);
  clear.hidden = !filtering;
  featured.hidden = true;
  resume.hidden = true;
  try {
    const [data, options] = await Promise.all([
      api.get("/books/?" + filterParams),
      optionsLoaded ? null : Promise.all([api.get("/languages/"),api.get("/genres/")]),
    ]);
    if (current !== revision) return;
    if (options) setOptions(options);
    language.value = languageCode;
    genre.value = genreSlug;
    for (const tab of tabs.children) tab.setAttribute("aria-pressed",String(tab.dataset.choice === (newest ? "new" : genreSlug)));
    const books = newest ? data.results.slice(0,6) : data.results;
    const count = newest ? books.length : data.count;
    document.querySelector("#count").textContent = count + (count === 1 ? " book" : " books");
    if (!filtering && books.length) {
      highlight(books);
      featured.hidden = false;
      resume.hidden = !resume.childElementCount;
    }
    if (books.length) results.replaceChildren(el("div",{class:"shelf-grid"},books.map(book=>shelfCard(book))));
    else renderEmpty(results,"No books match your search.",{label:"Clear filters",onClick:reset});
    if (!newest && (data.next || data.previous)) pagination.replaceChildren(
      pageButton("Previous",data.previous,page-1),el("span",{},"Page "+page),pageButton("Next",data.next,page+1)
    );
  } catch (error) {
    if (current !== revision) return;
    if (error.status === 404 && page > 1) {
      const firstPage = new URL(location.href);
      firstPage.searchParams.delete("page");
      history.replaceState(null,"",firstPage);
      load();
      return;
    }
    document.querySelector("#count").textContent = "";
    renderError(results,error,load);
  } finally {cancel();}
}
form.addEventListener("submit",event=>{event.preventDefault();changePage(1)});
q.addEventListener("input",()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>changePage(1,true),300)});
language.addEventListener("change",()=>changePage(1));
genre.addEventListener("change",()=>{newest=false;changePage(1)});
clear.addEventListener("click",reset);
window.addEventListener("popstate",()=>{clearTimeout(searchTimer);load()});
load();
continueReading();
