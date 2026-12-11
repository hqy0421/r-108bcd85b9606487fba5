import { button, node, setText, text } from "../core/dom.js";
import { dimension, pixels } from "../core/format.js";
import { regionLabels } from "../model/settings.js";
import { impactByRegion } from "../trials/records.js";

function reportRow(category) {
  return node("tr", {}, [
    node("th", { scope: "row", text: regionLabels[category.name] }),
    text("td", category.steps, "table-numerical"),
    text("td", dimension(category.widthMax, category.heightMax), "table-numerical")
  ]);
}

function reportTable(body) {
  const headings = ["区域", "波及步", "最大宽变 × 高变"];
  return node("table", { class: "region-table impact-table" }, [
    node("thead", {}, [node("tr", {},
      headings.map(label => node("th", { scope: "col", text: label })))]),
    body
  ]);
}

export class ImpactView {
  constructor() {
    this.run = null;
    this.context = text("p", "暂无策略步进", "impact-context");
    this.body = node("tbody");
    this.table = reportTable(this.body);
    this.download = button("下载试排记录", "download-trial");
    this.download.disabled = true;
    this.element = node("details", { class: "impact-review" }, [
      text("summary", "分区影响与试排记录"),
      this.context,
      this.table,
      this.download
    ]);
    this.table.hidden = true;
  }

  update(run, running) {
    this.download.disabled = !run || running;
    if (this.run === run) return;
    this.run = run;
    if (!run) {
      setText(this.context, "暂无策略步进");
      this.table.hidden = true;
      return;
    }
    setText(this.context, `${run.title} · 检视区 ${pixels(run.stageWidth)} · ${run.summary.count} 个采样步`);
    const impacts = impactByRegion(run);
    this.table.hidden = !impacts.length;
    this.body.replaceChildren(...impacts.map(reportRow));
  }
}
