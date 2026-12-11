// "Email me the link": who may ask, what is sent, the daily limit, and that nothing about the provider leaks to the couple.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hashEditToken } from '../../functions/_shared/api.js';
import { editLinkEmail, validEmail, EDIT_LINK_PREHEADER } from '../../functions/_shared/email.js';
import { onRequest, EMAILS_PER_DAY } from '../../functions/api/weddings/[id]/email-link.js';

const ID = '11111111-1111-4111-8111-111111111111';
const EDIT = 'e'.repeat(43);
const env = { SUPABASE_URL: 'https://db.test', SUPABASE_SERVICE_ROLE_KEY: 'k', RESEND_API_KEY: 're_test', PUBLIC_ORIGIN: 'https://invitestudio.co' };

async function world({ resendStatus = 200 } = {}) {
  const state = { counters: new Map(), sent: [], editHash: await hashEditToken(EDIT) };
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url);
    const ok = data => new Response(JSON.stringify(data), { status: 200 });
    if (u.host === 'api.resend.com') {
      state.sent.push({ headers: init.headers, body: JSON.parse(init.body) });
      return resendStatus === 200 ? ok({ id: 'msg_1' }) : new Response(JSON.stringify({ message: 'API key re_test is invalid for account abc' }), { status: resendStatus });
    }
    const path = u.pathname.replace('/rest/v1/', ''), q = u.searchParams;
    if (path === 'rpc/rsvp_rate_hit') {
      const { p_bucket } = JSON.parse(init.body);
      state.counters.set(p_bucket, (state.counters.get(p_bucket) || 0) + 1);
      return ok(state.counters.get(p_bucket));
    }
    if (path === 'edit_tokens') return (init.method || 'GET') === 'PATCH' ? ok(null) : ok(q.get('token_hash') === `eq.${state.editHash}` ? [{ id: 't1', wedding_id: ID, expires_at: '2999-01-01T00:00:00Z' }] : []);
    if (path === 'weddings') return ok([{ id: ID, title: 'Asha & Leo', name: 'asha-leo' }]);
    throw new Error(`unexpected ${init.method || 'GET'} ${url}`);
  };
  state.restore = () => { globalThis.fetch = real; };
  return state;
}

const call = (body, token = EDIT, extraEnv = {}) => onRequest({
  request: new Request(`https://invitestudio.co/api/weddings/${ID}/email-link`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body)
  }),
  env: { ...env, ...extraEnv }, params: { id: ID }
});

test('the couple gets their own private link by email, from our domain, with replies going to a real inbox', async () => {
  const w = await world();
  try {
    const res = await call({ email: '  asha@example.com ' });
    assert.equal(res.status, 200);
    assert.equal(w.sent.length, 1);
    const { body, headers } = w.sent[0];
    assert.deepEqual(body.to, ['asha@example.com']);
    assert.match(body.from, /@mail\.invitestudio\.co>$/);
    assert.equal(body.reply_to, 'hello@invitestudio.co');
    assert.equal(headers.Authorization, 'Bearer re_test');
    assert.match(body.subject, /Asha & Leo/);
    const link = `https://invitestudio.co/edit#${EDIT}`;
    assert.ok(body.text.includes(link), 'plain text carries the link');
    assert.ok(body.html.includes(`href="${link}"`), 'the button opens the link');
    assert.ok(!body.html.includes('<script'), 'no script in the email');
  } finally { w.restore(); }
});

test('without the private link nobody can send it, and a bad address is refused before anything is sent', async () => {
  const w = await world();
  try {
    assert.equal((await call({ email: 'a@example.com' }, null)).status, 401);
    assert.equal((await call({ email: 'a@example.com' }, 'x'.repeat(43))).status, 403);
    for (const email of ['', 'not-an-email', 'a@b', 'Asha <a@example.com>', 'a@example.com, b@example.com', `${'a'.repeat(250)}@example.com`]) {
      const res = await call({ email });
      assert.equal(res.status, 400, email);
      assert.equal((await res.json()).error.code, 'INVALID_EMAIL');
    }
    assert.equal(w.sent.length, 0);
  } finally { w.restore(); }
});

test(`at most ${EMAILS_PER_DAY} emails a day per invitation`, async () => {
  const w = await world();
  try {
    for (let i = 0; i < EMAILS_PER_DAY; i++) assert.equal((await call({ email: 'a@example.com' })).status, 200);
    const res = await call({ email: 'a@example.com' });
    assert.equal(res.status, 429);
    assert.equal(w.sent.length, EMAILS_PER_DAY);
  } finally { w.restore(); }
});

test('when the provider refuses or email is not set up, the couple gets a plain message and no account details', async () => {
  let w = await world({ resendStatus: 401 });
  try {
    const res = await call({ email: 'a@example.com' });
    assert.equal(res.status, 502);
    const text = JSON.stringify(await res.json());
    assert.ok(!/re_test|account abc|API key/i.test(text), text);
  } finally { w.restore(); }
  w = await world();
  try {
    const res = await call({ email: 'a@example.com' }, EDIT, { RESEND_API_KEY: '' });
    assert.equal(res.status, 503);
    assert.equal(w.sent.length, 0);
  } finally { w.restore(); }
});

test('the email escapes the couple\'s names and reads without a title', () => {
  const { html, subject } = editLinkEmail({ title: '<b>A</b> & "B"', link: 'https://invitestudio.co/edit#t' });
  assert.ok(!html.includes('<b>A</b>'));
  assert.ok(html.includes('&lt;b&gt;A&lt;/b&gt; &amp; &quot;B&quot;'));
  assert.match(subject, /<b>A<\/b>/, 'the subject is plain text, sent as is');
  assert.match(editLinkEmail({ title: '', link: 'x' }).subject, /your wedding invitation/);
  assert.equal(validEmail(' x@y.co '), 'x@y.co');
});

test('the email says what the link does, that it is not for guests, and how to get help', () => {
  const link = 'https://invitestudio.co/edit#t';
  const { subject, text, html } = editLinkEmail({ title: 'Ananya & Rohan', link });
  assert.equal(subject, 'Your private edit link for Ananya & Rohan');
  assert.ok(html.includes('>Continue editing</a>'), 'the button says it edits, not views');
  assert.ok(!/Open my invitation/.test(html), 'the old view-sounding label is gone');
  for (const body of [text, html]) {
    assert.match(body, /Keep this link private/i);
    assert.match(body, /don.t forward this email/);
    assert.match(body, /Publish or Share in the editor/, 'points guests to their own link');
    assert.match(body, /reply to this email/, 'a lost or leaked link has a way back');
  }
  // The privacy note sits right after the button, before the copy-this-link fallback.
  assert.ok(html.indexOf('Keep this link private') < html.indexOf('Button not working?'));
  assert.ok(html.indexOf('>Continue editing</a>') < html.indexOf('Keep this link private'));
});

test('the email carries a hidden preview line and the basics mail apps need', () => {
  const { html } = editLinkEmail({ title: 'Ananya & Rohan', link: 'https://invitestudio.co/edit#t' });
  const pre = html.indexOf(EDIT_LINK_PREHEADER);
  assert.ok(pre > -1 && pre < html.indexOf('InviteStudio</td>'), 'the preheader comes before any visible text');
  assert.match(html, /<html lang="en"/);
  assert.match(html, /<meta name="viewport"/);
  assert.match(html, /<meta name="color-scheme" content="light">/);
  assert.match(html, /<title>Your private edit link for Ananya &amp; Rohan<\/title>/);
  assert.match(html, /bgcolor="#1f4d3a"/, 'the button keeps its colour where padding on links is ignored');
});
