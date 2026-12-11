import { round } from "../core/numbers.js";
import { changedBoxes, takeGeometry } from "./geometry.js";

export class LayoutMonitor {
  constructor(onRead) {
    this.onRead = onRead;
    this.frame = null;
    this.host = null;
    this.pending = 0;
    this.delivered = new Map();
    this.previous = null;
    this.observer = new ResizeObserver(entries => this.onResize(entries));
    this.onWindowResize = () => this.queue("viewport");
    this.onHostScroll = () => this.queue("scroll");
    window.addEventListener("resize", this.onWindowResize);
  }

  attach(frame, host) {
    if (this.frame === frame) return;
    this.observer.disconnect();
    this.host?.removeEventListener("scroll", this.onHostScroll);
    this.delivered.clear();
    this.previous = null;
    this.frame = frame;
    this.host = host;
    host.addEventListener("scroll", this.onHostScroll, { passive: true });
    this.observer.observe(frame, { box: "border-box" });
    for (const region of frame.querySelectorAll("[data-region]")) {
      this.observer.observe(region, { box: "border-box" });
    }
    this.observer.observe(host);
    this.queue("mount");
  }

  onResize(entries) {
    for (const entry of entries) {
      const key = entry.target.dataset.region ?? "workspace";
      const { width, height } = entry.contentRect;
      this.delivered.set(key, { width: round(width, 2), height: round(height, 2) });
    }
    this.queue("resize");
  }

  queue(cause) {
    if (!this.frame) return;
    this.cause = cause;
    if (this.pending) return;
    this.pending = requestAnimationFrame(() => {
      this.pending = 0;
      this.flush();
    });
  }

  flush() {
    const current = takeGeometry(this.frame, this.host);
    const changes = changedBoxes(this.previous, current);
    this.previous = current;
    this.onRead({
      geometry: current,
      changes,
      delivery: new Map(this.delivered),
      cause: this.cause
    });
  }

  disconnect() {
    this.observer.disconnect();
    this.host?.removeEventListener("scroll", this.onHostScroll);
    window.removeEventListener("resize", this.onWindowResize);
    cancelAnimationFrame(this.pending);
    this.pending = 0;
    this.frame = null;
    this.host = null;
  }
}
