alter table public.stripe_webhook_events
  add column if not exists related_subscription_id text;

create index if not exists stripe_webhook_events_related_subscription_idx
  on public.stripe_webhook_events (related_subscription_id)
  where related_subscription_id is not null;
