// A tester's draft lost its wedding date and the ceremony's 4:30 PM: the fields showed them, but they were set in a way the app did
// not hear (a script, as browser autofill and test tools do). Whatever a date or time field shows is now what is saved.
const { test, expect } = require('@playwright/test');

const setByScript = (locator, value) => locator.evaluate((el, v) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(el, v);
  el.dispatchEvent(new Event('change', { bubbles: true }));
}, value);

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('setup keeps a date set by a script, and the Ready step shows each event with what is missing', async ({ page }) => {
  await page.evaluate(() => window.InviteStudioBridge.startSetup('minimalist'));
  await page.locator('#projectTitle').fill('Asha & Leo');
  await setByScript(page.locator('#projectDate'), '2027-06-19');
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect.poll(() => page.evaluate(() => window.InviteStudioBridge.snapshot().date)).toBe('2027-06-19');
  await expect(page.locator('#ceremonyNote')).toBeVisible(); // the ceremony was added from that date
  await page.getByRole('button', { name: /^Continue/ }).click();
  const ready = page.locator('.setup-schedule li').first();
  await expect(ready).toContainText('Wedding ceremony');
  await expect(ready).toContainText('19 Jun');
  await expect(ready).toContainText('No time yet');
  await expect(ready).toHaveClass(/missing/);
});

async function openDraft(page, time) {
  await page.evaluate((t) => {
    const project = {
      id: 'sched', name: 'Asha and Leo', category: 'Wedding', templateId: 'minimalist', status: 'Draft', updated: 'now', title: 'Asha & Leo', date: '2027-06-19',
      location: 'Kochi', message: '', hosts: '', story: '', photos: [], theme: { background: '#f4eee4', accent: '#a77d4d', text: '#28241f' }, published: false,
      functions: [{ id: 'ev1', title: 'Wedding ceremony', date: '2027-06-19', time: t, endTime: '', venue: 'St. Mary’s', visible: true, description: '', dressCode: '', directionsUrl: '', parking: '', accommodation: '', accessibility: '' }]
    };
    localStorage.setItem('invitestudio-edit-hint-seen', '1');
    localStorage.setItem('invitestudio-projects', JSON.stringify([project]));
    state.projects = [project]; state.currentId = project.id; state.page = 'editor'; render(); // eslint-disable-line no-undef
  }, time);
}

test('an event time set by a script is saved, and a draft with a missing time opens Details on Events', async ({ page }) => {
  await openDraft(page, '');
  await expect(page.locator('[data-event-id="ev1"]')).toBeVisible({ timeout: 15000 }); // Events is open, not Cover
  await page.locator('[data-event-id="ev1"]').click();
  const time = page.locator('[data-event-id="ev1"] [data-event-field="time"]');
  await expect(time).toBeVisible();
  await setByScript(time, '16:30');
  await expect.poll(() => page.evaluate(() => window.InviteStudioBridge.snapshot().events[0].time)).toBe('16:30');
});

test('a complete schedule still opens on Cover', async ({ page }) => {
  await openDraft(page, '16:30');
  await expect(page.locator('[data-field="date"]')).toBeVisible({ timeout: 15000 });
});

test('the home page says how many of the designs open with a film', async ({ page }) => {
  await expect(page.locator('#designs .section-kicker')).toHaveText(/^\d+ of our \d+ designs open with a film$/);
});
