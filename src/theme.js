export function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function getPlotTheme() {
  return {
    bg: cssVar("--panel") || "#ffffff",
    ink: cssVar("--ink") || "#1d2433",
    muted: cssVar("--muted") || "#5d6577",
    grid: cssVar("--grid") || "#e3e5ea",
    line: cssVar("--line") || "#d4d7de",
    accent: cssVar("--accent") || "#2452c7",
    fontSans: cssVar("--font-sans") || "system-ui, sans-serif",
    fontMono: cssVar("--font-mono") || "monospace",
  };
}

/** Standard Observable Plot style block for uniform clinical rendering. */
export function plotStyle(compact = false) {
  const t = getPlotTheme();
  return {
    background: "transparent",
    color: t.ink,
    fontFamily: t.fontSans,
    fontSize: compact ? "9.5px" : "11px",
    overflow: "visible",
  };
}
