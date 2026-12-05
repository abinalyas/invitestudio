-- InviteStudio: register the Boarding Pass template so weddings.template_id accepts it.
-- Matches the frontend catalogue entry added in index.html. Safe to run more than once.
-- Apply in the Supabase SQL Editor (production) before deploying the frontend change.

insert into public.templates (id, slug, name, category, style, description, metadata)
values
  ('boarding-pass', 'boarding-pass', 'Boarding Pass', 'Wedding', 'Modern',
   'The invitation is each guest''s own boarding pass: the ticket slides out of its sleeve, your story stacks up as old stubs, events land as passport stamps and photos drift past a plane window.', '{"source":"frontend-catalogue","renderer":"packaged"}'::jsonb)
on conflict (id) do nothing;
