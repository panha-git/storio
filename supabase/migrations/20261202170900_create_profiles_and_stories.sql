create type public.story_visibility as enum ('private', 'unlisted', 'public');
create type public.story_status as enum ('draft', 'published');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Story keeper'
    check (char_length(display_name) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  title text not null default ''
    check (char_length(title) <= 120),
  body text not null default ''
    check (char_length(body) <= 10000),
  memory_date date,
  visibility public.story_visibility not null default 'private',
  status public.story_status not null default 'draft',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint stories_published_content
    check (
      status <> 'published'
      or (btrim(title) <> '' and btrim(body) <> '')
    )
);

create index stories_owner_updated_at_idx
  on public.stories (owner_id, updated_at desc);

create index stories_public_published_at_idx
  on public.stories (published_at desc)
  where visibility = 'public' and status = 'published';

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create function public.set_story_timestamps()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();

  if tg_op = 'INSERT' then
    if new.status = 'published' then
      new.published_at := pg_catalog.now();
    end if;
  elsif new.status = 'published' and old.status <> 'published' then
    new.published_at := pg_catalog.now();
  elsif new.status <> 'published' then
    new.published_at := null;
  end if;

  return new;
end;
$$;

create trigger stories_set_timestamps
before insert or update on public.stories
for each row execute function public.set_story_timestamps();

create function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    pg_catalog.left(
      coalesce(nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'display_name'), ''), 'Story keeper'),
      80
    )
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

alter table public.profiles enable row level security;
alter table public.stories enable row level security;

grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

create policy "profiles_select_own"
on public.profiles for select
to authenticated
using (id = (select auth.uid()));

create policy "profiles_update_own"
on public.profiles for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

grant select on public.stories to anon, authenticated;
grant insert (title, body, memory_date, visibility) on public.stories to authenticated;
grant update (title, body, memory_date, visibility) on public.stories to authenticated;
grant delete on public.stories to authenticated;

create policy "stories_read_public_published"
on public.stories for select
to anon, authenticated
using (visibility = 'public' and status = 'published');

create policy "stories_owner_read"
on public.stories for select
to authenticated
using (owner_id = (select auth.uid()));

create policy "stories_owner_insert_draft"
on public.stories for insert
to authenticated
with check (
  owner_id = (select auth.uid())
  and status = 'draft'
);

create policy "stories_owner_update_draft"
on public.stories for update
to authenticated
using (owner_id = (select auth.uid()))
with check (
  owner_id = (select auth.uid())
  and status = 'draft'
);

create policy "stories_owner_delete"
on public.stories for delete
to authenticated
using (owner_id = (select auth.uid()));
