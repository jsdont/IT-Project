export function fail(status, code, message, details = {}) {
  throw Object.assign(new Error(message), {status,code,details});
}
export function invalid(field,message) {
  fail(400,"VALIDATION_ERROR","Check the highlighted fields.",{[field]:[message]});
}
export const now = () => new Date().toISOString();
export function findBook(state,id) {
  const book = state.books.find(item=>item.id === Number(id));
  if (!book) fail(404,"NOT_FOUND","Book not found.");
  return book;
}
export function hasAccess(state,user,book) {
  return Boolean(user && (user.id === book.author_id || purchased(state,user,book)));
}
function purchased(state,user,book) {
  return state.orders.some(order=>order.user === user?.id && order.book_id === book.id && order.status === "success");
}
export function editionFor(book,language) {
  const edition = book.editions.find(item=>item.language === (language || book.original_language));
  if (!edition) fail(404,"EDITION_NOT_FOUND","This edition is unavailable.");
  return edition;
}
export function missingLanguages(state,user,book) {
  return state.languages.filter(lang=>!book.editions.some(ed=>ed.language===lang.code)).map(lang=>{
    const requests=state.requests.filter(req=>req.book===book.id && req.language===lang.code);
    return {language:lang.code,language_name:lang.name,request_count:requests.length,requested_by_me:requests.some(req=>req.user===user?.id)};
  });
}
const coverCache = new Map();
function coverUrl(book) {
  if (!book.cover) return book.cover_url || null;
  let cached = coverCache.get(book.id);
  if (cached?.revision !== book.cover_revision) {
    if (cached) URL.revokeObjectURL(cached.url);
    cached = {url:URL.createObjectURL(book.cover),revision:book.cover_revision};
    coverCache.set(book.id,cached);
  }
  return cached.url;
}
export function card(state,book) {
  return {id:book.id,title:book.title,author_name:state.users.find(u=>u.id===book.author_id)?.pen_name,
    genre:book.genre,price:book.price,currency:"USD",cover_url:coverUrl(book),
    languages:book.editions.map(ed=>ed.language), original_language:book.original_language};
}

export function wishlistRequest(state,user,method,id) {
  // Older saved demo sessions do not yet have a wishlist.
  state.wishlist ??= [];
  const bookId = Number(id);
  const matches = item => item.user === user.id && item.book_id === bookId;
  if (method === "GET" && !id) {
    const books = new Map(state.books.filter(b=>b.status==="published").map(b=>[b.id,b]));
    return state.wishlist.filter(item=>item.user===user.id && books.has(item.book_id))
      .map(item=>card(state,books.get(item.book_id)));
  }
  if (method === "PUT" && id) {
    if (findBook(state,bookId).status !== "published") fail(404,"NOT_FOUND","Book not found.");
    if (!state.wishlist.some(matches)) state.wishlist.unshift({user:user.id,book_id:bookId});
    return null;
  }
  if (method === "DELETE" && id) {
    state.wishlist = state.wishlist.filter(item=>!matches(item));
    return null;
  }
  fail(404,"NOT_FOUND","Page not found.");
}

export function library(state,user) {
  const books = new Map(state.books.map(book=>[book.id,book]));
  return state.orders.filter(o=>o.user===user.id && o.status==="success").map(order=>{
    const book = books.get(order.book_id);
    const saved = state.progress[user.id+"-"+book.id];
    const edition = editionFor(book,saved?.language);
    const segment = saved && edition.segments.find(s=>s.key===saved.segment_key);
    return {
      ...card(state,book), book_id:book.id, granted_at:order.granted_at,
      segment_count:edition.segments.length,
      progress:saved ? {...saved,segment_order:segment?.order ?? null} : null,
    };
  }).sort((a,b)=>(b.progress?.updated_at || "").localeCompare(a.progress?.updated_at || "") ||
    b.granted_at.localeCompare(a.granted_at));
}

export function mapping(book) {
  const editions=book.editions.map(ed=>ed.language);
  const keys=new Set(book.editions.flatMap(ed=>ed.segments.map(seg=>seg.key)));
  const unmatched=Object.fromEntries(book.editions.map(ed=>{
    const have=new Set(ed.segments.map(seg=>seg.key));
    return [ed.language,[...keys].filter(key=>!have.has(key))];
  }));
  const reasons=[];
  if (!book.rights_declared) reasons.push("RIGHTS_NOT_DECLARED");
  if (!book.title || !book.description || !book.genre || book.price==="") reasons.push("MISSING_FIELDS");
  if (editions.length<2 || !editions.includes(book.original_language)) reasons.push("NOT_ENOUGH_EDITIONS");
  if (Object.values(unmatched).some(list=>list.length)) reasons.push("MAPPING_MISMATCH");
  return {ok:!reasons.length,editions,all_keys_count:keys.size,unmatched,reasons};
}
export function editionSummary(book,ed,state) {
  return {language:ed.language,language_name:state.languages.find(l=>l.code===ed.language)?.name,
    edition_title:ed.edition_title,is_original:ed.language===book.original_language,segment_count:ed.segments.length};
}
export function details(state,user,book,authorView=false) {
  const base={...card(state,book),description:book.description,author_id:book.author_id,status:book.status,
    editions:book.editions.map(ed=>editionSummary(book,ed,state)),missing_languages:missingLanguages(state,user,book),
    sample_segments:book.sample_segments,owned:purchased(state,user,book),is_mine:user?.id===book.author_id};
  if (authorView) {
    const check=mapping(book);
    Object.assign(base,{rights_declared:book.rights_declared,rights_note:book.rights_note,can_publish:check.ok,
      publish_blockers:check.reasons,published_at:book.published_at,updated_at:book.updated_at});
  }
  return base;
}
export function catalog(state,query) {
  const term=(query.get("q") || "").trim().toLowerCase().slice(0,100);
  const language=query.get("language"),genre=query.get("genre");
  const rows=state.books.filter(b=>b.status==="published").sort((a,b)=>b.published_at.localeCompare(a.published_at))
    .map(book=>card(state,book)).filter(b=>(!language || b.languages.includes(language)) &&
      (!genre || b.genre.slug===genre) && [b.title,b.author_name,state.users.find(u=>u.pen_name===b.author_name)?.display_name || ""].some(t=>t.toLowerCase().includes(term)));
  const page=Math.max(1,Number(query.get("page")) || 1);
  function link(n) {const params=new URLSearchParams(query);params.set("page",n);return "/books/?"+params;}
  return {count:rows.length,next:page*12<rows.length?link(page+1):null,previous:page>1?link(page-1):null,results:rows.slice((page-1)*12,page*12)};
}
