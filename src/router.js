// Retain the original hash format for bookmarked scenarios.
export function parseHash() {
  const [path, query] = location.hash.slice(1).split("?");
  const tab = path === "rsi/extended" ? "extended" : "model";
  return { tab, params: Object.fromEntries(new URLSearchParams(query)) };
}

export function buildHash(tab, params = {}) {
  const query = new URLSearchParams(params).toString();
  return "#rsi/" + tab + (query ? "?" + query : "");
}

export function replaceParams(updates) {
  const { tab, params } = parseHash();
  for (const [key, value] of Object.entries(updates)) {
    if (value == null || value === "") delete params[key];
    else params[key] = value;
  }
  const next = buildHash(tab, params);
  if (location.hash !== next) history.replaceState(null, "", next);
}
