-- InviteStudio: register The Music Box template so weddings.template_id accepts it.
-- Matches the frontend catalogue entry added in index.html. Safe to run more than once.
-- Apply in the Supabase SQL Editor (production) before deploying the frontend change.

insert into public.templates (id, slug, name, category, style, description, metadata)
values
  ('music-box', 'music-box', 'The Music Box', 'Wedding', 'Luxury',
   'A wooden music box winds open as guests scroll: the lid lifts, your song plays and two small figures turn inside, reflected in the lid''s mirror. Your events come out as punched music cards, photos sit in brass mirrors, and the figures dance when guests reply.', '{"source":"frontend-catalogue","renderer":"packaged"}'::jsonb)
on conflict (id) do nothing;
