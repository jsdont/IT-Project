// Small line icons shared by the shelves and navigation.
const paths = {
  book: "M12 6c-3-2-6-2.7-10-2v15c4-.7 7 0 10 2 3-2 6-2.7 10-2V4c-4-.7-7 0-10 2Zm0 0v15M5 8l4 1.2M15 9.2 19 8M5 12l4 1.2m6 0 4-1.2",
  heart: "M20.8 5.8a5.6 5.6 0 0 0-7.9 0l-.9.9-.9-.9a5.6 5.6 0 0 0-7.9 7.9L12 22l8.8-8.3a5.6 5.6 0 0 0 0-7.9Z",
  right: "M4 12h16m-6-6 6 6-6 6",
  left: "M20 12H4m6-6-6 6 6 6",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1",
  logout: "M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5",
  star: "M12 1c0 7 4 11 11 11-7 0-11 4-11 11 0-7-4-11-11-11C8 12 12 8 12 1Z",
};

export function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "icon icon-" + name);
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("d", paths[name]);
  svg.append(path);
  return svg;
}
