import { node, setText, text } from "../core/dom.js";
import { dimension, pixels, signed } from "../core/format.js";
import { reportCoverage } from "../measure/coverage.js";
import { regionLabels } from "../model/settings.js";

function detail(label) {
  const value = text("dd", "—");
  return {
    value,
    element: node("div", {}, [text("dt", label), value])
  };
}

function innerRegion(record) {
  return node("li", {}, [
    text("span", regionLabels[record.region]),
    text("span", dimension(record.width, record.height))
  ]);
}

function locLabel({ x, y }) {
  return `横 ${signed(x)}，纵 ${signed(y)} px`;
}

export class CoverageView {
  constructor() {
    this.position = detail("相对外框");
    this.logical = detail("逻辑内容尺寸");
    this.viewport = detail("浏览器视口");
    this.pan = detail("检视区滚动");
    this.descendants = node("ul", { class: "coverage-children", "aria-label": "所属子盒重叠范围" });
    this.label = text("p", "", "coverage-label");
    this.element = node("details", { class: "coverage" }, [
      text("summary", "投影与检视区"),
      this.label,
      node("dl", { class: "coverage-readings" }, [
        this.position.element,
        this.logical.element,
        this.viewport.element,
        this.pan.element
      ]),
      this.descendants
    ]);
  }

  update(geometry, selection) {
    const data = reportCoverage(geometry, selection);
    if (!data) return;
    this.label.dataset.coverage = data.status;
    const proportion = data.percentage == null ? "" : ` · ${data.percentage}%`;
    setText(this.label, data.label + proportion);
    setText(this.position.value, locLabel(data.inFrame));
    setText(this.logical.value, `${pixels(data.logical.inline)} / ${pixels(data.logical.block)}`);
    setText(this.viewport.value, dimension(data.viewport.width, data.viewport.height));
    const { scroll } = geometry;
    const location = scroll.horizontal || scroll.vertical ? locLabel(scroll.start) : "无需平移";
    setText(this.pan.value, location);
    this.descendants.replaceChildren(...data.descendants.map(innerRegion));
    this.descendants.hidden = data.descendants.length === 0;
  }
}
