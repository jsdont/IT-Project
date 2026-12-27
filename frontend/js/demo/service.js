import { withState } from "./storage.js";
import { colors } from "../avatar.js";
import { acknowledgeReaderEdits, hasReaderEdits, readerEdits } from "./reader-recovery.js";
import { passwordDigest } from "./seed.js";
import { authorRequest } from "./author.js";
import { catalog, details, editionFor, fail, findBook, hasAccess, invalid, library, missingLanguages, now, wishlistRequest } from "./books.js";

function requireUser(user) {
  if (!user) fail(401,"AUTH_REQUIRED","Please log in to continue.");
}
function publicUser({id,email,display_name,role,avatar="pine",preferred_language=""}) {
  return {id,email,display_name,role,avatar,preferred_language};
}
async function account(state,action,data,token,user,method) {
  if (action==="me" && method==="PATCH") {
    requireUser(user);
    const name=String(data.display_name ?? user.display_name).trim();
    const avatar=data.avatar ?? user.avatar ?? "pine";
    const language=data.preferred_language ?? user.preferred_language ?? "";
    if (!name || name.length>80) invalid("display_name","Enter a name up to 80 characters.");
    if (!Object.hasOwn(colors,avatar)) invalid("avatar","Choose an avatar color.");
    if (!["","en","ru","kk"].includes(language)) invalid("preferred_language","Choose a supported language.");
    Object.assign(user,{display_name:name,avatar,preferred_language:language});
    return publicUser(user);
  }
  if (action==="password" && method==="POST") {
    requireUser(user);
    const current=String(data.current_password || "");
    const next=String(data.new_password || "");
    if (await passwordDigest(user.salt,current)!==user.hash)
      invalid("current_password","The current password is incorrect.");
    if (next===current) invalid("new_password","Choose a different password.");
    if (next.length<8 || next.length>128 || /^\d+$/.test(next) || next.trim()!==next)
      invalid("new_password","Use 8–128 characters, including a non-number, without surrounding spaces.");
    user.salt=crypto.randomUUID();
    user.hash=await passwordDigest(user.salt,next);
    for (const key of Object.keys(state.sessions)) {
      if (state.sessions[key]===user.id) delete state.sessions[key];
    }
    const session=crypto.randomUUID();
    state.sessions[session]=user.id;
    return {user:publicUser(user),token:session};
  }
  if (action==="me" || action==="logout") {
    requireUser(user);
    if (action==="me") return publicUser(user);
    delete state.sessions[token]; return null;
  }
  const email=String(data.email || "").trim().toLowerCase();
  let member=state.users.find(u=>u.email===email);
  if (action==="register") {
    const name=String(data.display_name || "").trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) invalid("email","Enter a valid email address.");
    if (member) fail(409,"EMAIL_TAKEN","This email is already registered.");
    if (String(data.password || "").length<8) invalid("password","Use at least 8 characters.");
    if (!name || name.length>80) invalid("display_name","Enter a name up to 80 characters.");
    if (!["author","reader"].includes(data.role)) invalid("role","Choose a role.");
    const salt=crypto.randomUUID();
    member={id:Math.max(...state.users.map(u=>u.id))+1,email,display_name:name,role:data.role,pen_name:name,bio:"",
      salt,hash:await passwordDigest(salt,data.password)};
    state.users.push(member);
  } else if (action==="login") {
    if (!member || await passwordDigest(member.salt,String(data.password || ""))!==member.hash)
      fail(401,"INVALID_CREDENTIALS","The email or password is incorrect.");
  } else fail(404,"NOT_FOUND","Page not found.");
  const session=crypto.randomUUID();
  state.sessions[session]=member.id;
  return {user:publicUser(member),token:session};
}
function orderRequest(state,user,id,data) {
  if (!id) {
    const book=findBook(state,data.book_id);
    if (book.status!=="published") fail(404,"NOT_FOUND","Book not found.");
    if (hasAccess(state,user,book)) fail(409,"ALREADY_OWNED","You already have access to this book.");
    const existing=state.orders.find(o=>o.user===user.id && o.book_id===book.id && o.status==="pending");
    if (existing) return existing;
    const order={id:state.orders.length+1,user:user.id,book_id:book.id,amount:book.price,currency:"USD",status:"pending",payment_ref:crypto.randomUUID(),created_at:now()};
    state.orders.push(order);return order;
  }
  const order=state.orders.find(o=>o.id===Number(id) && o.user===user.id);
  if (!order) fail(404,"NOT_FOUND","Order not found.");
  const status={success:"success",failure:"failed",cancelled:"cancelled"}[data.result];
  if (!status) invalid("result","Choose a test payment result.");
  if (order.status!=="pending" && order.status!==status) fail(409,"ORDER_FINAL","This order has already finished.");
  order.status=status;order.granted_at ||= now();
  return {id:order.id,status,entitlement:status==="success"?{book_id:order.book_id,granted_at:order.granted_at}:null};
}
function bookRequest(state,user,parts,query,data) {
  if (parts.length===1) return catalog(state,query);
  const book=findBook(state,parts[1]);
  if (book.status!=="published" && book.author_id!==user?.id) fail(404,"NOT_FOUND","Book not found.");
  if (parts.length===2) return details(state,user,book);
  if (parts[2]==="sample") {
    const ed=editionFor(book,query.get("lang"));
    return {book_id:book.id,language:ed.language,total_segments:ed.segments.length,
      segments:ed.segments.slice(0,book.sample_segments),locked:ed.segments.length>book.sample_segments};
  }
  if (parts[2]==="demand") return missingLanguages(state,user,book);
  if (parts[2]==="translation-requests") {
    requireUser(user);
    if (book.status!=="published") fail(404,"NOT_FOUND","Book not found.");
    if (!state.languages.some(l=>l.code===data.language)) invalid("language","Choose a supported language.");
    if (book.editions.some(e=>e.language===data.language)) fail(400,"LANGUAGE_AVAILABLE","This edition is already available.");
    const matches=state.requests.filter(req=>req.book===book.id && req.language===data.language);
    const created=!matches.some(req=>req.user===user.id);
    if (created) state.requests.push({book:book.id,user:user.id,language:data.language});
    return {book_id:book.id,language:data.language,created,requested_by_me:true,request_count:matches.length+Number(created)};
  }
  fail(404,"NOT_FOUND","Page not found.");
}
function readerRequest(state,user,parts,query,method,data) {
  if (parts[1]==="settings") {
    const defaults={font_family:"serif",font_size:18,theme:"light",line_height:"1.60"};
    if (method==="PUT") {
      const next={...defaults,...state.settings[user.id],...data};
      if (!["serif","sans","mono"].includes(next.font_family)) invalid("font_family","Choose a supported font.");
      if (!["light","sepia","dark"].includes(next.theme)) invalid("theme","Choose a supported theme.");
      if (!Number.isInteger(next.font_size) || next.font_size<14 || next.font_size>28) invalid("font_size","Choose a size between 14 and 28.");
      const lh=Number(next.line_height);
      if (!Number.isFinite(lh) || lh<1.2 || lh>2) invalid("line_height","Choose a line height from 1.2 to 2.");
      state.settings[user.id]={...next,line_height:lh.toFixed(2)};
    }
    return state.settings[user.id] || defaults;
  }
  const book=findBook(state,parts[1]);
  if (!hasAccess(state,user,book)) fail(403,"NOT_OWNED","You don't own this book.");
  const key=user.id+"-"+book.id;
  if (parts[2]==="progress" && method==="GET") return state.progress[key] || null;
  const ed=editionFor(book,data.language || query.get("lang") || state.progress[key]?.language);
  if (parts[2]==="progress") {
    if (!ed.segments.some(s=>s.key===data.segment_key)) invalid("segment_key","Unknown segment in this edition.");
    return state.progress[key]={language:ed.language,segment_key:data.segment_key,updated_at:now()};
  }
  if (parts[2]==="segments") {
    const seg=ed.segments.find(s=>s.key===parts[3]);
    if (!seg) fail(404,"SEGMENT_NOT_FOUND","The passage is missing from this edition.");
    return {book_id:book.id,language:ed.language,...seg};
  }
  if (parts[2]==="content") return {book_id:book.id,language:ed.language,edition_title:ed.edition_title,available_languages:book.editions.map(e=>e.language),segments:ed.segments};
  fail(404,"NOT_FOUND","Page not found.");
}
export async function demoRequest(method,path,{json,form,demoReaderOwner},token) {
  const url=new URL(path,"http://demo.local");
  const parts=url.pathname.split("/").filter(Boolean);
  const data=form ? Object.fromEntries(form.entries()) : (json || {});
  const recover = ["library","reader"].includes(parts[0]) && hasReaderEdits();
  let applied = [];
  const result = await withState(method!=="GET" || recover,async state=>{
    const user=state.users.find(u=>u.id===state.sessions[token]);
    if (user && recover) {
      applied = readerEdits(user.id);
      for (const entry of applied) {
        try {
          readerRequest(state,user,entry.path.split("/").filter(Boolean),url.searchParams,"PUT",entry.body);
        } catch (error) {
          // Revalidate ownership, edition and value constraints just as for a normal PUT.
          if (!error.status || error.status >= 500) throw error;
        }
      }
    }
    if (parts[0]==="reader" && method==="PUT" && demoReaderOwner) {
      requireUser(user);
      if (user.id!==demoReaderOwner) fail(403,"NOT_OWNER","This reading position belongs to another account.");
      // A delayed timer may represent an older edit. The latest pending one was applied above
      // or already committed by a previous request. Do not reapply this timer's stale body.
      return readerRequest(state,user,parts,url.searchParams,"GET",{});
    }
    switch(parts[0]) {
      case "auth": return account(state,parts[1],data,token,user,method);
      case "languages": return state.languages;
      case "genres": return state.genres;
      case "books": return bookRequest(state,user,parts,url.searchParams,data);
    }
    requireUser(user);
    switch(parts[0]) {
      case "author": return authorRequest(state,user,parts,method,data);
      case "reader": return readerRequest(state,user,parts,url.searchParams,method,data);
      case "orders": return orderRequest(state,user,parts[1],data);
      case "wishlist": return wishlistRequest(state,user,method,parts[1]);
      case "library": return library(state,user);
    }
    fail(404,"NOT_FOUND","Page not found.");
  });
  acknowledgeReaderEdits(applied);
  return result;
}
