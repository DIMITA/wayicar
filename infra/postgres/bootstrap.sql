-- Runs once at first container start (mounted to /docker-entrypoint-initdb.d/)

create extension if not exists pgcrypto;

-- Drizzle migrations create the waitlist + notif_log tables.
-- The trigger that emits pg_notify is bootstrapped here because Drizzle does not
-- represent CREATE TRIGGER cleanly.
create or replace function public.notify_waitlist_inserted()
  returns trigger language plpgsql as $$
begin
  perform pg_notify('waitlist_inserted', '');
  return new;
end $$;
