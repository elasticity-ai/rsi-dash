import * as Plot from "@observablehq/plot";
import { el, segmentedControl, selectControl } from "./components.js";
import { buildHash, replaceParams } from "./router.js";
import { csv, extent, ticks as linearTicks } from "d3";
import { plotStyle, getPlotTheme } from "./theme.js";
import { defaults, extendedDefaults, openAIReference, historyBeforeToday, simulate } from "./rsi-model.js";

const scores = csv("data/openai-eci.csv");

export const rsiDashboard = {
  id: "rsi", label: "RSI", defaultTab: "model",
  tabs: [
    { id: "model", label: "Simple model", render: (page, params) => render(page, params, true) },
    { id: "extended", label: "Extended model", render: (page, params) => render(page, params, false) },
  ],
};

// Positions in the diagram's 540 × 470 coordinate space.
// The two algorithm nodes share an anchor at their dividing line.
const simpleSeam = [270, 226];
const extendedSeam = [315, 235];
const variables = {
  A: ["Algo Efficiency", "Algo Efficiency", ...extendedSeam],
  C: ["Capabilities", "AI capabilities (ECI)", 315, 393],
  R: ["R&D effort", "R&D effort", 315, 77],
  flow: ["Algo Improvements", "Algo Improvements", ...extendedSeam],
  L: ["R&D labor", "Human R&D labor", 77, 39],
  E: ["Experiment Compute", "Experiment Compute", 77, 130],
  K: ["Inference", "Inference compute", 77, 221],
  T: ["Training", "Training compute", 77, 347],
  D: ["Data", "Training data", 77, 431],
};
const extendedKeys = ["C", "A", "R", "flow", "L", "E", "K", "T", "D"];
const symbol = key => key === "flow" ? "Ȧ" : key;
const simplePositions = { L: [135, 42], E: [405, 42], flow: simpleSeam, A: simpleSeam, C: [270, 425] };
const simpleEdges = [
  ["LA", "L", "flow", "M135 76 L223 155", 179, 116],
  ["EA", "E", "flow", "M405 76 L317 155", 361, 116],
  ["AC", "A", "C", "M270 294 V388", 270, 341],
  ["AA", "A", "flow", "M196 260 H110 Q98 260 98 248 V204 Q98 192 110 192 H193", 98, 226],
  ["CA", "C", "flow", "M344 425 H430 Q442 425 442 413 V204 Q442 192 430 192 H347", 442, 308],
];
const extendedEdges = [
  ["LR", "L", "R", "M151 39 L238 63", 194, 51],
  ["ER", "E", "R", "M151 130 L238 80", 194, 105],
  ["KR", "K", "R", "M151 221 L238 99", 193, 162],
  ["TC", "T", "C", "M151 347 L238 381", 194, 364],
  ["DC", "D", "C", "M151 431 L238 406", 194, 419],
  ["RA", "R", "flow", "M315 111 V164", 353, 138],
  ["AC", "A", "C", "M315 303 V356", 353, 330],
  ["AA", "A", "flow", "M389 269 H435 Q445 269 445 259 V211 Q445 201 435 201 H392", 445, 235],
  ["CR", "C", "R", "M389 393 H497 Q509 393 509 381 V89 Q509 77 497 77 H392", 509, 235],
];

function position(x, y) {
  return { left: x / 540 * 100 + "%", top: y / 470 * 100 + "%" };
}

function limits(key) {
  if (key === "C") return [-100, 100];
  if (key === "EA" || key === "ER" || key === "RA") return [0, 20];
  return variables[key] ? [0.001, 25000] : [-10, 20];
}

function diagram(p, update, simple, keys) {
  const edges = simple ? simpleEdges : extendedEdges;
  const graph = el("div", { class: "rsi-graph" });
  // Paths are fixed; user-supplied values only enter numeric fields.
  graph.innerHTML = `<svg viewBox="0 0 540 470" aria-hidden="true">
    <defs>
      <marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
        <path d="M0 0 L6 3 L0 6Z" fill="currentColor"/>
      </marker>
    </defs>
    ${edges.map(([, , , path]) =>
      `<path d="${path}" stroke="currentColor" stroke-width="1.8" fill="none" marker-end="url(#arrow)"/>`
    ).join("")}
    <text transform="translate(${simple ? "442 244" : "508 177"}) rotate(-90)" text-anchor="middle" dy="-8" fill="currentColor" font-size="13">AI feedback</text>
  </svg>`;

  function field(key, label) {
    const [min, max] = limits(key);
    const input = el("input", {
      type: "number", min, max, step: "any", "aria-label": label, title: label,
      value: p[key],
      oninput() {
        if (input.value !== "" && input.validity.valid) {
          p[key] = input.valueAsNumber;
          update();
        }
      },
      onblur() { input.value = p[key]; },
    });
    return input;
  }

  for (const key of keys) {
    const [short, name, px, py] = variables[key];
    const [x, y] = simple ? simplePositions[key] : [px, py];
    const kind = ["R", "C"].includes(key) ? "extra growth" : "growth";
    const unit = key === "C" ? "ECI/yr" : "×/yr";
    const node = el("div", { class: "rsi-node", "data-key": key, style: position(x, y) },
      el("strong", {}, short),
      key in p ? el("div", {}, field(key, `${name} ${kind} (${unit})`), unit)
        : el("output", { "data-growth": key, "aria-label": name + " modeled growth" }));
    graph.append(node);
  }
  for (const [key, from, to, , x, y] of edges) {
    const name = `${variables[from][0]} → ${variables[to][0]}`;
    graph.append(el("div", { class: "rsi-edge", style: position(x, y) }, field(key, name + " elasticity")));
  }
  return graph;
}

function number(x) {
  if (x === 0) return "0";
  if (Math.abs(x) >= 10000 || Math.abs(x) < 0.001) return x.toExponential(1);
  return Math.abs(x) >= 10 ? String(Math.round(x)) : String(+x.toPrecision(2));
}

function format(key, value, growth) {
  if (key === "C") return value == null ? "—" : String(Math.round(value));
  if (value === undefined) return "—";
  if (value === null) return growth ? "—" : "0×";

  if (Math.abs(value) > 9) return Math.abs(value) < 690 ? Math.exp(value).toExponential(1) + "×" : "10^" + number(value / Math.LN10);
  return number(Math.exp(value)) + "×";
}

// Values are stored as natural logs. Place ticks at round multiples in
// display units, then map their positions back into the model's coordinates.
function factorTicks(data, y) {
  const [lo, hi] = extent([0, ...data.map(y)]);
  const decades = (hi - lo) / Math.LN10;
  if (decades < 0.001) return [0];
  if (decades < 0.75) {
    return linearTicks(Math.exp(lo), Math.exp(hi), 3).map(Math.log);
  }
  if (decades < 3) {
    const ticks = [];
    for (let power = Math.floor(lo / Math.LN10); power <= hi / Math.LN10; power++) {
      for (const factor of [1, 2, 5]) {
        const value = Math.log(factor * 10 ** power);
        if (value < lo || value > hi) continue;
        // For wider ranges, keep intermediate ticks only near the outer edges.
        if (decades > 2 && factor !== 1 && value - lo > 0.3 * Math.LN10 && hi - value > 0.3 * Math.LN10) continue;
        ticks.push(value);
      }
    }
    return ticks;
  }
  // Stay in log space for scenarios that exceed the floating-point range.
  return linearTicks(lo / Math.LN10, hi / Math.LN10, 4)
    .map(power => power * Math.LN10);
}

function factorLabel(logValue) {
  const power = logValue / Math.LN10;
  if (power < -3 || power >= 4) return `1e${Math.round(power)}×`;
  return +Math.exp(logValue).toPrecision(10) + "×";
}

// The simulation samples monthly. Use the current calendar month as t = 0.
const today = new Date();
const firstYear = 2023;
const historyMonths = (today.getFullYear() - firstYear) * 12 + today.getMonth();
const defaultEnd = Math.max(2028, today.getFullYear() + 1);
const endYears = Array.from({ length: 10 }, (_, i) => today.getFullYear() + i + 1);
const monthsThrough = year => (year - firstYear + 1) * 12 - 1 - historyMonths;
const calendarDate = offset => new Date(firstYear, historyMonths + offset, 1);
const monthLabel = offset => calendarDate(offset).toLocaleDateString("en-US", { month: "short", year: "numeric" });
const isFactor = key => variables[key] && key !== "C";

function makePlot(rows, base, key, mode, endYear, plot, intervention, reference) {
  const { clientWidth: width, clientHeight: height } = plot;
  const eci = key === "C" && mode === "level";
  const left = 46;
  const right = 14;
  const theme = getPlotTheme();
  const y = d => d[mode][key];
  const line = { x: "t", y };
  // Include the left-hand limit at the policy date so a jump in growth
  // is vertical and cannot affect the line during the preceding month.
  const path = rows.slice();
  const at = intervention == null ? -1 : path.findIndex(d => d.t === intervention);
  if (at >= 0 && base[at]) path.splice(at, 0, base[at]);
  const start = -historyMonths / 12;
  const end = monthsThrough(endYear) / 12;
  // Keep both endpoint years visible when the panel is too narrow for every year.
  const span = endYear - firstYear;
  const years = Array.from({ length: span + 1 }, (_, i) => start + i);
  const yearWidth = (width - left - right) / (end - start);
  const step = Math.ceil(29 / Math.max(1, yearWidth));
  const count = Math.max(2, 1 + Math.floor(span / step));
  const ticks = Array.from({ length: count }, (_, i) => start + Math.round(i * span / (count - 1)));
  const unpaced = base.filter(d => d.t >= 0);
  const marks = [
    Plot.rectX([{ x1: 0, x2: end }], { x1: "x1", x2: "x2", fill: theme.muted, fillOpacity: 0.07 }),
    Plot.ruleX(years, { className: "rsi-years", stroke: theme.grid, strokeWidth: 1 }),
    intervention > 0 ? Plot.ruleX([intervention], { stroke: theme.muted, strokeDasharray: "2,3", strokeWidth: 1.5 }) : null,
    !eci && Plot.ruleY([0], { stroke: theme.line }),
    Plot.ruleX([0], { stroke: theme.muted, strokeWidth: 1.4 }),
    Plot.text(["Today"], { x: 0, frameAnchor: "top", dy: -10, text: d => d, fontWeight: 600, fill: theme.ink }),
    Plot.line(unpaced, { ...line, stroke: theme.muted, strokeDasharray: "4,4", strokeWidth: 1.5 }),
    eci && Plot.line(rows.filter(d => d.t <= 0), { ...line, stroke: theme.ink, curve: "step-after", strokeWidth: 2 }),
    eci && Plot.dot(reference.frontier, {
      x: d => d.month / 12, y: "eci", fill: theme.ink, r: 3.3, stroke: theme.bg,
      title: d => `${d.model} · ${d.date} · ${Math.round(d.eci)} ECI`,
    }),
    Plot.line(eci ? path.filter(d => d.t >= 0) : path, { ...line, stroke: theme.ink, strokeWidth: 2.3 }),
    Plot.dot(path.filter(d => y(d) != null).slice(-1), { ...line, fill: theme.ink, r: 3 }),
  ];
  return Plot.plot({
    width, height, style: plotStyle(true), marginLeft: left, marginRight: right, marginTop: 22, marginBottom: 23,
    x: { domain: [start, end], ticks,
      tickFormat: t => String(firstYear + Math.round(t - start)), label: null, tickSize: 0 },
    y: { grid: true, label: null, tickSize: 0, ...(key === "C" ? { ticks: 4 } :
      { ticks: factorTicks(path.concat(unpaced), y), tickFormat: factorLabel }) },
    marks: marks.filter(Boolean),
  });
}

function download(rows, base, keys) {
  const columns = keys.map(k => k === "C" ? "ECI" : "ln_" + symbol(k) + "_relative_to_today");
  const lines = [["scenario", "month", "years_from_today", ...columns, ...keys.map(k => k === "C" ? "ECI_per_year" : symbol(k) + "_factor_per_year")],
    ...[rows, base].flatMap((data, i) => data.map(d => [
      i ? "unpaced" : "paced", monthLabel(Math.round(d.t * 12)), d.t,
      ...keys.map(k => k === "C" ? d.level.C : d.level[k] ?? "-Infinity"),
      ...keys.map(k => k === "C" || d.growth[k] == null ? d.growth[k] : Math.exp(d.growth[k]))
    ]))];
  const href = URL.createObjectURL(new Blob([lines.map(row => row.join(",")).join("\n")], { type: "text/csv" }));
  el("a", { href, download: "rsi-scenario.csv" }).click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

async function render(page, params, simple) {
  // Preserve links to scenarios that used the full model before it had its own tab.
  if (simple && Object.keys(params).some(k => k in extendedDefaults && !(k in defaults))) {
    window.location.replace(buildHash("extended", params));
    return;
  }
  const reference = openAIReference(await scores, today);
  if (!page.isConnected) return;
  const keys = simple ? ["C", "A", "flow", "L", "E"] : extendedKeys;
  const preset = simple ? defaults : extendedDefaults;
  const p = { ...preset };
  for (const key of Object.keys(p)) {
    const [min, max] = limits(key);
    // Older shared URLs encode continuous percentages.
    const value = Number(params[key]);
    const n = isFactor(key) && params.units !== "x" ? Math.exp(value / 100) : value;
    if (params[key]?.trim() && n >= min && n <= max) p[key] = n;
  }
  const requestedEnd = params.end ? +params.end : today.getFullYear() + Number(params.years);
  let endYear = endYears.includes(requestedEnd) ? requestedEnd : defaultEnd;
  let futureMonths = monthsThrough(endYear);
  let mode = params.mode === "growth" ? "growth" : "level";
  let rows, base;
  let compute = ["grow", "freeze", "stop"].includes(params.compute) ? params.compute : "grow";
  let freezeModels = params.models !== "latest";
  let month = Number.isInteger(+params.month) && +params.month >= 0 ? Math.min(+params.month, futureMonths) : 0;
  const date = el("output");
  const slider = el("input", { type: "range", min: 0, max: futureMonths, value: month, "aria-label": "Months from today until pacing starts",
    oninput() { month = +slider.value; update(); } });
  function computeCheckbox(value) {
    return el("input", { type: "checkbox", value,
      onchange() { compute = this.checked ? value : "grow"; update(); } });
  }
  const freezeCompute = computeCheckbox("freeze");
  const stopCompute = computeCheckbox("stop");
  const policy = el("section", { class: "rsi-panel rsi-policy", "aria-labelledby": "policy-title" },
    el("h2", { id: "policy-title" }, "Policy"),
    el("div", { class: "rsi-controls" },
      el("label", {}, freezeCompute, "Freeze experiment compute"),
      el("label", {}, stopCompute, "Stop experiment compute"),
      el("label", {}, el("input", { type: "checkbox", checked: freezeModels,
        onchange() { freezeModels = this.checked; update(); } }), "Freeze models used for R&D")),
    el("details", { class: "rsi-extra", open: month > 0 },
      el("summary", {}, "Extra tools", date),
      el("label", {}, "Policy start", slider))
  );
  const warning = el("div", { class: "rsi-warning", role: "status" });
  const time = el("b");
  const grid = el("div", { class: "rsi-charts" });
  const graph = diagram(p, update, simple, keys);
  const pacedECI = el("span", { "aria-label": "Paced" });
  const unpacedECI = el("span", { class: "rsi-base", "aria-label": "Unpaced" });
  const cards = keys.map(key => {
    const [, name] = variables[key];
    const plot = el("div", { class: "rsi-plot",
      onpointermove(e) {
        const x = e.clientX - plot.getBoundingClientRect().left;
        inspect(Math.round(plot.firstChild.scale("x").invert(x) * 12));
      },
      onpointerleave() { inspect(); },
    });
    const value = key === "C"
      ? el("output", { class: "rsi-comparison" }, pacedECI, unpacedECI)
      : el("output");
    const marker = el("div", { class: "rsi-marker" });
    const title = document.createTextNode(name);
    grid.append(el("section", {},
      el("strong", {}, title),
      value, plot));
    return { key, title, value, plot, marker };
  });

  function inspect(month) {
    const offset = month == null ? futureMonths : Math.max(-historyMonths, Math.min(month, futureMonths));
    const index = offset + historyMonths;
    const row = rows[index];
    const inspectedDate = offset === 0 ? "Today" : monthLabel(offset);
    time.textContent = month == null ? "" : inspectedDate;
    pacedECI.textContent = format("C", row?.[mode].C);
    unpacedECI.textContent = format("C", base[index]?.[mode].C);
    pacedECI.title = "Paced · " + inspectedDate;
    unpacedECI.title = "Unpaced · " + inspectedDate;
    for (const output of graph.querySelectorAll("output")) {
      const k = output.dataset.growth;
      output.textContent = row?.growth[k] == null ? "—" :
        format(k, row.growth[k], true) + (k === "C" ? " ECI/yr" : "/yr");
      output.title = "Modeled growth · " + inspectedDate;
    }
    for (const { key, value, plot, marker } of cards) {
      if (key !== "C") {
        const suffix = mode === "growth" && row?.growth[key] != null ? "/yr" : "";
        value.textContent = row ? format(key, row[mode][key], mode === "growth") + suffix : "—";
        value.hidden = month == null;
      }
      marker.hidden = month == null;
      if (!marker.hidden) marker.style.left = plot.firstChild.scale("x").apply(offset / 12) + "px";
    }
  }

  function draw() {
    for (const { key, title, plot, marker } of cards) {
      if (key === "C") {
        const unit = mode === "growth" ? "ECI/yr" : "ECI";
        title.textContent = plot.clientWidth < 235 ? unit : `AI capabilities (${unit})`;
      }
      plot.replaceChildren(makePlot(rows, base, key, mode, endYear, plot, compute !== "grow" || freezeModels ? month / 12 : null, reference), marker);
    }
    inspect();
  }

  function update() {
    freezeCompute.checked = compute === "freeze";
    stopCompute.checked = compute === "stop";
    futureMonths = monthsThrough(endYear);
    month = Math.min(month, futureMonths);
    slider.max = futureMonths;
    slider.value = month;
    date.textContent = month === 0 ? "" : "From " + monthLabel(month);
    slider.setAttribute("aria-valuetext", month === 0 ? "Today" : monthLabel(month));
    const settings = { ...p, A: null, flow: null, end: endYear, years: null, mode, compute, models: freezeModels ? "freeze" : "latest", month };
    const standard = { ...preset, end: defaultEnd, mode: "level", compute: "grow", models: "freeze", month: 0 };
    for (const key in settings) if (standard[key] === settings[key]) settings[key] = null;
    settings.units = keys.some(k => isFactor(k) && settings[k] != null) ? "x" : null;
    replaceParams(settings);
    const model = { ...p, initialRate: simple ? reference.initialRate : Math.log(3) };
    const past = historyBeforeToday(model, historyMonths);
    const missing = historyMonths - past.length;
    // Some parameter choices have no backward solution. Keep the observed
    // ECI history visible and leave the missing modeled values blank.
    const gaps = Array.from({ length: missing }, (_, i) => ({
      t: (i - historyMonths) / 12, level: {}, growth: {},
    }));
    const years = futureMonths / 12;
    // Keep the observed frontier separate from the modeled log changes used by the solver.
    function scenario(policy) {
      return gaps.concat(past, simulate(model, years, policy)).map(row => {
        const score = row.t < 0
          ? reference.frontier.findLast(d => d.month <= Math.round(12 * row.t))?.eci ?? null
          : reference.latest.eci + row.level.C;
        return { ...row, level: { ...row.level, C: score } };
      });
    }
    rows = scenario({ month, compute, freezeModels });
    base = scenario();
    warning.textContent = [rows, base].map((data, i) => data.length <= historyMonths + futureMonths
      ? `${i ? "Unpaced path" : "Paced path"} stops after ${monthLabel(Math.round(data.at(-1).t * 12))}. The model diverges or exceeds numeric limits.` : "").filter(Boolean).join(" ");
    if (past.length < historyMonths) warning.textContent += " Modeled history starts in " + monthLabel(-past.length) + " because the earlier solution is undefined.";
    draw();
  }

  const action = (label, onclick) => el("button", { class: "action-btn", type: "button", onclick }, label);
  const toolbar = el("div", { class: "zoom-actions" },
    segmentedControl("", [{ label: "Levels", value: "level" }, { label: "Growth", value: "growth" }], mode, v => { mode = v; update(); }),
    selectControl("Through", endYears.map(y => ({ label: String(y), value: y })), endYear, v => { endYear = +v; update(); }),
    action("Reset", () => {
      replaceParams(Object.fromEntries([...Object.keys(p), "years", "end", "units", "mode", "month", "compute", "models"].map(k => [k, null])));
      page.replaceChildren();
      render(page, {}, simple);
    })
  );
  document.querySelector(".view-tools").replaceChildren(toolbar);
  document.querySelector(".site-actions").replaceChildren(
    action("Copy link", async e => {
      const button = e.currentTarget;
      try {
        await navigator.clipboard.writeText(location.href);
        button.textContent = "Copied";
      } catch { button.textContent = "Copy from address bar"; }
      setTimeout(() => button.textContent = "Copy link", 1800);
    }),
    action("Download CSV", () => download(rows, base, keys))
  );

  page.append(el("div", { class: simple ? "rsi rsi-simple" : "rsi" },
    el("div", { class: "rsi-layout" },
      el("div", { class: "rsi-sidebar" },
        policy,
        el("section", { class: "rsi-panel", "aria-labelledby": "model-title" },
          el("h2", { id: "model-title" }, "Model"), graph, modelNotes(reference, simple, keys))),
      el("section", { class: "rsi-panel", "aria-labelledby": "outcomes-title" },
        el("div", { class: "rsi-legend" }, el("h2", { id: "outcomes-title" }, "Outcomes"), time,
          el("span", {}, "Paced"), el("span", { class: "rsi-base" }, "Unpaced")),
        warning, grid)
    )
  ));
  update();
  const observer = new ResizeObserver(() => {
    if (!grid.isConnected) return observer.disconnect();
    if (cards.some(({ plot }) => plot.clientWidth !== plot.firstChild.clientWidth ||
        plot.clientHeight !== plot.firstChild.clientHeight)) draw();
  });
  for (const { plot } of cards) observer.observe(plot);
}

function modelNotes({ first, latest, slope, initialRate }, simple, keys) {
  const source = (name, id) => el("a", { href: `data/openai-${id}.csv` }, name);
  const note = (title, ...body) => el("div", {}, el("strong", {}, title), el("p", {}, body));
  return el("details", { class: "rsi-notes" },
    el("summary", {}, "Defaults, equations and sources"),
    el("div", { class: "rsi-notes-grid" },
      note("OpenAI", source("ECI", "eci"),
        ` rose from ${first.eci} to ${latest.eci} (${latest.model}).`),
      simple ? note("Inputs", "2024–25 proxies · ",
        source("staff", "staff"), " 2×, ",
        source("R&D FLOPs", "compute"), " 4.5×.")
      : note("Inputs", "§4.1 suggests 3× annual labor and experiment growth. Other inputs are illustrative."),
      simple ? note("Starting pace", `Attributing all ${slope.toFixed(1)} ECI/yr to efficiency gives ${Math.exp(initialRate).toFixed(2)}×/yr at 6.5 points per log unit (§4.1).`)
      : note("Starting pace", "§4.1 assumes efficiency triples annually and gives A and T equal slopes of 6.5."),
      simple ? note("Elasticities", "Split 0.5 equally between L and E. Assume 0.5 self-feedback and 0.5 × 0.09 for C → Ȧ.")
      : note("Elasticities", "Illustrative L, E and K weights of 0.45, 0.45 and 0.10. C → R uses §4.1’s rough uplift estimate.")
    ),
    el("p", {}, el("a", { href: "https://epoch.ai/benchmarks/eci" }, "Epoch AI · ECI"), " (OpenAI subset, ",
      el("a", { href: "https://creativecommons.org/licenses/by/4.0/" }, "CC BY 4.0"), ") · ",
      el("a", { href: "https://github.com/parkerwhitfill/epoch_RRD" }, "Ho & Whitfill · Staff and compute estimates")),
    el("p", {}, el("a", { href: "https://elasticity.institute/rsi-paper.pdf", target: "_blank", rel: "noopener" },
      "Cunningham et al. (2026), The Economics of Recursive Self-Improvement"), " · Figures 2–3, §4.1"),
    el("p", {}, "Shading marks projections. ECI levels show OpenAI’s best score to date. Other histories are modeled. Multiples use a log scale relative to today. Annual growth factors equal exp(g)."),
    el("p", {}, keys.map(k => `${symbol(k)} = ${variables[k][1]}`).join(" · ")),
    el("p", {}, "ε denotes a constant elasticity. Ȧ accumulates into A. Efficiency growth is Ȧ / A."),
    el("code", {}, simple ?
      "ECI = ECI₀ + ε(A→C) ln A\nC = exp(ECI − ECI₀)\ndA/dt = Ȧ = g_A L^ε(L→Ȧ) E^ε(E→Ȧ) C^ε(C→Ȧ) A^ε(A→Ȧ)" :
      "ln C = g_C t + ε(A→C) ln A + ε(T→C) ln T + ε(D→C) ln D\nln R = g_R t + Σ ε(X→R) ln X  for X in {L, E, K, C}\ndA/dt = Ȧ = g_A R^ε(R→Ȧ) A^ε(A→Ȧ)"),
    el("p", {}, "Freezing models fixes research capabilities at the policy date. Stopping experiments sets E to zero. The unpaced path keeps using new models and the original input growth rates."),
    el("p", {}, "CSV columns give ECI and points per year, or log changes from today and annual growth factors. Zero levels appear as gaps on log plots and −Infinity in the CSV."));
}
