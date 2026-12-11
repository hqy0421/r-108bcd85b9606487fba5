import assert from "node:assert/strict";
import { test } from "node:test";
import { findSheet } from "../app/model/catalog.js";
import { defaultSettings } from "../app/model/settings.js";
import { Workspace } from "../app/model/workspace.js";
import { changedBoxes, relativeIntersection } from "../app/measure/geometry.js";
import { fitPaper, paperFor, proofGroups } from "../app/proof/paper.js";
import { assessTrial, compareTrials } from "../app/trials/comparison.js";
import { prepareSteps, findProtocol, summarizeSteps } from "../app/trials/protocol.js";
import { createTrialRecord, impactByRegion } from "../app/trials/records.js";

test("workspace applies field bounds and keeps paper through a reset", () => {
  const workspace = new Workspace();
  workspace.set("drawing", "900");
  workspace.set("paper", "letter");
  workspace.changeSheet("terrace");
  assert.equal(workspace.settings.drawing, 740);
  workspace.reset();
  assert.equal(workspace.settings.sheet, "terrace");
  assert.equal(workspace.settings.paper, "letter");
  assert.equal(workspace.settings.drawing, 510);
});

test("a signed snapshot retains its issued title and settings", () => {
  const workspace = new Workspace();
  workspace.set("width", 725);
  const signature = workspace.sign(1000);
  workspace.set("width", 650);
  assert.equal(signature.settings.width, 725);
  assert.equal(signature.issued, 1000);
  assert.match(signature.code, /^S-\d+$/);
});

test("bounded drawing script preserves request order and repeated widths", () => {
  const widths = prepareSteps(findProtocol("drawing"), { drawing: 725 });
  assert.deepEqual(widths, [725, 740, 740, 693, 740, 725]);
});

test("sample aggregation keeps independently measured cost fields", () => {
  const steps = [
    { actual: 200, readMs: .4, frameMs: 16.2, changed: [] },
    { actual: 220, readMs: .1, frameMs: 33, changed: [{ name: "drawing", width: 20, height: 0 }] }
  ];
  assert.deepEqual(summarizeSteps(steps), {
    count: 2, readMs: .25, readPeak: .4, frameMs: 24.6, boxes: 1,
    extent: { min: 200, max: 220 }, elapsed: 49.2
  });
  assert.deepEqual(impactByRegion({ steps }), [{ name: "drawing", steps: 1, widthMax: 20, heightMax: 0 }]);
});

test("trial views keep runs belonging to the current sheet and requested protocol", () => {
  const base = { sheet: "channel", protocol: "width", summary: { readMs: .3, frameMs: 16, boxes: 12 } };
  const primary = { ...base, policy: "flow" };
  const isolated = { ...base, policy: "contained", summary: { ...base.summary, boxes: 10 } };
  const other = { ...isolated, sheet: "terrace" };
  assert.deepEqual(compareTrials([other, isolated, primary], "channel", "width").delta,
    { readMs: 0, frameMs: 0, boxes: -2 });
  assert.equal(assessTrial(isolated).flag, "ready");
});

test("paper dimensions are independent of requested workspace width", () => {
  const settings = { ...defaultSettings(), width: 500 };
  const result = fitPaper(paperFor("a5"), settings);
  assert.equal(result.width, 128);
  assert.equal(result.height, 190);
  assert.equal(result.ratio, 96.8);
  assert.equal(proofGroups(findSheet("channel"), settings)[0].notes.length, 6);
});

test("physical intersection is non-negative and box size changes keep their identity", () => {
  const first = { x: 0, y: 0, width: 100, height: 100 };
  const second = { x: 80, y: 20, width: 40, height: 85 };
  assert.deepEqual(relativeIntersection(first, second), { x: 80, y: 20, width: 20, height: 80 });
  const sample = visual => ({ regions: new Map([["drawing", { visual }]]) });
  assert.deepEqual(changedBoxes(sample(first), sample(second)), [{ name: "drawing", width: -60, height: -15 }]);
});

test("trial record retains raw requests and values with an escaped label", () => {
  const record = createTrialRecord({
    id: 4, sheet: "channel", policy: "flow", title: '测宽,"回折"', start: 780, stageWidth: 820, timestamp: 0,
    summary: { readMs: .1, boxes: 2 },
    steps: [{ requested: 780, actual: 779.5, readMs: .1, frameMs: 16.8, cue: "紧凑", changed: [] }]
  });
  assert.equal(record.filename, "trial-channel-4.csv");
  assert.match(record.csv, /"测宽,""回折"""/);
  assert.match(record.csv, /780,779\.5,0\.1,16\.8,紧凑/);
});
