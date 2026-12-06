// Guest view on a phone: the designs' pinned scenes (a music box, a night sky) stay in view while the guest scrolls, like the
// full-screen sample. overflow:hidden on the preview frame once stopped position:sticky, and a page-scrolled, scaled preview let
// the scene creep up under the top bar.
const { test, expect } = require('@playwright/test');
const { completeSetupSteps } = require('../support/setup');

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

for (const id of ['music-box', 'written-in-stars']) {
  test(`${id}: the pinned scene stays in the Mobile guest view while scrolling`, async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.evaluate(() => window.InviteStudioBridge.startCreate('Wedding'));
    await page.locator('#projectTitle').fill('Ananya & Rohan');
    await completeSetupSteps(page);
    await page.evaluate((tpl) => { current().templateId = tpl; state.device = 'mobile'; go('preview'); }, id);
    const frame = page.locator('#preview-frame');
    await expect(frame).toBeVisible({ timeout: 15000 });
    const pin = frame.locator('[class*="stage-pin"]').first();
    await expect(pin).toBeAttached({ timeout: 15000 });
    const veil = page.locator('[data-gate-veil]');
    if (await veil.count()) { await veil.first().click(); await expect(veil).toHaveCount(0); }

    // The screen opens under the top bar and scrolls by itself.
    const top = await frame.evaluate(f => f.getBoundingClientRect().top);
    expect(top).toBeGreaterThan(50);
    expect(top).toBeLessThan(110);
    const before = await pin.evaluate(e => e.getBoundingClientRect().top);
    await frame.evaluate(f => { f.scrollTop = 1600; });
    await page.waitForTimeout(400);
    expect(await frame.evaluate(f => f.scrollTop)).toBeGreaterThan(1000);
    const after = await pin.evaluate(e => e.getBoundingClientRect().top);
    expect(Math.abs(after - before), 'the scene has not moved').toBeLessThan(4);
    expect(after, 'the scene is not under the top bar').toBeGreaterThanOrEqual(top - 2);
  });
}
