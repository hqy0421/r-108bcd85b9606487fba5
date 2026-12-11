import { button, node, setText, text } from "../core/dom.js";
import { clockLabel, milliseconds, pixels, signed } from "../core/format.js";
import { regionLabels } from "../model/settings.js";
import { assessTrial, compareTrials } from "../trials/comparison.js";
import { assessSideGuard, inspectSideStep } from "../trials/containment.js";
import { ImpactView } from "./impact-view.js";

function metric(label, attribute) {
  const value = node("dd", { text: "—", "data-trial-metric": attribute });
  return { value, element: node("div", {}, [text("dt", label), value]) };
}

function sideCell(step, index, protocol) {
  const record = inspectSideStep(step, index + 1, { protocol });
  const cell = node("td", {
    class: "table-numerical side-cell",
    "data-side-cell": String(index + 1),
    "data-side-state": record.state,
    title: record.state === "hit" ? record.reasons.join("；") : undefined
  });
  cell.append(text("span", record.state === "hit" ? "波及" : "稳定", "side-cell-label"));
  if (record.state === "hit") {
    cell.append(text("span", record.reasons[0] ?? "侧图受扰", "side-cell-reason"));
  }
  return cell;
}

function stepColumns(step, index, protocol) {
  return [
    index + 1,
    pixels(step.requested),
    pixels(step.actual),
    milliseconds(step.readMs),
    milliseconds(step.frameMs),
    step.changed.length
  ].map(item => text("td", item, "table-numerical"))
    .concat([sideCell(step, index, protocol)]);
}

function stepsTable() {
  const body = node("tbody");
  const columns = ["序", "目标", "实测", "同步读写", "下一帧", "变动盒", "侧图核查"];
  return {
    body,
    element: node("table", { class: "steps-table" }, [
      node("thead", {}, [node("tr", {},
        columns.map(label => node("th", { scope: "col", text: label })))]),
      body
    ])
  };
}

function guardPanel() {
  const badge = text("span", "待核查", "side-guard-badge");
  const status = node("p", {
    class: "side-guard-status",
    "data-side-guard-status": "",
    "data-verdict": "pending",
    "aria-live": "polite",
    text: "选择「内图框测宽」并运行步进后，将逐步标出断面侧图受波及的步骤，并给出继续或回查结论。"
  });
  const element = node("div", {
    class: "side-guard",
    "data-side-guard": "",
    "data-verdict": "pending",
    "data-affected-step": ""
  }, [
    node("div", { class: "side-guard-head" }, [
      text("h3", "侧图受扰核查", "side-guard-title"),
      badge
    ]),
    status
  ]);
  return { element, status, badge };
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
    this.guard = guardPanel();
    this.protocol = "drawing";
    this.liveSteps = [];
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
      this.guard.element,
      this.compare,
      this.impact.element,
      node("div", { class: "record-columns" }, [
        node("section", {}, [text("h3", "近期试跑"), this.pastRuns]),
        node("section", {}, [text("h3", "尺寸履历 · 外框 / 标注带"), this.measurements])
      ]),
      button("清空记录", "clear", "button button-plain")
    ]);
  }

  renderGuard(guard) {
    if (!guard) {
      this.guard.element.dataset.verdict = "pending";
      this.guard.status.dataset.verdict = "pending";
      this.guard.element.dataset.affectedStep = "";
      setText(this.guard.badge, "待核查");
      setText(this.guard.status,
        "选择「内图框测宽」并运行步进后，将逐步标出断面侧图受波及的步骤，并给出继续或回查结论。");
      return;
    }
    this.guard.element.dataset.verdict = guard.verdict;
    this.guard.status.dataset.verdict = guard.verdict;
    this.guard.element.dataset.affectedStep = guard.affectedStep ? String(guard.affectedStep) : "";
    setText(this.guard.badge, guard.affectedStep ? `第 ${guard.affectedStep} 步波及` : "侧图稳定");
    setText(this.guard.status, guard.conclusion);
  }

  beginRun(protocol) {
    this.protocol = protocol ?? this.protocol;
    this.liveSteps = [];
    this.showSteps([]);
    this.guard.element.dataset.verdict = "running";
    this.guard.status.dataset.verdict = "running";
    this.guard.element.dataset.affectedStep = "";
    setText(this.guard.badge, "核查中");
    setText(this.guard.status, "正在逐步比对断面侧图的放置与可用画幅…");
  }

  update(history, sheet, protocol, activeResult) {
    this.protocol = protocol ?? this.protocol;
    const latest = history.runs.find(run => run.sheet === sheet) ?? null;
    this.impact.update(latest, activeResult);
    const decision = assessTrial(latest);
    this.status.dataset.decision = decision.flag;
    setText(this.status, `${decision.label} · ${decision.detail}`);
    const summary = latest?.summary;
    setText(this.metrics.read.value, milliseconds(summary?.readMs));
    setText(this.metrics.frame.value, milliseconds(summary?.frameMs));
    setText(this.metrics.boxes.value, summary?.boxes ?? "—");
    if (!activeResult) {
      this.showSteps(latest?.steps ?? []);
      this.renderGuard(latest?.guard ?? null);
    }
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
      stepColumns(step, index, this.protocol))));
  }

  advance(step, index) {
    setText(this.progress, `第 ${index} 步 · 实测 ${pixels(step.actual)}`);
    this.steps.body.append(node("tr", {}, stepColumns(step, index - 1, this.protocol)));
    this.liveSteps.push(step);
    this.renderGuard(assessSideGuard(this.liveSteps, { protocol: this.protocol }));
  }
}
