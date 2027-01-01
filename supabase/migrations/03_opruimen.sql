-- Wist elk uur de toestelnummers waarvan de wachttijd voorbij is, en de gehashte adressen van mislukte pogingen, zodat ze nooit 24 uur oud worden.
-- Draait alleen op Supabase (pg_cron zit niet in de lokale testdatabase).
create extension if not exists pg_cron;
select cron.schedule('wki-opruimen', '17 * * * *', $$delete from prive.pogingen where tijd < now() - interval '22 hours'; delete from prive.toestellen where tijd < now() - prive.wachttijd()$$);
