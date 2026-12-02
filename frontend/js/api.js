// Fetch wrapper: token header, unified error objects, mock mode (plan §3.5).
import { API_BASE, MOCK_DELAY_MS, USE_DEMO, USE_MOCKS, href } from "./config.js";

export class ApiError extends Error {
  constructor(status, code, message, details = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details || {};
  }
}

export function getToken() {
  return localStorage.getItem("mb_token");
}

/** GET /books/1/ -> GET__books__1.json; adds __lang-xx when a lang query param is present. */
export function mockFileName(method, path, withLang = true) {
  const [rawPath, query = ""] = path.split("?");
  const clean = rawPath.replace(/^\/+|\/+$/g, "").replace(/\//g, "__");
  const lang = new URLSearchParams(query).get("lang");
  const suffix = withLang && lang ? `__lang-${lang}` : "";
  return `${method.toUpperCase()}__${clean}${suffix}.json`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function loadMock(file) {
  const res = await fetch(new URL(`../mocks/${file}`, import.meta.url));
  if (!res.ok) return null;
  return res.json();
}

const MOCK_ERR_GET_SKIP = ["/languages/", "/genres/", "/auth/me/", "/reader/settings/"];

async function mockRequest(method, path) {
  await sleep(MOCK_DELAY_MS);
  const page = new URLSearchParams(location.search);
  const errCode = method === "GET" ? page.get("mockerrget") : page.get("mockerr");
  if (errCode && !(method === "GET" && MOCK_ERR_GET_SKIP.some((p) => path.startsWith(p)))) {
    const err = await loadMock(`errors/${errCode}.json`);
    if (err) {
      const e = err.body.error;
      throw new ApiError(err.status, e.code, e.message, e.details);
    }
  }
  if (method === "DELETE" || path.startsWith("/auth/logout")) return null;
  let data = await loadMock(mockFileName(method, path));
  if (data === null) data = await loadMock(mockFileName(method, path, false));
  if (data === null) throw new ApiError(404, "NOT_FOUND", `No mock for ${method} ${path}`);
  return data;
}

function redirectToLogin() {
  localStorage.removeItem("mb_token");
  localStorage.removeItem("mb_user");
  const next = encodeURIComponent(location.pathname + location.search + location.hash);
  location.href = href(`login.html?next=${next}`);
}

/**
 * request(method, path, {json, form, keepalive})
 * Returns parsed JSON, or null for 204. Throws ApiError.
 */
export async function request(method, path, { json, form, keepalive = false, demoReaderOwner = null } = {}) {
  if (USE_DEMO) {
    const { demoRequest } = await import("./demo/service.js");
    try {
      return await demoRequest(method, path, {json, form, demoReaderOwner}, getToken());
    } catch (error) {
      if (error.code === "AUTH_REQUIRED") redirectToLogin();
      throw error;
    }
  }
  if (USE_MOCKS) return mockRequest(method, path);

  const headers = { Accept: "application/json" };
  const token = method === "POST" && ["/auth/login/", "/auth/register/"].includes(path) ? null : getToken();
  if (token) headers.Authorization = `Token ${token}`;
  let body;
  if (form) body = form;
  else if (json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  }

  let res;
  try {
    res = await fetch(API_BASE + path, { method, headers, body, keepalive });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Cannot reach the server. Is the backend running?");
  }

  if (res.status === 204) return null;
  let data = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (res.ok) return data;

  const e = (data && data.error) || { code: "ERROR", message: `HTTP ${res.status}`, details: {} };
  const err = new ApiError(res.status, e.code, e.message, e.details);
  if (res.status === 401 && e.code === "AUTH_REQUIRED") {
    // A stale token also fails on public endpoints: drop it and retry anonymously once.
    if (token && method === "GET" && /^\/(books|languages|genres)(?:\/|\?|$)/.test(path)) {
      if (getToken() === token) {
        localStorage.removeItem("mb_token");
        localStorage.removeItem("mb_user");
        window.dispatchEvent(new Event("mb-session-cleared"));
      }
      return request(method, path, { json, form, keepalive });
    }
    if (token === getToken()) redirectToLogin();
  }
  throw err;
}

export const api = {
  get: (path) => request("GET", path),
  post: (path, json) => request("POST", path, { json }),
  postForm: (path, form) => request("POST", path, { form }),
  put: (path, json, opts = {}) => request("PUT", path, { json, ...opts }),
  patch: (path, json) => request("PATCH", path, { json }),
  patchForm: (path, form) => request("PATCH", path, { form }),
  del: (path) => request("DELETE", path),
};
