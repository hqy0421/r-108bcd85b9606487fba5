import { node, text } from "../core/dom.js";
import { millimetres } from "../core/format.js";
import { createPlot } from "../layout/plot.js";
import { findSheet } from "../model/catalog.js";
import { calibrationMark } from "./calibration.js";
import { fitPaper, paperFor, proofGroups } from "./paper.js";

function facts(rows) {
  return node("dl", { class: "print-facts" }, rows.flatMap(([label, value]) => [
    text("dt", label),
    text("dd", value)
  ]));
}

function proofHeader(sheet, settings, metadata) {
  return node("header", { class: "paper-header" }, [
    node("div", {}, [
      text("div", "测绘校核样张", "proof-kicker"),
      text("h2", sheet.name),
      text("p", sheet.area)
    ]),
    facts([
      ["图号", sheet.code],
      ["纸型", metadata.id],
      ["工作外框", `${settings.width} px`],
      ["视图比例", `${settings.zoom}%`]
    ])
  ]);
}

function noteRow(note) {
  return node("tr", {}, [
    text("th", note.code),
    text("td", note.name),
    text("td", note.brief)
  ]);
}

function sheetRegion(group, sheet) {
  const items = [
    node("header", { class: "paper-region-heading" }, [
      text("span", group.code),
      text("h3", group.name)
    ]),
    createPlot(sheet, { small: group.id === "side", label: group.name })
  ];
  if (group.notes.length) {
    items.push(node("table", { class: "print-notes", "aria-label": `${group.name}注记` }, [
      node("thead", {}, [
        node("tr", {}, ["站号", "注记", "摘要"].map(value => node("th", { scope: "col", text: value })))
      ]),
      node("tbody", {}, group.notes.map(noteRow))
    ]));
  }
  return node("section", { class: "paper-region", "data-proof-group": group.id }, items);
}

function register(mark) {
  return node("div", { class: `register register-${mark}`, "aria-hidden": true });
}

export function composeProof(settings, signature = null) {
  const sheet = findSheet(settings.sheet);
  const paper = paperFor(settings.paper);
  const chosen = fitPaper(paper, settings);
  const tag = signature ? `签样编号 ${signature.code}` : "工作样张";
  const element = node("article", {
    class: "paper-document",
    "data-paper": chosen.id,
    "data-signature": signature?.code ?? ""
  }, [
    register("top"),
    proofHeader(sheet, settings, chosen),
    ...proofGroups(sheet, settings).map(group => sheetRegion(group, sheet)),
    calibrationMark(),
    node("footer", { class: "paper-footer" }, [
      text("span", tag),
      text("span", `${millimetres(chosen.width)} × ${millimetres(chosen.height)} 可用区域`)
    ]),
    register("bottom")
  ]);
  return { element, paper, chosen, tag };
}
