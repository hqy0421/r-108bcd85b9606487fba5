import { round } from "../core/numbers.js";
import { relativeIntersection } from "./geometry.js";

const family = {
  frame: ["primary", "side"],
  primary: ["drawing"],
  side: ["legend"]
};

const statusLabels = {
  hidden: "区块已收起",
  outside: "投影在检视区外",
  partial: "投影部分落在检视区",
  visible: "投影位于检视区内"
};

function visibility(rect, area) {
  if (rect.width === 0 || rect.height === 0) return "hidden";
  if (area.width === 0 || area.height === 0) return "outside";
  if (area.width + .05 < rect.width || area.height + .05 < rect.height) return "partial";
  return "visible";
}

export function reportCoverage(geometry, name) {
  const box = geometry.regions.get(name);
  if (!box) return null;

  const intersection = relativeIntersection(box.visual, geometry.host);
  const status = visibility(box.visual, intersection);
  const visibleSquare = intersection.width * intersection.height;
  const totalSquare = box.visual.width * box.visual.height;
  const percentage = totalSquare ? round(100 * visibleSquare / totalSquare) : null;

  return {
    status,
    label: statusLabels[status],
    percentage,
    logical: {
      inline: box.writingMode.startsWith("vertical") ? box.content.height : box.content.width,
      block: box.writingMode.startsWith("vertical") ? box.content.width : box.content.height
    },
    inFrame: box.local,
    viewport: geometry.viewport,
    descendants: (family[name] ?? []).map(region => {
      const descendant = geometry.regions.get(region)?.visual;
      const within = descendant && relativeIntersection(descendant, box.visual);
      return {
        region,
        width: within ? round(within.width) : 0,
        height: within ? round(within.height) : 0
      };
    })
  };
}

