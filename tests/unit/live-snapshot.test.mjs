// Guests see the live copy taken at "Make it live" / "Update live page", not the draft (functions/_shared/live.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { applyLive, applyLivePhotos, liveFields, livePending, withLiveState, LIVE_FIELDS } from '../../functions/_shared/live.js';

const require = createRequire(import.meta.url);

const draft = {
  id: 'w1', slug: 'ananya-and-rohan', status: 'published', version: 9, preferences: { rsvpOpen: false },
  template_id: 'written-in-stars', name: 'A & R', category: 'Wedding', title: 'Ananya & Rohan', event_date: '2027-02-14',
  location: 'Kochi', message: 'Dinner follows.', story: 'New chapter', hosts: 'The families', locale: 'English', theme: {},
  content: { functions: [{ id: 'e1', title: 'Wedding ceremony' }] }, sections: [], intro_settings: {}, animation_settings: {}
};
const live = { v: 1, fields: { ...liveFields(draft), message: 'Old welcome.', story: '' }, photos: [{ id: 'p2', alt: 'Kept', slot: '' }, { id: 'p1', alt: '', slot: 'hero' }] };

test('guests get the live copy, never the unpublished draft text', () => {
  const shown = applyLive({ ...draft, live_snapshot: live });
  assert.equal(shown.message, 'Old welcome.');
  assert.equal(shown.story, '');
  assert.equal(shown.slug, 'ananya-and-rohan');
  assert.deepEqual(shown.preferences, { rsvpOpen: false }, 'reply settings always come from the draft, so closing replies acts at once');
  assert.equal('live_snapshot' in shown, false);
});

test('an invitation published before live copies existed is shown from its draft', () => {
  assert.equal(applyLive({ ...draft, live_snapshot: null }).message, 'Dinner follows.');
});

test('photos: the live copy decides which, in what order and with what description; a photo added since stays hidden', () => {
  const views = [{ id: 'p1', alt: 'x', slot: '' }, { id: 'p2', alt: '', slot: '' }, { id: 'p3', alt: 'new', slot: '' }];
  assert.deepEqual(applyLivePhotos(views, { live_snapshot: live }), [{ id: 'p2', alt: 'Kept', slot: '' }, { id: 'p1', alt: '', slot: 'hero' }]);
  assert.deepEqual(applyLivePhotos(views, { live_snapshot: null }), views);
});

test('the couple is told when saved changes are not live yet', () => {
  assert.equal(livePending({ ...draft, live_snapshot: live }), true);
  const same = { v: 1, fields: liveFields(draft), photos: [{ id: 'p1', alt: '', slot: '' }] };
  assert.equal(livePending({ ...draft, live_snapshot: same }), false);
  assert.equal(livePending({ ...draft, live_snapshot: same }, [{ id: 'p1', alt: '', slot: '' }, { id: 'p9', alt: '', slot: '' }]), true, 'a photo added');
  assert.equal(livePending({ ...draft, status: 'draft', live_snapshot: live }), false, 'a draft has nothing live');
  // Key order inside the JSON does not count as a change.
  const reordered = { v: 1, fields: { ...liveFields(draft), content: { functions: [{ title: 'Wedding ceremony', id: 'e1' }] } }, photos: [] };
  assert.equal(livePending({ ...draft, live_snapshot: reordered }), false);
});

test('the couple\'s API answers carry the flag but never the live copy itself', () => {
  const out = withLiveState({ ...draft, live_snapshot: live });
  assert.equal(out.live_pending, true);
  assert.equal('live_snapshot' in out, false);
});

test('the live copy covers everything the public page draws', () => {
  const read = require('node:fs').readFileSync(new URL('../../functions/api/public-weddings/[slug].js', import.meta.url), 'utf8');
  const select = /selectPublished\(env, '([^']+)'/.exec(read)[1].split(',');
  for (const field of LIVE_FIELDS) assert.ok(select.includes(field), field);
  assert.ok(select.includes('preferences'), 'the public page needs the reply settings (it once showed defaults: replies looked open after closing)');
});

test('every share card that says "invite you to the" has the event name after it', () => {
  const { cards } = require('../../share-card.js');
  for (const [id, card] of Object.entries(cards)) {
    const cut = card.parts.some(part => typeof part.text === 'string' && /INVITE YOU TO THE$/.test(part.text));
    if (cut) assert.ok(card.parts.some(part => part.t === 'title'), `${id}: "We cordially invite you to the" with no event name`);
  }
});

test('Add to calendar uses the couple\'s time zone when known, so guests abroad get the right time', () => {
  const engine = require('../../packaged-templates.js');
  const ev = { id: 'e1', title: 'Wedding ceremony', date: '2027-02-14', time: '16:30' };
  const zoned = engine.calendarFor(ev, { couple: 'A & R', timeZone: 'Asia/Kolkata', index: 0 }).text;
  assert.match(zoned, /DTSTART:20270214T110000Z/);
  assert.match(zoned, /DTEND:20270214T130000Z/);
  const floating = engine.calendarFor(ev, { couple: 'A & R', index: 0 }).text;
  assert.match(floating, /DTSTART:20270214T163000\r\n/);
  const bad = engine.calendarFor(ev, { couple: 'A & R', timeZone: 'Not/AZone', index: 0 }).text;
  assert.match(bad, /DTSTART:20270214T163000\r\n/, 'an unknown zone falls back to a floating time');
});
