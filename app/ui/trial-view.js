import { button, node, setText, text } from "../core/dom.js";
import { clockLabel, milliseconds, pixels, signed } from "../core/format.js";
import { regionLabels } from "../model/settings.js";
import { assessTrial, compareTrials } from "../trials/comparison.js";
import { ImpactView } from "./impact-view.js";

function metric(label, attribute) {
  const value = node("dd", { text: "—", "data-trial-metric": attribute });
  return { value, element: node("div", {}, [text("dt", label), value]) };
}

function stepColumns(step, index) {
  return [
    index + 1,
    pixels(step.requested),
    pixels(step.actual),
    milliseconds(step.readMs),
    milliseconds(step.frameMs),
    step.changed.length
  ].map(item => text("td", item, "table-numerical"));
}

function stepsTable() {
  const body = node("tbody");
  const columns = ["序", "目标", "实测", "同步读写", "下一帧", "变动盒"];
  return {
    body,
    element: node("table", { class: "steps-table" }, [
      node("thead", {}, [node("tr", {},
        columns.map(label => node("th", { scope: "col", text: label })))]),
      body
    ])
  };
}

function switchRow(run) {
  const range = run.summary.extent;
  return node("li", { "data-run": run.id, "data-policy": run.policy }, [
    text("strong", `${run.title} · ${run.policy === "flow" ? "流式" : "隔离"}`),
    text("span", `${clockLabel(run.timestamp)} · 起点 ${pixels(run.start)}`),
    text("span", `${pixels(range?.min)} 至 ${pixels(range?.max)} · ${run.summary.count} 步`)
  ]);
}

function dimensionRow(item) {
  const changes = item.changes.map(key => regionLabels[key]).join("、");
  return node("li", { "data-reading": item.id }, [
    text("strong", `${pixels(item.frame)} / ${pixels(item.annotation)}`),
    text("span", `${clockLabel(item.at)} · ${item.entries} 个观察盒`),
    text("span", changes || "初始尺寸")
  ]);
}

function showList(element, items, fallback) {
  element.replaceChildren(...(items.length ? items : [text("li", fallback, "list-empty")]));
}

export class TrialView {
  constructor(trialFields) {
    this.status = node("p", { class: "trial-decision", "data-decision": "pending", "aria-live": "polite" });
    this.progress = node("p", { class: "trial-progress", "aria-live": "polite", text: "等待步进" });
    this.compare = node("p", { class: "compare-result", "data-compare": "", text: "等待两种策略的步进结果" });
    this.metrics = {
      read: metric("同步读写中位", "read"),
      frame: metric("到下一帧中位", "frame"),
      boxes: metric("累计变动盒", "boxes")
    };
    this.steps = stepsTable();
    this.pastRuns = node("ul", { class: "record-list", "data-list": "runs" });
    this.measurements = node("ul", { class: "record-list", "data-list": "measurements" });
    this.impact = new ImpactView();
    this.element = node("section", { class: "panel trial", id: "trial" }, [
      node("header", { class: "panel-header" }, [
        text("h2", "步进试排"),
        this.status,
        this.progress
      ]),
      trialFields,
      node("dl", { class: "trial-metrics" }, Object.values(this.metrics).map(item => item.element)),
      node("div", { class: "steps-scroll" }, [this.steps.element]),
      this.compare,
      this.impact.element,
      node("div", { class: "record-columns" }, [
        node("section", {}, [text("h3", "近期试跑"), this.pastRuns]),
        node("section", {}, [text("h3", "尺寸履历 · 外框 / 标注带"), this.measurements])
      ]),
      button("清空记录", "clear", "button button-plain")
    ]);
  }

  update(history, sheet, protocol, activeResult) {
    const latest = history.runs.find(run => run.sheet === sheet) ?? null;
    this.impact.update(latest, activeResult);
    const decision = assessTrial(latest);
    this.status.dataset.decision = decision.flag;
    setText(this.status, `${decision.label} · ${decision.detail}`);
    const summary = latest?.summary;
    setText(this.metrics.read.value, milliseconds(summary?.readMs));
    setText(this.metrics.frame.value, milliseconds(summary?.frameMs));
    setText(this.metrics.boxes.value, summary?.boxes ?? "—");
    if (!activeResult) this.showSteps(latest?.steps ?? []);
    const { delta } = compareTrials(history.runs, sheet, protocol);
    this.compare.dataset.compare = delta ? "paired" : "pending";
    setText(this.compare, delta
      ? `策略对照 · 同步读写 ${signed(delta.readMs)} ms，下一帧 ${signed(delta.frameMs)} ms，变动盒 ${signed(delta.boxes)}`
      : "等待两种策略的步进结果");
    showList(this.pastRuns, history.runs.slice(0, 5).map(switchRow), "暂无步进");
    showList(this.measurements, history.readings.slice(0, 6).map(dimensionRow), "暂无观察记录");
  }

  showSteps(steps) {
    this.steps.body.replaceChildren(...steps.map((step, index) => node("tr", {},
      stepColumns(step, index))));
  }

  advance(step, index) {
    setText(this.progress, `第 ${index} 步 · 实测 ${pixels(step.actual)}`);
    this.steps.body.append(node("tr", {}, stepColumns(step, index - 1)));
  }
}
