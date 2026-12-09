/* Browser-safe client for the server-side wedding API.
 *
 * This file contains no Supabase secret and never calls the database directly.
 * The edit token is supplied at runtime by the create response or an edit
 * link; it is not embedded in the public frontend bundle.
 */
(function exposeInviteStudioApi() {
  const base = (window.INVITESTUDIO_API_BASE || '/api').replace(/\/$/, '');
  const localHost = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
  const enabled = !localHost || window.INVITESTUDIO_API_ENABLED === true;

  async function request(path, options = {}) {
    const response = await fetch(`${base}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(body?.error?.message || 'Request failed.');
      error.code = body?.error?.code;
      error.fields = body?.error?.fields;
      error.status = response.status;
      throw error;
    }
    return body;
  }

  window.inviteStudioApi = Object.freeze({
    enabled,
    createWedding(input, idempotencyKey) {
      const headers = idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {};
      return request('/weddings', { method: 'POST', headers, body: JSON.stringify(input) });
    },
    getWedding(id, editToken) {
      return request(`/weddings/${encodeURIComponent(id)}`, {
        headers: { Authorization: `Bearer ${editToken}` }
      });
    },
    getWeddingByEditToken(editToken) {
      return request('/edit-links', { method: 'POST', body: JSON.stringify({ token: editToken }) });
    },
    // keepalive lets a save started while the page is closing or hidden finish.
    updateWedding(id, editToken, patch, options = {}) {
      return request(`/weddings/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${editToken}` },
        body: JSON.stringify(patch),
        keepalive: options.keepalive === true
      });
    },
    deleteWedding(id, editToken) {
      return request(`/weddings/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${editToken}` }
      });
    },
    regenerateEditToken(id, editToken) {
      return request(`/weddings/${encodeURIComponent(id)}/edit-token`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${editToken}` }
      });
    },
    emailEditLink(id, editToken, email) {
      return request(`/weddings/${encodeURIComponent(id)}/email-link`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${editToken}` },
        body: JSON.stringify({ email })
      });
    },
    revokeEditTokens(id, editToken) {
      return request(`/weddings/${encodeURIComponent(id)}/edit-token/revoke`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${editToken}` }
      });
    },
    publishWedding(id, editToken, version, slug, options = {}) {
      const body = { version, slug, ...(options.confirmSlugChange ? { confirmSlugChange: true } : {}) };
      return request(`/weddings/${encodeURIComponent(id)}/publish`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${editToken}` },
        body: JSON.stringify(body)
      });
    },
    // Paying to publish (docs/PRICING_PLAN.md). The browser sends neither an amount nor a country: the server works out both.
    startCheckout(id, editToken, contact) {
      // Only the buyer's name, email and optional phone (and the reminders tick) go with it, never a price.
      const body = contact ? { name: contact.name, email: contact.email, phone: contact.phone || '', marketing: contact.marketing === true } : {};
      return request(`/weddings/${encodeURIComponent(id)}/checkout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${editToken}` },
        body: JSON.stringify(body)
      });
    },
    // A promo code instead of a payment: the server checks it and unlocks publishing, or says why not. Nothing here is believed.
    redeemPromoCode(id, editToken, code) {
      return request(`/weddings/${encodeURIComponent(id)}/promo`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${editToken}` },
        body: JSON.stringify({ code })
      });
    },
    // Asks the server whether a payment is done (the server asks the payment service; nothing here is believed).
    verifyPayment(id, editToken, paymentId) {
      return request(`/weddings/${encodeURIComponent(id)}/payments/${encodeURIComponent(paymentId)}/verify`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${editToken}` },
        body: JSON.stringify({})
      });
    },
    checkSlugAvailability(id, editToken, slug) {
      return request(`/weddings/${encodeURIComponent(id)}/slug-availability?slug=${encodeURIComponent(slug)}`, {
        headers: { Authorization: `Bearer ${editToken}` }
      });
    },
    unpublishWedding(id, editToken, version) {
      return request(`/weddings/${encodeURIComponent(id)}/unpublish`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${editToken}` },
        body: JSON.stringify({ version })
      });
    },
    // Draft preview links (docs/DRAFT_PREVIEW.md): make a new one (the old one stops working), turn it off, or open a draft by one.
    createPreviewLink(id, editToken) {
      return request(`/weddings/${encodeURIComponent(id)}/preview-link`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${editToken}` },
        body: JSON.stringify({})
      });
    },
    stopPreviewLink(id, editToken) {
      return request(`/weddings/${encodeURIComponent(id)}/preview-link`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${editToken}` }
      });
    },
    getDraftPreview(previewToken) {
      return request('/draft-previews', { method: 'POST', body: JSON.stringify({ token: previewToken }) });
    },
    getPublishedWedding(slug) {
      return request(`/public-weddings/${encodeURIComponent(slug)}`);
    },
    // Guest replies. The change token is the guest's private link; the edit token is the couple's.
    submitRsvp(slug, reply) {
      return request(`/public-weddings/${encodeURIComponent(slug)}/rsvp`, { method: 'POST', body: JSON.stringify(reply) });
    },
    getRsvp(slug, changeToken) {
      return request(`/public-weddings/${encodeURIComponent(slug)}/rsvp/${encodeURIComponent(changeToken)}`);
    },
    changeRsvp(slug, changeToken, reply) {
      return request(`/public-weddings/${encodeURIComponent(slug)}/rsvp/${encodeURIComponent(changeToken)}`, { method: 'PUT', body: JSON.stringify(reply) });
    },
    listRsvps(id, editToken) {
      return request(`/weddings/${encodeURIComponent(id)}/rsvps`, { headers: { Authorization: `Bearer ${editToken}` } });
    },
    // When the website is kept until (the editor's notice). Asking also records the date the couple is shown.
    getRetention(id, editToken) {
      return request(`/weddings/${encodeURIComponent(id)}/retention`, { headers: { Authorization: `Bearer ${editToken}` } });
    },
    // Photos. The upload is a multipart form (the browser sets its content type); the rest is JSON.
    listMedia(id, editToken) {
      return request(`/weddings/${encodeURIComponent(id)}/media`, { headers: { Authorization: `Bearer ${editToken}` } });
    },
    async uploadMedia(id, editToken, form) {
      const response = await fetch(`${base}/weddings/${encodeURIComponent(id)}/media`, {
        method: 'POST', headers: { Authorization: `Bearer ${editToken}` }, body: form
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(body?.error?.message || 'Upload failed.');
        error.code = body?.error?.code; error.fields = body?.error?.fields; error.status = response.status;
        throw error;
      }
      return body;
    },
    // The picture link previews show (names and date on the design), drawn in the browser. A JPEG blob, replaced each time.
    async uploadSharePreview(id, editToken, blob) {
      const response = await fetch(`${base}/weddings/${encodeURIComponent(id)}/share-preview`, {
        method: 'PUT', headers: { Authorization: `Bearer ${editToken}`, 'Content-Type': 'image/jpeg' }, body: blob
      });
      if (!response.ok) { const error = new Error('Could not save the preview picture.'); error.status = response.status; throw error; }
      return true;
    },
    reorderMedia(id, editToken, order) {
      return request(`/weddings/${encodeURIComponent(id)}/media`, { method: 'PATCH', headers: { Authorization: `Bearer ${editToken}` }, body: JSON.stringify({ order }) });
    },
    updateMedia(id, editToken, photoId, patch) {
      return request(`/weddings/${encodeURIComponent(id)}/media/${encodeURIComponent(photoId)}`, { method: 'PATCH', headers: { Authorization: `Bearer ${editToken}` }, body: JSON.stringify(patch) });
    },
    deleteMedia(id, editToken, photoId) {
      return request(`/weddings/${encodeURIComponent(id)}/media/${encodeURIComponent(photoId)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${editToken}` } });
    },
    deleteRsvp(id, editToken, rsvpId) {
      return request(`/weddings/${encodeURIComponent(id)}/rsvps/${encodeURIComponent(rsvpId)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${editToken}` } });
    }
  });
})();
