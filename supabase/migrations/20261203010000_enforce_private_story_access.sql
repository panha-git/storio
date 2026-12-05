begin;

drop policy if exists "stories_read_public_published" on public.stories;

revoke all privileges on table public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

revoke all privileges on table public.stories from public, anon, authenticated;
grant select on public.stories to authenticated;
grant insert (title, body, memory_date, visibility) on public.stories to authenticated;
grant update (title, body, memory_date, visibility) on public.stories to authenticated;
grant delete on public.stories to authenticated;

drop policy if exists "stories_owner_insert_draft" on public.stories;
create policy "stories_owner_insert_draft"
on public.stories for insert
to authenticated
with check (
  owner_id = (select auth.uid())
  and status = 'draft'
  and visibility = 'private'
);

drop policy if exists "stories_owner_update_draft" on public.stories;
create policy "stories_owner_update_draft"
on public.stories for update
to authenticated
using (owner_id = (select auth.uid()))
with check (
  owner_id = (select auth.uid())
  and status = 'draft'
  and visibility = 'private'
);

alter table public.stories
  add constraint stories_private_drafts_only
  check (visibility = 'private' and status = 'draft')
  not valid;

commit;
