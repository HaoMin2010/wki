-- Maakt jouw account beheerder. Maak eerst in Supabase bij Authentication > Users een gebruiker aan.
-- Vervang het mailadres hieronder in de SQL Editor, niet in dit bestand (dit bestand komt op GitHub).
insert into prive.beheerders (gebruiker)
select id from auth.users where email = 'JOUW-MAILADRES'
on conflict do nothing
returning 'gelukt' as resultaat;
