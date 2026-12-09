import { ApiError, assertUuid, fail, optionsResponse, requireEditAccess, success } from '../../../_shared/api.js';
import { SHARE_PREVIEW_LIMITS, imageSize, requireBucket, sharePreviewKey, sniffImage } from '../../../_shared/media.js';
import { enforceRateLimit } from '../../../_shared/rsvp.js';

// PUT: the picture that link previews show for this wedding (names and date on the design), drawn by the couple's browser
// when they go live or update the live page. One JPEG, replaced each time. DELETE: removes it (back to the design's artwork).
export async function onRequest(context) {
  const { request, env, params } = context;
  if (request.method === 'OPTIONS') return optionsResponse(request, env);
  try {
    assertUuid(params.id);
    await requireEditAccess(request, env, params.id);
    const bucket = requireBucket(env);
    const key = sharePreviewKey(params.id);

    if (request.method === 'DELETE') {
      await bucket.delete(key);
      return success(request, env, { removed: true });
    }
    if (request.method !== 'PUT') throw new ApiError('Method not allowed.', 405, 'METHOD_NOT_ALLOWED');

    const declared = Number(request.headers.get('Content-Length') || 0);
    if (declared > SHARE_PREVIEW_LIMITS.bytes) throw new ApiError('This picture is too large.', 413, 'MEDIA_TOO_LARGE');
    await enforceRateLimit(request, env, params.id, { kind: 'share-preview', perSource: 30, perWedding: 60 });
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.length > SHARE_PREVIEW_LIMITS.bytes) throw new ApiError('This picture is too large.', 413, 'MEDIA_TOO_LARGE');
    if (sniffImage(bytes) !== 'jpeg') throw new ApiError('Only a JPEG picture is accepted.', 415, 'MEDIA_TYPE');
    const size = imageSize(bytes, 'jpeg');
    if (!size || size.width > SHARE_PREVIEW_LIMITS.width || size.height > SHARE_PREVIEW_LIMITS.height) {
      throw new ApiError('This picture is the wrong size.', 422, 'MEDIA_DIMENSIONS');
    }
    await bucket.put(key, bytes, { httpMetadata: { contentType: 'image/jpeg', cacheControl: 'public, max-age=31536000, immutable' } });
    return success(request, env, { saved: true, width: size.width, height: size.height });
  } catch (error) {
    return fail(request, env, error);
  }
}
