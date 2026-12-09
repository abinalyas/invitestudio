import { db, requireSupabase, rpc } from '../_shared/api.js';
import { SECURITY_HEADERS } from '../_shared/security.js';
import { applyLive, applyLivePhotos, selectPublished } from '../_shared/live.js';
import { mediaUrl, safePhotoViews, sharePreviewKey, SHARE_PREVIEW_LIMITS } from '../_shared/media.js';

// Public invitation entry point: /s/<slug>. Serves the application shell with
// per-invitation metadata, so link previews (WhatsApp, Facebook, iMessage) work
// without running JavaScript. Only published, public rows are described; anything
// else gets a 404 and the shell, which shows a "not available" message. Every response is noindex: guests' names, dates
// and venues stay out of search results. Link previews still work, because they do not depend on indexing.
// Designs that have artwork in assets/share-cards/<id>.webp.
const KNOWN_ART = new Set(['bloom-reveal', 'boarding-pass', 'bookshelf', 'cherry-blossom', 'cinematic', 'fairy-tale', 'golden-butterfly', 'lantern-night', 'love-letter', 'minimalist', 'music-box', 'snow-globe', 'the-ring', 'under-the-same-moon', 'velvet-reveal', 'written-in-stars']);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function formatDate(isoDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate || '')) return '';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${isoDate}T00:00:00Z`));
}

async function publishedSummary(env, slug) {
  if (!SLUG.test(slug)) return null;
  try {
    requireSupabase(env);
  } catch {
    return null;
  }
  // The live copy (functions/_shared/live.js): the link preview shows what guests see, not unpublished edits.
  const row = await selectPublished(env, 'id,title,event_date,location,template_id', slug);
  if (!row) return null;
  const summary = applyLive(row);
  // The picture guests see when the link is shared: the couple's own cover photo (else their first photo, as live).
  let photos = [];
  try { photos = applyLivePhotos(await safePhotoViews(env, row.id), row); } catch { photos = []; }
  const cover = photos.find(photo => photo.slot === 'hero') || photos[0];
  // The picture the couple's browser drew when they went live (names and date on their design), if there is one. The
  // time it was stored goes on the address so a new picture is never shown from an older cache.
  let drawn = null;
  try {
    const head = env.MEDIA && typeof env.MEDIA.head === 'function' ? await env.MEDIA.head(sharePreviewKey(row.id)) : null;
    if (head) drawn = { url: `${mediaUrl(env, sharePreviewKey(row.id))}?v=${new Date(head.uploaded).getTime() || 1}`, width: SHARE_PREVIEW_LIMITS.width, height: SHARE_PREVIEW_LIMITS.height };
  } catch { drawn = null; }
  return { ...summary, preview_drawn: drawn, preview_photo: cover ? { url: cover.full, width: cover.width, height: cover.height } : null };
}

// The link-preview picture: the couple's cover photo, else the artwork of their chosen design (text-free, so it never
// shows another couple's names). Nothing when neither exists: never the InviteStudio logo.
function previewImage(summary, origin) {
  if (!summary) return null;
  if (summary.preview_drawn?.url) return { ...summary.preview_drawn, url: new URL(summary.preview_drawn.url, origin).href };
  if (summary.preview_photo?.url) return { ...summary.preview_photo, url: new URL(summary.preview_photo.url, origin).href };
  const id = String(summary.template_id || '');
  return /^[a-z0-9-]{1,60}$/.test(id) && KNOWN_ART.has(id) ? { url: `${origin}/assets/share-cards/${id}.webp`, width: 1086, height: 1448 } : null;
}

export async function onRequest(context) {
  const { request, env, params } = context;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed.', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const slug = String(params.slug || '').toLowerCase();
  let summary = null;
  try {
    summary = await publishedSummary(env, slug);
  } catch {
    // A failed lookup must not break the page; serve the shell as not available.
    summary = null;
  }

  // A historical address (reserved to a wedding that is published under another address) redirects to the current
  // address with 302 Found, which is a TEMPORARY redirect. It is deliberately not 301: the same wedding may return
  // to one of its own earlier addresses, and a cached 301 would send visitors to the wrong one. Anything else is
  // served as before.
  if (!summary && SLUG.test(slug)) {
    let target = null;
    try {
      const rows = await rpc(env, 'resolve_public_slug', { p_slug: slug });
      const row = Array.isArray(rows) ? rows[0] : rows;
      if (row?.kind === 'redirect' && row.target_slug && SLUG.test(row.target_slug)) target = row.target_slug;
    } catch {
      target = null;
    }
    if (target) {
      const redirectHeaders = new Headers({ Location: `/s/${target}`, 'Cache-Control': 'no-cache' });
      for (const [name, value] of Object.entries(SECURITY_HEADERS)) redirectHeaders.set(name, value);
      return new Response(null, { status: 302, headers: redirectHeaders });
    }
  }

  const url = new URL(request.url);
  const shellUrl = new URL(request.url);
  shellUrl.pathname = '/index.html';
  shellUrl.search = '';
  const asset = await env.ASSETS.fetch(new Request(shellUrl, { method: 'GET' }));
  const headers = new Headers(asset.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
  headers.set('Cache-Control', 'public, max-age=0, must-revalidate');

  const title = summary ? `${summary.title} — InviteStudio` : 'Invitation not available — InviteStudio';
  const description = summary
    ? [formatDate(summary.event_date), summary.location].filter(Boolean).join(' · ') || 'You are invited.'
    : 'This invitation is not available.';
  const canonical = `${url.origin}/s/${slug}`;
  const image = previewImage(summary, url.origin);
  const metaTags = [
    '<meta name="robots" content="noindex,nofollow"/>',
    `<meta name="description" content="${escapeHtml(description)}"/>`,
    '<meta property="og:type" content="website"/>',
    '<meta property="og:site_name" content="InviteStudio"/>',
    `<meta property="og:title" content="${escapeHtml(title)}"/>`,
    `<meta property="og:description" content="${escapeHtml(description)}"/>`,
    `<meta property="og:url" content="${escapeHtml(canonical)}"/>`,
    image ? `<meta property="og:image" content="${escapeHtml(image.url)}"/>` : '',
    image && image.width && image.height ? `<meta property="og:image:width" content="${image.width}"/><meta property="og:image:height" content="${image.height}"/>` : '',
    image ? `<meta name="twitter:image" content="${escapeHtml(image.url)}"/>` : '',
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}"/>`,
    `<link rel="canonical" href="${escapeHtml(canonical)}"/>`,
    // The page starts fetching this design right away, alongside the invitation's data (template-loader.js, index.html).
    summary && /^[a-z0-9-]{1,60}$/.test(String(summary.template_id || '')) ? `<meta name="invitestudio-template" content="${escapeHtml(summary.template_id)}"/>` : ''
  ].join('');

  const source = new Response(asset.body, { status: summary ? 200 : 404, headers });
  return new HTMLRewriter()
    .on('title', { element(element) { element.setInnerContent(title); } })
    .on('head', { element(element) { element.append(metaTags, { html: true }); } })
    .transform(source);
}
