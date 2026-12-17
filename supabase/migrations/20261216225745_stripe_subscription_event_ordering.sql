alter table public.billing_subscriptions
  add column if not exists stripe_event_created bigint not null default 0;

create or replace function public.upsert_billing_subscription_from_stripe(
  p_user_id uuid,
  p_stripe_customer_id text,
  p_stripe_subscription_id text,
  p_status text,
  p_price_id text,
  p_current_period_end timestamptz,
  p_cancel_at_period_end boolean,
  p_event_created bigint
)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.billing_subscriptions (
    user_id,
    stripe_customer_id,
    stripe_subscription_id,
    status,
    price_id,
    current_period_end,
    cancel_at_period_end,
    stripe_event_created,
    updated_at
  )
  values (
    p_user_id,
    p_stripe_customer_id,
    p_stripe_subscription_id,
    p_status,
    p_price_id,
    p_current_period_end,
    p_cancel_at_period_end,
    p_event_created,
    now()
  )
  on conflict (user_id) do update set
    stripe_customer_id = excluded.stripe_customer_id,
    stripe_subscription_id = excluded.stripe_subscription_id,
    status = excluded.status,
    price_id = excluded.price_id,
    current_period_end = excluded.current_period_end,
    cancel_at_period_end = excluded.cancel_at_period_end,
    stripe_event_created = excluded.stripe_event_created,
    updated_at = now()
  where public.billing_subscriptions.stripe_event_created <= excluded.stripe_event_created;
$$;

revoke all on function public.upsert_billing_subscription_from_stripe(
  uuid, text, text, text, text, timestamptz, boolean, bigint
) from public, anon, authenticated;
grant execute on function public.upsert_billing_subscription_from_stripe(
  uuid, text, text, text, text, timestamptz, boolean, bigint
) to service_role;
