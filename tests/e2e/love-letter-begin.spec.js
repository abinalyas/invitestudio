const { test, expect } = require('@playwright/test');
const { join } = require('node:path');

// Love Letter waits for a tap on its "press the key" button (sound needs one). On shorter phones that button used to sit behind
// the typewriter, so guests saw a letter that never started.
test.beforeEach(async ({ page }) => {
  await page.route(url => /^\/templates\/\d+$/.test(url.pathname), route =>
    route.fulfill({ path: join(__dirname, '../../index.html'), contentType: 'text/html' }));
});

for (const [name, width, height] of [['iPhone SE', 320, 568], ['iPhone 13', 390, 664], ['iPhone 14 Pro Max', 430, 740], ['Pixel 7', 412, 839]]) {
  test(`Love Letter: the begin key shows above the typewriter and clear of the text on ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/templates/28?view=sample');
    const preview = page.getByRole('region', { name: /Love Letter sample invitation/ });
    const begin = preview.locator('[data-typewriter-begin]');
    await expect(begin).toBeVisible({ timeout: 15000 });
    const box = await preview.evaluate(root => {
      const r = e => e.getBoundingClientRect();
      const find = (r, sel) => { const hit = r.querySelector(sel); if (hit) return hit; for (const e of r.querySelectorAll('*')) if (e.shadowRoot) { const f = find(e.shadowRoot, sel); if (f) return f; } return null; };
      const host = find(root.shadowRoot || root, '[data-typewriter-begin]').getRootNode();
      const btn = r(host.querySelector('[data-typewriter-begin]'));
      const machine = r(find(root.shadowRoot || root, '[data-typewriter-line]'));
      const frame = r(root);
      const texts = [...host.querySelectorAll('.hero .sheet > *')].map(r).filter(t => t.height > 0);
      const overlaps = texts.filter(t => t.top < btn.bottom - 4 && t.bottom > btn.top + 4 && t.left < btn.right && t.right > btn.left).length;
      return { btnTop: btn.top - frame.top, btnBottom: btn.bottom, machineTop: machine.top, overlaps };
    });
    expect(box.btnBottom).toBeLessThanOrEqual(box.machineTop + 4);
    expect(box.btnTop).toBeGreaterThanOrEqual(0);
    expect(box.overlaps).toBe(0);
    await begin.click();
    await expect(begin).toHaveAttribute('data-gone', /.*/);
  });
}
