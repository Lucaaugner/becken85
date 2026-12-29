-- Aufbau der Datenbank, wie er im laufenden Projekt schon besteht. Dort NICHT noch einmal ausführen, nur in einem leeren Projekt.
-- Nicht enthalten: Zeitpläne (stündlicher Push, Nachtsicherung um 2:17 Uhr) und die Sperre für neue Konten (Trigger auf auth.users).
create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_net;
create schema if not exists backup;
create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path to '' as $$ begin new.updated_at := now(); return new; end $$;

do $$ declare t text; r text; begin
  foreach t in array array['items', 'werte', 'log', 'pflege', 'meta'] loop
    execute format('create table public.%I (owner uuid not null default auth.uid() references auth.users(id) on delete cascade, %s data jsonb not null default ''{}''::jsonb, updated_at timestamptz not null default now(), primary key (owner%s))', t, case when t = 'meta' then '' else 'id text not null,' end, case when t = 'meta' then '' else ', id' end);
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_updated_at()', t || '_touch', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
  create table public.push_subs (owner uuid not null default auth.uid() references auth.users(id) on delete cascade, endpoint text not null, sub jsonb not null, created_at timestamptz not null default now(), primary key (owner, endpoint));
  create table public.alexa_tokens (owner uuid primary key default auth.uid() references auth.users(id) on delete cascade, token text not null unique check (length(token) >= 32), created_at timestamptz not null default now());
  -- Jeder sieht und ändert nur eigene Zeilen
  foreach t in array array['items', 'werte', 'log', 'pflege', 'meta', 'push_subs', 'alexa_tokens'] loop
    execute format('alter table public.%I enable row level security', t);
    r := '(owner = (select auth.uid()))';
    execute format('create policy "eigene Daten lesen" on public.%I for select to authenticated using %s', t, r);
    execute format('create policy "eigene Daten anlegen" on public.%I for insert to authenticated with check %s', t, r);
    execute format('create policy "eigene Daten ändern" on public.%I for update to authenticated using %s with check %s', t, r, r);
    execute format('create policy "eigene Daten löschen" on public.%I for delete to authenticated using %s', t, r);
  end loop;
end $$;
create table public.alexa_undo (owner uuid primary key references auth.users(id) on delete cascade, label text, ops jsonb not null, created_at timestamptz not null default now());
create table public.push_keys (id integer primary key default 1 check (id = 1), public_key text, private_key text, cron_key text not null default encode(extensions.gen_random_bytes(24), 'hex'));
create table public.sicherungen (id bigint generated always as identity primary key, owner uuid not null references auth.users(id) on delete cascade, erstellt timestamptz not null default now(), art text not null default 'nacht' check (art in ('nacht', 'vorher')), anzahl integer not null default 0, data jsonb not null);
create index sicherungen_owner_idx on public.sicherungen (owner, erstellt desc);
alter table public.alexa_undo enable row level security;
alter table public.push_keys enable row level security;
alter table public.sicherungen enable row level security;
create policy "sicherungen lesen" on public.sicherungen for select to authenticated using (owner = (select auth.uid()));
create policy "sicherungen anlegen" on public.sicherungen for insert to authenticated with check (owner = (select auth.uid()) and art = 'vorher');
revoke all on public.alexa_undo, public.push_keys, public.sicherungen from anon, authenticated;
grant select, insert, update, delete on public.items, public.werte, public.log, public.pflege, public.meta, public.push_subs, public.alexa_tokens to authenticated;
grant select, insert on public.sicherungen to authenticated;
grant all on all tables in schema public to service_role;
insert into public.push_keys (id) values (1);

create or replace function public.stand_lesen(p_owner uuid) returns jsonb language sql stable set search_path to '' as $$
  select jsonb_build_object(
    'items', coalesce((select jsonb_object_agg(id, data) from public.items where owner = p_owner), '{}'::jsonb),
    'werte', coalesce((select jsonb_object_agg(id, data) from public.werte where owner = p_owner), '{}'::jsonb),
    'pflege', coalesce((select jsonb_object_agg(id, data) from public.pflege where owner = p_owner), '{}'::jsonb),
    'log', coalesce((select jsonb_object_agg(id, data) from public.log where owner = p_owner), '{}'::jsonb),
    'meta', coalesce((select data from public.meta where owner = p_owner), '{}'::jsonb))
$$;
create or replace function public.stand_anzahl(d jsonb) returns integer language sql immutable set search_path to '' as $$
  select ((select count(*) from jsonb_object_keys(d->'items')) + (select count(*) from jsonb_object_keys(d->'werte')) + (select count(*) from jsonb_object_keys(d->'pflege')) + (select count(*) from jsonb_object_keys(d->'log')))::int
$$;
create or replace function public.sicherung_einspielen(p_id bigint) returns integer language plpgsql set search_path to '' as $$
declare o uuid := auth.uid(); d jsonb; jetzt jsonb;
begin
  if o is null then raise exception 'Nicht angemeldet'; end if;
  select data into d from public.sicherungen where id = p_id and owner = o;
  if d is null then raise exception 'Sicherung nicht gefunden'; end if;
  jetzt := public.stand_lesen(o);
  insert into public.sicherungen(owner, art, anzahl, data) values (o, 'vorher', public.stand_anzahl(jetzt), jetzt);
  delete from public.items where owner = o; delete from public.werte where owner = o; delete from public.pflege where owner = o; delete from public.log where owner = o;
  insert into public.items(owner, id, data) select o, key, value from jsonb_each(d->'items');
  insert into public.werte(owner, id, data) select o, key, value from jsonb_each(d->'werte');
  insert into public.pflege(owner, id, data) select o, key, value from jsonb_each(d->'pflege');
  insert into public.log(owner, id, data) select o, key, value from jsonb_each(d->'log');
  insert into public.meta(owner, data) values (o, d->'meta') on conflict (owner) do update set data = excluded.data;
  return public.stand_anzahl(d);
end $$;
create or replace function backup.nachtsicherung() returns integer language plpgsql set search_path to '' as $$
declare o uuid; d jsonb; n int := 0;
begin
  for o in select owner from public.meta union select owner from public.items loop
    d := public.stand_lesen(o);
    if d is distinct from (select s.data from public.sicherungen s where s.owner = o and s.art = 'nacht' order by s.id desc limit 1) then
      insert into public.sicherungen(owner, art, anzahl, data) values (o, 'nacht', public.stand_anzahl(d), d);
      n := n + 1;
    end if;
    delete from public.sicherungen where owner = o and art = 'nacht' and id not in (select s.id from public.sicherungen s where s.owner = o and s.art = 'nacht' order by s.id desc limit 30);
    delete from public.sicherungen where owner = o and art = 'vorher' and id not in (select s.id from public.sicherungen s where s.owner = o and s.art = 'vorher' order by s.id desc limit 5);
  end loop;
  return n;
end $$;
revoke all on function backup.nachtsicherung() from public;
revoke all on function public.stand_lesen(uuid), public.stand_anzahl(jsonb), public.sicherung_einspielen(bigint) from public, anon;
grant execute on function public.stand_lesen(uuid), public.stand_anzahl(jsonb), public.sicherung_einspielen(bigint) to authenticated, service_role;

insert into storage.buckets (id, name, public) values ('fotos', 'fotos', false);
create policy "eigene Fotos lesen" on storage.objects for select to authenticated using (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "eigene Fotos hochladen" on storage.objects for insert to authenticated with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "eigene Fotos löschen" on storage.objects for delete to authenticated using (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
