-- Phase 2: tighten cloud workspace metadata and query performance.
-- Safe to re-run; does not remove existing customer data.
create index if not exists app_records_workspace_updated_idx
  on public.app_records(workspace_id, updated_at desc);
create index if not exists storage_objects_bucket_name_idx
  on storage.objects(bucket_id, name);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists workspaces_set_updated_at on public.workspaces;
create trigger workspaces_set_updated_at before update on public.workspaces
for each row execute function public.set_updated_at();

drop trigger if exists app_records_set_updated_at on public.app_records;
create trigger app_records_set_updated_at before update on public.app_records
for each row execute function public.set_updated_at();

drop trigger if exists automation_jobs_set_updated_at on public.automation_jobs;
create trigger automation_jobs_set_updated_at before update on public.automation_jobs
for each row execute function public.set_updated_at();

update storage.buckets
set public = false, file_size_limit = 10485760
where id = 'orchestrator-assets';
