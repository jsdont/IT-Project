// Runtime configuration. `?mock=1` in the page URL (or localStorage.mb_mock = "1") switches to mock mode.
export const API_BASE = "http://127.0.0.1:8000/api/v1";

const params = new URLSearchParams(location.search);
const previousMode = localStorage.getItem("mb_demo") === "1" ? "demo" :
  (localStorage.getItem("mb_mock") === "1" ? "mock" : "live");
const selectedMode = params.has("demo") ? (params.get("demo") === "1" ? "demo" : "live") :
  (params.has("mock") ? (params.get("mock") === "0" ? "live" : "mock") : previousMode);
if (selectedMode !== previousMode) {
  for (const key of ["mb_user", "mb_token", "mb_reader_settings", "mb_demo", "mb_mock"]) localStorage.removeItem(key);
  if (selectedMode !== "live") localStorage.setItem("mb_" + selectedMode, "1");
}

export const USE_MOCKS = selectedMode === "mock";
export const USE_DEMO = selectedMode === "demo";
export const MOCK_DELAY_MS = 300;

// Frontend root URL (works from nested pages such as /author/*.html)
export const ROOT = new URL("../", import.meta.url);

export function href(path) {
  return new URL(path, ROOT).href;
}
