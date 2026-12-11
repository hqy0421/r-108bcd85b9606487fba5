import assert from "node:assert/strict";
import { test } from "node:test";
import { openLab, waitFor } from "./chrome.mjs";

test("隔离 keeps the side lane stable while the inner frame really resizes and the guard names the affected step", async context => {
  const lab = await openLab();
  let currentPage;
  context.after(async () => {
    await currentPage?.close();
    await lab.close();
  });
  const page = await lab.page();
  currentPage = page;
  assert.match(lab.version.product, /Chrome|Edg/);

  await waitFor(() => page.evaluate(() =>
    document.querySelector('[data-read-region="frame"]')?.lastElementChild?.textContent.includes("px")));

  const snapshot = await page.evaluate(async () => {
    const raf = count => Array.from({ length: count }, () => new Promise(resolve => requestAnimationFrame(resolve)));
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const setSelect = (field, value) => {
      const select = document.querySelector(`[data-field="${field}"]`);
      select.value = value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    };
    const setRange = (field, value) => {
      const input = document.querySelector(`[data-field="${field}"]`);
      input.value = value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    };
    const rect = selector => {
      const r = document.querySelector(selector).getBoundingClientRect();
      return { x: +r.x.toFixed(2), y: +r.y.toFixed(2), width: +r.width.toFixed(2), height: +r.height.toFixed(2) };
    };
    const waitFinished = async () => {
      const started = Date.now();
      while (!document.querySelector(".trial-progress").textContent.includes("已完成")) {
        await sleep(40);
        if (Date.now() - started > 20000) throw new Error(`trial did not finish: ${document.querySelector(".trial-progress").textContent}`);
      }
      await raf(4);
      await sleep(150);
    };
    const guardSnapshot = () => ({
      verdict: document.querySelector("[data-side-guard]").dataset.verdict,
      affectedStep: document.querySelector("[data-side-guard]").dataset.affectedStep || null,
      text: document.querySelector("[data-side-guard-status]").textContent,
      decision: document.querySelector(".trial-decision").textContent,
      sideStates: [...document.querySelectorAll("[data-side-cell]")].map(cell => cell.dataset.sideState),
      rows: [...document.querySelectorAll(".steps-table tbody tr")].map(row =>
        [...row.cells].map(cell => cell.textContent.replace(/\s+/g, " ").trim())),
      impactRegions: [...document.querySelectorAll(".impact-table tbody tr th")].map(cell => cell.textContent)
    });

    // 1) 测绘台选「隔离」，内图框处于默认 510 px。
    setSelect("policy", "contained");
    await raf(5);
    await sleep(100);
    const at510 = {
      drawing: rect('[data-region="drawing"]'),
      side: rect('[data-region="side"]'),
      legend: rect('[data-region="legend"]')
    };

    // 2) 内图框宽 510 -> 614：内图框必须真正改宽，侧图放置与画幅不变。
    setRange("drawing", 614);
    await raf(6);
    await sleep(100);
    const at614 = {
      drawing: rect('[data-region="drawing"]'),
      side: rect('[data-region="side"]'),
      legend: rect('[data-region="legend"]')
    };

    // 2b) 滑块拉到通道容量之外（650/710/740）：内图框在本区收敛换排，
    //     任何极值都不得侵入固定的侧图通道，侧图 x 保持不变。
    const extreme = [];
    for (const value of [650, 710, 740]) {
      setRange("drawing", value);
      await raf(6);
      await sleep(60);
      const d = rect('[data-region="drawing"]');
      const s = rect('[data-region="side"]');
      extreme.push({
        value,
        drawingWidth: d.width,
        sideX: s.x,
        overlap: +Math.max(0, d.x + d.width - s.x).toFixed(2)
      });
    }
    setRange("drawing", 614);
    await raf(6);
    await sleep(80);
    const at614Restored = rect('[data-region="drawing"]');

    // 3) 运行「内图框测宽」（起点为当前 614），隔离下应仅内层换排 -> 可继续。
    setSelect("protocol", "drawing");
    document.querySelector('[data-action="run"]').click();
    await waitFinished();
    const containedRun = guardSnapshot();

    // 4) 回到默认 510 并切到流式，同样跑内图框测宽：侧图应在第 2 步被波及 -> 回查。
    setRange("drawing", 510);
    await raf(4);
    await sleep(80);
    setSelect("policy", "flow");
    await raf(3);
    setSelect("protocol", "drawing");
    document.querySelector('[data-action="run"]').click();
    await waitFinished();
    const flowRun = guardSnapshot();

    return { at510, at614, extreme, at614Restored, containedRun, flowRun };
  });

  const { at510, at614, extreme, at614Restored, containedRun, flowRun } = snapshot;

  // 内图框在本区真正改宽到 614 px。
  assert.ok(Math.abs(at614.drawing.width - 614) <= 1, `drawing width ${at614.drawing.width}`);
  assert.ok(at614.drawing.width > at510.drawing.width + 100);
  assert.equal(at614.drawing.x, at510.drawing.x);

  // 隔离下侧图的放置（x/y）与可用画幅（宽/高）保持稳定。
  for (const axis of ["x", "y", "width", "height"]) {
    assert.ok(Math.abs(at614.side[axis] - at510.side[axis]) <= 0.5,
      `side.${axis} moved ${at510.side[axis]} -> ${at614.side[axis]}`);
    assert.ok(Math.abs(at614.legend[axis] - at510.legend[axis]) <= 0.5,
      `legend.${axis} moved ${at510.legend[axis]} -> ${at614.legend[axis]}`);
  }
  // 614 的内图框与稳定侧图通道不重叠。
  assert.ok(at614.drawing.x + at614.drawing.width <= at614.side.x + 0.5,
    "inner frame overlaps the stable side lane at 614");

  // 滑块极值（650/710/740）下内图框在本通道内收敛，绝不侵入侧图通道。
  for (const point of extreme) {
    assert.ok(point.overlap <= 0.5, `drawing=${point.value} overlaps side by ${point.overlap}px`);
    assert.ok(Math.abs(point.sideX - at614.side.x) <= 0.5,
      `side x moved to ${point.sideX} at drawing=${point.value}`);
    assert.ok(point.drawingWidth <= 629,
      `capped inner frame should stay in its ~628px lane, got ${point.drawingWidth} at ${point.value}`);
  }
  assert.ok(Math.abs(at614Restored.width - 614) <= 1,
    `restored drawing width should be 614, got ${at614Restored.width}`);

  // 隔离试排：逐步侧图核查全部稳定，结论为可继续试排，且明确归因内层换排。
  assert.equal(containedRun.verdict, "continue");
  assert.equal(containedRun.affectedStep, null);
  assert.match(containedRun.text, /可继续试排/);
  assert.match(containedRun.text, /内层换排/);
  assert.deepEqual(containedRun.sideStates, ["stable", "stable", "stable", "stable", "stable", "stable"]);
  assert.equal(containedRun.rows.length, 6);
  assert.equal(containedRun.rows[0][2], "614 px");
  assert.ok(!containedRun.impactRegions.includes("断面侧图"));
  assert.ok(!containedRun.impactRegions.includes("侧图图例"));

  // 流式对照：侧图在第 2 步（首个非起点步进）被波及，结论为回查并指出步骤。
  assert.equal(flowRun.verdict, "review");
  assert.equal(flowRun.affectedStep, "2");
  assert.match(flowRun.text, /第 2 步波及/);
  assert.match(flowRun.text, /回查/);
  assert.match(flowRun.decision, /回查侧图/);
  assert.equal(flowRun.sideStates[0], "stable");
  assert.equal(flowRun.sideStates[1], "hit");
  assert.ok(flowRun.sideStates.slice(1).every(state => state === "hit"));
  assert.ok(flowRun.impactRegions.includes("断面侧图"));

  assert.deepEqual(page.errors, []);
});
