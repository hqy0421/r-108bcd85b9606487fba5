import { node, setText, text } from "../core/dom.js";
import { findStation } from "../model/catalog.js";
import { regionLabels } from "../model/settings.js";
import { createAnnotations, createNoteDetail, showStation } from "./annotations.js";
import { createPlot } from "./plot.js";

function heading(kicker, title, detail) {
  return node("header", { class: "plate-heading" }, [
    text("div", kicker, "plate-kicker"),
    text("h3", title, "plate-title"),
    text("div", detail, "plate-detail")
  ]);
}

function legend(sheet) {
  return node("section", { class: "side-legend", "data-region": "legend" }, [
    text("h4", "侧图图例", "annotation-title"),
    text("p", sheet.groups[1].size, "legend-caption"),
    node("div", { class: "legend-key" }, [
      node("span", { class: "legend-line", "aria-hidden": true }),
      text("span", "控制线")
    ]),
    node("div", { class: "legend-key" }, [
      node("span", { class: "legend-patch", "aria-hidden": true }),
      text("span", "采集区")
    ])
  ]);
}

function createPrimary(sheet, annotations, note) {
  const chart = node("div", { class: "drawing-chart" }, [createPlot(sheet)]);
  const drawing = node("section", { class: "drawing-frame", "data-region": "drawing" }, [
    heading("断面 01", sheet.groups[0].name, sheet.groups[0].size),
    chart
  ]);
  const holder = node("div", { class: "annotation-slot primary-slot" }, [annotations.band, note.element]);
  const primary = node("div", { class: "primary-plate", "data-region": "primary" }, [drawing, holder]);
  return { primary, drawing, chart, holder };
}

function createSide(sheet) {
  const chart = node("div", { class: "side-chart" }, [
    createPlot(sheet, { small: true, label: sheet.groups[1].name })
  ]);
  const holder = node("div", { class: "annotation-slot side-slot" });
  const sideLegend = legend(sheet);
  const side = node("aside", { class: "side-plate", "data-region": "side" }, [
    heading("断面 02", sheet.groups[1].name, sheet.groups[1].size),
    chart,
    holder,
    sideLegend
  ]);
  return { side, chart, holder, sideLegend };
}

export function createPlate(sheet, instance) {
  const annotations = createAnnotations(sheet);
  const note = createNoteDetail();
  const main = createPrimary(sheet, annotations, note);
  const companion = createSide(sheet);
  const caption = text("span", "", "plate-caption");
  const columns = node("div", { class: "plate-columns" }, [main.primary, companion.side]);
  const frame = node("article", { class: "survey-frame", "data-region": "frame", "data-instance": instance }, [
    node("header", { class: "frame-banner" }, [
      node("div", { class: "frame-name" }, [
        text("span", sheet.code, "sheet-code"),
        text("h2", sheet.name, "frame-title")
      ]),
      caption
    ]),
    columns
  ]);
  return { frame, main, companion, annotations, note, caption, columns };
}

export function updatePlate(plate, sheet, settings, selected, noteId) {
  const { frame, annotations, companion, main, note } = plate;
  frame.dataset.policy = settings.policy;
  frame.dataset.direction = settings.direction;
  frame.dataset.folded = String(settings.folded);
  frame.dataset.flipped = String(settings.flipped);
  frame.dataset.border = settings.border;
  frame.dataset.dock = settings.dock ? "side" : "primary";
  frame.style.setProperty("--drawing-width", `${settings.drawing}px`);
  frame.style.setProperty("--band-height", `${settings.annotation}px`);
  frame.querySelector("[data-selected]")?.removeAttribute("data-selected");
  const target = frame.querySelector(`[data-region="${selected}"]`);
  if (target) target.dataset.selected = regionLabels[selected];
  const parent = settings.dock ? companion.holder : main.holder;
  if (annotations.band.parentElement !== parent) parent.append(annotations.band, note.element);
  setText(plate.caption, `${sheet.area} · ${settings.policy === "flow" ? "流式" : "隔离"}`);
  showStation(plate, findStation(sheet, noteId));
}
