import { node, setText, text } from "../core/dom.js";
import { dimension, pixels } from "../core/format.js";
import { inspectGeometry, rulerReading } from "../measure/inspection.js";
import { regionLabels } from "../model/settings.js";
import { CoverageView } from "./coverage-view.js";

function pair(label) {
  const value = text("dd", "—", "fact-number");
  return {
    value,
    element: node("div", { class: "fact-item" }, [text("dt", label), value])
  };
}

function ruler() {
  const ticks = Array.from({ length: 6 }, () => text("span", "—", "ruler-tick"));
  return {
    ticks,
    element: node("div", { class: "ruler", "aria-label": "影像横向标尺" }, ticks)
  };
}

function issueItem(issue) {
  return node("li", { class: `geometry-issue issue-${issue.kind}`, "data-issue": issue.region }, [
    text("strong", issue.title),
    text("span", issue.detail)
  ]);
}

function regionTable() {
  const rows = new Map();
  for (const [id, name] of Object.entries(regionLabels)) {
    const size = text("td", "—", "table-numerical");
    const delivery = text("td", "—", "table-numerical");
    const row = node("tr", { "data-read-region": id }, [
      node("th", { scope: "row", text: name }),
      size,
      delivery
    ]);
    rows.set(id, { row, size, delivery });
  }
  const headings = ["盒", "影像尺寸", "观察内尺寸"].map(label => node("th", { scope: "col", text: label }));
  return {
    rows,
    element: node("table", { class: "region-table" }, [
      node("thead", {}, [node("tr", {}, headings)]),
      node("tbody", {}, [...rows.values()].map(record => record.row))
    ])
  };
}

function inspections() {
  const data = [
    ["current", "检视对象"],
    ["visual", "影像盒"],
    ["available", "检视区"],
    ["cue", "标注模式"]
  ];
  const items = {};
  for (const [key, label] of data) items[key] = pair(label);
  return items;
}

export class Inspector {
  constructor() {
    this.summary = inspections();
    this.ruler = ruler();
    this.table = regionTable();
    this.issues = node("ul", { class: "geometry-issues" });
    this.coverage = new CoverageView();
    this.element = node("section", { class: "panel inspector", id: "geometry" }, [
      node("header", { class: "panel-header" }, [
        text("h2", "版面检视"),
        text("p", "真实浏览器盒尺寸与观察值", "panel-detail")
      ]),
      node("dl", { class: "geometry-facts" }, Object.values(this.summary).map(record => record.element)),
      this.ruler.element,
      this.table.element,
      this.issues,
      this.coverage.element
    ]);
  }

  update(reading, selection) {
    const { geometry, delivery } = reading;
    const view = geometry.regions.get(selection);
    setText(this.summary.current.value, regionLabels[selection]);
    setText(this.summary.visual.value, view?.visible ? dimension(view.visual.width, view.visual.height) : "隐去");
    setText(this.summary.available.value, pixels(geometry.host.width));
    setText(this.summary.cue.value, geometry.cue ?? "隐去");
    const scale = rulerReading(geometry);
    this.ruler.ticks.forEach((tick, index) => setText(tick, pixels(scale.divisions[index])));
    for (const [region, render] of this.table.rows) {
      const box = geometry.regions.get(region)?.visual;
      const observer = delivery.get(region);
      render.row.classList.toggle("table-selected", region === selection);
      setText(render.size, box ? dimension(box.width, box.height) : "—");
      setText(render.delivery, observer ? dimension(observer.width, observer.height) : "—");
    }
    this.issues.replaceChildren(...inspectGeometry(geometry).map(issueItem));
    this.coverage.update(geometry, selection);
  }
}
