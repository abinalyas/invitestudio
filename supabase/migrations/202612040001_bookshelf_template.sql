-- InviteStudio: register the Bookshelf template so weddings.template_id accepts it.
-- Matches the frontend catalogue entry added in index.html. Safe to run more than once.
-- Apply in the Supabase SQL Editor (production) before deploying the frontend change.

insert into public.templates (id, slug, name, category, style, description, metadata)
values
  ('bookshelf', 'bookshelf', 'Bookshelf', 'Wedding', 'Modern',
   'A shelf of hardcover volumes, one for each part of your day: guests pull a book from the shelf, open the cover and turn its pages.', '{"source":"frontend-catalogue","renderer":"packaged"}'::jsonb)
on conflict (id) do nothing;
