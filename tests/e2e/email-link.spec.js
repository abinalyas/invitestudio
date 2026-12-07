// "Email me the link" in the editor's private link card: it sends the address with the private link, and says what happened.
const { test, expect } = require('@playwright/test');

async function openSavedDraft(page, answer) {
  await page.addInitScript(() => {
    window.INVITESTUDIO_API_ENABLED = true;
    localStorage.setItem('invitestudio-edit-hint-seen', '1');
    localStorage.setItem('invitestudio-projects', JSON.stringify([{ id: 'p1', cloudId: 'w1', name: 'Ava and Ben', title: 'Ava & Ben', category: 'Wedding', templateId: 'minimalist', status: 'Draft', cloudStatus: 'saved', functions: [], photos: [], date: '2027-06-19', location: 'Kochi', message: '', story: '', hosts: '', theme: { background: '#f4eee4', accent: '#a77d4d', text: '#28241f' } }]));
    localStorage.setItem('invitestudio-edit-tokens', JSON.stringify({ w1: 'token-1' }));
  });
  const calls = [];
  await page.route('**/api/weddings/w1/email-link', async route => {
    calls.push({ body: route.request().postDataJSON(), auth: route.request().headers().authorization });
    await route.fulfill(answer);
  });
  await page.route('**/api/weddings/w1', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ wedding: { id: 'w1', version: 1, status: 'draft', name: 'Ava and Ben', title: 'Ava & Ben', event_date: '2027-06-19', location: 'Kochi', template_id: 'minimalist', category: 'Wedding' }, events: [], photos: [] }) }));
  await page.goto('/');
  await page.evaluate(() => { state.currentId = 'p1'; state.page = 'editor'; render(); }); // eslint-disable-line no-undef
  const opener = page.getByRole('button', { name: 'Email it to me' }).locator('visible=true').first();
  await opener.scrollIntoViewIfNeeded();
  await opener.click();
  const field = page.getByLabel('Email it to yourself').first();
  await expect(field).toBeFocused();
  return { field, calls };
}

test('a couple can email themselves their private link, and is told it was sent', async ({ page }) => {
  const { field, calls } = await openSavedDraft(page, { status: 200, contentType: 'application/json', body: JSON.stringify({ sent: true }) });
  const send = page.getByRole('button', { name: 'Email me the link' }).first();
  await expect(send).toBeDisabled();
  await expect(page.getByText("We send it once and don't keep your address.").first()).toBeVisible();
  await field.fill('ava@example.com');
  await send.click();
  await expect(page.getByText(/Sent\. Check your inbox/)).toBeVisible();
  expect(calls).toEqual([{ body: { email: 'ava@example.com' }, auth: 'Bearer token-1' }]);
});

test('when sending fails, the couple sees why and can still copy the link', async ({ page }) => {
  const { field } = await openSavedDraft(page, { status: 400, contentType: 'application/json', body: JSON.stringify({ error: { code: 'INVALID_EMAIL', message: 'Please enter a valid email address.' } }) });
  await field.fill('ava@');
  await page.getByRole('button', { name: 'Email me the link' }).first().click();
  await expect(page.getByText('Please enter a valid email address.')).toBeVisible();
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('button', { name: /Copy private link/ }).first()).toBeVisible();
});

test('on a phone the form is in the "Keep your private link" card', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { calls } = await openSavedDraft(page, { status: 200, contentType: 'application/json', body: JSON.stringify({ sent: true }) });
  const card = page.locator('.keep-link');
  await expect(card).toBeVisible();
  await card.getByLabel('Email it to yourself').fill('ben@example.com'); // opened by openSavedDraft: on a phone the visible button is this card's
  await card.getByRole('button', { name: 'Email me the link' }).click();
  await expect(card.getByText(/Sent\. Check your inbox/)).toBeVisible();
  expect(calls.map(c => c.body.email)).toEqual(['ben@example.com']);
});
