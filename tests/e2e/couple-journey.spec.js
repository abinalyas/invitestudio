// From walking the site as a couple on a phone: search finds designs by colour and mood, the editor opens on the invitation (the
// tip no longer covers the names), the tabs say what they do, and pre-wedding events go before the ceremony.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { completeSetupSteps } = require('../support/setup');

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const shell = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
async function gallery(page) {
  await page.route(url => url.pathname === '/templates', route => route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: shell }));
  await page.goto('/templates');
  await expect(page.getByPlaceholder('Search by style or colour')).toBeVisible({ timeout: 15000 });
}
const titles = page => page.locator('.gallery-card h2, .gallery-card-title h2').allInnerTexts();

test('search finds designs by colour and mood, and every word narrows', async ({ page }) => {
  await gallery(page);
  const search = page.getByPlaceholder('Search by style or colour');
  await search.fill('pink');
  await expect.poll(() => titles(page)).toEqual(expect.arrayContaining(['Cherry Blossom', 'Bloom Reveal']));
  await search.fill('gold');
  await expect.poll(async () => (await titles(page)).length).toBeGreaterThanOrEqual(5);
  await search.fill('traditional');
  await expect.poll(async () => (await titles(page)).length).toBeGreaterThan(0);
  await search.fill('pink floral spring');
  await expect.poll(() => titles(page)).toEqual(['Cherry Blossom']);
  await search.fill('destination');
  await expect.poll(() => titles(page)).toEqual(['Boarding Pass']);
});

async function openEditor(page) {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.evaluate(() => window.InviteStudioBridge.startCreate('Wedding', 'minimalist'));
  await page.locator('#projectTitle').fill('Meera & Arjun');
  await page.locator('#projectDate').fill('2027-01-24');
  await completeSetupSteps(page);
  await expect(page.locator('[data-edit="names:first"]').first()).toBeVisible({ timeout: 15000 });
}

test('on a phone the tip sits above the invitation instead of over the names, and the tabs say what they do', async ({ page }) => {
  await openEditor(page);
  const tip = page.locator('.edit-hint').filter({ hasText: 'outlined text' });
  await expect(tip).toBeVisible();
  const names = await page.locator('[data-edit="names:first"]').first().boundingBox();
  const pill = await tip.locator('.edit-hint-pill').boundingBox();
  expect(pill.y + pill.height <= names.y || pill.y >= names.y + names.height, 'the tip does not cover the names').toBe(true);
  await expect(page.getByRole('tablist', { name: 'Editor views' }).getByRole('tab')).toHaveText(['Sections', 'Invitation', 'Details']);
  await expect(page.locator('.mobile-tabs').getByRole('button', { name: 'Publish', exact: true })).toBeVisible();
});

test('Mehendi, Haldi and Sangeet are offered beside the international events, and land before the ceremony', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('tab', { name: 'Sections' }).click();
  await page.locator('button', { hasText: /^Events/ }).first().click();
  for (const name of ['Welcome gathering', 'Mehendi', 'Haldi', 'Sangeet', 'Reception']) {
    await expect(page.getByRole('button', { name: `+ ${name}` }).first()).toBeVisible();
  }
  await page.getByRole('button', { name: '+ Reception' }).first().click();
  await page.getByRole('button', { name: '+ Mehendi' }).first().click();
  const order = await page.evaluate(() => current().functions.map(f => f.title));
  expect(order.indexOf('Mehendi')).toBeLessThan(order.findIndex(t => /ceremony/i.test(t)));
  expect(order[order.length - 1]).toBe('Reception');
});
