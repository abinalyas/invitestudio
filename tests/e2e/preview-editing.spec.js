// Editing straight on the editor preview: click text to change it, add events and photos, move or remove events.
// The photo tests run the real browser-side pipeline (resize, form upload, list) against a small fake photo API.
const zlib = require('node:zlib');
const { test, expect, devices } = require('@playwright/test');

const PACKAGED = ['minimalist', 'modern-heritage', 'cinematic', 'fairy-tale', 'bloom-reveal', 'velvet-reveal', 'under-the-same-moon', 'golden-butterfly', 'cherry-blossom', 'lantern-night', 'boarding-pass', 'the-ring', 'snow-globe', 'love-letter', 'music-box', 'written-in-stars'];
const ALL = PACKAGED;

const snapshot = page => page.evaluate(() => window.InviteStudioBridge.snapshot());

// Opens the editor on a fresh draft of one design (the same state the app holds after setup).
async function openEditor(page, templateId, extra = {}) {
  await page.goto('/');
  await page.evaluate(({ templateId, extra }) => {
    localStorage.clear();
    const event = (n, title, venue) => ({
      id: `ev${n}`, title, date: `2027-06-1${n}`, time: '16:00', endTime: '', venue, visible: true,
      description: `about ${n}`, dressCode: `dress ${n}`, directionsUrl: '', parking: '', accommodation: '', accessibility: ''
    });
    const project = {
      id: `e2e-${templateId}`, name: 'Ava and Ben', category: 'Wedding', templateId, status: 'Draft', updated: 'Just now',
      title: 'Ava & Ben', date: '2027-06-19', location: 'The Garden Estate, Kent', message: 'Please join us', hosts: 'Mr and Mrs Shah',
      story: 'We met in March.', photos: [], theme: { background: '#f4eee4', accent: '#a77d4d', text: '#28241f' }, published: false,
      functions: extra.withEvents ? [event(1, 'Mehndi', 'Hall 1'), event(2, 'Sangeet', 'Hall 2'), event(3, 'Wedding', 'Hall 3')] : [],
      ...(extra.project || {})
    };
    if (extra.hintSeen !== false) localStorage.setItem('invitestudio-edit-hint-seen', '1');
    if (extra.tokens) localStorage.setItem('invitestudio-edit-tokens', JSON.stringify(extra.tokens));
    localStorage.setItem('invitestudio-projects', JSON.stringify([project]));
    // eslint-disable-next-line no-undef
    state.projects = [project]; state.currentId = project.id; state.page = 'editor'; render();
  }, { templateId, extra });
  await expect(page.locator('[data-edit="names:first"]').first()).toBeVisible({ timeout: 15000 });
}

async function typeInto(page, locator, text, { multiline = false } = {}) {
  await locator.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type(text);
  await page.keyboard.press(multiline ? 'Control+Enter' : 'Enter');
}

for (const id of ALL) {
  test.describe(`${id}: editing on the preview`, () => {
    test('clicking the names and the welcome message edits them in place', async ({ page }) => {
      await openEditor(page, id);
      await typeInto(page, page.locator('[data-edit="names:first"]').first(), 'Mia');
      await expect.poll(async () => (await snapshot(page)).title).toBe('Mia & Ben');
      await typeInto(page, page.locator('[data-edit="message"]').first(), 'Dinner to follow');
      await expect.poll(async () => (await snapshot(page)).message).toBe('Dinner to follow');
      // Escape cancels
      const message = page.locator('[data-edit="message"]').first();
      await message.click();
      await page.keyboard.press('Control+A');
      await page.keyboard.type('This should not stick');
      await page.keyboard.press('Escape');
      await expect(message).toContainText('Dinner to follow');
      expect((await snapshot(page)).message).toBe('Dinner to follow');
    });

    test('"+ Add event" adds a quick-add event, or a custom one that opens ready to rename', async ({ page }) => {
      await openEditor(page, id);
      await page.locator('[data-add-event]').first().click();
      await page.getByRole('button', { name: 'Welcome gathering' }).first().click();
      await expect.poll(async () => (await snapshot(page)).events.map(event => event.title)).toEqual(['Welcome gathering']);
      await page.locator('[data-add-event]').first().click();
      await page.getByRole('button', { name: 'Custom event' }).first().click();
      await expect(page.locator('[data-edit="event:title"][contenteditable="true"]')).toBeVisible();
      await page.keyboard.type('Sangeet night');
      await page.keyboard.press('Enter');
      await expect.poll(async () => (await snapshot(page)).events.map(event => event.title)).toEqual(['Welcome gathering', 'Sangeet night']);
    });
  });
}

for (const id of ['minimalist', 'fairy-tale']) {
  test(`${id}: an event can be moved, removed, and put back with Undo`, async ({ page }) => {
    await openEditor(page, id, { withEvents: true });
    const titles = async () => (await snapshot(page)).events.map(event => event.title);
    const second = () => page.locator('[data-edit="event:title"][data-id="ev2"]').first();
    await second().hover();
    await page.locator('[data-event-move="-1"]').click();
    await expect.poll(titles).toEqual(['Sangeet', 'Mehndi', 'Wedding']);
    // the bar follows the event, so it can be moved again
    await second().hover();
    await page.locator('[data-event-move="1"]').click();
    await expect.poll(titles).toEqual(['Mehndi', 'Sangeet', 'Wedding']);
    await second().hover();
    await page.locator('[data-event-remove]').click();
    await expect.poll(titles).toEqual(['Mehndi', 'Wedding']);
    await expect(page.locator('.edit-hint-pill')).toContainText('Removed "Sangeet"');
    await page.locator('[data-hint-action]').click();
    // back in the same place, with every detail
    await expect.poll(async () => (await snapshot(page)).events.map(event => `${event.title}/${event.venue}`)).toEqual(['Mehndi/Hall 1', 'Sangeet/Hall 2', 'Wedding/Hall 3']);
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('invitestudio-projects'))[0].functions[1]);
    expect(stored).toMatchObject({ description: 'about 2', dressCode: 'dress 2' });
  });
}

test('a screen reader hears what each editable line is, not only "Click to edit"', async ({ page }) => {
  await openEditor(page, 'golden-butterfly');
  const names = await page.locator('[data-edit]').evaluateAll(els => els.map(el => el.getAttribute('aria-label')));
  expect(names.length).toBeGreaterThan(3);
  expect(names.every(Boolean)).toBe(true);
  expect(names).toContain('In the invitation: welcome message');
  expect(names).toContain('In the invitation: first name');
  expect(new Set(names.filter(n => /first name|second name|wedding date/.test(n))).size).toBeGreaterThanOrEqual(2);
  await expect(page.getByRole('heading', { level: 1, name: /^Editing / })).toHaveCount(1);
});

test('typing lands in a tapped line even where the browser drops ranges added inside a shadow root (as Safari does)', async ({ page }) => {
  await page.addInitScript(() => {
    const add = Selection.prototype.addRange;
    Selection.prototype.addRange = function (range) {
      if (range.startContainer.getRootNode() instanceof ShadowRoot) { this.removeAllRanges(); return; }
      return add.call(this, range);
    };
  });
  await openEditor(page, 'golden-butterfly');
  const message = page.locator('[data-edit="message"]').first();
  await message.click();
  // Safari types nowhere without a cursor, so the cursor must be inside the line.
  expect(await message.evaluate(el => { const s = getSelection(); return s.rangeCount === 1 && el.contains(s.anchorNode); })).toBe(true);
  await page.keyboard.press('End');
  await page.keyboard.type(' in Lisbon');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await snapshot(page)).message).toContain('in Lisbon');
});

test('the design\'s example events are shown with their wording but cannot be edited', async ({ page }) => {
  await openEditor(page, 'minimalist');
  await expect(page.locator('[data-add-event]')).toHaveCount(1);
  await expect(page.locator('[data-edit^="event:"]')).toHaveCount(0);
  await expect(page.getByText('Wedding ceremony').first()).toBeVisible();
});

test.describe('photos', () => {
  test('a placeholder explains why photos are unavailable when the invitation is not saved online', async ({ page }) => {
    await openEditor(page, 'minimalist');
    await page.locator('[data-photo-add]').first().click();
    await expect(page.locator('.edit-hint-pill')).toContainText('saved online');
  });

  // A solid-colour PNG, built without any image library.
  function crc32(buf) {
    let c, crc = 0xffffffff;
    for (let n = 0; n < buf.length; n++) {
      c = (crc ^ buf[n]) & 0xff;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crc = (crc >>> 8) ^ c;
    }
    return (crc ^ 0xffffffff) >>> 0;
  }
  function png(width, height, [r, g, b]) {
    const chunk = (type, data) => {
      const body = Buffer.concat([Buffer.from(type), data]);
      const out = Buffer.alloc(8 + data.length + 4);
      out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body), 8 + data.length);
      return out;
    };
    const header = Buffer.alloc(13);
    header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 2;
    const row = Buffer.alloc(1 + width * 3);
    for (let x = 0; x < width; x++) { row[1 + x * 3] = r; row[2 + x * 3] = g; row[3 + x * 3] = b; }
    const raw = Buffer.concat(Array.from({ length: height }, () => row));
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  }

  function multipart(buffer, contentType) {
    const match = /boundary=(?:"([^"]+)"|([^;]+))/.exec(contentType);
    const boundary = '--' + (match[1] || match[2]);
    const parts = {};
    for (const chunk of buffer.toString('latin1').split(boundary).slice(1, -1)) {
      const at = chunk.indexOf('\r\n\r\n');
      const head = chunk.slice(0, at), body = chunk.slice(at + 4).replace(/\r\n$/, '');
      parts[/name="([^"]+)"/.exec(head)[1]] = { filename: (/filename="([^"]*)"/.exec(head) || [])[1], bytes: Buffer.from(body, 'latin1') };
    }
    return parts;
  }

  // A fake photo API: keeps what is uploaded in memory and serves it back, the way the real one lists it.
  async function fakePhotoApi(page, { rejectSecond = false } = {}) {
    const store = [];
    const uploads = [];
    await page.addInitScript(() => { window.INVITESTUDIO_API_ENABLED = true; });
    // Pictures are served where the real site serves them: /media/w/<wedding>/<photo>-full|thumb.<ext>
    await page.route('**/media/w/**', route => {
      const match = /\/media\/w\/[0-9a-f-]{36}\/([0-9a-f-]{36})-(full|thumb)\.(webp|jpg)$/.exec(new URL(route.request().url()).pathname);
      const photo = match && store.find(item => item.id === match[1]);
      return photo ? route.fulfill({ status: 200, contentType: photo.type, body: photo[match[2]] }) : route.fulfill({ status: 404, body: '' });
    });
    await page.route('**/api/**', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (/\/api\/weddings\/[^/]+\/media$/.test(url.pathname)) {
        if (request.method() === 'POST') {
          if (rejectSecond && store.length + uploads.length >= 1) {
            uploads.push('rejected');
            return route.fulfill({ status: 413, contentType: 'application/json', body: JSON.stringify({ error: { code: 'MEDIA_TOO_LARGE', message: 'too large' } }) });
          }
          const form = multipart(request.postDataBuffer(), request.headers()['content-type']);
          const id = `aaaaaaaa-aaaa-4aaa-8aaa-${String(store.length + 1).padStart(12, '0')}`;
          const type = form.full.filename.endsWith('webp') ? 'image/webp' : 'image/jpeg';
          store.push({ id, type, full: form.full.bytes, thumb: form.thumb.bytes, fullName: form.full.filename, thumbName: form.thumb.filename, slot: form.slot ? form.slot.bytes.toString() : '' });
          uploads.push(id);
          return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ photo: { id } }) });
        }
        return route.fulfill({
          status: 200, contentType: 'application/json',
          body: JSON.stringify({
            enabled: true, reason: '', limits: { photos: 12, totalBytes: 8 * 1024 * 1024 },
            usage: { count: store.length, bytes: store.reduce((sum, item) => sum + item.full.length, 0) },
            photos: store.map(item => {
              const ext = item.type === 'image/webp' ? 'webp' : 'jpg';
              const base = `/media/w/11111111-1111-4111-8111-111111111111/${item.id}`;
              return { id: item.id, alt: '', width: 800, height: 600, full: `${base}-full.${ext}`, thumb: `${base}-thumb.${ext}`, slot: item.slot };
            })
          })
        });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    });
    return { store, uploads };
  }

  const online = { project: { cloudId: 'cloud-1' }, tokens: { 'cloud-1': 'token-1' } };

  test('clicking a gallery placeholder uploads photos through the real resize and upload path', async ({ page }) => {
    const api = await fakePhotoApi(page);
    await openEditor(page, 'minimalist', online);
    // storage is reachable now, so the placeholder opens the picker
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('[data-photo-add=""]').first().click()]);
    const big = png(2400, 1800, [120, 160, 200]);
    await chooser.setFiles([
      { name: 'one.png', mimeType: 'image/png', buffer: big },
      { name: 'two.png', mimeType: 'image/png', buffer: png(1200, 900, [200, 120, 120]) }
    ]);
    await expect(page.locator('.edit-hint-pill')).toContainText('Added 2 photos to the gallery.', { timeout: 20000 });
    expect(api.store.map(item => item.slot)).toEqual(['gallery', 'gallery']); // they stay in the gallery; the cover is not taken
    // the browser shrank the picture before sending it: far smaller than the original, with a thumbnail alongside
    expect(api.store).toHaveLength(2);
    expect(api.store[0].full.length).toBeGreaterThan(0);
    expect(api.store[0].thumb.length).toBeGreaterThan(0);
    expect(api.store[0].thumb.length).toBeLessThan(api.store[0].full.length);
    expect(api.store[0].fullName).toMatch(/^full\.(jpg|webp)$/);
    // and the preview shows the pictures that came back from the list
    await expect(page.locator('.invitation-canvas img[src*="/media/w/"]').first()).toBeVisible();
    await expect.poll(async () => (await snapshot(page)).photos.length).toBe(2);
    // the places to add more photos stay (they used to vanish with the first upload, so the next photo had no obvious way in)
    await expect(page.locator('[data-photo-add]').first()).toBeVisible();
  });

  test('photos added in the gallery stay in the gallery, and the cover has its own placeholder that fills only the cover', async ({ page }) => {
    const api = await fakePhotoApi(page);
    await openEditor(page, 'minimalist', online);
    const cover = page.locator('[data-photo-add="hero"]');
    await expect(cover).toBeVisible();
    await expect(cover).toHaveText('+ Add cover photo');
    // a gallery photo does not become the cover
    let [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('[data-photo-add=""]').first().click()]);
    await chooser.setFiles([{ name: 'gallery.png', mimeType: 'image/png', buffer: png(800, 600, [120, 160, 200]) }]);
    await expect(page.locator('.edit-hint-pill')).toContainText('Added 1 photo to the gallery.', { timeout: 20000 });
    await expect(page.locator('[data-photo-add="hero"]')).toBeVisible(); // the cover still offers a placeholder
    expect(api.store[0].slot).toBe('gallery');
    // the cover placeholder adds to the cover only
    [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('[data-photo-add="hero"]').click()]);
    await chooser.setFiles([{ name: 'cover.png', mimeType: 'image/png', buffer: png(900, 700, [200, 140, 90]) }]);
    await expect(page.locator('.edit-hint-pill')).toContainText('Added 1 photo to the cover picture.', { timeout: 20000 });
    expect(api.store[1].slot).toBe('hero');
    await expect(page.locator('[data-photo-add="hero"]')).toHaveCount(0); // filled now
    // the cover shows the cover photo (the second upload), not the gallery one
    const coverSrc = await page.locator('.invitation-canvas img[src*="/media/w/"]').first().getAttribute('src');
    expect(coverSrc).toContain(api.store[1].id);
  });

  test('the Photos panel has a place for each of the design\'s pictures, and its Add button fills the gallery only', async ({ page }) => {
    const api = await fakePhotoApi(page);
    await openEditor(page, 'minimalist', online);
    await page.locator('#panel-sections').getByRole('button', { name: /^Photos/ }).click();
    const places = page.locator('.photo-places');
    await expect(places).toContainText('Pictures in this design');
    const cover = places.locator('[data-photo-place="hero"]');
    await expect(cover).toContainText('Cover picture');
    await expect(cover).toContainText('Not added yet');
    // the main button adds to the gallery
    let [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByLabel('Add photos to the gallery').click()]);
    await chooser.setFiles([{ name: 'g.png', mimeType: 'image/png', buffer: png(800, 600, [120, 160, 200]) }]);
    await expect(page.getByText(/Added 1 photo to the gallery/)).toBeVisible({ timeout: 20000 });
    expect(api.store[0].slot).toBe('gallery');
    await expect(cover).toContainText('Not added yet'); // the cover is still empty
    // the cover's own button fills the cover
    [chooser] = await Promise.all([page.waitForEvent('filechooser'), cover.locator('input[type="file"]').evaluate(input => input.click())]);
    await chooser.setFiles([{ name: 'c.png', mimeType: 'image/png', buffer: png(900, 700, [200, 140, 90]) }]);
    await expect(page.getByText(/Added 1 photo to the cover picture/)).toBeVisible({ timeout: 20000 });
    expect(api.store[1].slot).toBe('hero');
    await expect(cover).toContainText('Your photo');
    await expect(cover.getByText('Replace')).toBeVisible();
    // the list names where each photo is
    const labels = await page.locator('.photo-list .photo-slot').allTextContents();
    expect(labels.sort()).toEqual(['Cover picture', 'Gallery']);
  });

  test('a photo the server refuses is reported by name, and the others are still added', async ({ page }) => {
    const api = await fakePhotoApi(page, { rejectSecond: true });
    await openEditor(page, 'minimalist', online);
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('[data-photo-add]').first().click()]);
    await chooser.setFiles([
      { name: 'good.png', mimeType: 'image/png', buffer: png(800, 600, [90, 140, 90]) },
      { name: 'huge.png', mimeType: 'image/png', buffer: png(800, 600, [140, 90, 90]) }
    ]);
    const notice = page.locator('.edit-hint-pill');
    await expect(notice).toContainText('Added 1 photo', { timeout: 20000 });
    await expect(notice).toContainText('huge.png');
    await expect(notice).toContainText('too large');
    expect(api.store).toHaveLength(1);
  });
});

test.describe('on a phone', () => {
  // The phone's size and touch, without its browser engine (a device preset would force a different browser).
  const { viewport, screen, userAgent, deviceScaleFactor } = devices['iPhone 13'];
  test.use({ viewport, screen, userAgent, deviceScaleFactor, isMobile: true, hasTouch: true });

  test('tapping edits, the tip stays on screen above the tab bar, and a tapped event opens its form with touch-sized controls', async ({ page }) => {
    await openEditor(page, 'minimalist', { withEvents: true, hintSeen: false });
    const pill = page.locator('.edit-hint-pill');
    await expect(pill).toContainText('Tap any outlined text');
    // The pill is pinned to the screen (position: fixed). Right after the editor mounts it may still be settling, so wait.
    const viewport = page.viewportSize();
    const edges = () => pill.evaluate(el => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
    await expect.poll(async () => (await edges()).top).toBeGreaterThan(0);
    await expect.poll(async () => (await edges()).bottom).toBeLessThan(viewport.height - 60); // above the bottom tab bar
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);

    await page.locator('[data-edit="names:first"]').first().tap();
    await page.keyboard.press('Control+A');
    await page.keyboard.type('Mia');
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await snapshot(page)).title).toBe('Mia & Ben');
    await expect(pill).toHaveCount(0); // the first edit retires the tip

    // On a phone a tapped event opens its whole form on the Edit view (not just its title in place); moving and removing it are there.
    // (tests/e2e/phone-event-form.spec.js covers the opening; here: the controls are touch-sized and still work.)
    await page.locator('[data-edit="event:title"][data-id="ev1"]').tap();
    await expect(page.getByLabel(/Event name/)).toHaveValue('Mehndi');
    const grip = await page.locator('[data-grip="ev1"]').boundingBox();
    expect(grip.width).toBeGreaterThanOrEqual(40); // a touch-sized handle
    expect(grip.height).toBeGreaterThanOrEqual(40);
    await expect(page.getByRole('button', { name: 'Remove event' })).toBeVisible();
  });
});

// Bloom Reveal opens with a full-screen watercolor intro. On the template page the phone starts the opening by itself.
test('template page: the Bloom Reveal phone starts its opening by itself, and it lifts', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.evaluate(() => { history.pushState({}, '', '/templates/18'); state.page = 'home'; render(); });
  const screen = page.locator('.figma-island-host .detail-screen');
  await expect(screen).toBeVisible();
  const intro = () => screen.evaluate(el => {
    const node = el.shadowRoot.querySelector('[data-intro]');
    return node && { waiting: node.hasAttribute('data-wait'), done: node.hasAttribute('data-done'), locked: getComputedStyle(el).overflow === 'hidden' };
  });
  await expect.poll(async () => (await intro()).waiting).toBe(false);
  // The intro lifts by itself, and the phone can scroll again.
  await expect.poll(intro, { timeout: 15000 }).toMatchObject({ done: true, locked: false });
});

// Guests who do not want to watch the opening tap it, and are taken to the invitation at once, whatever the design.
async function openTemplatePhone(page, id) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.evaluate(n => { history.pushState({}, '', `/templates/${n}`); state.page = 'home'; render(); }, id);
  const screen = page.locator('.figma-island-host .detail-screen');
  await expect(screen).toBeVisible();
  const intro = () => screen.evaluate(el => {
    const node = el.shadowRoot.querySelector('[data-intro]');
    return { waiting: node.hasAttribute('data-wait'), button: node.hasAttribute('data-button'), opening: node.hasAttribute('data-opening'), leaving: node.hasAttribute('data-leaving'), done: node.hasAttribute('data-done'), locked: getComputedStyle(el).overflow === 'hidden' };
  });
  await expect.poll(async () => (await intro()).waiting).toBe(false);
  // The template page's phone starts its opening itself (no "Tap to open" veil: that is for guests' pages).
  await expect(screen.locator('[data-gate-veil]')).toHaveCount(0);
  return { screen, intro };
}

test('opening: a tap anywhere on a playing film skips it and shows the invitation', async ({ page }) => {
  const { screen, intro } = await openTemplatePhone(page, 21);   // Golden Butterfly: a timed film of about ten seconds
  expect(await intro()).toMatchObject({ done: false, locked: true });
  const box = await screen.boundingBox();
  const started = Date.now();
  await screen.click({ position: { x: box.width / 2, y: box.height / 2 } });   // the middle of the film, not the Skip button
  await expect.poll(intro, { timeout: 3000 }).toMatchObject({ done: true, locked: false });
  expect(Date.now() - started).toBeLessThan(3000);
});

test('opening: a tap on an opening with an Open button plays its reveal, even before the button has appeared', async ({ page }) => {
  const { screen, intro } = await openTemplatePhone(page, 19);   // Velvet Reveal: the curtains, then "Open invitation"
  expect(await intro()).toMatchObject({ button: false, done: false });
  const box = await screen.boundingBox();
  await screen.click({ position: { x: box.width / 2, y: box.height / 3 } });
  await expect.poll(async () => (await intro()).opening).toBe(true);   // its own reveal, not a cut
  await expect.poll(intro, { timeout: 4000 }).toMatchObject({ done: true, locked: false });
});

test('opening: Escape skips it too, for people using a keyboard', async ({ page }) => {
  const { intro } = await openTemplatePhone(page, 18);   // Bloom Reveal
  expect(await intro()).toMatchObject({ done: false });
  await page.keyboard.press('Escape');
  await expect.poll(intro, { timeout: 3000 }).toMatchObject({ done: true, locked: false });
});

// Velvet Reveal: a video opening with an Open Invitation button, then a gold foil that hides the date.
test('Velvet Reveal: starts by itself, the video opening offers its button, opening it lifts it; the foil hides the date until revealed', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.evaluate(() => { history.pushState({}, '', '/templates/19'); state.page = 'home'; render(); });
  const screen = page.locator('.figma-island-host .detail-screen');
  await expect(screen).toBeVisible();
  const intro = () => screen.evaluate(el => {
    const node = el.shadowRoot.querySelector('[data-intro]');
    const video = node && node.querySelector('video');
    return node && { waiting: node.hasAttribute('data-wait'), button: node.hasAttribute('data-button'), opening: node.hasAttribute('data-opening'), done: node.hasAttribute('data-done'), locked: getComputedStyle(el).overflow === 'hidden', src: video ? video.getAttribute('src') : null };
  });
  // No tap on the phone here: it starts by itself, and a tap on a playing opening now skips it (opening it at once), which is a
  // different test ("opening: a tap on an opening with an Open button ...").
  // The phone is portrait, so only the portrait video is fetched.
  await expect.poll(intro).toMatchObject({ waiting: false, src: '/templates/velvet-reveal/assets/opening-tall.mp4' });
  // The button always appears (with the video, or a moment later when it cannot play), and the page stays still until it is pressed.
  await expect.poll(async () => (await intro()).button, { timeout: 10000 }).toBe(true);
  expect(await intro()).toMatchObject({ done: false, locked: true });
  await screen.getByRole('button', { name: /open invitation/i }).click();
  await expect.poll(intro, { timeout: 8000 }).toMatchObject({ done: true, locked: false });
  // Save the date: the foil covers the date until it is scratched away or revealed with the button.
  await screen.evaluate(el => el.shadowRoot.querySelector('[data-tpl-section="invitation"]').scrollIntoView());
  const zone = () => screen.evaluate(el => {
    const z = el.shadowRoot.querySelector('[data-scratch]');
    return { armed: z.hasAttribute('data-scratch-armed'), scratched: z.hasAttribute('data-scratched'), canvas: Boolean(z.querySelector('canvas')) };
  });
  await expect.poll(zone).toEqual({ armed: true, scratched: false, canvas: true });
  await screen.getByRole('button', { name: /reveal (the|our) date/i }).click();
  await expect.poll(zone).toMatchObject({ scratched: true });
});

// The slow first-visit sync of saved drafts used to redraw the page when it finished, so a visitor who had already started
// the opening in the template page's phone found it back at the start.
test('template page: the drafts sync finishing late does not reset the phone preview', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => {
    window.INVITESTUDIO_API_ENABLED = true;
    localStorage.setItem('invitestudio-projects', JSON.stringify([{ id: 'p1', cloudId: 'w1', name: 'Ava and Ben', title: 'Ava & Ben', category: 'Wedding', templateId: 'bloom-reveal', status: 'Draft', cloudStatus: 'saved', functions: [], photos: [] }]));
    localStorage.setItem('invitestudio-edit-tokens', JSON.stringify({ w1: 'token-1' }));
  });
  await page.route('**/api/weddings/w1**', async route => {
    await new Promise(resolve => setTimeout(resolve, 2500));
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ wedding: { id: 'w1', version: 1, status: 'draft', title: 'Ava & Ben', event_date: '2027-06-19' }, events: [], photos: [] }) });
  });
  await page.goto('/');
  await page.evaluate(() => { history.pushState({}, '', '/templates/18'); state.page = 'home'; render(); });
  const screen = page.locator('.figma-island-host .detail-screen');
  await expect(screen).toBeVisible();
  const waiting = () => screen.evaluate(el => el.shadowRoot.querySelector('[data-intro]')?.hasAttribute('data-wait'));
  await expect.poll(waiting).toBe(false);
  // Well after the sync has answered, the opening is still the one the visitor started (still playing, or lifted), never back to waiting.
  await page.waitForTimeout(4000);
  expect(await screen.evaluate(el => { const n = el.shadowRoot.querySelector('[data-intro]'); return !n || !n.hasAttribute('data-wait'); })).toBe(true);
});

// Under the Same Moon: a short timed video opening that lifts by itself (or on Skip), then the date under gold foil.
test('Under the Same Moon: starts by itself plays the film, it lifts by itself, and the foil hides the date', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.evaluate(() => { history.pushState({}, '', '/templates/20'); state.page = 'home'; render(); });
  const screen = page.locator('.figma-island-host .detail-screen');
  await expect(screen).toBeVisible();
  const intro = () => screen.evaluate(el => {
    const node = el.shadowRoot.querySelector('[data-intro]');
    const video = node && node.querySelector('video');
    return node && { waiting: node.hasAttribute('data-wait'), done: node.hasAttribute('data-done'), locked: getComputedStyle(el).overflow === 'hidden', src: video ? video.getAttribute('src') : null };
  });
  await expect.poll(intro).toMatchObject({ waiting: false, src: '/templates/under-the-same-moon/assets/intro-tall.mp4' });
  // No button to press: the film ends by itself (about six seconds) and the page is free again.
  await expect.poll(intro, { timeout: 15000 }).toMatchObject({ done: true, locked: false });
  await screen.evaluate(el => el.shadowRoot.querySelector('[data-tpl-section="invitation"]').scrollIntoView());
  const zone = () => screen.evaluate(el => { const z = el.shadowRoot.querySelector('[data-scratch]'); return { armed: z.hasAttribute('data-scratch-armed'), scratched: z.hasAttribute('data-scratched') }; });
  await expect.poll(zone).toEqual({ armed: true, scratched: false });
  await screen.getByRole('button', { name: /reveal (the|our) date/i }).click();
  await expect.poll(zone).toMatchObject({ scratched: true });
});

// Golden Butterfly: a timed film opening (no button) on the template page, then the countdown.
test('Golden Butterfly: starts by itself plays the film, it lifts by itself, and the countdown runs', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.evaluate(() => { history.pushState({}, '', '/templates/21'); state.page = 'home'; render(); });
  const screen = page.locator('.figma-island-host .detail-screen');
  await expect(screen).toBeVisible();
  const intro = () => screen.evaluate(el => {
    const node = el.shadowRoot.querySelector('[data-intro]');
    const video = node && node.querySelector('video');
    return node && { waiting: node.hasAttribute('data-wait'), done: node.hasAttribute('data-done'), locked: getComputedStyle(el).overflow === 'hidden', src: video ? video.getAttribute('src') : null };
  });
  await expect.poll(intro).toMatchObject({ waiting: false, src: '/templates/golden-butterfly/assets/intro.mp4' });
  await expect.poll(intro, { timeout: 20000 }).toMatchObject({ done: true, locked: false });
  const days = await screen.evaluate(el => el.shadowRoot.querySelector('[data-cd="days"]').textContent);
  expect(days).toMatch(/^\d+$/);
});

// Cherry Blossom: a timed film opening, then a date that stays hidden until the blossoms are tapped three times.
test('Cherry Blossom: the film lifts by itself, and three taps on the blossoms uncover the date', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.evaluate(() => { history.pushState({}, '', '/templates/22'); state.page = 'home'; render(); });
  const screen = page.locator('.figma-island-host .detail-screen');
  await expect(screen).toBeVisible();
  const intro = () => screen.evaluate(el => {
    const node = el.shadowRoot.querySelector('[data-intro]');
    const video = node && node.querySelector('video');
    return node && { waiting: node.hasAttribute('data-wait'), done: node.hasAttribute('data-done'), src: video ? video.getAttribute('src') : null };
  });
  await expect.poll(intro).toMatchObject({ waiting: false, src: '/templates/cherry-blossom/assets/opening.mp4' });
  await expect.poll(intro, { timeout: 20000 }).toMatchObject({ done: true });
  const state = () => screen.evaluate(el => {
    const z = el.shadowRoot.querySelector('[data-tap]');
    const date = z.querySelector('.cb-hero-date');
    return { tapped: z.getAttribute('data-tapped'), done: z.hasAttribute('data-tap-done'), dateShown: getComputedStyle(date).display !== 'none', hint: z.querySelector('[data-tap-hint]').textContent };
  });
  expect(await state()).toMatchObject({ tapped: '0', done: false, dateShown: false });
  const button = screen.locator('[data-tap-button]');
  await button.click();
  expect(await state()).toMatchObject({ tapped: '1', done: false, dateShown: false, hint: 'Just 2 more taps…' });
  await button.click();
  expect(await state()).toMatchObject({ tapped: '2', hint: 'Just 1 more tap…' });
  await button.click();
  expect(await state()).toMatchObject({ tapped: '3', done: true, dateShown: true, hint: 'A date to remember' });
});

// Lantern Night: the lantern film opens the invitation, then keeps playing behind every section; the date waits under dark foil.
test('Lantern Night: the film opens it and lifts by itself, then loops behind the page, and the foil hides the date', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.evaluate(() => { history.pushState({}, '', '/templates/23'); state.page = 'home'; render(); });
  const screen = page.locator('.figma-island-host .detail-screen');
  await expect(screen).toBeVisible();
  const look = () => screen.evaluate(el => {
    const node = el.shadowRoot.querySelector('[data-intro]');
    const film = el.shadowRoot.querySelector('video[data-film]');
    const root = el.shadowRoot.querySelector('[data-packaged-template]');
    return {
      waiting: node.hasAttribute('data-wait'), done: node.hasAttribute('data-done'), src: node.querySelector('video').getAttribute('src'),
      film: film.getAttribute('src'), frame: Boolean(root.style.getPropertyValue('--frame-h'))
    };
  });
  // The opening starts by itself (no tap: a tap on a playing opening skips it, and the background film would start at once).
  // The phone is portrait, so the tall film plays; the background film waits for the opening to lift.
  await expect.poll(look).toMatchObject({ waiting: false, src: '/templates/lantern-night/assets/film-tall.mp4', film: null });
  await expect.poll(look, { timeout: 15000 }).toMatchObject({ done: true, film: '/templates/lantern-night/assets/film-tall.mp4' });
  await screen.evaluate(el => el.shadowRoot.querySelector('[data-tpl-section="home"]').scrollIntoView());
  const zone = () => screen.evaluate(el => { const z = el.shadowRoot.querySelector('[data-scratch]'); return { armed: z.hasAttribute('data-scratch-armed'), scratched: z.hasAttribute('data-scratched'), night: z.getAttribute('data-scratch-foil') }; });
  await expect.poll(zone).toEqual({ armed: true, scratched: false, night: 'night' });
  await screen.getByRole('button', { name: /reveal the date/i }).click();
  await expect.poll(zone).toMatchObject({ scratched: true });
});

// Background music: on by default, fetched before the first touch and started by it, remembered for the visit when turned off,
// stopped when the page is left.
test('music: on by default, the track is fetched early and the first tap starts it, the button turns it off and on, the choice is kept for the visit, and leaving the page stops it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => {
    // Only the music (an Audio element) is counted: the home page's sample videos also call play() and pause().
    window.__audio = { plays: [], pauses: 0, loads: [] };
    const play = HTMLMediaElement.prototype.play, pause = HTMLMediaElement.prototype.pause, load = HTMLMediaElement.prototype.load;
    HTMLMediaElement.prototype.load = function () { if (this instanceof HTMLAudioElement) window.__audio.loads.push({ src: this.getAttribute('data-src'), preload: this.preload }); return load.call(this); };
    HTMLMediaElement.prototype.play = function () { if (!(this instanceof HTMLAudioElement)) return play.call(this); window.__audio.plays.push(this.getAttribute('data-src') || this.currentSrc); Object.defineProperty(this, 'paused', { value: false, configurable: true }); this.dispatchEvent(new Event('playing')); return Promise.resolve(); };
    HTMLMediaElement.prototype.pause = function () { if (!(this instanceof HTMLAudioElement)) return pause.call(this); window.__audio.pauses++; Object.defineProperty(this, 'paused', { value: true, configurable: true }); this.dispatchEvent(new Event('pause')); };
  });
  const open = async () => {
    await page.goto('/');
    await page.evaluate(() => { history.pushState({}, '', '/templates/18'); state.page = 'home'; render(); });
    await expect(page.locator('.figma-island-host .detail-screen')).toBeVisible();
  };
  await open();
  const screen = page.locator('.figma-island-host .detail-screen');
  const toggle = () => screen.evaluate(el => { const b = el.shadowRoot.querySelector('[data-sound-toggle]'); return { state: b.getAttribute('data-sound'), pressed: b.getAttribute('aria-pressed'), label: b.getAttribute('aria-label'), src: b.getAttribute('data-sound-src') }; });
  // Before any touch the browser allows no sound, but music is on by default: the button shows it on, and the track is already
  // being fetched so it can start at once.
  await expect.poll(toggle).toMatchObject({ state: 'on', pressed: 'true', label: 'Play the music', src: '/assets/music/romantic-piano.mp3' });
  expect(await page.evaluate(() => window.__audio.plays.length)).toBe(0);
  // Loaded once from the network and, once the whole track has been fetched, again from that copy (iPhones fetch sound only
  // when it plays otherwise): always this track, preloaded.
  const loads = await page.evaluate(() => window.__audio.loads);
  expect(loads.length).toBeGreaterThanOrEqual(1);
  for (const l of loads) expect(l).toEqual({ src: '/assets/music/romantic-piano.mp3', preload: 'auto' });
  // The first tap anywhere in the page (here, a tap on the phone, which lands on its "Tap to open" veil) starts the music.
  await screen.click({ position: { x: 12, y: 12 } });
  await expect.poll(toggle).toMatchObject({ state: 'on', pressed: 'true', label: 'Turn the music off' });
  expect(await page.evaluate(() => window.__audio.plays)).toEqual(['/assets/music/romantic-piano.mp3']);
  // The button turns it off, and the choice is remembered for this visit only (the template page's sample never stays silent for good).
  await screen.locator('[data-sound-toggle]').click();
  await expect.poll(toggle, { timeout: 5000 }).toMatchObject({ state: 'off', pressed: 'false' });
  expect(await page.evaluate(() => sessionStorage.getItem('invitestudio-sound'))).toBe('off');
  expect(await page.evaluate(() => localStorage.getItem('invitestudio-sound'))).toBeNull();
  // Within the same visit it stays off (and shows off) after a tap, until the music is turned on again.
  await open();
  await expect.poll(toggle).toMatchObject({ state: 'off', label: 'Turn the music on' });
  await screen.click({ position: { x: 12, y: 12 } });
  await page.waitForTimeout(400);
  expect(await toggle()).toMatchObject({ state: 'off' });
  expect(await page.evaluate(() => window.__audio.plays.length)).toBe(0);
  await screen.locator('[data-sound-toggle]').click();
  await expect.poll(toggle).toMatchObject({ state: 'on' });
  expect(await page.evaluate(() => sessionStorage.getItem('invitestudio-sound'))).toBe('on');
  // A new visit (a new browser session) starts with the music on again after the first tap, even if it was turned off before,
  // and an "off" that older versions kept for good is forgotten.
  await page.evaluate(() => { sessionStorage.setItem('invitestudio-sound', 'off'); localStorage.setItem('invitestudio-sound', 'off'); });
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await open();
  await expect.poll(toggle).toMatchObject({ state: 'on', label: 'Play the music' });
  expect(await page.evaluate(() => localStorage.getItem('invitestudio-sound'))).toBeNull();
  const playsBefore = await page.evaluate(() => window.__audio.plays.length);
  await screen.click({ position: { x: 12, y: 12 } });
  await expect.poll(toggle).toMatchObject({ state: 'on' });
  expect(await page.evaluate(() => window.__audio.plays.length)).toBeGreaterThan(playsBefore);
  // Leaving the page stops it.
  const before = await page.evaluate(() => window.__audio.pauses);
  await page.evaluate(() => { history.pushState({}, '', '/'); state.page = 'home'; render(); });
  await expect.poll(() => page.evaluate(() => window.__audio.pauses)).toBeGreaterThan(before);
});

// Fast taps and phones that do not let a page change the volume (iPhone, iPad) must not leave the button stuck.
test('music: the button answers every tap, even while the track is still starting or fading, and on phones with a fixed volume', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => {
    window.__audio = { plays: 0 };
    // Like an iPhone: the volume always reads 1, and play() takes a moment to start.
    Object.defineProperty(HTMLMediaElement.prototype, 'volume', { get() { return 1; }, set() {}, configurable: true });
    HTMLMediaElement.prototype.play = function () { window.__audio.plays++; Object.defineProperty(this, 'paused', { value: false, configurable: true }); return new Promise(r => setTimeout(() => { this.dispatchEvent(new Event('playing')); r(); }, 300)); };
    HTMLMediaElement.prototype.pause = function () { Object.defineProperty(this, 'paused', { value: true, configurable: true }); this.dispatchEvent(new Event('pause')); };
  });
  await page.goto('/');
  await page.evaluate(() => { history.pushState({}, '', '/templates/18'); state.page = 'home'; render(); });
  const screen = page.locator('.figma-island-host .detail-screen');
  await expect(screen).toBeVisible();
  const state = () => screen.evaluate(el => el.shadowRoot.querySelector('[data-sound-toggle]').getAttribute('data-sound'));
  const button = screen.locator('[data-sound-toggle]');
  // On, then off before the track has started: it must stay off once play() finishes.
  await button.click();
  expect(await state()).toBe('on');
  await button.click();
  expect(await state()).toBe('off');
  await page.waitForTimeout(600);
  expect(await state()).toBe('off');
  // On and off again with the volume fixed: the track really stops (the fade cannot wait for a volume that never drops).
  await button.click();
  await page.waitForTimeout(600);
  expect(await state()).toBe('on');
  await button.click();
  await page.waitForTimeout(300);
  expect(await state()).toBe('off');
  // Off then straight back on: it is on.
  await button.click();
  await button.click();
  await button.click();
  await page.waitForTimeout(600);
  expect(await state()).toBe('on');
});

// The reply form opens inside the device's screen in every preview, not over the whole page.
test('template page: the Reply form opens inside the phone, covering only its screen', async ({ page }) => {
  test.setTimeout(60000); // waits through the whole opening first
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.evaluate(() => { history.pushState({}, '', '/templates/18'); state.page = 'home'; render(); });
  const screen = page.locator('.figma-island-host .detail-screen');
  await expect(screen).toBeVisible();
  // The opening starts by itself; let it lift so the Reply button is reachable.
  await expect.poll(() => screen.evaluate(el => { const n = el.shadowRoot.querySelector('[data-intro]'); return !n || n.hasAttribute('data-done'); }), { timeout: 20000 }).toBe(true);
  await screen.evaluate(el => el.shadowRoot.querySelector('[data-rsvp-open]').scrollIntoView({ block: 'center' }));
  await screen.evaluate(el => el.shadowRoot.querySelector('[data-rsvp-open]').click());
  const overlay = page.locator('.figma-island-host .detail-device .rsvp-overlay');
  await expect(overlay).toBeVisible();
  // Nothing was added to the page itself, and the form sits within the phone's screen.
  expect(await page.locator('body > .rsvp-overlay').count()).toBe(0);
  const box = await overlay.boundingBox(), phone = await screen.boundingBox();
  expect(Math.abs(box.x - phone.x)).toBeLessThan(2);
  expect(Math.abs(box.width - phone.width)).toBeLessThan(2);
  expect(Math.abs(box.height - phone.height)).toBeLessThan(2);
  await expect(overlay.getByRole('heading', { name: 'Will you join us?' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(overlay).toHaveCount(0);
});

// The editor's preview: the Reply form stays inside the phone, tablet or desktop frame it was opened in.
for (const mode of ['mobile', 'tablet', 'desktop']) {
  test(`editor: the Reply form opens inside the ${mode} frame`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openEditor(page, 'minimalist');
    await page.getByRole('button', { name: `${mode} preview` }).click();
    const site = page.locator('.device-frame .editor-site');
    await site.evaluate(el => el.shadowRoot.querySelector('[data-rsvp-open]').click());
    const overlay = page.locator('.device-frame .rsvp-overlay');
    await expect(overlay).toBeVisible();
    expect(await page.locator('body > .rsvp-overlay').count()).toBe(0);
    const box = await overlay.boundingBox(), screen = await site.boundingBox();
    expect(Math.abs(box.x - screen.x)).toBeLessThan(2);
    expect(Math.abs(box.width - screen.width)).toBeLessThan(2);
    expect(Math.abs(box.height - screen.height)).toBeLessThan(2);
    await page.screenshot({ path: `/tmp/rsvp-${mode}.png` });
    await page.keyboard.press('Escape');
    await expect(overlay).toHaveCount(0);
  });
}

// The editor preview shows the couple's own invitation: once their names are in, nothing of a design's sample couple
// (templates/<id>/sample.json) shows, neither in a new draft nor after "Change design". This runs in a landscape desktop
// window, where Lantern Night once drew a mock-up of the whole sample invitation (names, date and all) as the backdrop
// behind the phone preview's own text.
const sampleWords = id => {
  const sample = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '../../templates', id, 'sample.json'), 'utf8'));
  return String(sample.title).split(/[^A-Za-z]+/).filter(word => word.length > 2);
};
const previewText = page => page.locator('.editor-site .invitation-canvas').innerText();
const couple = { project: { title: 'Wilma & Oskar', name: 'Wilma and Oskar', date: '2031-01-21' } };

for (const id of PACKAGED) {
  test(`${id}: the editor preview shows only the couple's names, never the sample couple's`, async ({ page }) => {
    await openEditor(page, id, couple);
    await expect(page.locator('.editor-site .invitation-canvas')).toContainText('Wilma');
    const text = await previewText(page);
    for (const word of sampleWords(id)) expect(text, `"${word}" from ${id}/sample.json`).not.toMatch(new RegExp(`\\b${word}\\b`, 'i'));
    expect(text).not.toContain('2027');
  });
}

test('after "Change design" the preview shows only the couple\'s names, in every design', async ({ page }) => {
  test.setTimeout(90000);
  await openEditor(page, 'bloom-reveal', couple);
  // The designs "Change design" offers (a design no longer offered keeps working for drafts that use it, above).
  const offered = await page.evaluate(() => window.InviteStudioBridge.designs().map(design => design.id));
  expect(offered).toContain('lantern-night');
  for (const id of offered) {
    await page.evaluate(id => window.InviteStudioBridge.setTemplate(id), id);
    await expect(page.locator(`.editor-site [data-packaged-template="${id}"]`)).toBeVisible({ timeout: 15000 });
    await expect(page.locator('.editor-site .invitation-canvas')).toContainText('Wilma');
    const text = await previewText(page);
    for (const word of sampleWords(id)) expect(text, `"${word}" from ${id}/sample.json`).not.toMatch(new RegExp(`\\b${word}\\b`, 'i'));
  }
});

test('lantern-night: in a landscape window the editor backdrop is the wide film\'s still, which carries no words', async ({ page }) => {
  await openEditor(page, 'lantern-night', couple);
  const poster = page.locator('.editor-site .ln-backdrop-poster');
  await expect.poll(() => poster.evaluate(img => img.complete && img.naturalWidth > 0 && img.currentSrc)).toMatch(/\/templates\/lantern-night\/assets\/poster-wide\.webp$/);
});

// Some phone browsers throw when a page sets the volume: the fade-out then never finished and the music could not be turned off.
test('music: turning it off stops the track even where setting the volume throws', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => {
    Object.defineProperty(HTMLMediaElement.prototype, 'volume', { get() { return 0.5; }, set() { throw new DOMException('fixed', 'NotSupportedError'); }, configurable: true });
    HTMLMediaElement.prototype.play = function () { if (this instanceof HTMLAudioElement) window.__music = this; Object.defineProperty(this, 'paused', { value: false, configurable: true }); this.dispatchEvent(new Event('playing')); return Promise.resolve(); };
    HTMLMediaElement.prototype.pause = function () { Object.defineProperty(this, 'paused', { value: true, configurable: true }); this.dispatchEvent(new Event('pause')); };
  });
  await page.goto('/');
  await page.evaluate(() => { history.pushState({}, '', '/templates/18'); state.page = 'home'; render(); });
  const screen = page.locator('.figma-island-host .detail-screen');
  await expect(screen).toBeVisible();
  const button = screen.locator('[data-sound-toggle]');
  await button.click();
  await expect.poll(() => page.evaluate(() => window.__music && !window.__music.paused)).toBe(true);
  await button.click();
  await expect.poll(() => page.evaluate(() => window.__music.paused), { timeout: 3000 }).toBe(true);
});

// A phone that refuses to start a silent video before a touch (iPhone Low Power Mode): the first tap plays the opening film
// instead of skipping an opening the visitor never saw.
test('opening: where the phone refuses autoplay, the first tap plays the film instead of skipping it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    // Allowed only once the visitor has really touched the page (a script's evaluate counts as a gesture in tests).
    window.__touched = false;
    document.addEventListener('pointerdown', e => { if (e.isTrusted) window.__touched = true; }, true);
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this instanceof HTMLVideoElement && !window.__touched) return Promise.reject(new DOMException('blocked', 'NotAllowedError'));
      return play.call(this);
    };
  });
  await page.goto('/');
  await page.evaluate(() => { history.pushState({}, '', '/templates/23'); state.page = 'home'; render(); });
  const screen = page.locator('.figma-island-host .detail-screen');
  await expect(screen).toBeVisible();
  const intro = screen.locator('[data-intro]');
  await expect.poll(() => screen.locator('[data-intro] video').evaluate(v => Boolean(v.getAttribute('src')))).toBe(true);
  expect(await screen.locator('[data-intro] video').evaluate(v => v.paused)).toBe(true);
  await screen.click({ position: { x: 120, y: 200 } });
  await expect.poll(() => screen.locator('[data-intro] video').evaluate(v => !v.paused)).toBe(true);
  expect(await intro.evaluate(el => el.hasAttribute('data-done') || el.hasAttribute('data-leaving'))).toBe(false);
});

// On a phone the template page's preview is laid out at a real phone's width and scaled into the mockup, so text is not oversized.
test('template page on a phone: the preview is a real phone layout scaled into the frame', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.evaluate(() => { history.pushState({}, '', '/templates/19'); state.page = 'home'; render(); });
  const screen = page.locator('.figma-island-host .detail-screen');
  await expect(screen).toBeVisible();
  await expect.poll(() => screen.evaluate(el => el.shadowRoot.querySelector('.invitation-canvas').hasAttribute('data-phone-fit'))).toBe(true);
  const fit = await screen.evaluate(el => {
    const c = el.shadowRoot.querySelector('.invitation-canvas');
    return { layout: c.offsetWidth, shown: c.getBoundingClientRect().width, screen: el.clientWidth, scrolls: c.scrollHeight > c.clientHeight };
  });
  expect(fit.layout).toBe(390);
  expect(Math.abs(fit.shown - fit.screen)).toBeLessThan(2);
  expect(fit.scrolls).toBe(true);
});
