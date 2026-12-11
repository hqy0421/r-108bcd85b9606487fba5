import { round } from "../core/numbers.js";

const thresholds = { readMs: 12, boxes: 34 };

export {
  assessSideGuard,
  inspectSideStep,
  assessSideGuard as assessContainment,
  SIDE_REGIONS,
  INNER_REGIONS,
  SIDE_SHIFT_TOLERANCE
} from "./containment.js";

export function compareTrials(runs, sheet, protocol) {
  const relevant = runs.filter(run => run.sheet === sheet && run.protocol === protocol);
  const primary = relevant.find(run => run.policy === "flow");
  const isolated = relevant.find(run => run.policy === "contained");
  if (!primary || !isolated) return { primary, isolated, delta: null };
  const delta = {
    readMs: round(isolated.summary.readMs - primary.summary.readMs, 2),
    frameMs: round(isolated.summary.frameMs - primary.summary.frameMs, 2),
    boxes: isolated.summary.boxes - primary.summary.boxes
  };
  return { primary, isolated, delta };
}

export function assessTrial(run) {
  if (!run) return { flag: "pending", label: "待试排", detail: "先做一次测宽步进。" };
  if (run.guard?.verdict === "review") {
    return { flag: "review", label: "回查侧图", detail: run.guard.conclusion };
  }
  if (run.summary.boxes > thresholds.boxes) {
    return { flag: "review", label: "回查版心", detail: "变动盒数已超试排上限。" };
  }
  if (run.summary.readMs > thresholds.readMs) {
    return { flag: "review", label: "回查成本", detail: "同步读写耗时超出试排预算。" };
  }
  if (run.guard?.verdict === "continue") {
    return { flag: "ready", label: "可继续试排", detail: run.guard.title || "侧图未受扰，仅内层换排。" };
  }
  return { flag: "ready", label: "可继续试排", detail: "最近一次试排在当前预算内。" };
}
