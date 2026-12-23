-- Run this once in the Supabase SQL editor.

-- One row per job, shift, pay stub or setting.
create table public.records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('job', 'shift', 'stub', 'state')),
  id text not null check (char_length(id) <= 100),
  data jsonb not null check (octet_length(data::text) <= 4000),
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, id)
);

-- People can only see and change their own rows.
alter table public.records enable row level security;

create policy "Own records only" on public.records
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.records from anon, authenticated;
grant select, insert, update, delete on public.records to authenticated;

-- Lets someone delete their own account. Their records go with it.
create function public.delete_my_account() returns void
  language sql security definer set search_path = ''
  as $$ delete from auth.users where id = auth.uid(); $$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
