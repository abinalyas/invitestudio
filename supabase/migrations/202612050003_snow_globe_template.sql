-- InviteStudio: register The Snow Globe template so weddings.template_id accepts it.
-- Matches the frontend catalogue entry added in index.html. Safe to run more than once.
-- Apply in the Supabase SQL Editor (production) before deploying the frontend change.

insert into public.templates (id, slug, name, category, style, description, metadata)
values
  ('snow-globe', 'snow-globe', 'The Snow Globe', 'Wedding', 'Luxury',
   'A glass snow globe holds your world: the scene you pick, with petals drifting and your initials on the base. It turns as guests scroll, to the café where your story began and your venue at dusk, and bursts into gold when they reply.', '{"source":"frontend-catalogue","renderer":"packaged"}'::jsonb)
on conflict (id) do nothing;
