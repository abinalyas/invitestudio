-- InviteStudio: register The Love Letter template so weddings.template_id accepts it.
-- Matches the frontend catalogue entry added in index.html. Safe to run more than once.
-- Apply in the Supabase SQL Editor (production) before deploying the frontend change.

insert into public.templates (id, slug, name, category, style, description, metadata)
values
  ('love-letter', 'love-letter', 'The Love Letter', 'Wedding', 'Modern',
   'A typewriter writes your invitation as guests scroll: the paper feeds up and each line is typed with soft key clicks and a bell. Your story, the itinerary and your photos come out on one long letter, and the machine slides away for the reply.', '{"source":"frontend-catalogue","renderer":"packaged"}'::jsonb)
on conflict (id) do nothing;
