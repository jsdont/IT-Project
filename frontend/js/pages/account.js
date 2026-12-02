import {api} from "../api.js";
import {clearSession, setSession} from "../auth.js";
import {ROOT, USE_DEMO, href} from "../config.js";
import {renderHeader} from "../header.js";
import {clearFieldErrors, el, setFieldErrors} from "../ui.js";

renderHeader();
const form=document.getElementById("account-form");
const registering=form.dataset.action==="register";
const button=form.querySelector("button[type=submit]");
function nextPage() {
  const value=new URLSearchParams(location.search).get("next");
  if (value) {
    try {
      const target=new URL(value, ROOT);
      if (target.origin===ROOT.origin && target.pathname.startsWith(ROOT.pathname) &&
          !/(?:login|register)\.html$/.test(target.pathname)) return target.href;
    } catch { /* Use the catalog when the return link is invalid. */ }
  }
  return href("index.html");
}
const next=nextPage();
const link=document.getElementById("switch-account");
if (new URLSearchParams(location.search).has("next")) {
  const target=new URL(link.href);
  target.searchParams.set("next",next);
  link.href=target.href;
}
form.addEventListener("submit",async event=>{
  event.preventDefault();
  if (button.disabled) return;
  clearFieldErrors(form);
  const data=Object.fromEntries(new FormData(form));
  data.email=data.email.trim();
  if (registering) data.display_name=data.display_name.trim();
  button.disabled=true;form.setAttribute("aria-busy","true");
  try {
    const {user,token}=await api.post("/auth/"+form.dataset.action+"/",data);
    setSession(user,token);
    const authorHome = registering && user.role === "author" && !new URLSearchParams(location.search).get("next");
    location.replace(authorHome ? href("author/index.html") : next);
  } catch(error) {
    if (error.code==="EMAIL_TAKEN") {
      setFieldErrors(form,{email:["This email is already registered."]});
      form.querySelector("#email-error").append(" ",el("a",{href:link.href},"Log in?"));
    } else if (error.code==="VALIDATION_ERROR" && Object.keys(error.details || {}).length) {
      setFieldErrors(form,error.details);
    } else {
      if (error.code==="INVALID_CREDENTIALS") { clearSession(); renderHeader(); }
      form.querySelector(".form-error").textContent=error.code==="INVALID_CREDENTIALS" ? "The email or password is incorrect." : error.message;
    }
  } finally {button.disabled=false;form.removeAttribute("aria-busy");}
});
if (!registering && USE_DEMO) {
  const host=document.getElementById("demo-accounts");
  host.append(el("details",{class:"demo-logins"},[
    el("summary",{},"Demo accounts"),el("p",{},"Choose an account to fill the form."),
    el("div",{class:"row"},["reader","author"].map(role=>el("button",{type:"button",class:"btn",onclick:()=>{
      form.elements.email.value=role+"1@demo.local";form.elements.password.value="demo12345";button.focus();
    }},role==="reader"?"Use reader":"Use author")))
  ]));
}
