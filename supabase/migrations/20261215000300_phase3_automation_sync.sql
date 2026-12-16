-- Phase 3: scheduled AI jobs, realtime replication and soft-delete metadata.
alter table public.app_records add column if not exists deleted_at timestamptz;
create index if not exists app_records_workspace_updated_idx on public.app_records(workspace_id, updated_at desc);
create index if not exists automation_jobs_due_idx on public.automation_jobs(status, run_at);
do $$
begin
  alter publication supabase_realtime add table public.app_records;
exception when duplicate_object then null;
end $$;
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end; $$;
drop trigger if exists app_records_set_updated_at on public.app_records;
create trigger app_records_set_updated_at before update on public.app_records for each row execute function public.set_updated_at();
drop trigger if exists automation_jobs_set_updated_at on public.automation_jobs;
create trigger automation_jobs_set_updated_at before update on public.automation_jobs for each row execute function public.set_updated_at();
