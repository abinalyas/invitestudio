-- A published (paid) invitation now stays online until 4 months after its last event date, up from 2. The end date is worked out
-- live from templates.retention_months (public.wedding_ends_on), so this moves every live invitation's date out at once; a date
-- a couple was already shown is never brought forward. The cap of max_months_from_publish after first publishing is unchanged.
-- Drafts are not affected (they are removed after draft_idle_days without a change).
--
-- Safe to run more than once.
alter table public.templates alter column retention_months set default 4;
update public.templates set retention_months = 4 where retention_months < 4;

-- The cap after first publishing moves from 8 to 12 months, so a couple who publishes up to 8 months ahead still gets the full
-- 4 months after the event (with 8, someone publishing 6 months ahead would have closed 2 months after it).
alter table public.templates alter column max_months_from_publish set default 12;
update public.templates set max_months_from_publish = 12 where max_months_from_publish is not null and max_months_from_publish < 12;
