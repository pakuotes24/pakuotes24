-- Pakuotes24: vienkartinis Supabase paruošimas.
-- Nukopijuokite viską į Supabase → SQL Editor → New query → Run.

create table if not exists public.records (
  id          text primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind        text not null,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null,
  deleted     boolean not null default false,
  server_at   timestamptz not null default clock_timestamp()
);

create index if not exists records_user_server_at on public.records (user_id, server_at);

-- Serveris pats pažymi, kada įrašas pasikeitė, ir neleidžia senesnei versijai perrašyti naujesnės.
create or replace function public.records_touch() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.server_at := clock_timestamp();
  return new;
end $$;

drop trigger if exists records_touch on public.records;
create trigger records_touch before insert or update on public.records
  for each row execute function public.records_touch();

-- Kiekvienas vartotojas mato tik savo duomenis.
alter table public.records enable row level security;

drop policy if exists "own records" on public.records;
create policy "own records" on public.records
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
