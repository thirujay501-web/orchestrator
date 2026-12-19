-- Enable Supabase Cron and pg_net for the Orchestrator Revenue Engine worker.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
