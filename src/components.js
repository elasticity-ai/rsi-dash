export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "style" && typeof v === "object") Object.assign(node.style, v);
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) node.setAttribute(k, "");
    else node.setAttribute(k, String(v));
  }
  for (const child of children.flat(Infinity)) {
    if (child === undefined || child === null || child === false) continue;
    if (typeof child === "string" || typeof child === "number") {
      node.appendChild(document.createTextNode(String(child)));
    } else {
      node.appendChild(child);
    }
  }
  return node;
}

export function segmentedControl(label, options, value, onChange) {
  const buttons = options.map((opt) => {
    const val = typeof opt === "string" ? opt : opt.value;
    const text = typeof opt === "string" ? opt : opt.label;
    return el(
      "button",
      {
        type: "button",
        "aria-pressed": String(val === value),
        onclick: () => {
          buttons.forEach((b, i) => {
            const ov = typeof options[i] === "string" ? options[i] : options[i].value;
            b.setAttribute("aria-pressed", String(ov === val));
          });
          onChange(val);
        },
      },
      text
    );
  });
  return el("div", { class: "control-group" }, label ? el("span", {}, label) : null, el("div", { class: "seg" }, buttons));
}

export function selectControl(label, options, value, onChange) {
  const sel = el(
    "select",
    {
      class: "ctrl-select",
      onchange: (e) => onChange(e.target.value),
    },
    options.map((opt) => {
      const val = typeof opt === "string" ? opt : opt.value;
      const text = typeof opt === "string" ? opt : opt.label;
      return el("option", { value: val, selected: val === value }, text);
    })
  );
  return el("label", { class: "control-group" }, label ? el("span", {}, label) : null, sel);
}

export function checkboxControl(label, checked, onChange) {
  const inp = el("input", {
    type: "checkbox",
    checked,
    onchange: (e) => onChange(e.target.checked),
  });
  return el("label", { class: "ctrl-check" }, inp, el("span", {}, label));
}
