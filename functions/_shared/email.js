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
// What it must get across, in this order: what the link does, that it is not the link for guests, and how to get help.
// There is no "get a new link" button in the editor yet, so a lost or leaked link goes through a reply to this email.
export const EDIT_LINK_PREHEADER = 'Keep this link to yourselves. It opens your invitation in the editor.';

export function editLinkEmail({ title, link }) {
  const name = String(title || '').trim() || 'your wedding invitation';
  const subject = `Your private edit link for ${name}`;
  const privacy = 'Anyone who has it can change your invitation, so please don\u2019t forward this email.';
  const guests = 'To invite guests, choose Publish or Share in the editor. That gives you a separate guest link that people can open but not change.';
  const keep = 'Keep this email: it\u2019s the easiest way back to your invitation. If you lose it, or think someone else has the link, reply to this email and we\u2019ll help.';
  const why = 'Someone asked for this email from the InviteStudio editor. If it wasn\u2019t you, you can ignore it.';
  const text = [
    `Your private edit link for ${name}`,
    '',
    'Use this link to keep working on your invitation from any phone or computer. Everything you\u2019ve saved will be there:',
    '',
    link,
    '',
    `KEEP THIS LINK PRIVATE. ${privacy}`,
    guests,
    '',
    keep,
    '',
    why,
    '',
    'InviteStudio \u00b7 invitestudio.co'
  ].join('\n');
  const href = escapeHtml(link);
  const sans = 'Arial,Helvetica,sans-serif';
  const html = `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#f6f1ea;font-family:Georgia,'Times New Roman',serif;color:#2b2520">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${escapeHtml(EDIT_LINK_PREHEADER)}${'&#8199;&#65279;&#847; '.repeat(30)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f1ea;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fffdf9;border:1px solid #e4d9ca;border-radius:12px">
<tr><td style="padding:32px 28px 8px;font:600 13px/1.4 ${sans};letter-spacing:.14em;text-transform:uppercase;color:#8a6d45">InviteStudio</td></tr>
<tr><td style="padding:0 28px;font-size:24px;line-height:1.3;color:#2b2520">Your edit link for ${escapeHtml(name)}</td></tr>
<tr><td style="padding:16px 28px 0;font:16px/1.6 ${sans};color:#4a423a">Use this link to keep working on your invitation from any phone or computer. Everything you\u2019ve saved will be there.</td></tr>
<tr><td style="padding:24px 28px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#1f4d3a" style="border-radius:999px;background:#1f4d3a">
<a href="${href}" style="display:inline-block;padding:16px 28px;font:600 16px/1 ${sans};color:#ffffff;text-decoration:none;border-radius:999px">Continue editing</a>
</td></tr></table>
</td></tr>
<tr><td style="padding:0 28px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:16px 18px;background:#f3ece1;border-left:4px solid #8a6d45;border-radius:8px;font:15px/1.6 ${sans};color:#2b2520">
<strong>Keep this link private.</strong> ${escapeHtml(privacy)}<br><br>${escapeHtml(guests)}
</td></tr></table>
</td></tr>
<tr><td style="padding:20px 28px 0;font:15px/1.6 ${sans};color:#4a423a">${escapeHtml(keep)}</td></tr>
<tr><td style="padding:20px 28px 0;font:13px/1.6 ${sans};color:#6b6157">Button not working? Copy this link into your browser:<br><span style="word-break:break-all;color:#2b2520">${href}</span></td></tr>
<tr><td style="padding:20px 28px 28px;font:13px/1.6 ${sans};color:#6b6157">${escapeHtml(why)}<br><a href="https://invitestudio.co" style="color:#6b6157">InviteStudio \u00b7 invitestudio.co</a></td></tr>
</table></td></tr></table></body></html>`;
  return { subject, text, html };
}
