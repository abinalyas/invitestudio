// What guests see is the copy of the invitation taken when the couple last chose "Make it live" or "Update live page"
// (weddings.live_snapshot), not the draft they keep editing. Saving a change no longer changes the live page: the couple
// decides when it goes out. A live invitation published before the snapshot existed (live_snapshot is null) is shown
// from the draft, as before, until its next update.
//
// The reply settings (open or closed, reply-by date, party size, contact) are not in the copy: closing replies must act
// at once, so they are always read from the draft's preferences.
import { db } from './api.js';
import { listPhotoRows, PHOTO_SLOTS } from './media.js';

export const LIVE_FIELDS = Object.freeze([
  'template_id', 'name', 'category', 'title', 'event_date', 'location', 'message', 'story', 'hosts', 'locale', 'theme',
  'content', 'sections', 'intro_settings', 'animation_settings'
]);

export function liveFields(row) {
  const out = {};
  for (const key of LIVE_FIELDS) out[key] = row && row[key] !== undefined ? row[key] : null;
  return out;
}

function photoEntry(row) {
  return { id: row.id, alt: row.alt || '', slot: PHOTO_SLOTS.includes(row.metadata?.slot) ? row.metadata.slot : '' };
}

export async function livePhotoList(env, weddingId) {
  return (await listPhotoRows(env, weddingId)).map(photoEntry);
}

export async function buildLiveSnapshot(env, row) {
  return { v: 1, fields: liveFields(row), photos: await livePhotoList(env, row.id) };
}

function snapshotOf(row) {
  const snap = row && row.live_snapshot;
  return snap && typeof snap === 'object' && snap.fields && typeof snap.fields === 'object' ? snap : null;
}

// The row as guests should see it: the live copy's fields over the draft's (the draft still gives id, slug, status and
// preferences). Without a copy, the draft itself.
export function applyLive(row) {
  const snap = snapshotOf(row);
  if (!snap) return row;
  const out = { ...row };
  for (const key of LIVE_FIELDS) if (key in snap.fields) out[key] = snap.fields[key];
  delete out.live_snapshot;
  return out;
}

// The live copy's photos, in its order and with its descriptions and places. A photo removed since is simply gone (its
// file was deleted); one added since is not shown until the next update.
export function applyLivePhotos(views, row) {
  const snap = snapshotOf(row);
  if (!snap || !Array.isArray(snap.photos)) return views;
  const byId = new Map((views || []).map(view => [view.id, view]));
  return snap.photos.filter(entry => entry && byId.has(entry.id)).map(entry => ({ ...byId.get(entry.id), alt: entry.alt || '', slot: entry.slot || '' }));
}

function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
  return JSON.stringify(value === undefined ? null : value);
}

// True when a live invitation has saved changes that guests cannot see yet. `photos` (from livePhotoList) is optional:
// without it only the text, events and design are compared.
export function livePending(row, photos) {
  if (!row || row.status !== 'published') return false;
  const snap = snapshotOf(row);
  if (!snap) return false;
  if (stable(liveFields(row)) !== stable(liveFields(snap.fields))) return true;
  if (photos && stable(photos) !== stable(snap.photos || [])) return true;
  return false;
}

// For the couple's own API answers: the live copy is never sent back (it can be large), only whether it is behind.
export function withLiveState(row, photos) {
  if (!row || typeof row !== 'object') return row;
  const out = { ...row, live_pending: livePending(row, photos) };
  delete out.live_snapshot;
  return out;
}

// Takes the copy guests will see from the wedding as it is now. Returns the updated row (its version is raised by the
// row trigger), or null when the column is missing (migration 202612060004 not run yet): then guests keep seeing the
// draft, as before, and publishing still works.
export async function saveLiveSnapshot(env, row) {
  try {
    const snapshot = await buildLiveSnapshot(env, row);
    const rows = await db(env, `weddings?id=eq.${row.id}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ live_snapshot: snapshot, live_snapshot_at: new Date().toISOString() })
    });
    return rows?.[0] || null;
  } catch (error) {
    console.error('Could not save the live copy of the invitation', error?.message);
    return null;
  }
}

// Reads a published wedding by its address with the live copy when the column exists, and without it when it does not.
export async function selectPublished(env, columns, slug) {
  const query = (cols) => new URLSearchParams({ select: cols, slug: `eq.${slug}`, status: 'eq.published', visibility: 'eq.public', limit: '1' });
  try {
    return (await db(env, `weddings?${query(`${columns},live_snapshot`)}`))?.[0] || null;
  } catch (error) {
    // 42703: no such column (PostgREST passes the SQLSTATE on). Anything else is a real failure.
    if (error?.databaseCode !== '42703' && error?.databaseCode !== 'PGRST204') throw error;
    return (await db(env, `weddings?${query(columns)}`))?.[0] || null;
  }
}
