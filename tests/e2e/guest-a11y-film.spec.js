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

test('while a film opening plays, only the opening can be tabbed to; once it ends, the invitation can', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/templates/23?view=sample');
  const preview = page.getByRole('region', { name: /Lantern Night sample invitation/ });
  await expect(preview.locator('[data-intro]')).toBeVisible({ timeout: 15000 });
  const reachable = () => preview.evaluate(root => {
    const all = [];
    const walk = r => { all.push(...r.querySelectorAll('a[href],button')); for (const e of r.querySelectorAll('*')) if (e.shadowRoot) walk(e.shadowRoot); };
    walk(root.shadowRoot || root);
    return all.filter(el => !el.closest('[inert]') && !el.closest('[data-intro]')).length;
  });
  await expect.poll(reachable).toBe(0);
  await page.keyboard.press('Escape');
  await expect(preview.locator('[data-intro]')).toHaveAttribute('data-done', '', { timeout: 5000 });
  expect(await reachable()).toBeGreaterThan(0);
});

test('Golden Butterfly on a phone: the opening line wraps clear of the sound button instead of running under it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/templates/21?view=sample');
  const preview = page.getByRole('region', { name: /Golden Butterfly sample invitation/ });
  await expect(preview.locator('[data-sound-toggle]')).toBeVisible({ timeout: 15000 });
  await page.keyboard.press('Escape'); // past the opening film
  await expect(preview.locator('[class*="hero-note"]')).toBeVisible();
  const box = await preview.evaluate(root => {
    const find = (r, sel) => { const hit = r.querySelector(sel); if (hit) return hit; for (const e of r.querySelectorAll('*')) if (e.shadowRoot) { const f = find(e.shadowRoot, sel); if (f) return f; } return null; };
    const note = find(root.shadowRoot || root, '[class*="hero-note"]'), sound = find(root.shadowRoot || root, '[data-sound-toggle]');
    const range = document.createRange(); range.selectNodeContents(note);
    const lines = [...range.getClientRects()], frame = root.getBoundingClientRect();
    return { right: Math.max(...lines.map(r => r.right)) - frame.left, left: Math.min(...lines.map(r => r.left)) - frame.left, width: frame.width, soundLeft: sound.getBoundingClientRect().left - frame.left };
  });
  expect(box.left).toBeGreaterThanOrEqual(0);
  expect(box.right).toBeLessThanOrEqual(box.width);
  expect(box.right).toBeLessThan(box.soundLeft);
});
