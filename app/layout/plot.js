import { svgNode } from "../core/dom.js";
import { round } from "../core/numbers.js";

const dimensions = {
  wide: { width: 720, height: 200, left: 54, top: 18, right: 20, bottom: 38, divisions: 7 },
  narrow: { width: 260, height: 130, left: 26, top: 16, right: 18, bottom: 20, divisions: 4 }
};

function coordinates(layout) {
  const right = layout.width - layout.right;
  const bottom = layout.height - layout.bottom;
  return {
    ...layout,
    right,
    bottom,
    plotWidth: right - layout.left,
    plotHeight: bottom - layout.top
  };
}

function plotPoint([x, y], layout) {
  return [
    round(layout.left + x * layout.plotWidth, 2),
    round(layout.bottom - y * layout.plotHeight, 2)
  ];
}

function positionText(value, x, y, anchor = "start") {
  const element = svgNode("text", { x, y, "text-anchor": anchor, class: "plot-label" });
  element.textContent = value;
  return element;
}

function grid(sheet, layout, small) {
  const lines = [];
  for (let index = 0; index <= layout.divisions; index += 1) {
    const fraction = index / layout.divisions;
    const x = layout.left + layout.plotWidth * fraction;
    lines.push(svgNode("line", { x1: x, y1: layout.top, x2: x, y2: layout.bottom }));
    if (!small || index === 0 || index === layout.divisions) {
      lines.push(positionText(round(sheet.span * fraction, 0), x, layout.bottom + 17, "middle"));
    }
  }
  for (let index = 0; index <= 4; index += 1) {
    const fraction = index / 4;
    const y = layout.top + layout.plotHeight * fraction;
    lines.push(svgNode("line", { x1: layout.left, y1: y, x2: layout.right, y2: y }));
    if (!small) {
      const elevation = sheet.elevation[1] - (sheet.elevation[1] - sheet.elevation[0]) * fraction;
      lines.push(positionText(round(elevation, 0), layout.left - 10, y + 3, "end"));
    }
  }
  return svgNode("g", { class: "plot-grid" }, lines);
}

function plotProfile(points, layout) {
  const vertices = points.map(point => plotPoint(point, layout).join(",")).join(" ");
  const floor = `${layout.right},${layout.bottom} ${layout.left},${layout.bottom}`;
  return [
    svgNode("polygon", { points: `${vertices} ${floor}`, class: "plot-fill" }),
    svgNode("polyline", { points: vertices, class: "plot-line" })
  ];
}

function plotStations(sheet, layout, points) {
  return sheet.stations.map((station, index) => {
    const point = points[Math.min(index + 1, points.length - 1)];
    const [cx, cy] = plotPoint(point, layout);
    const mark = svgNode("circle", { cx, cy, r: 3.5, class: "plot-station" });
    const title = svgNode("title");
    title.textContent = `${station.station} ${station.title}`;
    mark.append(title);
    return mark;
  });
}

export function createPlot(sheet, { small = false, label } = {}) {
  const layout = coordinates(small ? dimensions.narrow : dimensions.wide);
  const points = small ? sheet.section : sheet.profile;
  return svgNode("svg", {
    class: small ? "plot plot-side" : "plot plot-main",
    viewBox: `0 0 ${layout.width} ${layout.height}`,
    role: "img",
    "aria-label": label ?? `${sheet.name}示意`
  }, [
    grid(sheet, layout, small),
    ...plotProfile(points, layout),
    ...plotStations(sheet, layout, points)
  ]);
}
