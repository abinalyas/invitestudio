-- The copy of an invitation that guests see. "Make it live" and "Update live page" take it from the draft; saving the draft
-- no longer changes the live page (functions/_shared/live.js). A published invitation without a copy (published before
-- this migration) is shown from its draft, as before, until its next update.
--
-- Safe to run more than once. The site works before and after it: until it is run, publishing skips the copy and guests
-- keep seeing the draft.
alter table public.weddings
  add column if not exists live_snapshot jsonb,
  add column if not exists live_snapshot_at timestamptz;

comment on column public.weddings.live_snapshot is
  'What guests see: { v, fields: { template_id, name, category, title, event_date, location, message, story, hosts, locale, theme, content, sections, intro_settings, animation_settings }, photos: [{ id, alt, slot }] }, taken at Make it live / Update live page. Reply settings are always read from preferences.';
comment on column public.weddings.live_snapshot_at is 'When live_snapshot was last taken.';

-- Invitations that are live now get their copy from their current draft, so from this moment their later edits wait for
-- "Update live page" like every other one (without this, they would keep going live on every save).
update public.weddings w
set live_snapshot = jsonb_build_object(
      'v', 1,
      'fields', jsonb_build_object(
        'template_id', w.template_id, 'name', w.name, 'category', w.category, 'title', w.title, 'event_date', w.event_date,
        'location', w.location, 'message', w.message, 'story', w.story, 'hosts', w.hosts, 'locale', w.locale, 'theme', w.theme,
        'content', w.content, 'sections', w.sections, 'intro_settings', w.intro_settings, 'animation_settings', w.animation_settings
      ),
      'photos', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'id', p.id,
                 'alt', coalesce(p.alt, ''),
                 'slot', case when p.metadata->>'slot' in ('hero', 'story', 'venue', 'gallery') then p.metadata->>'slot' else '' end
               ) order by p.sort_order asc, p.created_at asc)
        from public.wedding_photos p
        where p.wedding_id = w.id and p.full_key is not null
      ), '[]'::jsonb)
    ),
    live_snapshot_at = now()
where w.status = 'published' and w.live_snapshot is null;
