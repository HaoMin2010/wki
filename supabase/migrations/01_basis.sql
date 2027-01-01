-- Waar kom ik? Tabellen, rechten en functies.
-- Tabellen staan in het schema "prive", dat Supabase niet via het web aanbiedt.
-- Bezoekers kunnen alleen de functies onderaan aanroepen.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists prive;
revoke all on schema prive from public, anon, authenticated;

create table prive.postcodes (pc text primary key check (pc ~ '^[1-9][0-9]{3}$'));
create table prive.landen (code text primary key check (code ~ '^[A-Z]{2}$' and code <> 'NL'));

create table prive.munten (
  code text primary key check (code ~ '^WKI([0-9]{4}|T[0-9]{3})$'),
  waarde smallint not null check (waarde in (10, 20, 50, 100, 200)),
  reeks smallint not null check (reeks in (1, 2)),
  sleutel_hash text not null check (sleutel_hash like '$2%'),
  geblokkeerd boolean not null default false,
  test boolean not null default false,
  check (test = (code like 'WKIT%'))
);

create table prive.vondsten (
  id bigint generated always as identity primary key,
  munt text not null references prive.munten (code),
  postcode text references prive.postcodes (pc),
  land text references prive.landen (code),
  is_start boolean not null default false,
  naam text check (char_length(naam) between 1 and 20),
  bericht text check (char_length(bericht) between 1 and 140),
  naam_wacht boolean not null default false,
  bericht_wacht boolean not null default false,
  gemaakt timestamptz not null default now(),
  check (num_nonnulls(postcode, land) = 1),
  check (not is_start or postcode is not null),
  check (not naam_wacht or naam is not null),
  check (not bericht_wacht or bericht is not null)
);
create unique index een_start_per_munt on prive.vondsten (munt) where is_start;
create index vondsten_per_munt on prive.vondsten (munt, id);

create table prive.beheerders (gebruiker uuid primary key);

-- Alleen mislukte sleutelpogingen, met een gehasht adres. Wordt binnen 24 uur gewist.
create table prive.pogingen (bezoeker text not null, tijd timestamptz not null default now());
create index pogingen_per_bezoeker on prive.pogingen (bezoeker, tijd);
create table prive.zout (een boolean primary key default true check (een), waarde text not null);
insert into prive.zout (waarde) values (encode(extensions.gen_random_bytes(32), 'hex'));

-- Welk toestel zette welke munt op de kaart, als hash die per munt anders is. Zo is een toestel niet over munten heen
-- te volgen. Wordt na de wachttijd gewist. Verwijdert de beheerder een vondst, dan vervalt de wachttijd meteen.
create table prive.toestellen (
  vondst bigint primary key references prive.vondsten (id) on delete cascade,
  toestel text not null,
  tijd timestamptz not null default now()
);
create index toestellen_zoek on prive.toestellen (toestel, tijd);

alter table prive.toestellen enable row level security;
alter table prive.postcodes enable row level security;
alter table prive.landen enable row level security;
alter table prive.munten enable row level security;
alter table prive.vondsten enable row level security;
alter table prive.beheerders enable row level security;
alter table prive.pogingen enable row level security;
alter table prive.zout enable row level security;
revoke all on all tables in schema prive from public, anon, authenticated;
revoke all on all sequences in schema prive from public, anon, authenticated;

------------------------------------------------------------------ hulpfuncties

create function prive.is_beheerder() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from prive.beheerders where gebruiker = (select auth.uid()));
$$;

-- Zo lang moet een toestel wachten om dezelfde munt opnieuw te pinnen. Andere munten en andere toestellen mogen meteen.
create function prive.wachttijd() returns interval
language sql immutable set search_path = '' as $$ select interval '12 hours'; $$;

create function prive.toestelhash(p_code text, p_toestel uuid) returns text
language sql stable security definer set search_path = '' as $$
  select encode(extensions.hmac(p_code || ':' || p_toestel::text, (select waarde from prive.zout), 'sha256'), 'hex');
$$;

-- Vanaf wanneer dit toestel deze munt weer mag pinnen, of null als het nu al mag.
create function prive.mag_vanaf(p_code text, p_toestel uuid) returns timestamptz
language sql volatile security definer set search_path = '' as $$
  select max(tijd) + prive.wachttijd() from prive.toestellen
  where toestel = prive.toestelhash(p_code, p_toestel) and tijd > clock_timestamp() - prive.wachttijd();
$$;

create function prive.bezoeker() returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  koppen jsonb := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb;
  tekst text := trim(coalesce(koppen ->> 'cf-connecting-ip', split_part(koppen ->> 'x-forwarded-for', ',', 1), ''));
  adres text;
begin
  -- IPv6: een huishouden heeft een heel blok, dus tel per /64.
  begin
    adres := case when family(tekst::inet) = 6 then network(set_masklen(tekst::inet, 64))::text else host(tekst::inet) end;
  exception when others then adres := 'onbekend';
  end;
  return encode(extensions.hmac(adres, (select waarde from prive.zout), 'sha256'), 'hex');
end $$;

-- Geeft null als de sleutel klopt, anders de foutcode. Onthoudt mislukte pogingen per bezoeker.
-- De munt zelf gaat nooit op slot, zodat niemand een munt expres kan blokkeren.
create function prive.sleutelfout(p_code text, p_sleutel text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  wie text := prive.bezoeker();
  hash text;
begin
  -- Pogingen van dezelfde bezoeker een voor een, anders is de rem met veel verzoeken tegelijk te omzeilen.
  perform pg_advisory_xact_lock(hashtextextended(wie, 0));
  delete from prive.pogingen where tijd < now() - interval '23 hours';
  if (select count(*) from prive.pogingen where bezoeker = wie and tijd > now() - interval '1 hour') >= 10 then
    return 'te_vaak';
  end if;
  select sleutel_hash into hash from prive.munten where code = p_code;
  if hash is not null and p_sleutel ~ '^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$'
     and extensions.crypt(p_sleutel, hash) = hash then
    return null;
  end if;
  insert into prive.pogingen (bezoeker) values (wie);
  return 'sleutel';
end $$;

-- Spaties eromheen, regeleinden en onzichtbare stuurtekens weg. Leeg wordt null.
create function prive.schoon(p text) returns text
language sql immutable set search_path = '' as $$
  select nullif(btrim(regexp_replace(regexp_replace(p, '[\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]', '', 'g'), '[[:cntrl:][:space:]]+', ' ', 'g')), '');
$$;

------------------------------------------------------------------ voor bezoekers

-- Alles wat openbaar is. Tekst die nog niet bekeken is gaat nooit mee, alleen de melding dat er iets wacht.
-- De testmunt staat er alleen bij als iemand er met de code om vraagt.
create function public.openbaar(p_code text default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'code', m.code, 'waarde', m.waarde, 'reeks', m.reeks, 'geblokkeerd', m.geblokkeerd, 'test', m.test,
    'vondsten', coalesce((
      select jsonb_agg(jsonb_build_object(
        'nr', v.id, 'plek', coalesce(v.postcode, v.land), 'start', v.is_start,
        'dag', to_char(v.gemaakt at time zone 'Europe/Amsterdam', 'YYYY-MM-DD'), 'tijd', date_trunc('minute', v.gemaakt),
        'wacht', v.naam_wacht or v.bericht_wacht,
        'naam', case when v.naam_wacht or v.bericht_wacht then null else v.naam end,
        'bericht', case when v.naam_wacht or v.bericht_wacht then null else v.bericht end) order by v.id)
      from prive.vondsten v where v.munt = m.code), '[]'::jsonb)
    ) order by m.reeks, m.waarde desc), '[]'::jsonb)
  from prive.munten m where not m.test or m.code = p_code;
$$;

-- Mag deze vinder nu pinnen? Zo weet je dat voordat je je locatie deelt.
create function public.mag_pinnen(p_code text, p_sleutel text, p_toestel uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  fout text := prive.sleutelfout(p_code, p_sleutel);
  m prive.munten; vanaf timestamptz;
begin
  if fout is not null then return jsonb_build_object('ok', false, 'fout', fout); end if;
  select * into m from prive.munten where code = p_code;
  if m.geblokkeerd then return jsonb_build_object('ok', false, 'fout', 'geblokkeerd'); end if;
  if not exists (select 1 from prive.vondsten where munt = p_code) then return jsonb_build_object('ok', false, 'fout', 'geen_start'); end if;
  vanaf := prive.mag_vanaf(p_code, p_toestel);
  if vanaf is not null then return jsonb_build_object('ok', false, 'fout', 'te_snel', 'vanaf', vanaf); end if;
  return jsonb_build_object('ok', true);
end $$;

create function public.pin(p_code text, p_sleutel text, p_postcode text default null, p_land text default null,
                           p_naam text default null, p_bericht text default null, p_toestel uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  fout text := prive.sleutelfout(p_code, p_sleutel);
  m prive.munten; vanaf timestamptz; nieuwe bigint; v_naam text; v_bericht text; eerste boolean;
begin
  if fout is not null then return jsonb_build_object('ok', false, 'fout', fout); end if;
  -- Vanaf hier een voor een per munt: twee pins tegelijk van hetzelfde toestel lukken niet allebei.
  select * into m from prive.munten where code = p_code for update;
  if m.geblokkeerd then return jsonb_build_object('ok', false, 'fout', 'geblokkeerd'); end if;
  if not exists (select 1 from prive.vondsten where munt = p_code) then return jsonb_build_object('ok', false, 'fout', 'geen_start'); end if;
  if p_toestel is null then return jsonb_build_object('ok', false, 'fout', 'toestel'); end if;
  vanaf := prive.mag_vanaf(p_code, p_toestel);
  if vanaf is not null then return jsonb_build_object('ok', false, 'fout', 'te_snel', 'vanaf', vanaf); end if;
  if num_nonnulls(p_postcode, p_land) <> 1
     or (p_postcode is not null and not exists (select 1 from prive.postcodes where pc = p_postcode))
     or (p_land is not null and not exists (select 1 from prive.landen where code = p_land)) then
    return jsonb_build_object('ok', false, 'fout', 'plek');
  end if;
  v_naam := prive.schoon(p_naam); v_bericht := prive.schoon(p_bericht);
  if char_length(v_naam) > 20 or char_length(v_bericht) > 140 then
    return jsonb_build_object('ok', false, 'fout', 'tekst');
  end if;
  -- De testmunt telt niet mee voor wat er al is ingekleurd.
  eerste := p_postcode is not null and not exists (
    select 1 from prive.vondsten v join prive.munten q on q.code = v.munt
    where v.postcode = p_postcode and (not q.test or q.code = p_code));
  insert into prive.vondsten (munt, postcode, land, naam, bericht, naam_wacht, bericht_wacht, gemaakt)
  values (p_code, p_postcode, p_land, v_naam, v_bericht, v_naam is not null, v_bericht is not null, clock_timestamp())
  returning id into nieuwe;
  delete from prive.toestellen where tijd < clock_timestamp() - prive.wachttijd();
  insert into prive.toestellen (vondst, toestel, tijd) values (nieuwe, prive.toestelhash(p_code, p_toestel), clock_timestamp());
  return jsonb_build_object('ok', true, 'nieuw', eerste,
    'nummer', (select count(*) from prive.vondsten where munt = p_code and not is_start));
end $$;

------------------------------------------------------------------ voor de beheerder

create function public.ben_ik_beheerder() returns boolean
language sql stable security definer set search_path = '' as $$ select prive.is_beheerder(); $$;

create function prive.eis_beheerder() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not prive.is_beheerder() then raise exception 'geen beheerder' using errcode = '42501'; end if;
end $$;

create function public.beheer_overzicht() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform prive.eis_beheerder();
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'code', m.code, 'waarde', m.waarde, 'reeks', m.reeks, 'geblokkeerd', m.geblokkeerd, 'test', m.test,
    'vondsten', coalesce((select jsonb_agg(jsonb_build_object(
        'nr', v.id, 'plek', coalesce(v.postcode, v.land), 'start', v.is_start, 'dag', to_char(v.gemaakt at time zone 'Europe/Amsterdam', 'YYYY-MM-DD'), 'tijd', date_trunc('minute', v.gemaakt),
        'naam', v.naam, 'bericht', v.bericht, 'naamWacht', v.naam_wacht, 'berichtWacht', v.bericht_wacht) order by v.id)
      from prive.vondsten v where v.munt = m.code), '[]'::jsonb)
    ) order by m.test, m.reeks, m.waarde desc), '[]'::jsonb) from prive.munten m);
end $$;

-- Afkeuren wist de tekst meteen uit de database.
create function public.keur(p_nr bigint, p_veld text, p_goed boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform prive.eis_beheerder();
  if p_goed is null or p_veld is null or p_veld not in ('naam', 'bericht') then raise exception 'ongeldige keuze'; end if;
  if p_veld = 'naam' then
    update prive.vondsten set naam_wacht = false, naam = case when p_goed then naam end where id = p_nr and naam_wacht;
  else
    update prive.vondsten set bericht_wacht = false, bericht = case when p_goed then bericht end where id = p_nr and bericht_wacht;
  end if;
end $$;

create function public.verwijder_vondst(p_nr bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v prive.vondsten;
begin
  perform prive.eis_beheerder();
  select * into v from prive.vondsten where id = p_nr;
  if v.id is null then return jsonb_build_object('ok', false, 'fout', 'weg'); end if;
  perform 1 from prive.munten where code = v.munt for update;
  if v.is_start and exists (select 1 from prive.vondsten where munt = v.munt and not is_start) then
    return jsonb_build_object('ok', false, 'fout', 'start_met_vondsten');
  end if;
  delete from prive.vondsten where id = p_nr;
  return jsonb_build_object('ok', true);
end $$;

create function public.blokkeer(p_code text, p_aan boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform prive.eis_beheerder();
  update prive.munten set geblokkeerd = coalesce(p_aan, true) where code = p_code;
end $$;

create function public.zet_start(p_code text, p_sleutel text, p_postcode text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare fout text;
begin
  perform prive.eis_beheerder();
  fout := prive.sleutelfout(p_code, p_sleutel);
  if fout is not null then return jsonb_build_object('ok', false, 'fout', fout); end if;
  perform 1 from prive.munten where code = p_code for update;
  if exists (select 1 from prive.vondsten where munt = p_code) then return jsonb_build_object('ok', false, 'fout', 'al_gestart'); end if;
  if p_postcode is null or not exists (select 1 from prive.postcodes where pc = p_postcode) then
    return jsonb_build_object('ok', false, 'fout', 'plek');
  end if;
  insert into prive.vondsten (munt, postcode, is_start) values (p_code, p_postcode, true);
  return jsonb_build_object('ok', true);
end $$;

------------------------------------------------------------------ rechten: eerst alles dicht, dan open wat moet

revoke all on all functions in schema prive from public, anon, authenticated;
revoke all on function public.openbaar(text), public.mag_pinnen(text, text, uuid), public.pin(text, text, text, text, text, text, uuid),
  public.ben_ik_beheerder(), public.beheer_overzicht(), public.keur(bigint, text, boolean), public.verwijder_vondst(bigint),
  public.blokkeer(text, boolean), public.zet_start(text, text, text) from public, anon, authenticated;
grant execute on function public.openbaar(text), public.mag_pinnen(text, text, uuid), public.pin(text, text, text, text, text, text, uuid) to anon, authenticated;
grant execute on function public.ben_ik_beheerder(), public.beheer_overzicht(), public.keur(bigint, text, boolean),
  public.verwijder_vondst(bigint), public.blokkeer(text, boolean), public.zet_start(text, text, text) to authenticated;
