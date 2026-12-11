import { node, svgNode, text } from "../core/dom.js";
import { millimetres } from "../core/format.js";

function divisionSvg(total) {
  const line = svgNode("line", { x1: 0, y1: 5, x2: total, y2: 5 });
  const ticks = [0, total / 4, total / 2, 3 * total / 4, total].map((offset, index) => {
    const height = index % 2 === 0 ? 4 : 2;
    return svgNode("line", { x1: offset, y1: 5, x2: offset, y2: 5 - height });
  });
  return svgNode("svg", {
    viewBox: `0 0 ${total} 6`,
    width: `${total}mm`,
    height: "6mm",
    "aria-hidden": "true",
    class: "physical-rule"
  }, [line, ...ticks]);
}

export function calibrationMark() {
  const reference = 50;
  return node("section", { class: "paper-calibration", "aria-label": "套印标尺" }, [
    node("div", { class: "physical-rule-body", "data-reference-mm": reference }, [
      divisionSvg(reference),
      node("div", { class: "calibration-units" }, [
        text("span", "0"),
        text("span", millimetres(reference))
      ])
    ]),
    node("div", { class: "calibration-help" }, [
      text("strong", "核尺"),
      text("span", "打印后量取标尺两端，核对是否按实物尺寸出图。")
    ])
  ]);
}

export function proofChecklist(sheet, paper, settings) {
  const routing = settings.dock ? sheet.groups[1].name : sheet.groups[0].name;
  const items = [
    [`底图 ${sheet.code}`, sheet.name],
    ["样张标注区", routing],
    ["纸面校核", `${paper.label} · 查对页边和标尺`]
  ];
  return node("details", { class: "proof-checklist" }, [
    text("summary", "印前检查"),
    node("dl", {}, items.flatMap(([key, value]) => [
      text("dt", key),
      text("dd", value)
    ]))
  ]);
}
