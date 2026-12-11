import { round } from "./numbers.js";

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false
});

export function clockLabel(epoch) {
  return dateFormatter.format(epoch);
}

export function pixels(value) {
  return value == null ? "—" : `${round(value)} px`;
}

export function millimetres(value) {
  return value == null ? "—" : `${round(value)} mm`;
}

export function milliseconds(value) {
  return value == null ? "—" : `${round(value, 2)} ms`;
}

export function dimension(width, height) {
  return `${round(width)} × ${round(height)} px`;
}

export function signed(value) {
  if (value > 0) return `+${round(value)}`;
  return String(round(value));
}

