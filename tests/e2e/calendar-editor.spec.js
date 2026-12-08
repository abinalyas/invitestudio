// Add to calendar in the editor's preview: it appears once an event has a date, downloads the event, and does not disturb editing.
const { test, expect } = require('@playwright/test');
const { completeSetupSteps } = require('../support/setup');

test('the editor preview shows Add to calendar for a dated event only, and using it changes nothing', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.evaluate(() => window.InviteStudioBridge.startCreate('Wedding'));
  await page.locator('#projectTitle').fill('Mira & Arun');
  await completeSetupSteps(page);
  await expect.poll(() => page.evaluate(() => state.page)).toBe('editor');
  await page.locator('.editor-pages').getByRole('button', { name: /^Events/ }).click();
  await page.getByRole('button', { name: /\+ Wedding ceremony/ }).click();
  await expect(page.locator('.event-form')).toBeVisible();

  const canvas = page.locator('.invitation-canvas');
  // No date yet: nothing to add.
  await expect(canvas.locator('[data-cal]')).toHaveCount(0);

  await page.evaluate(() => { const item = current().functions[0]; window.InviteStudioBridge.updateEvent(item.id, { date: '2027-06-19', time: '16:00', venue: 'St. Mary’s Church' }); });
  const button = canvas.getByRole('link', { name: 'Add to calendar: Wedding ceremony' });
  await expect(canvas.locator('[data-cal]')).toHaveCount(1);
  await expect(button).toHaveCount(1);
  await button.scrollIntoViewIfNeeded();
  await expect(button).toHaveAttribute('download', 'wedding-ceremony.ics');
  const before = await page.evaluate(() => ({ url: location.href, active: state.page, events: current().functions.length }));
  // A tap asks which calendar; on a desktop Google comes first. "Other calendar" downloads the event file, and the editor does
  // not notice any of it.
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  const menu = canvas.locator('[data-cal-menu]');
  await expect(menu.locator('a')).toHaveText(['Google Calendar', 'Outlook', 'Apple Calendar', 'Other calendar (.ics file)']);
  await expect(menu.getByRole('link', { name: 'Google Calendar' })).toHaveAttribute('href', /^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE&text=Wedding%20ceremony/);
  await expect(menu.getByRole('link', { name: 'Google Calendar' })).toHaveAttribute('target', '_blank');
  await expect(menu.getByRole('link', { name: 'Outlook' })).toHaveAttribute('href', /^https:\/\/outlook\.live\.com\/calendar\/0\/deeplink\/compose\?/);
  await expect(menu.getByRole('link', { name: 'Google Calendar' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(button).toBeFocused();
  await button.click();
  const [download] = await Promise.all([page.waitForEvent('download'), menu.getByRole('link', { name: 'Other calendar (.ics file)' }).click()]);
  expect(download.suggestedFilename()).toBe('wedding-ceremony.ics');
  const ics = require('node:fs').readFileSync(await download.path(), 'utf8');
  expect(ics).toContain('DTSTART:20270619T160000');
  expect(ics).toContain('DTEND:20270619T180000');
  expect(ics).toContain('SUMMARY:Wedding ceremony – Mira & Arun');
  expect(await page.evaluate(() => ({ url: location.href, active: state.page, events: current().functions.length }))).toEqual(before);
  await expect(menu).toHaveCount(0); // closes once a calendar is chosen
  await expect(page.locator('.event-form')).toBeVisible();
  // The editor's preview never draws it for an event the couple has hidden.
  await page.getByLabel('Show this event on the invitation').uncheck();
  await expect(canvas.locator('[data-cal]')).toHaveCount(0);
});

test('on an iPhone the choice starts with Apple Calendar, and on Android with Google Calendar', async ({ browser }) => {
  for (const [ua, first] of [
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', ['Apple Calendar', 'Google Calendar', 'Outlook', 'Other calendar (.ics file)']],
    ['Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36', ['Google Calendar', 'Outlook', 'Other calendar (.ics file)']]
  ]) {
    const context = await browser.newContext({ userAgent: ua, viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await context.newPage();
    await page.goto('/');
    await page.evaluate(() => {
      const project = { id: 'cal', name: 'Mira and Arun', category: 'Wedding', templateId: 'minimalist', status: 'Draft', updated: 'now', title: 'Mira & Arun', date: '2027-06-19', location: 'Kochi', message: '', hosts: '', story: '', photos: [], theme: { background: '#f4eee4', accent: '#a77d4d', text: '#28241f' }, published: false,
        functions: [{ id: 'ev1', title: 'Wedding ceremony', date: '2027-06-19', time: '16:00', endTime: '', venue: 'St. Mary’s', visible: true, description: '', dressCode: '', directionsUrl: '', parking: '', accommodation: '', accessibility: '' }] };
      localStorage.setItem('invitestudio-edit-hint-seen', '1');
      localStorage.setItem('invitestudio-projects', JSON.stringify([project]));
      state.projects = [project]; state.currentId = 'cal'; state.page = 'editor'; render(); // eslint-disable-line no-undef
    });
    const button = page.locator('.invitation-canvas').getByRole('link', { name: 'Add to calendar: Wedding ceremony' });
    await button.scrollIntoViewIfNeeded();
    await button.click();
    await expect(page.locator('.invitation-canvas [data-cal-menu] a')).toHaveText(first);
    await context.close();
  }
});
