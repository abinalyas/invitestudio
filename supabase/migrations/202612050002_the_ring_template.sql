-- InviteStudio: register The Ring template so weddings.template_id accepts it.
-- Matches the frontend catalogue entry added in index.html. Safe to run more than once.
-- Apply in the Supabase SQL Editor (production) before deploying the frontend change.

insert into public.templates (id, slug, name, category, style, description, metadata)
values
  ('the-ring', 'the-ring', 'The Ring', 'Wedding', 'Luxury',
   'One 3D ring stays with your guests through the whole invitation: your names engraved inside the band, each event seen through it, and a second ring that links with it when they reply.', '{"source":"frontend-catalogue","renderer":"packaged"}'::jsonb)
on conflict (id) do nothing;
