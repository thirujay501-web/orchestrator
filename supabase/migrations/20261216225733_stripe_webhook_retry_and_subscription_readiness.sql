alter table public.stripe_webhook_events
  alter column processed_at drop not null;

drop policy if exists "Users can read their own billing subscription" on public.billing_subscriptions;
create policy "Users can read their own billing subscription"
  on public.billing_subscriptions for select
  to authenticated
  using ((select auth.uid()) = user_id);
