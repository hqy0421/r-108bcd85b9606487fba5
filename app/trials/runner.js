import { nextFrame } from "../core/dom.js";
import { round } from "../core/numbers.js";
import { boxShifts, changedBoxes, takeGeometry } from "../measure/geometry.js";
import { assessSideGuard } from "./containment.js";
import { prepareSteps, summarizeSteps } from "./protocol.js";

export class TrialRunner {
  constructor(workspace, bench, render, onStep) {
    this.workspace = workspace;
    this.bench = bench;
    this.render = render;
    this.onStep = onStep;
    this.active = null;
    this.sequence = 0;
  }

  get running() {
    return this.active !== null;
  }

  cancel() {
    if (this.active) this.active.cancelled = true;
  }

  async run(protocol) {
    if (this.active) return null;
    const context = this.captureContext(protocol);
    const steps = [];
    const control = { cancelled: false };
    this.active = control;
    let previous = null;
    try {
      for (const requested of prepareSteps(protocol, this.workspace.settings)) {
        if (control.cancelled) break;
        const { step, current } = await this.takeStep(protocol, requested, previous);
        previous = current;
        steps.push(step);
        this.onStep(step, steps.length);
      }
    } finally {
      this.workspace.set(protocol.range, context.start);
      this.render();
      this.active = null;
    }
    if (control.cancelled || !steps.length) return null;
    return {
      ...context,
      id: ++this.sequence,
      steps,
      summary: summarizeSteps(steps),
      guard: assessSideGuard(steps, { protocol: protocol.id, policy: context.policy })
    };
  }

  captureContext(protocol) {
    const settings = { ...this.workspace.settings };
    return {
      protocol: protocol.id,
      title: protocol.label,
      range: protocol.range,
      sheet: settings.sheet,
      policy: settings.policy,
      start: settings[protocol.range],
      stageWidth: this.bench.stageHost.clientWidth,
      settings,
      timestamp: Date.now()
    };
  }

  async takeStep(protocol, requested, previous) {
    const frameStart = await nextFrame();
    const start = performance.now();
    this.workspace.set(protocol.range, requested);
    const frame = this.render();
    const current = takeGeometry(frame, this.bench.stageHost);
    const readMs = performance.now() - start;
    const frameEnd = await nextFrame();
    const changed = changedBoxes(previous, current);
    const shifts = boxShifts(previous, current);
    const actual = current.regions.get(protocol.range === "annotation" ? "annotations" :
      protocol.range === "drawing" ? "drawing" : "frame").visual;
    return {
      current,
      step: {
        requested,
        actual: protocol.range === "annotation" ? actual.height : actual.width,
        readMs: round(readMs, 2),
        frameMs: round(frameEnd - frameStart, 2),
        changed,
        shifts,
        cue: current.cue
      }
    };
  }
}
