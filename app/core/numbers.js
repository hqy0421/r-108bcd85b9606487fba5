export function clamp(value, bounds) {
  return Math.min(bounds.max, Math.max(bounds.min, value));
}

export function round(value, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function extent(values) {
  if (!values.length) return null;
  return { min: Math.min(...values), max: Math.max(...values) };
}

export function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}

export function normalise(value, bounds, fallback) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? clamp(Math.round(numeric), bounds) : fallback;
}

