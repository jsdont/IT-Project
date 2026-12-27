export const colors = {
  pine: "#285443", ocean: "#245875", plum: "#764569",
  clay: "#984e34", honey: "#87601c", slate: "#4c5669",
};

export function avatarColor(name) {
  return Object.hasOwn(colors, name) ? colors[name] : colors.pine;
}

export function initials(displayName) {
  const words = (displayName || "").trim().split(/\s+/);
  const first = Array.from(words[0])[0] || "?";
  const last = words.length > 1 ? Array.from(words.at(-1))[0] : "";
  return (first + last).toUpperCase();
}
