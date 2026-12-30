-- Plenitude à Mesa: segunda frente do app (mesas-postas de evangelização).
-- Dados separados do Realizações: pessoas (palestrantes e convidados),
-- eventos da noite e os vínculos de quem vai em cada evento/mesa.
-- Estoque e agenda são compartilhados com a outra frente e não moram aqui.

create table if not exists public.mesa_people (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('speaker', 'guest')),
  name text not null,
  whatsapp text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.mesa_events (
  id uuid primary key default gen_random_uuid(),
  theme text not null,
  event_date date,
  event_time time,
  venue text,
  colors text,
  foods text,
  program text,
  tables_count integer,
  guests_per_table integer,
  notes text,
  status text not null default 'planned' check (status in ('planned', 'done', 'cancelled')),
  created_at timestamptz not null default now()
);

create table if not exists public.mesa_event_guests (
  event_id uuid not null references public.mesa_events(id) on delete cascade,
  person_id uuid not null references public.mesa_people(id) on delete cascade,
  table_number integer,
  primary key (event_id, person_id)
);

create table if not exists public.mesa_event_speakers (
  event_id uuid not null references public.mesa_events(id) on delete cascade,
  person_id uuid not null references public.mesa_people(id) on delete cascade,
  topic text,
  primary key (event_id, person_id)
);

alter table public.mesa_people enable row level security;
alter table public.mesa_events enable row level security;
alter table public.mesa_event_guests enable row level security;
alter table public.mesa_event_speakers enable row level security;

drop policy if exists mesa_people_all on public.mesa_people;
create policy mesa_people_all on public.mesa_people for all to authenticated using (true) with check (true);
drop policy if exists mesa_events_all on public.mesa_events;
create policy mesa_events_all on public.mesa_events for all to authenticated using (true) with check (true);
drop policy if exists mesa_event_guests_all on public.mesa_event_guests;
create policy mesa_event_guests_all on public.mesa_event_guests for all to authenticated using (true) with check (true);
drop policy if exists mesa_event_speakers_all on public.mesa_event_speakers;
create policy mesa_event_speakers_all on public.mesa_event_speakers for all to authenticated using (true) with check (true);
