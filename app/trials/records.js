import { round } from "../core/numbers.js";
import { findSheet } from "../model/catalog.js";
import { assessTrial } from "./comparison.js";

function csvField(value) {
  const content = value == null ? "" : String(value);
  return /[",\r\n]/.test(content) ? `"${content.replaceAll('"', '""')}"` : content;
}

function row(cells) {
  return cells.map(csvField).join(",");
}

export function createTrialRecord(run) {
  const sheet = findSheet(run.sheet);
  const verdict = assessTrial(run);
  const report = [
    ["图号", sheet.code],
    ["图件", sheet.name],
    ["脚本", run.title],
    ["版心策略", run.policy === "flow" ? "流式" : "隔离"],
    ["起点 px", run.start],
    ["检视区 px", run.stageWidth],
    ["记档时间", new Date(run.timestamp).toISOString()],
    ["试排结论", verdict.label],
    ["结论说明", verdict.detail],
    [],
    ["序", "目标 px", "实测 px", "同步读写 ms", "下一帧 ms", "标注模式", "变动区域"]
  ];
  run.steps.forEach((step, index) => {
    report.push([
      index + 1,
      step.requested,
      step.actual,
      step.readMs,
      step.frameMs,
      step.cue,
      step.changed.map(change => change.name).join(" ")
    ]);
  });
  return { filename: `trial-${sheet.id}-${run.id}.csv`, csv: report.map(row).join("\r\n") + "\r\n" };
}

export function impactByRegion(run) {
  const totals = new Map();
  if (!run) return [];
  for (const step of run.steps) {
    for (const change of step.changed) {
      if (!totals.has(change.name)) {
        totals.set(change.name, { name: change.name, steps: 0, widthMax: 0, heightMax: 0 });
      }
      const summary = totals.get(change.name);
      summary.steps += 1;
      summary.widthMax = Math.max(summary.widthMax, Math.abs(change.width));
      summary.heightMax = Math.max(summary.heightMax, Math.abs(change.height));
    }
  }
  return [...totals.values()].map(total => ({
    name: total.name,
    steps: total.steps,
    widthMax: round(total.widthMax, 2),
    heightMax: round(total.heightMax, 2)
  }));
}

export function downloadRecord(run) {
  const record = createTrialRecord(run);
  const file = new Blob(["\ufeff", record.csv], { type: "text/csv;charset=utf-8" });
  const href = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = href;
  link.download = record.filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
