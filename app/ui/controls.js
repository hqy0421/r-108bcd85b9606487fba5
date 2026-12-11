import { button, labelled, node, option, setText, text } from "../core/dom.js";
import { sheets } from "../model/catalog.js";
import { rangeFields, regionLabels, selectFields } from "../model/settings.js";
import { protocols } from "../trials/protocol.js";

function selectField(key, field) {
  const input = node("select", { "data-field": key },
    field.options.map(([value, label]) => option(value, label)));
  return { element: labelled(field.label, input), input };
}

function rangeField(key, field) {
  const output = node("output", { "data-readout": key, for: `field-${key}` });
  const input = node("input", {
    type: "range",
    id: `field-${key}`,
    min: field.min,
    max: field.max,
    step: field.step,
    "data-field": key
  });
  const label = node("div", { class: "range-header" }, [text("span", field.label, "field-label"), output]);
  return { element: node("label", { class: "range-field" }, [label, input]), input, output };
}

function toggle(label, action, title) {
  const element = button(label, action, "button button-toggle");
  element.setAttribute("aria-pressed", "false");
  if (title) element.title = title;
  return element;
}

function buttonGroup(items, name) {
  return node("div", { class: "button-row", role: "group", "aria-label": name }, items);
}

export class Controls {
  constructor() {
    this.sheet = selectField("sheet", { label: "断面底稿", options: sheets.map(sheet => [sheet.id, sheet.name]) });
    this.region = selectField("region", { label: "检视对象", options: Object.entries(regionLabels) });
    this.protocol = selectField("protocol", {
      label: "步进脚本", options: protocols.map(protocol => [protocol.id, protocol.label])
    });
    this.selects = Object.fromEntries(Object.entries(selectFields).map(([key, field]) =>
      [key, selectField(key, field)]));
    this.ranges = Object.fromEntries(Object.entries(rangeFields).map(([key, field]) =>
      [key, rangeField(key, field)]));

    this.toggleButtons = {
      dock: toggle("标注移到侧图", "dock"),
      folded: toggle("收拢标注带", "folded"),
      flipped: toggle("换到右侧", "flipped", "将内图框移向邻侧"),
      parallel: toggle("并排校核", "parallel")
    };

    this.run = button("运行步进", "run", "button button-primary");
    this.replay = button("复走宽度", "replay");
    this.cancel = button("中止", "cancel");
    this.cancel.hidden = true;
    const openProof = button("查看样张", "proof");
    const sign = button("暂存签样", "sign");
    const reset = button("恢复版面", "reset", "button button-plain");
    this.element = node("section", { class: "panel controls", "aria-label": "版面与试排控制" }, [
      node("div", { class: "select-row" }, [
        this.sheet.element, this.region.element, ...Object.values(this.selects).map(item => item.element)
      ]),
      node("div", { class: "range-row" }, Object.values(this.ranges).map(item => item.element)),
      node("div", { class: "controls-footer" }, [
        buttonGroup(Object.values(this.toggleButtons), "版面调整"),
        buttonGroup([openProof, sign, reset], "样张")
      ])
    ]);
    this.trialFields = node("div", { class: "trial-fields" }, [
      this.protocol.element,
      buttonGroup([this.run, this.replay, this.cancel], "步进试排")
    ]);
  }

  update({ settings, selection }, running) {
    this.sheet.input.value = settings.sheet;
    this.region.input.value = selection;
    for (const [key, field] of Object.entries(this.selects)) field.input.value = settings[key];
    for (const [key, field] of Object.entries(this.ranges)) {
      field.input.value = settings[key];
      setText(field.output, `${settings[key]} ${rangeFields[key].unit}`);
    }
    for (const [key, element] of Object.entries(this.toggleButtons)) {
      element.setAttribute("aria-pressed", String(settings[key]));
    }
    const elements = [this.sheet, this.region, ...Object.values(this.selects), ...Object.values(this.ranges)];
    for (const { input } of elements) input.disabled = running;
    for (const toggleButton of Object.values(this.toggleButtons)) toggleButton.disabled = running;
    this.element.querySelector('[data-action="reset"]').disabled = running;
    this.element.querySelector('[data-action="sign"]').disabled = running;
    this.element.querySelector('[data-action="proof"]').disabled = running;
    this.protocol.input.disabled = running;
    this.run.disabled = running;
    this.replay.disabled = running;
    this.cancel.hidden = !running;
  }
}
