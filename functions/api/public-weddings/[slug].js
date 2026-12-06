import {
  ApiError,
  db,
  fail,
  optionsResponse,
  publicWeddingProjection,
  success
} from '../../_shared/api.js';
import { safePhotoViews } from '../../_shared/media.js';
import { applyLive, applyLivePhotos, selectPublished } from '../../_shared/live.js';

export async function onRequest(context) {
  const { request, env, params } = context;
  if (request.method === 'OPTIONS') return optionsResponse(request, env);
  try {
    if (request.method !== 'GET') {
      throw new ApiError('Public invitations are read-only.', 405, 'METHOD_NOT_ALLOWED');
    }
    const slug = params.slug;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug || '')) {
      throw new ApiError('Invitation not found.', 404, 'NOT_FOUND');
    }

    // Guests see the live copy taken at the last "Make it live" or "Update live page" (functions/_shared/live.js), not the
    // draft the couple is still editing.
    const row = await selectPublished(env, 'slug,template_id,name,category,title,event_date,location,message,story,hosts,locale,theme,content,sections,intro_settings,animation_settings,preferences,published_at,id', slug);
    if (!row) {
      // An invitation that the cleanup has closed gets its own answer, so guests are told it has ended rather than
      // that the link is wrong. If the retention migration has not been run, this simply stays "not found".
      const ended = await db(env, `weddings?${new URLSearchParams({ select: 'id', slug: `eq.${slug}`, retention_hidden_at: 'not.is.null', limit: '1' })}`).catch(() => null);
      if (ended?.[0]) throw new ApiError('This invitation has ended.', 410, 'ENDED');
      throw new ApiError('Invitation not found.', 404, 'NOT_FOUND');
    }
    const wedding = applyLive(row);

    // Events come from wedding.content.functions (the single event source). Photos
    // are metadata only; signed storage URLs are introduced with the media phase.
    return success(request, env, {
      wedding: publicWeddingProjection(wedding),
      photos: applyLivePhotos(await safePhotoViews(env, wedding.id), row)
    });
  } catch (error) {
    return fail(request, env, error);
  }
}
