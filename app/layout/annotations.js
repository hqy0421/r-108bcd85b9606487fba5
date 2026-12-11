import { button, node, setText, text } from "../core/dom.js";

function stationButton(station) {
  const item = button("", "station", "station-button");
  item.dataset.station = station.id;
  item.append(
    text("span", station.station, "station-reference"),
    text("span", station.title, "station-title")
  );
  return item;
}

function tightCue() {
  return node("span", { class: "cue cue-tight", text: "紧凑" });
}

function wideCue() {
  return node("span", { class: "cue cue-wide", text: "整行" });
}

export function createAnnotations(sheet) {
  const index = node("div", { class: "station-list", "aria-label": "注记索引" },
    sheet.stations.map(stationButton));
  const heading = text("h4", "标注带", "annotation-title");
  const band = node("section", { class: "annotation-band", "data-region": "annotations" }, [
    node("div", { class: "annotation-heading" }, [heading, wideCue(), tightCue()]),
    node("div", { class: "annotation-body" }, [
      index,
      text("p", "选一条站号查看注记正文。", "annotation-tip")
    ])
  ]);
  return { band, index };
}

export function createNoteDetail() {
  const title = text("h4", "注记正文");
  const summary = text("p", "未选注记", "note-summary");
  const detail = text("p", "", "note-detail-body");
  const element = node("section", {
    class: "note-detail",
    "data-region": "notes",
    tabindex: "0",
    "aria-label": "注记正文"
  }, [title, summary, detail]);
  return { element, title, summary, detail };
}

export function showStation(map, station) {
  for (const item of map.annotations.index.querySelectorAll("button")) {
    item.setAttribute("aria-pressed", String(item.dataset.station === station?.id));
  }
  setText(map.note.title, station ? `${station.station} ${station.title}` : "注记正文");
  setText(map.note.summary, station?.summary ?? "未选注记");
  setText(map.note.detail, station?.detail ?? "");
}
