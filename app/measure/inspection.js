import { relativeIntersection } from "./geometry.js";

export function rulerReading(geometry) {
  if (!geometry) return null;
  const frame = geometry.regions.get("frame");
  const marks = 5;
  return {
    width: frame.visual.width,
    divisions: Array.from({ length: marks + 1 }, (_, index) => frame.visual.width * index / marks)
  };
}

export function cropReading(box) {
  if (!box?.visible) return { horizontal: 0, vertical: 0 };
  return {
    horizontal: Math.max(box.scroll.width - box.content.width, 0),
    vertical: Math.max(box.scroll.height - box.content.height, 0)
  };
}

export function inspectGeometry(geometry) {
  if (!geometry) return [];
  const { regions, host } = geometry;
  const issues = [];
  const frame = regions.get("frame");
  const annotation = regions.get("annotations");
  const drawing = regions.get("drawing");
  if (frame.visual.width > host.width) {
    issues.push({ kind: "warn", title: "外框超出检视区", region: "frame",
      detail: "水平滚动可继续查看外框。" });
  }

  const overlap = relativeIntersection(frame.visual, drawing.visual);
  if (overlap.width < drawing.visual.width || overlap.height < drawing.visual.height) {
    issues.push({ kind: "alert", title: "内图框跨出外框", region: "drawing",
      detail: "检查轮廓是否全部留在工作区域内。" });
  }

  const crop = cropReading(annotation);
  if (crop.vertical > 0 || crop.horizontal > 0) {
    issues.push({ kind: "warn", title: "标注带存在溢出", region: "annotations",
      detail: "缩放检视或调节标注带试算空间。" });
  }

  if (!issues.length) {
    issues.push({
      kind: "ok",
      title: "外框内无跨界",
      region: "frame",
      detail: "按当前外框与内图框的实际区域判定。"
    });
  }
  return issues;
}
