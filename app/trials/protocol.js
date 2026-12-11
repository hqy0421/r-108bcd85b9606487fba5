import { clamp, extent, median, round, sum } from "../core/numbers.js";
import { rangeFields } from "../model/settings.js";

export const protocols = [
  {
    id: "width",
    label: "外框测宽",
    range: "width",
    offsets: [0, -64, -128, -48, 0, 48, 0]
  },
  {
    id: "drawing",
    label: "内图框测宽",
    range: "drawing",
    offsets: [0, 32, 64, -32, 96, 0]
  },
  {
    id: "annotation",
    label: "标注带测高",
    range: "annotation",
    offsets: [0, -36, -72, -24, 0]
  }
];

export function findProtocol(id) {
  return protocols.find(protocol => protocol.id === id) ?? protocols[0];
}

export function prepareSteps(protocol, settings) {
  const initial = settings[protocol.range];
  return protocol.offsets.map(offset => clamp(initial + offset, rangeFields[protocol.range]));
}

export function summarizeSteps(steps) {
  const measured = steps.map(step => step.readMs);
  const range = extent(steps.map(step => step.actual));
  return {
    count: steps.length,
    readMs: median(measured),
    readPeak: Math.max(0, ...measured),
    frameMs: median(steps.map(step => step.frameMs)),
    boxes: sum(steps.map(step => step.changed.length)),
    extent: range,
    elapsed: round(sum(steps.map(step => step.frameMs)), 2)
  };
}

export function replayProtocol() {
  return {
    id: "replay",
    label: "宽度复走",
    range: "width",
    offsets: [-80, -40, 0, 40, 0]
  };
}
