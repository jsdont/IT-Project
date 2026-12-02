// Runtime configuration. `?mock=1` in the page URL (or localStorage.mb_mock = "1") switches to mock mode.
export const API_BASE = "http://127.0.0.1:8000/api/v1";

const params = new URLSearchParams(location.search);
if (params.get("mock") === "0") localStorage.removeItem("mb_mock");
else if (params.has("mock")) localStorage.setItem("mb_mock", "1");

export const USE_MOCKS = localStorage.getItem("mb_mock") === "1";
export const MOCK_DELAY_MS = 300;

// Frontend root URL (works from nested pages such as /author/*.html)
export const ROOT = new URL("../", import.meta.url);

export function href(path) {
  return new URL(path, ROOT).href;
}
