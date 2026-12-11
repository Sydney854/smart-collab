-- Smart Collab — Page de connexion, après contrôles (10/12/2026)
-- 1. Délai entre deux images ou groupes : 4 à 20 s, comme la décision (la base acceptait 3 à 30 s).
-- 2. Nom de l'entreprise retenue par l'appareil, affiché sur le panneau de gauche (fiche core.login : « logo et nom de
--    l'entreprise cliente si connus »). Lecture publique limitée au nom d'une entreprise en essai ou active, pour qui
--    connaît déjà son identifiant (tiré au hasard, retenu dans un cookie de l'appareil).
create or replace function public.set_login_page(p_page jsonb)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  t uuid := app.current_tenant();
  item uuid;
  prev jsonb;
  v int;
  mode text := p_page ->> 'mode';
  imgs jsonb := coalesce(p_page -> 'images', '[]'::jsonb);
  groups jsonb := coalesce(p_page -> 'groups', '[]'::jsonb);
  delay int;
  veil int;
  nxt jsonb;
  g jsonb;
  img text;
begin
  if t is null or not app.has_permission('core.settings.manage') then
    raise exception 'Action non autorisée' using errcode = 'insufficient_privilege';
  end if;
  begin
    delay := coalesce((p_page ->> 'delay')::int, 6);
    veil := coalesce((p_page ->> 'veil')::int, 30);
  exception when others then
    raise exception 'Page de connexion invalide' using errcode = 'check_violation';
  end;
  if mode is null or mode not in ('current', 'images', 'modules')
     or jsonb_typeof(imgs) <> 'array' or jsonb_array_length(imgs) > 10
     or jsonb_typeof(groups) <> 'array' or jsonb_array_length(groups) > 8
     or delay not between 4 and 20 or veil not between 0 and 70
     or (mode = 'images' and jsonb_array_length(imgs) = 0)
     or (mode = 'modules' and jsonb_array_length(groups) = 0) then
    raise exception 'Page de connexion invalide' using errcode = 'check_violation';
  end if;
  -- Images : seulement celles de l'entreprise, déjà déposées dans son dossier
  for img in select jsonb_array_elements_text(imgs) loop
    if img !~ ('^' || t::text || '/[0-9a-f-]{36}\.(jpg|png|webp)$')
       or not exists (select 1 from storage.objects o where o.bucket_id = 'login-images' and o.name = img) then
      raise exception 'Image invalide' using errcode = 'check_violation';
    end if;
  end loop;
  -- Groupes : 1 à 8 modules chacun, identifiants simples
  for g in select jsonb_array_elements(groups) loop
    if jsonb_typeof(g) <> 'array' or jsonb_array_length(g) not between 1 and 8
       or exists (select 1 from jsonb_array_elements(g) e where jsonb_typeof(e) <> 'string' or e #>> '{}' !~ '^[a-z][a-z-]{1,29}$') then
      raise exception 'Groupe de modules invalide' using errcode = 'check_violation';
    end if;
  end loop;
  nxt := jsonb_build_object('mode', mode, 'images', imgs, 'groups', groups, 'delay', delay, 'veil', veil);
  insert into public.config_items (tenant_id, app_id, kind, code) values (t, 'core', 'theme', 'login_page')
    on conflict (tenant_id, app_id, kind, code) do update set code = excluded.code
    returning id into item;
  select cv.definition, cv.version into prev, v from public.config_versions cv
    where cv.config_item_id = item order by cv.version desc limit 1;
  insert into public.config_versions (tenant_id, config_item_id, version, valid_from, definition, created_by)
    values (t, item, coalesce(v, 0) + 1, current_date, nxt, auth.uid());
  insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id, old_value, new_value)
    values (t, auth.uid(), 'core', 'update', 'login_page', 'login_page', prev, nxt);
  return nxt;
end $$;
revoke all on function public.set_login_page(jsonb) from public, anon;
grant execute on function public.set_login_page(jsonb) to authenticated;

create or replace function public.login_company(p_tenant uuid)
returns text language sql stable security definer set search_path = '' as $$
  select te.legal_name from public.tenants te where te.id = p_tenant and te.status in ('trial', 'active')
$$;
revoke all on function public.login_company(uuid) from public;
grant execute on function public.login_company(uuid) to anon, authenticated;
