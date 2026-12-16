create table if not exists public.rpg_characters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null default 'Wanderer' check (char_length(name) between 1 and 18),
  level integer not null default 1 check (level between 1 and 1000),
  xp integer not null default 0 check (xp between 0 and 99),
  health integer not null default 100 check (health between 0 and 100),
  position_x double precision not null default 0 check (position_x between -10000 and 10000),
  position_z double precision not null default 0 check (position_z between -10000 and 10000),
  quest_state text not null default 'available' check (quest_state in ('available','active','complete')),
  stalker_defeated boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rpg_inventory (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_key text not null check (char_length(item_key) between 1 and 80),
  quantity integer not null default 0 check (quantity between 0 and 9999),
  metadata jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, item_key)
);

create table if not exists public.rpg_quest_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  quest_key text not null check (char_length(quest_key) between 1 and 100),
  status text not null default 'available' check (status in ('available','active','complete')),
  progress jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, quest_key)
);

alter table public.rpg_characters enable row level security;
alter table public.rpg_inventory enable row level security;
alter table public.rpg_quest_progress enable row level security;

grant select, insert, update on public.rpg_characters to authenticated;
grant select, insert, update, delete on public.rpg_inventory to authenticated;
grant select, insert, update, delete on public.rpg_quest_progress to authenticated;

drop policy if exists "players read own character" on public.rpg_characters;
create policy "players read own character" on public.rpg_characters
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "players create own character" on public.rpg_characters;
create policy "players create own character" on public.rpg_characters
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "players update own character" on public.rpg_characters;
create policy "players update own character" on public.rpg_characters
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "players manage own inventory" on public.rpg_inventory;
create policy "players manage own inventory" on public.rpg_inventory
  for all to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "players manage own quest progress" on public.rpg_quest_progress;
create policy "players manage own quest progress" on public.rpg_quest_progress
  for all to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "authenticated RPG players read world channel" on realtime.messages;
create policy "authenticated RPG players read world channel" on realtime.messages
  for select to authenticated using (
    (select realtime.topic()) = 'rpg:world:shattered-vale'
    and extension in ('broadcast','presence')
  );

drop policy if exists "authenticated RPG players publish world channel" on realtime.messages;
create policy "authenticated RPG players publish world channel" on realtime.messages
  for insert to authenticated with check (
    (select realtime.topic()) = 'rpg:world:shattered-vale'
    and extension in ('broadcast','presence')
  );
