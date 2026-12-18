-- Pakuotes24: vienkartinis Supabase paruošimas.
-- Nukopijuokite viską į Supabase → SQL Editor → New query → Run.
-- Jei gaunate klaidą "Expected: an object type after CREATE, found: function",
-- paleiskite tik 1 ir 3 dalis, o funkciją ir trigerį (2 dalis) sukurkite per
-- Database → Functions ir Database → Triggers (žr. README.md).

-- 1 dalis: lentelė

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

-- 2 dalis: funkcija ir trigeris.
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

-- 3 dalis: prieigos taisyklės.
-- Nauji Supabase projektai patys nesuteikia teisių naujoms lentelėms, todėl suteikiame jas aiškiai.
grant select, insert, update, delete on table public.records to authenticated;

-- Kiekvienas vartotojas mato tik savo duomenis.
alter table public.records enable row level security;

drop policy if exists "own records" on public.records;
create policy "own records" on public.records
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
