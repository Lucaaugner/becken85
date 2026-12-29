-- Einstellungen: nur die geänderten Felder zusammenführen, damit sich App, Alexa und mehrere Geräte nicht überschreiben.
-- Läuft mit den Rechten des Aufrufers: Angemeldete kommen über die Zugriffsregeln nur an ihre eigene Zeile, Alexa übergibt das Konto.
create or replace function public.meta_aendern(p_patch jsonb, p_owner uuid default auth.uid()) returns jsonb language plpgsql set search_path to '' as $$
declare d jsonb;
begin
  if p_owner is null then raise exception 'Nicht angemeldet'; end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then raise exception 'Ungültige Änderung'; end if;
  insert into public.meta as m (owner, data) values (p_owner, p_patch)
    on conflict (owner) do update set data = m.data || excluded.data returning m.data into d;
  return d;
end $$;
revoke all on function public.meta_aendern(jsonb, uuid) from public, anon;
grant execute on function public.meta_aendern(jsonb, uuid) to authenticated, service_role;
