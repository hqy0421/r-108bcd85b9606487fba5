import assert from "node:assert/strict";
import { test } from "node:test";
import { boxShifts } from "../app/measure/geometry.js";
import { assessSideGuard, inspectSideStep } from "../app/trials/containment.js";
import { assessTrial } from "../app/trials/comparison.js";
import { createTrialRecord } from "../app/trials/records.js";

const box = (x, y, width, height) => ({ visual: { x, y, width, height } });
const sample = regions => ({ regions: new Map(Object.entries(regions)) });

test("boxShifts reports placement and size deltas while changedBoxes stays size-only", () => {
  const first = sample({ side: box(577, 615, 398, 285), drawing: box(57, 615, 510, 218) });
  const second = sample({ side: box(681, 615, 294, 285), drawing: box(57, 615, 614, 253) });
  assert.deepEqual(boxShifts(first, second), [
    { name: "side", x: 104, y: 0, width: -104, height: 0 },
    { name: "drawing", x: 0, y: 0, width: 104, height: 35 }
  ]);
  assert.deepEqual(boxShifts(null, second), []);
});

function flowDrawingSteps() {
  // 内图框脚本从 510 起步：[510, 542, 574, 478, 606, 510]
  // 流式轨道让侧图随第一列移动/缩窄，第一步是起点（无上一帧盒）。
  return [
    { requested: 510, actual: 510, changed: [], shifts: [] },
    {
      requested: 542, actual: 542,
      changed: [{ name: "drawing", width: 32, height: 10.5 }],
      shifts: [
        { name: "drawing", x: 0, y: 0, width: 32, height: 10.5 },
        { name: "side", x: 32, y: 0, width: -32, height: 0 },
        { name: "legend", x: 32, y: 0, width: -32, height: 0 }
      ]
    },
    {
      requested: 574, actual: 574,
      changed: [{ name: "drawing", width: 32, height: 10.6 }],
      shifts: [
        { name: "drawing", x: 0, y: 0, width: 32, height: 10.6 },
        { name: "side", x: 32, y: 0, width: -32, height: 0 }
      ]
    },
    {
      requested: 478, actual: 478,
      changed: [{ name: "drawing", width: -96, height: -10.7 }],
      shifts: [
        { name: "drawing", x: 0, y: 0, width: -96, height: -10.7 },
        { name: "side", x: -96, y: 0, width: 96, height: 0 }
      ]
    },
    {
      requested: 606, actual: 606,
      changed: [{ name: "drawing", width: 128, height: 12.2 }],
      shifts: [
        { name: "drawing", x: 0, y: 0, width: 128, height: 12.2 },
        { name: "side", x: 128, y: 0, width: -128, height: 0 }
      ]
    },
    {
      requested: 510, actual: 510,
      changed: [{ name: "drawing", width: -96, height: -12.3 }],
      shifts: [
        { name: "drawing", x: 0, y: 0, width: -96, height: -12.3 },
        { name: "side", x: -96, y: 0, width: 96, height: 0 }
      ]
    }
  ];
}

test("side guard names the first step that波及 the side and returns 回查", () => {
  const guard = assessSideGuard(flowDrawingSteps(), { protocol: "drawing", policy: "flow" });
  assert.equal(guard.verdict, "review");
  assert.equal(guard.canContinue, false);
  assert.equal(guard.affectedStep, 2);
  assert.equal(guard.affectedRegion, "side");
  assert.match(guard.conclusion, /第 2 步波及/);
  assert.match(guard.conclusion, /断面侧图/);
  assert.match(guard.conclusion, /向右挪 32 px/);
  assert.match(guard.conclusion, /缩窄 32 px/);
  assert.match(guard.conclusion, /回查/);
  assert.equal(guard.steps[0].state, "stable");
  assert.equal(guard.steps[1].state, "hit");
  assert.equal(inspectSideStep(flowDrawingSteps()[1], 2).state, "hit");
});

test("contained run with side lane stable is 可继续试排 only for inner reflow", () => {
  const steps = flowDrawingSteps().map(step => ({
    ...step,
    shifts: step.shifts.filter(shift => shift.name !== "side" && shift.name !== "legend")
  }));
  const guard = assessSideGuard(steps, { protocol: "drawing", policy: "contained" });
  assert.equal(guard.verdict, "continue");
  assert.equal(guard.canContinue, true);
  assert.equal(guard.affectedStep, null);
  assert.match(guard.conclusion, /可继续试排/);
  assert.match(guard.conclusion, /内层换排/);
  assert.ok(guard.steps.every(record => record.state === "stable"));
});

test("sub-pixel side jitter stays stable but a 0.6px move is a hit", () => {
  const tiny = [{ requested: 511, actual: 511, shifts: [
    { name: "side", x: 0.2, y: 0, width: 0, height: 0 }
  ] }];
  assert.equal(assessSideGuard(tiny).verdict, "continue");
  const jitter = [{ requested: 511, actual: 511, shifts: [
    { name: "side", x: 0.6, y: 0, width: 0, height: 0 }
  ] }];
  const guard = assessSideGuard(jitter);
  assert.equal(guard.verdict, "review");
  assert.equal(guard.affectedStep, 1);
});

test("guard falls back to size-only changed records and feeds assessTrial", () => {
  const legacy = [{ requested: 614, actual: 614, changed: [
    { name: "drawing", width: 104, height: 34 },
    { name: "side", width: -104, height: 0 }
  ] }];
  const guard = assessSideGuard(legacy, { protocol: "drawing" });
  assert.equal(guard.affectedStep, 1);
  const run = {
    sheet: "channel", protocol: "drawing", policy: "flow",
    summary: { readMs: 0.3, frameMs: 16, boxes: 2 }, guard
  };
  const decision = assessTrial(run);
  assert.equal(decision.flag, "review");
  assert.equal(decision.label, "回查侧图");

  const cleanRun = {
    sheet: "channel", protocol: "drawing", policy: "contained",
    summary: { readMs: 0.3, frameMs: 16, boxes: 12 },
    guard: assessSideGuard([{ requested: 510, actual: 510, changed: [{ name: "drawing", width: 1, height: 0 }] }])
  };
  assert.equal(assessTrial(cleanRun).flag, "ready");
  assert.equal(assessTrial(cleanRun).label, "可继续试排");
});

test("trial CSV carries the guard verdict, affected step and per-step side column", () => {
  const steps = flowDrawingSteps();
  const guard = assessSideGuard(steps, { protocol: "drawing", policy: "flow" });
  const record = createTrialRecord({
    id: 7, sheet: "channel", protocol: "drawing", policy: "flow",
    title: "内图框测宽", start: 510, stageWidth: 1106, timestamp: 0,
    summary: { readMs: 1, frameMs: 16, boxes: 35 }, steps, guard
  });
  assert.match(record.csv, /侧图守护结论,回查/);
  assert.match(record.csv, /侧图波及步,第 2 步/);
  assert.match(record.csv, /序,目标 px,实测 px,同步读写 ms,下一帧 ms,标注模式,变动区域,侧图核查/);
  const row2 = record.csv.split("\r\n").find(line => line.startsWith("2,542,"));
  assert.match(row2, /^2,542,542,.*,drawing,波及：/);
  assert.match(row2, /断面侧图向右挪 32 px/);
  const row1 = record.csv.split("\r\n").find(line => line.startsWith("1,510,"));
  assert.ok(row1.endsWith("稳定"), row1);
  assert.equal(record.filename, "trial-channel-7.csv");
});
