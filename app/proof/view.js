import { button, node, setText, text } from "../core/dom.js";
import { millimetres } from "../core/format.js";
import { findSheet } from "../model/catalog.js";
import { proofChecklist } from "./calibration.js";
import { composeProof } from "./document.js";

export class ProofView {
  constructor() {
    this.summary = text("p", "", "proof-summary");
    this.signature = text("p", "", "proof-status");
    this.preview = node("div", { class: "proof-render" });
    this.preflight = node("div");
    this.previewLabel = text("h2", "样张检视");
    this.element = node("section", { class: "proof-panel panel", id: "proof-panel", hidden: true }, [
      node("header", { class: "panel-header proof-header" }, [
        node("div", {}, [this.previewLabel, this.summary, this.signature]),
        node("div", { class: "proof-actions" }, [
          button("打印样张", "print"),
          button("关闭检视", "close-proof", "button button-plain")
        ])
      ]),
      this.preview,
      this.preflight
    ]);
  }

  update(settings, signature) {
    const proof = composeProof(settings, signature);
    const { paper, chosen } = proof;
    this.preview.replaceChildren(proof.element);
    this.preflight.replaceChildren(proofChecklist(findSheet(settings.sheet), paper, settings));
    setText(this.summary, `${paper.label} · ${millimetres(paper.width)} × ${millimetres(paper.height)} · 预计适配 ${chosen.ratio}%`);
    setText(this.signature, signature ? `已暂存 ${signature.code}` : "未暂存签样");
  }

  open(settings, signature) {
    this.element.hidden = false;
    this.update(settings, signature);
  }

  close() {
    this.element.hidden = true;
  }
}
