export function node(tag, properties = {}, children = []) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(properties)) {
    if (value === undefined || value === null || value === false) continue;
    if (name === "class") {
      element.className = value;
    } else if (name === "text") {
      element.textContent = value;
    } else {
      element.setAttribute(name, value === true ? "" : String(value));
    }
  }
  element.append(...children);
  return element;
}

export function svgNode(tag, attributes = {}, children = []) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, String(value));
  }
  element.append(...children);
  return element;
}

export function setText(element, value) {
  const text = String(value ?? "");
  if (element.textContent !== text) element.textContent = text;
}

export function text(tag, content, className) {
  return node(tag, { class: className, text: content });
}

export function button(label, action, className = "button") {
  return node("button", {
    class: className,
    type: "button",
    "data-action": action,
    text: label
  });
}

export function option(value, label) {
  return node("option", { value, text: label });
}

export function labelled(label, element, className = "field") {
  return node("label", { class: className }, [
    text("span", label, "field-label"),
    element
  ]);
}

export function nextFrame(view = window) {
  return new Promise(resolve => view.requestAnimationFrame(resolve));
}
