import { round } from "../core/numbers.js";
import { regionLabels } from "../model/settings.js";
import { shiftBeyondTolerance } from "../measure/geometry.js";

// 隔离核查的保护对象：断面侧图与其图例构成稳定的右侧画幅通道。
export const SIDE_REGIONS = ["side", "legend"];
// 允许随内图框改宽而换排的内层区域：主版心、内图框、标注带与注记索引。
export const INNER_REGIONS = ["drawing", "primary", "annotations", "notes"];
// 外框是承载整版的外壳，内图框换排引起其高度跟随属于预期。
export const SHELL_REGIONS = ["frame"];

// 亚像素抖动不计为受扰（盒尺寸以 0.01px 记录，布局取整可能产生微量差）。
export const SIDE_SHIFT_TOLERANCE = 0.5;

export const guardProfiles = {
  drawing: {
    id: "drawing",
    label: "内图框测宽",
    target: "drawing",
    protectedRegions: SIDE_REGIONS,
    innerRegions: INNER_REGIONS,
    shellRegions: SHELL_REGIONS
  }
};

export function guardProfile(protocolId) {
  return guardProfiles[protocolId] ?? guardProfiles.drawing;
}

function axisReason(axis, delta, regionName) {
  const label = regionLabels[regionName] ?? regionName;
  const value = round(Math.abs(delta), 1);
  if (axis === "x") {
    return delta > 0 ? `${label}向右挪 ${value} px` : `${label}向左挪 ${value} px`;
  }
  if (axis === "y") {
    return delta > 0 ? `${label}向下移 ${value} px` : `${label}向上移 ${value} px`;
  }
  if (axis === "width") {
    return delta < 0 ? `${label}可用画幅缩窄 ${value} px` : `${label}宽度增加 ${value} px`;
  }
  return delta < 0 ? `${label}高度收窄 ${value} px` : `${label}高度增加 ${value} px`;
}

// 把一步的盒增量转成可读的波及原因。
export function shiftReasons(shift) {
  return ["x", "y", "width", "height"]
    .filter(axis => Math.abs(shift[axis] ?? 0) > SIDE_SHIFT_TOLERANCE)
    .map(axis => axisReason(axis, shift[axis], shift.name));
}

function stepShifts(step) {
  if (Array.isArray(step.shifts) && step.shifts.length) return step.shifts;
  // 兼容只记录尺寸变化的旧试排记录：changed 形如 { name, width, height }。
  return Array.isArray(step.changed)
    ? step.changed.map(change => ({ x: 0, y: 0, ...change }))
    : [];
}

function classify(step, index, profile, tolerance) {
  const shifts = stepShifts(step);
  const protectedHits = shifts.filter(shift =>
    profile.protectedRegions.includes(shift.name) && shiftBeyondTolerance(shift, tolerance));
  const innerChanges = shifts.filter(shift =>
    profile.innerRegions.includes(shift.name) && shiftBeyondTolerance(shift, tolerance));
  const shellChanges = shifts.filter(shift =>
    profile.shellRegions.includes(shift.name) && shiftBeyondTolerance(shift, tolerance));
  const hit = protectedHits[0] ?? null;
  return {
    step: index,
    state: hit ? "hit" : "stable",
    hitRegion: hit?.name ?? null,
    reasons: protectedHits.flatMap(shift => shiftReasons(shift)),
    protectedShifts: protectedHits,
    innerRegions: [...new Set(innerChanges.map(shift => shift.name))],
    shellRegions: [...new Set(shellChanges.map(shift => shift.name))],
    innerChanged: innerChanges.length > 0 || shellChanges.length > 0
  };
}

function regionNames(names) {
  return names.map(name => regionLabels[name] ?? name).join("、");
}

// 逐步核查侧图通道是否被内图框调整波及，并给出继续 / 回查结论。
// 仅当所有步骤的变动都局限在内层换排时才允许继续试排。
export function assessSideGuard(steps = [], context = {}) {
  const profile = guardProfile(context.protocol);
  const tolerance = context.tolerance ?? SIDE_SHIFT_TOLERANCE;
  const records = (steps ?? []).map((step, offset) => classify(step, offset + 1, profile, tolerance));
  const firstHit = records.find(record => record.state === "hit") ?? null;
  const innerSteps = records.filter(record => record.innerChanged).length;

  if (firstHit) {
    const reasons = firstHit.reasons.join("；") || "侧图盒发生变化";
    return {
      applicable: true,
      protocol: context.protocol ?? profile.id,
      policy: context.policy ?? null,
      tolerance,
      steps: records,
      verdict: "review",
      canContinue: false,
      affectedStep: firstHit.step,
      affectedRegion: firstHit.hitRegion,
      affectedReasons: firstHit.reasons,
      innerSteps,
      title: `第 ${firstHit.step} 步波及断面侧图`,
      conclusion: `第 ${firstHit.step} 步波及「${regionNames([firstHit.hitRegion])}」：${reasons}。` +
        "侧图的放置或可用画幅未保持稳定，结论：回查隔离布局后再试排。"
    };
  }

  if (innerSteps > 0) {
    const changedInner = [...new Set(records.flatMap(record => record.innerRegions))];
    return {
      applicable: true,
      protocol: context.protocol ?? profile.id,
      policy: context.policy ?? null,
      tolerance,
      steps: records,
      verdict: "continue",
      canContinue: true,
      affectedStep: null,
      affectedRegion: null,
      affectedReasons: [],
      innerSteps,
      title: "侧图未受扰，仅内层换排",
      conclusion: `全部 ${records.length} 步中，断面侧图与侧图图例的放置和可用画幅均保持稳定；` +
        `尺寸变化只落在${regionNames(changedInner.length ? changedInner : profile.innerRegions)}等内层区域，属内层换排，结论：可继续试排。`
    };
  }

  return {
    applicable: true,
    protocol: context.protocol ?? profile.id,
    policy: context.policy ?? null,
    tolerance,
    steps: records,
    verdict: "continue",
    canContinue: true,
    affectedStep: null,
    affectedRegion: null,
    affectedReasons: [],
    innerSteps: 0,
    title: "侧图未受扰",
    conclusion: `全部 ${records.length} 步侧图通道均无超差变化，未检测到内层换排；结论：可继续试排。`
  };
}

// 单步侧图核查，供步进表格逐行渲染。
export function inspectSideStep(step, index, context = {}) {
  const profile = guardProfile(context.protocol);
  const tolerance = context.tolerance ?? SIDE_SHIFT_TOLERANCE;
  return classify(step, index, profile, tolerance);
}
