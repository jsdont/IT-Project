import { details, editionSummary, fail, findBook, invalid, mapping, now } from "./books.js";
const segmentKey = /^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/;

function jsonSegments(input) {
  if (!Array.isArray(input) || !input.length) invalid("segments", "Provide at least one text segment.");
  const seen = new Set();
  return input.map((item, index) => {
    const key = item?.key;
    const text = typeof item?.text === "string" ? item.text.trim() : "";
    if (typeof key !== "string" || !segmentKey.test(key) || seen.has(key)) {
      invalid("segments", "Segment " + (index + 1) + " needs a valid, unique key.");
    }
    if (!text || text.length > 20000) invalid("segments", "Segment " + (index + 1) + " needs 1–20,000 characters.");
    seen.add(key);
    return {key, order: index + 1, text};
  });
}

async function editionSegments(data) {
  if (Object.hasOwn(data, "segments")) return jsonSegments(data.segments);
  const file = data.file;
  if (!(file instanceof File) || file.size > 1024 * 1024 || !/\.txt$/i.test(file.name)) {
    invalid("file", "Choose a UTF-8 .txt file of 1 MB or less.");
  }
  let text;
  try {
    text = new TextDecoder("utf-8", {fatal: true}).decode(await file.arrayBuffer());
  } catch {
    invalid("file", "Use UTF-8 encoding.");
  }
  return readSegments(text);
}
function readSegments(source) {
  const segments=[];
  let key,lines=[],start=1;
  function finish() {
    if (!key) return;
    const text=lines.join("\n").trim();
    if (!text || text.length>20000) invalid("file","Line "+start+": each segment needs 1–20,000 characters.");
    segments.push({key,order:segments.length+1,text});
  }
  for (const [index,line] of source.replace(/^\uFEFF/,"").split(/\r?\n/).entries()) {
    if (line.startsWith("##SEG")) {
      finish();
      const marker=/^##SEG\s+([A-Za-z0-9][A-Za-z0-9_-]{0,31})\s*$/.exec(line);
      if (!marker || segments.some(s=>s.key===marker[1])) invalid("file","Line "+(index+1)+": use a unique segment key after ##SEG.");
      key=marker[1]; lines=[]; start=index+1;
    } else if (key) lines.push(line);
    else if (line.trim()) invalid("file","Line "+(index+1)+": expected a ##SEG marker.");
  }
  finish();
  if (!segments.length) invalid("file","Line 1: expected a ##SEG marker.");
  return segments;
}
function updateBook(book,data,state) {
  const stringFields={title:200,description:3000,rights_note:300};
  for (const [field,limit] of Object.entries(stringFields)) {
    if (!(field in data)) continue;
    const value=String(data[field]).trim();
    if ((field==="title" && !value) || value.length>limit) invalid(field,"Enter a value up to "+limit+" characters.");
    book[field]=value;
  }
  if ("genre" in data) {
    const genre=state.genres.find(item=>item.slug===data.genre);
    if (!genre) invalid("genre","Choose a genre.");
    book.genre=genre;
  }
  if ("original_language" in data) {
    if (!state.languages.some(item=>item.code===data.original_language)) invalid("original_language","Choose a language.");
    if (book.status==="published" && data.original_language!==book.original_language) invalid("original_language","The original language is fixed after publication.");
    book.original_language=data.original_language;
  }
  if ("price" in data) {
    const value=Number(data.price);
    if (data.price==="" || !Number.isFinite(value) || value<0 || value>999999.99) invalid("price","Enter a valid price.");
    book.price=value.toFixed(2);
  }
  if ("rights_declared" in data) book.rights_declared=String(data.rights_declared)==="true";
  if ("sample_segments" in data) {
    const n=Number(data.sample_segments);
    if (!Number.isInteger(n) || n<1 || n>10) invalid("sample_segments","Choose between 1 and 10 segments.");
    book.sample_segments=n;
  }
  if (data.cover?.size) {
    if (data.cover.size>2*1024*1024 || !["image/png","image/webp","image/jpeg"].includes(data.cover.type)) invalid("cover","Use a JPG, PNG or WebP under 2 MB.");
    book.cover=data.cover;book.cover_revision=crypto.randomUUID();
  }
  book.updated_at=now();
}
export async function authorRequest(state,user,parts,method,data) {
  if (user.role!=="author") fail(403,"ROLE_REQUIRED","Author account required.");
  if (parts[1]==="profile") {
    if (method==="PATCH") {
      const name=String(data.pen_name ?? user.pen_name).trim(),bio=String(data.bio ?? user.bio);
      if (!name || name.length>120) invalid("pen_name","Enter a pen name of up to 120 characters.");
      if (bio.length>2000) invalid("bio","Use up to 2,000 characters for the biography.");
      Object.assign(user,{pen_name:name,bio});
    }
    return {pen_name:user.pen_name,bio:user.bio,email:user.email};
  }
  if (parts.length===2) {
    if (method==="GET") return state.books.filter(b=>b.author_id===user.id).map(b=>({id:b.id,title:b.title,status:b.status,languages:b.editions.map(e=>e.language),updated_at:b.updated_at}));
    for (const field of ["title","genre","original_language","price"]) if (!(field in data) || data[field]==="") invalid(field,"This field is required.");
    const book={id:Math.max(0,...state.books.map(b=>b.id))+1,author_id:user.id,description:"",editions:[],status:"draft",sample_segments:2,rights_declared:false,rights_note:"",currency:"USD",published_at:null};
    updateBook(book,data,state);state.books.push(book);
    return details(state,user,book,true);
  }
  const book=findBook(state,parts[2]);
  if (book.author_id!==user.id) fail(403,"NOT_OWNER","You cannot edit this book.");
  if (parts.length===3) {
    if (method==="PATCH") updateBook(book,data,state);
    return details(state,user,book,true);
  }
  if (parts[3]==="mapping-check") return mapping(book);
  if (parts[3]==="publish") {
    const check=mapping(book);
    if (!check.ok) fail(422,"PUBLISH_BLOCKED","Book cannot be published.",check);
    book.status="published";book.published_at=book.published_at || now();book.updated_at=now();
    return details(state,user,book,true);
  }
  if (parts[3]==="editions") {
    if (book.status!=="draft") fail(409,"BOOK_PUBLISHED","Editions are locked after publication.");
    if (method==="DELETE") {
      book.editions=book.editions.filter(e=>e.language!==parts[4]);book.updated_at=now();return null;
    }
    if (!state.languages.some(l=>l.code===data.language)) invalid("language","Choose a supported language.");
    if (book.editions.some(e=>e.language===data.language)) fail(409,"DUPLICATE_LANGUAGE","An edition in this language already exists.");
    const editionTitle = String(data.edition_title || book.title).trim();
    if (editionTitle.length > 200) invalid("edition_title", "Use up to 200 characters.");
    const ed={language:data.language,edition_title:editionTitle,segments:await editionSegments(data)};
    book.editions.push(ed);book.updated_at=now();
    return {...editionSummary(book,ed,state),segment_keys:ed.segments.map(s=>s.key)};
  }
  fail(404,"NOT_FOUND","Page not found.");
}
