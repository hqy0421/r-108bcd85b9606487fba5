import { round } from "../core/numbers.js";

function copyRect(rect) {
  return {
    x: round(rect.x, 2),
    y: round(rect.y, 2),
    width: round(rect.width, 2),
    height: round(rect.height, 2)
  };
}

export function readBox(element, origin) {
  const rect = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  return {
    visual: copyRect(rect),
    local: {
      x: round(rect.left - origin.left, 2),
      y: round(rect.top - origin.top, 2)
    },
    offset: {
      width: element.offsetWidth,
      height: element.offsetHeight
    },
    content: {
      width: element.clientWidth,
      height: element.clientHeight
    },
    scroll: {
      width: element.scrollWidth,
      height: element.scrollHeight,
      x: element.scrollLeft,
      y: element.scrollTop
    },
    writingMode: style.writingMode,
    visible: rect.width > 0 && rect.height > 0
  };
}

export function relativeIntersection(first, second) {
  const x = Math.max(first.x, second.x);
  const y = Math.max(first.y, second.y);
  const right = Math.min(first.x + first.width, second.x + second.width);
  const bottom = Math.min(first.y + first.height, second.y + second.height);
  return {
    x,
    y,
    width: Math.max(0, right - x),
    height: Math.max(0, bottom - y)
  };
}

function scrollPosition(host) {
  const { scrollLeft, scrollTop, scrollWidth, scrollHeight, clientWidth, clientHeight } = host;
  const remainingX = Math.max(0, scrollWidth - clientWidth - scrollLeft);
  const remainingY = Math.max(0, scrollHeight - clientHeight - scrollTop);
  return {
    horizontal: Math.abs(scrollLeft) > .5 || remainingX > .5,
    vertical: Math.abs(scrollTop) > .5 || remainingY > .5,
    start: { x: round(scrollLeft), y: round(scrollTop) },
    remaining: { x: round(remainingX), y: round(remainingY) }
  };
}

export function takeGeometry(frame, host) {
  const origin = frame.getBoundingClientRect();
  const hostRect = host.getBoundingClientRect();
  const regions = new Map([["frame", readBox(frame, origin)]]);
  for (const region of frame.querySelectorAll("[data-region]")) {
    regions.set(region.dataset.region, readBox(region, origin));
  }
  const cue = [...frame.querySelectorAll(".cue")].find(element => element.checkVisibility())?.textContent;
  return {
    regions,
    cue,
    host: copyRect(hostRect),
    scroll: scrollPosition(host),
    viewport: { width: window.innerWidth, height: window.innerHeight }
  };
}

export function dimensionDelta(previous, current, name) {
  const before = previous?.regions.get(name)?.visual;
  const after = current?.regions.get(name)?.visual;
  if (!before || !after) return null;
  return {
    width: round(after.width - before.width, 2),
    height: round(after.height - before.height, 2)
  };
}

export function changedBoxes(previous, current) {
  const moved = [];
  if (!previous) return moved;
  for (const name of current.regions.keys()) {
    const delta = dimensionDelta(previous, current, name);
    if (delta && (delta.width !== 0 || delta.height !== 0)) {
      moved.push({ name, ...delta });
    }
  }
  return moved;
}

// Full per-region box deltas, including placement (x/y) as well as size.
// The side section view can be pushed sideways without any size change, so
// containment checks need this richer record than changedBoxes provides.
export function boxShifts(previous, current) {
  const shifts = [];
  if (!previous || !current) return shifts;
  for (const name of current.regions.keys()) {
    const before = previous.regions.get(name)?.visual;
    const after = current.regions.get(name)?.visual;
    if (!before || !after) continue;
    const shift = {
      name,
      x: round(after.x - before.x, 2),
      y: round(after.y - before.y, 2),
      width: round(after.width - before.width, 2),
      height: round(after.height - before.height, 2)
    };
    if (shift.x !== 0 || shift.y !== 0 || shift.width !== 0 || shift.height !== 0) {
      shifts.push(shift);
    }
  }
  return shifts;
}

export function shiftBeyondTolerance(shift, tolerance) {
  return ["x", "y", "width", "height"].some(axis => Math.abs(shift[axis] ?? 0) > tolerance);
}
