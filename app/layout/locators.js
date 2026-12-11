import { node, text } from "../core/dom.js";
import { findSheet } from "../model/catalog.js";

function markerLabel(station) {
  return `${station.station} · ${station.title}`;
}

export function createStationLocator() {
  const chosen = node("select", { "data-field": "station-jump" });
  const display = text("p", "在图内选择标注或从站号跳转。", "locator-note");
  const select = node("label", { class: "locator-field" }, [
    text("span", "定位站号"),
    chosen
  ]);
  const title = text("span", "", "locator-sheet");
  const element = node("div", { class: "bench-locator" }, [select, title, display]);
  return { element, chosen, title, display, lastSheet: null };
}

export function updateLocator(locator, workspace) {
  const sheet = findSheet(workspace.settings.sheet);
  if (locator.lastSheet !== sheet.id) {
    const choices = [
      node("option", { value: "", text: "未选站号" }),
      ...sheet.stations.map(station => node("option", {
        value: station.id,
        text: markerLabel(station)
      }))
    ];
    locator.chosen.replaceChildren(...choices);
    locator.title.textContent = `${sheet.code} · 横距 0–${sheet.span} m`;
    locator.lastSheet = sheet.id;
  }

  const record = sheet.stations.find(station => station.id === workspace.selectedNote);
  locator.chosen.value = record?.id ?? "";
  locator.display.textContent = record
    ? `${record.station} · ${record.summary}`
    : "在图内选择标注或从站号跳转。";
}
