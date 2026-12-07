const { test, expect } = require('@playwright/test');
const { join } = require('node:path');

// Found in a Safari and screen-reader pass: the looping films (Boarding Pass's clouds, Lantern Night's lanterns) stayed still, and behind the "Tap to open" cover the
// invitation's links could be reached with Tab before the cover itself.
test.beforeEach(async ({ page }) => {
  await page.route(url => /^\/templates\/\d+$/.test(url.pathname), route =>
    route.fulfill({ path: join(__dirname, '../../index.html'), contentType: 'text/html' }));
});

for (const [num, name] of [['24', 'Boarding Pass'], ['23', 'Lantern Night']]) test(`${name}: its looping film plays once it is scrolled to`, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto(`/templates/${num}?view=sample`);
  const preview = page.getByRole('region', { name: new RegExp(`${name} sample invitation`) });
  await expect(preview).toBeVisible({ timeout: 15000 });
  const gate = preview.locator('[data-gate-veil]');
  if (await gate.count()) await gate.click();
  await preview.locator('video[data-film]').scrollIntoViewIfNeeded();
  await expect.poll(() => preview.evaluate(root => {
    const find = r => { const hit = r.querySelector('video[data-film]'); if (hit) return hit; for (const e of r.querySelectorAll('*')) if (e.shadowRoot) { const f = find(e.shadowRoot); if (f) return f; } return null; };
    const v = find(root.shadowRoot || root);
    return v && !v.paused;
  }), { timeout: 10000 }).toBe(true);
});

test('behind the Tap to open cover nothing can be tabbed to; once opened, the invitation can', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/templates/24?view=sample');
  const preview = page.getByRole('region', { name: /Boarding Pass sample invitation/ });
  const gate = preview.locator('[data-gate-veil]');
  await expect(gate).toBeVisible({ timeout: 15000 });
  const inside = () => preview.evaluate(root => {
    const all = [];
    const walk = r => { all.push(...r.querySelectorAll('a[href],button,[tabindex="0"]')); for (const e of r.querySelectorAll('*')) if (e.shadowRoot) walk(e.shadowRoot); };
    walk(root.shadowRoot || root);
    return all.filter(el => !el.closest('[inert]') && !el.hasAttribute('data-gate-veil')).length;
  });
  expect(await inside()).toBe(0);
  await gate.focus();
  await page.keyboard.press('Enter');
  await expect(gate).toHaveCount(0);
  expect(await inside()).toBeGreaterThan(0);
});
