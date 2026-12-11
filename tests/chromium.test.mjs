import assert from "node:assert/strict";
import { test } from "node:test";
import { openLab, waitFor } from "./chrome.mjs";

test("Chromium renders the workbench, measures real boxes, and spends actual frames", async context => {
  const lab = await openLab();
  let currentPage;
  context.after(async () => {
    await currentPage?.close();
    await lab.close();
  });
  const page = await lab.page();
  currentPage = page;
  assert.match(lab.version.product, /Chrome|Edg/);

  await context.test("width control and ResizeObserver update real element dimensions", async () => {
    await waitFor(() => page.evaluate(() =>
      document.querySelector('[data-read-region="frame"]').lastElementChild.textContent.includes("px")));
    const result = await page.evaluate(async () => {
      const frame = document.querySelector(".survey-frame");
      const before = frame.getBoundingClientRect().width;
      const width = document.querySelector('[data-field="width"]');
      width.value = 785;
      width.dispatchEvent(new Event("input", { bubbles: true }));
      for (let frameId = 0; frameId < 4; frameId += 1) await new Promise(requestAnimationFrame);
      return {
        before,
        after: frame.getBoundingClientRect().width,
        displayed: document.querySelector('[data-read-region="frame"]').lastElementChild.textContent
      };
    });
    assert.equal(result.before, 940);
    assert.equal(result.after, 785);
    assert.match(result.displayed, /783/);
  });

  await context.test("the width protocol runs in real frames and restores the requested start", async () => {
    await page.evaluate(() => document.querySelector('[data-action="run"]').click());
    await waitFor(() => page.evaluate(() => document.querySelector(".trial-progress").textContent.includes("已完成")));
    const result = await page.evaluate(() => ({
      steps: [...document.querySelectorAll(".steps-table tbody tr")].map(row =>
        [...row.cells].map(cell => cell.textContent)),
      restored: document.querySelector(".survey-frame").getBoundingClientRect().width
    }));
    assert.equal(result.steps.length, 7);
    assert.equal(result.steps[0][2], "785 px");
    assert.ok(result.steps.every(step => parseFloat(step[4]) > 0));
    assert.equal(result.restored, 785);
  });

  await context.test("workbench composes a real standalone print document lazily", async () => {
    await page.evaluate(() => document.querySelector('[data-action="proof"]').click());
    await waitFor(() => page.evaluate(() => Boolean(document.querySelector(".paper-document"))));
    const { data } = await page.cdp.send("Page.printToPDF", { preferCSSPageSize: true });
    assert.match(Buffer.from(data, "base64").toString("ascii", 0, 8), /^%PDF-/);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("[data-proof-group]")].map(item =>
      item.dataset.proofGroup)), ["drawing", "side"]);
  });
  assert.deepEqual(page.errors, []);
});
