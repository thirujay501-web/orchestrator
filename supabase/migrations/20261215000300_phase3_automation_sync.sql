-- Cloud sync: tombstones let deletes replicate safely across signed-in devices.
alter table public.app_records add column if not exists deleted_at timestamptz;
create index if not exists app_records_workspace_updated_idx on public.app_records(workspace_id, updated_at desc);
do $$
begin
  alter publication supabase_realtime add table public.app_records;
exception when duplicate_object then null;
end $$;
