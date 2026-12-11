import { changeSetting, defaultSettings, printableSettings, regionLabels } from "./settings.js";

const auditLimit = 20;

export class Workspace {
  constructor() {
    this.settings = defaultSettings();
    this.selection = "drawing";
    this.selectedNote = null;
    this.activities = [];
    this.lastSignature = null;
    this.activitySequence = 0;
    this.record("open", "打开实验台");
  }

  set(key, value) {
    const updated = changeSetting(this.settings, key, value);
    if (updated[key] === this.settings[key]) return false;
    this.settings = updated;
    return true;
  }

  select(region) {
    if (!Object.hasOwn(regionLabels, region) || this.selection === region) return false;
    this.selection = region;
    return true;
  }

  pickNote(id) {
    this.selectedNote = id;
  }

  changeSheet(id) {
    if (!this.set("sheet", id)) return false;
    this.selectedNote = null;
    this.selection = "drawing";
    this.record("sheet", "切换断面");
    return true;
  }

  reset() {
    const { sheet, paper } = this.settings;
    this.settings = { ...defaultSettings(), sheet, paper };
    this.selectedNote = null;
    this.selection = "drawing";
    this.record("reset", "恢复版面");
  }

  sign(now = Date.now()) {
    const settings = printableSettings(this.settings);
    this.lastSignature = {
      code: `S-${String(this.activitySequence + 1).padStart(3, "0")}`,
      settings,
      issued: now
    };
    this.record("sign", "暂存签样", now);
    return this.lastSignature;
  }

  record(kind, title, time = Date.now()) {
    this.activities.unshift({
      id: ++this.activitySequence,
      kind,
      title,
      sheet: this.settings.sheet,
      time
    });
    this.activities.length = Math.min(this.activities.length, auditLimit);
  }
}
