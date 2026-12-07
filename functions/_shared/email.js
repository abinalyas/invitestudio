// Sends email through Resend (resend.com), from mail.invitestudio.co (DKIM, SPF and DMARC set in Cloudflare DNS).
// RESEND_API_KEY is a Cloudflare Pages secret: a sending-only key limited to that domain. EMAIL_FROM comes from wrangler.toml.
// Nothing here stores an address: each message is sent once and forgotten.
import { ApiError } from './api.js';

const RESEND_URL = 'https://api.resend.com/emails';
export const DEFAULT_FROM = 'InviteStudio <hello@mail.invitestudio.co>';
export const DEFAULT_REPLY_TO = 'hello@invitestudio.co';

// Deliberately plain: one address, no display name, no spaces or angle brackets, at most 254 characters.
export function validEmail(value) {
  const email = String(value || '').trim();
  return email.length <= 254 && /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/i.test(email) ? email : '';
}

export function emailConfigured(env) {
  return Boolean(env && env.RESEND_API_KEY);
}

export async function sendEmail(env, { to, subject, html, text, idempotencyKey }) {
  if (!emailConfigured(env)) throw new ApiError('Email is not available right now. Copy the link instead.', 503, 'EMAIL_UNAVAILABLE');
  const headers = { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' };
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  const response = await fetch(RESEND_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      from: env.EMAIL_FROM || DEFAULT_FROM,
      to: [to],
      reply_to: env.EMAIL_REPLY_TO || DEFAULT_REPLY_TO,
      subject,
      html,
      text
    })
  });
  if (!response.ok) {
    // The provider's message can name our account or key settings, so it is not passed on to the couple.
    throw new ApiError('The email could not be sent. Please try again, or copy the link instead.', 502, 'EMAIL_FAILED');
  }
  const body = await response.json().catch(() => ({}));
  return { id: body.id || null };
}

const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

// The private edit link, as an email the couple keeps. Plain layout, readable without images.
export function editLinkEmail({ title, link }) {
  const name = String(title || '').trim() || 'your wedding invitation';
  const subject = `Your private link to edit ${name}`;
  const text = [
    `Here is your private link to edit ${name} on InviteStudio:`,
    '',
    link,
    '',
    'Open it on any phone or computer to carry on where you left off.',
    'Anyone with this link can edit your invitation, so please keep it to yourselves.',
    '',
    'You asked for this email from the InviteStudio editor. If you did not, you can ignore it.',
    '',
    'InviteStudio · invitestudio.co'
  ].join('\n');
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#f6f1ea;font-family:Georgia,'Times New Roman',serif;color:#2b2520">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f1ea;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fffdf9;border:1px solid #e4d9ca;border-radius:12px">
<tr><td style="padding:32px 28px 8px;font:600 13px/1.4 Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#8a6d45">InviteStudio</td></tr>
<tr><td style="padding:0 28px;font-size:24px;line-height:1.3">Your private link to edit ${escapeHtml(name)}</td></tr>
<tr><td style="padding:16px 28px 0;font:16px/1.6 Arial,sans-serif;color:#4a423a">Open it on any phone or computer to carry on where you left off.</td></tr>
<tr><td style="padding:24px 28px"><a href="${escapeHtml(link)}" style="display:inline-block;background:#1f4d3a;color:#ffffff;text-decoration:none;font:600 16px/1 Arial,sans-serif;padding:16px 24px;border-radius:999px">Open my invitation</a></td></tr>
<tr><td style="padding:0 28px;font:13px/1.6 Arial,sans-serif;color:#6b6157">If the button does not work, copy this link:<br><span style="word-break:break-all;color:#2b2520">${escapeHtml(link)}</span></td></tr>
<tr><td style="padding:20px 28px 28px;font:13px/1.6 Arial,sans-serif;color:#6b6157">Anyone with this link can edit your invitation, so please keep it to yourselves. You asked for this email from the InviteStudio editor; if you did not, you can ignore it.</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, text, html };
}
