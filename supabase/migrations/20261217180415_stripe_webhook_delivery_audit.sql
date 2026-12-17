alter table public.stripe_webhook_events
  add column if not exists object_id text,
  add column if not exists event_created bigint,
  add column if not exists livemode boolean,
  add column if not exists last_error text;

create index if not exists stripe_webhook_events_type_created_idx
  on public.stripe_webhook_events (type, event_created desc);

create index if not exists stripe_webhook_events_unprocessed_idx
  on public.stripe_webhook_events (processed_at)
  where processed_at is null;
