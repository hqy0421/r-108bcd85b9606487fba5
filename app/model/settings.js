import { normalise } from "../core/numbers.js";
import { findSheet } from "./catalog.js";

export const rangeFields = {
  width: { label: "外框宽", min: 440, max: 1120, step: 1, initial: 940, unit: "px" },
  drawing: { label: "内图框宽", min: 160, max: 740, step: 1, initial: 510, unit: "px" },
  annotation: { label: "标注带高", min: 84, max: 220, step: 1, initial: 160, unit: "px" },
  zoom: { label: "视图缩放", min: 75, max: 140, step: 5, initial: 100, unit: "%" }
};

export const selectFields = {
  policy: {
    label: "版心策略",
    initial: "flow",
    options: [["flow", "流式"], ["contained", "隔离"]]
  },
  direction: {
    label: "标注排字",
    initial: "horizontal",
    options: [["horizontal", "横排"], ["vertical", "竖排"]]
  },
  paper: {
    label: "纸型",
    initial: "a4",
    options: [["a4", "A4"], ["a5", "A5"], ["letter", "Letter"]]
  },
  border: {
    label: "图框边条",
    initial: "slim",
    options: [["slim", "窄边条"], ["wide", "宽边条"]]
  }
};

export const toggles = ["dock", "folded", "flipped", "parallel"];

export const regionLabels = {
  frame: "外框",
  primary: "主版心",
  drawing: "内图框",
  annotations: "标注带",
  notes: "注记索引",
  side: "断面侧图",
  legend: "侧图图例"
};

export function defaultSettings() {
  const settings = {
    sheet: "channel",
    dock: false,
    folded: false,
    flipped: false,
    parallel: false
  };
  for (const [key, field] of Object.entries({ ...rangeFields, ...selectFields })) {
    settings[key] = field.initial;
  }
  return settings;
}

export function changeSetting(settings, key, value) {
  if (Object.hasOwn(rangeFields, key)) {
    return { ...settings, [key]: normalise(value, rangeFields[key], settings[key]) };
  }
  if (Object.hasOwn(selectFields, key)) {
    const supported = selectFields[key].options.some(([candidate]) => candidate === value);
    return supported ? { ...settings, [key]: value } : settings;
  }
  if (toggles.includes(key)) return { ...settings, [key]: Boolean(value) };
  if (key === "sheet") return { ...settings, sheet: findSheet(value).id };
  return settings;
}

export function printableSettings(settings) {
  const { sheet, width, drawing, annotation, zoom, direction, border, dock, paper, flipped } = settings;
  return { sheet, width, drawing, annotation, zoom, direction, border, dock, paper, flipped };
}

