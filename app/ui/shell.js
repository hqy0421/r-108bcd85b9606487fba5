import { node, setText, text } from "../core/dom.js";
import { clockLabel } from "../core/format.js";
import { findSheet } from "../model/catalog.js";

function navigation() {
  return node("nav", { "aria-label": "实验台区域", class: "desk-nav" }, [
    node("a", { href: "#work", text: "测绘台" }),
    node("a", { href: "#geometry", text: "版面检视" }),
    node("a", { href: "#trial", text: "步进试排" })
  ]);
}

function deskBar() {
  return node("header", { class: "desk-bar" }, [
    node("div", { class: "brand" }, [
      node("span", { class: "brand-mark", "aria-hidden": true }),
      text("span", "Layout Containment Lab")
    ]),
    navigation()
  ]);
}

function activityItem(record) {
  return node("li", {}, [
    text("span", record.title),
    text("span", findSheet(record.sheet).code, "activity-sheet"),
    text("time", clockLabel(record.time))
  ]);
}

export class Shell {
  constructor(root, controls, bench, inspector, trials) {
    this.lastActivity = text("p", "已就绪", "desk-status");
    this.lastActivity.setAttribute("aria-live", "polite");
    this.activity = node("ul", { class: "activity-list" });
    this.proofHost = node("div", { class: "proof-host" });
    this.main = node("main", { class: "desk", id: "work" }, [
      node("section", { class: "intro" }, [
        node("div", {}, [
          text("p", "测绘交付 / 浏览器工位", "eyebrow"),
          text("h1", "版心隔离实验台"),
          text("p", "调节断面版心，查看真实重排影响并核对打印样张。", "intro-note")
        ]),
        this.lastActivity
      ]),
      controls,
      node("div", { class: "workbench" }, [bench, inspector]),
      trials,
      this.proofHost,
      node("section", { class: "panel activities" }, [
        node("header", { class: "panel-header" }, [text("h2", "工作记录")]),
        this.activity
      ])
    ]);
    root.append(deskBar(), this.main);
  }

  showActivity(workspace, status) {
    this.activity.replaceChildren(...workspace.activities.slice(0, 8).map(activityItem));
    if (status) setText(this.lastActivity, status);
  }
}
