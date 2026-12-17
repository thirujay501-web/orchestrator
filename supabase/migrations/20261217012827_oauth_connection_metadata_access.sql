-- Allow authenticated users to read only non-secret connection metadata.
-- Encrypted OAuth token columns remain inaccessible to browser clients.
revoke all on public.oauth_connections from anon, authenticated;
grant select (id, workspace_id, provider, account_handle, external_account_id, scopes, expires_at, status, created_at, updated_at)
  on public.oauth_connections to authenticated;
drop policy if exists "Workspace members view connection metadata" on public.oauth_connections;
create policy "Workspace members view connection metadata" on public.oauth_connections
  for select to authenticated using (private.is_workspace_member(workspace_id));
