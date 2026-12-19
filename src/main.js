import { el } from "./components.js";
import { parseHash, buildHash } from "./router.js";
import { rsiDashboard } from "./rsi.js";

const themeButton = document.querySelector("#theme");
const systemDark = matchMedia("(prefers-color-scheme: dark)");

function darkMode() {
  const theme = localStorage.getItem("rsi-theme");
  return theme ? theme === "dark" : systemDark.matches;
}

async function render() {
  const { tab, params } = parseHash();
  const active = rsiDashboard.tabs.find(t => t.id === tab);
  document.title = active.label + " · Recursive self-improvement";
  document.documentElement.dataset.theme = darkMode() ? "dark" : "light";
  themeButton.textContent = darkMode() ? "Light mode" : "Dark mode";
  document.querySelector(".subtabs").replaceChildren(...rsiDashboard.tabs.map(t =>
    el("a", { href: buildHash(t.id), "aria-current": t === active ? "page" : null }, t.label)
  ));
  const page = el("div");
  document.querySelector("main").replaceChildren(page);
  try {
    await active.render(page, params);
  } catch (error) {
    page.textContent = "Could not load the model. " + error.message;
  }
}

themeButton.addEventListener("click", () => {
  document.querySelector("#site-menu").hidePopover();
  localStorage.setItem("rsi-theme", darkMode() ? "light" : "dark");
  render();
});
systemDark.addEventListener("change", render);
window.addEventListener("hashchange", render);
render();
