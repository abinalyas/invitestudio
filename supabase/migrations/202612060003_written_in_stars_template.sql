-- InviteStudio: register Written in the Stars so weddings.template_id accepts it.
-- Matches the frontend catalogue entry added in index.html. Safe to run more than once.
-- Apply in the Supabase SQL Editor (production) before deploying the frontend change.

insert into public.templates (id, slug, name, category, style, description, metadata)
values
  ('written-in-stars', 'written-in-stars', 'Written in the Stars', 'Wedding', 'Romantic',
   'Your initials are drawn in the night sky as a constellation, star by star. As guests scroll it rises to keep watch: your date sits in a heart of stars, your story is a line of stars, photos glow like moons, and the constellation comes back down over your names at the end.', '{"source":"frontend-catalogue","renderer":"packaged"}'::jsonb)
on conflict (id) do nothing;
