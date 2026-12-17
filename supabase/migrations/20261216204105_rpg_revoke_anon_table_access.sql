revoke all on table public.rpg_characters, public.rpg_inventory, public.rpg_quest_progress from anon;
revoke all on table public.rpg_characters, public.rpg_inventory, public.rpg_quest_progress from public;

grant select, insert, update on table public.rpg_characters to authenticated;
grant select, insert, update, delete on table public.rpg_inventory to authenticated;
grant select, insert, update, delete on table public.rpg_quest_progress to authenticated;
