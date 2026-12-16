-- Harden workspace authorization and keep the SECURITY DEFINER helper out of the exposed API schema.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;
alter function public.is_workspace_member(uuid) set schema private;
revoke all on function private.is_workspace_member(uuid) from public, anon;
grant execute on function private.is_workspace_member(uuid) to authenticated;

drop policy if exists "workspace members can read workspace" on public.workspaces;
create policy "workspace members can read workspace" on public.workspaces
for select to authenticated using (private.is_workspace_member(id));

drop policy if exists "members read membership" on public.workspace_members;
create policy "members read membership" on public.workspace_members
for select to authenticated using (user_id = (select auth.uid()) or private.is_workspace_member(workspace_id));

drop policy if exists "workspace owners manage membership" on public.workspace_members;
create policy "workspace owners insert membership" on public.workspace_members
for insert to authenticated with check (exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = (select auth.uid())));
create policy "workspace owners update membership" on public.workspace_members
for update to authenticated
using (exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = (select auth.uid())))
with check (exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = (select auth.uid())));
create policy "workspace owners delete membership" on public.workspace_members
for delete to authenticated using (exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = (select auth.uid())));

drop policy if exists "workspace members read app records" on public.app_records;
create policy "workspace members read app records" on public.app_records
for select to authenticated using (private.is_workspace_member(workspace_id));
drop policy if exists "workspace members create app records" on public.app_records;
create policy "workspace members create app records" on public.app_records
for insert to authenticated with check (private.is_workspace_member(workspace_id) and created_by = (select auth.uid()));
drop policy if exists "workspace members update app records" on public.app_records;
create policy "workspace members update app records" on public.app_records
for update to authenticated using (private.is_workspace_member(workspace_id))
with check (private.is_workspace_member(workspace_id));
drop policy if exists "workspace members delete app records" on public.app_records;
create policy "workspace members delete app records" on public.app_records
for delete to authenticated using (private.is_workspace_member(workspace_id));

drop policy if exists "workspace members read jobs" on public.automation_jobs;
create policy "workspace members read jobs" on public.automation_jobs
for select to authenticated using (private.is_workspace_member(workspace_id));
drop policy if exists "workspace members enqueue jobs" on public.automation_jobs;
create policy "workspace members enqueue jobs" on public.automation_jobs
for insert to authenticated with check (private.is_workspace_member(workspace_id) and created_by = (select auth.uid()));
drop policy if exists "workspace members cancel queued jobs" on public.automation_jobs;
create policy "workspace members cancel queued jobs" on public.automation_jobs
for update to authenticated using (private.is_workspace_member(workspace_id) and status = 'queued')
with check (private.is_workspace_member(workspace_id));

create index if not exists app_records_created_by_idx on public.app_records(created_by);
create index if not exists automation_jobs_created_by_idx on public.automation_jobs(created_by);
create index if not exists automation_jobs_workspace_idx on public.automation_jobs(workspace_id);
create index if not exists workspaces_owner_idx on public.workspaces(owner_id);
