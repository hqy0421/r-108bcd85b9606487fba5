import { round } from "../core/numbers.js";

const readLimit = 18;
const runLimit = 12;

function takeExtent(reading) {
  const { geometry, delivery } = reading;
  const frame = geometry.regions.get("frame").visual;
  const annotations = geometry.regions.get("annotations").visual;
  return {
    cause: reading.cause,
    frame: round(frame.width),
    annotation: round(annotations.height),
    entries: delivery.size,
    changes: reading.changes.map(change => change.name),
    at: Date.now()
  };
}

export class TrialHistory {
  constructor() {
    this.readings = [];
    this.runs = [];
    this.readSequence = 0;
  }

  appendReading(reading) {
    const sample = takeExtent(reading);
    const last = this.readings[0];
    if (last?.frame === sample.frame && last?.annotation === sample.annotation && !sample.changes.length) {
      return;
    }
    this.readings.unshift({ ...sample, id: ++this.readSequence });
    this.readings.length = Math.min(this.readings.length, readLimit);
  }

  store(result) {
    this.runs.unshift(result);
    this.runs.length = Math.min(this.runs.length, runLimit);
  }

  clear() {
    this.readings.length = 0;
    this.runs.length = 0;
  }
}
