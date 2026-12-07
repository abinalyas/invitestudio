import {
  ApiError,
  assertUuid,
  editTokenFromRequest,
  fail,
  getWedding,
  optionsResponse,
  readJson,
  requireEditAccess,
  rpc,
  success
} from '../../../_shared/api.js';
import { editLinkEmail, sendEmail, validEmail } from '../../../_shared/email.js';

// Emails the couple their private edit link, so a draft is never lost with a browser. Only someone who already holds the
// link can ask, and the link sent is the one they hold. The address is used once and not stored.
export const EMAILS_PER_DAY = 5;

export async function onRequest(context) {
  const { request, env, params } = context;
  if (request.method === 'OPTIONS') return optionsResponse(request, env);
  try {
    if (request.method !== 'POST') throw new ApiError('Method not allowed.', 405, 'METHOD_NOT_ALLOWED');
    const id = params.id;
    assertUuid(id);
    await requireEditAccess(request, env, id);
    const body = await readJson(request);
    const email = validEmail(body.email);
    if (!email) throw new ApiError('Please enter a valid email address.', 400, 'INVALID_EMAIL', { email: 'Please enter a valid email address.' });
    const day = new Date().toISOString().slice(0, 10);
    const sent = await rpc(env, 'rsvp_rate_hit', { p_bucket: `mail:w:${id}:${day}`, p_window_seconds: 86400 });
    if (sent > EMAILS_PER_DAY) throw new ApiError('This link has been emailed several times today. Please try again tomorrow, or copy it instead.', 429, 'RATE_LIMITED');
    const wedding = await getWedding(env, id);
    const origin = (env.PUBLIC_ORIGIN || new URL(request.url).origin).replace(/\/$/, '');
    const link = `${origin}/edit#${encodeURIComponent(editTokenFromRequest(request))}`;
    await sendEmail(env, { to: email, ...editLinkEmail({ title: wedding.title || wedding.name, link }) });
    return success(request, env, { sent: true });
  } catch (error) {
    return fail(request, env, error);
  }
}
