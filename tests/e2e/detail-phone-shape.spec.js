// A design's page shows the invitation in a phone mock-up. It must look like a phone (tall and narrow) on a computer, and on a
// phone it must leave strips on both sides, so a finger there scrolls the page instead of the preview.
const { test, expect } = require('@playwright/test');

async function pricesFor(page) {
  const { pricingFor, regionForCountry } = await import('../../functions/_shared/pricing.js');
  await page.route('**/api/pricing**', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...pricingFor(regionForCountry('IN')), country: 'IN', mode: 'early-access' }) }));
}
async function openDesign(page) {
  await pricesFor(page);
  await page.goto('/');
  await page.evaluate(() => { history.pushState({}, '', '/templates/19'); state.page = 'home'; render(); });
  await expect(page.locator('.figma-island-host .detail-device')).toBeVisible({ timeout: 15000 });
}
const frame = page => page.locator('.figma-island-host .detail-device').evaluate(el => { const b = el.getBoundingClientRect(); return { w: b.width, h: b.height, left: b.left, right: innerWidth - b.right }; });

for (const [width, height] of [[1372, 890], [1280, 720], [1920, 1080]]) {
  test(`on a ${width}x${height} computer screen the phone mock-up is phone-shaped`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openDesign(page);
    const f = await frame(page);
    expect(f.h / f.w).toBeGreaterThan(1.9);
    expect(f.h / f.w).toBeLessThan(2.3);
    expect(f.w).toBeLessThan(400);
  });
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('the mock-up leaves strips on both sides, and a finger on a strip scrolls the page', async ({ page, context }) => {
    await openDesign(page);
    const f = await frame(page);
    expect(f.left).toBeGreaterThanOrEqual(40);
    expect(f.right).toBeGreaterThanOrEqual(40);
    expect(f.h / f.w).toBeGreaterThan(1.9);

    const cdp = await context.newCDPSession(page);
    const point = y => [{ x: 20, y, id: 1 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(600) });
    for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(600 - 25 * i) }); await page.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBeGreaterThan(100);
  });

  // The phone fills most of a real phone's screen, so most swipes land on the invitation itself. A swipe there must move the page
  // while the design's opening holds the invitation still, and once the invitation is at its end. The invitation used to keep
  // every swipe to itself ("overscroll-behavior: contain"), and an opening with "touch-action: none" refused them outright, so the
  // template page could not be scrolled with a finger on the preview.
  const swipeOnPhone = async (page, context) => {
    const box = await page.locator('.figma-island-host .detail-device').boundingBox();
    const x = Math.round(box.x + box.width / 2);
    const start = Math.round(Math.min(box.y + box.height * 0.75, 800));
    const cdp = await context.newCDPSession(page);
    const point = y => [{ x, y, id: 1 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(start) });
    for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(start - 25 * i) }); await page.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const openPhoneDesign = async page => {
    await openDesign(page);
    const screen = page.locator('.figma-island-host .detail-screen');
    await expect.poll(() => screen.evaluate(el => el.shadowRoot.querySelector('.invitation-canvas').hasAttribute('data-phone-fit'))).toBe(true);
    expect(await screen.evaluate(el => getComputedStyle(el.shadowRoot.querySelector('.invitation-canvas')).overscrollBehaviorY)).toBe('auto');
    return screen;
  };

  test('a finger on the invitation scrolls the page while the opening plays', async ({ page, context }) => {
    const screen = await openPhoneDesign(page);
    await expect.poll(() => screen.evaluate(el => Boolean(el.shadowRoot.querySelector('[data-intro]:not([data-wait]):not([data-done])')))).toBe(true);
    await swipeOnPhone(page, context);
    await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBeGreaterThan(100);
  });

  test('a finger on the invitation scrolls the page once the invitation is at its end', async ({ page, context }) => {
    const screen = await openPhoneDesign(page);
    // Skip the opening (Escape), so the invitation scrolls by itself, then bring it to its end.
    await expect.poll(() => screen.evaluate(el => Boolean(el.shadowRoot.querySelector('[data-intro]:not([data-wait])')))).toBe(true);
    await page.keyboard.press('Escape');
    await expect.poll(() => screen.evaluate(el => Boolean(el.shadowRoot.querySelector('[data-intro][data-done]')))).toBe(true);
    await screen.evaluate(el => { const c = el.shadowRoot.querySelector('.invitation-canvas'); c.scrollTop = c.scrollHeight; });
    await page.waitForTimeout(300);
    await screen.evaluate(el => { const c = el.shadowRoot.querySelector('.invitation-canvas'); c.scrollTop = c.scrollHeight; });
    await swipeOnPhone(page, context);
    await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBeGreaterThan(100);
  });
});
