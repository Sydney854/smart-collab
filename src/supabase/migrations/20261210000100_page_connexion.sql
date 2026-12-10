-- Smart Collab — Page de connexion personnalisable (décision du 10/12/2026)
-- L'écran de connexion reste le même ; seul le panneau de gauche est réglable par l'administrateur de chaque
-- entreprise : « Actuel » (par défaut), « Images » (jusqu'à 10 images de 4 Mo, qui défilent au hasard) ou
-- « Modules » (groupes de modules de Smart Collab, un groupe tiré au hasard puis les suivants).
-- L'appareil retient la dernière entreprise connectée (cookie posé par l'application) pour afficher sa page.

-- ─────────────────────────────────────────────
-- Réglage : moteur de configuration (version, journal d'audit), droit core.settings.manage
-- ─────────────────────────────────────────────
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
     or delay not between 3 and 30 or veil not between 0 and 70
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

-- Lecture publique (page de connexion, avant toute session) : seulement l'affichage du panneau de gauche
-- d'une entreprise dont l'appareil connaît l'identifiant ; rien d'autre de l'entreprise n'est lisible
create or replace function public.login_page(p_tenant uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select cv.definition
  from public.config_items ci
  join public.config_versions cv on cv.config_item_id = ci.id
  join public.tenants te on te.id = ci.tenant_id and te.status in ('trial', 'active')
  where ci.tenant_id = p_tenant and ci.app_id = 'core' and ci.kind = 'theme' and ci.code = 'login_page'
  order by cv.version desc limit 1
$$;
revoke all on function public.login_page(uuid) from public;
grant execute on function public.login_page(uuid) to anon, authenticated;

-- ─────────────────────────────────────────────
-- Images : dossier de l'entreprise dans le stockage « login-images », lecture publique (page de connexion),
-- dépôt et retrait par l'administrateur de l'entreprise seulement ; 4 Mo, JPG / PNG / WebP ; 20 fichiers au plus
-- ─────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('login-images', 'login-images', true, 4194304, array['image/jpeg', 'image/png', 'image/webp'])
  on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Nombre d'images déjà déposées par l'entreprise (lu hors des règles pour éviter qu'une règle se relise elle-même)
create or replace function app.login_images_count()
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from storage.objects o
  where o.bucket_id = 'login-images' and (storage.foldername(o.name))[1] = app.current_tenant()::text
$$;
revoke all on function app.login_images_count() from public;
grant execute on function app.login_images_count() to authenticated;

create policy login_images_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'login-images'
    and (storage.foldername(name))[1] = (select app.current_tenant())::text
    and (select app.has_permission('core.settings.manage'))
    and (select app.login_images_count()) < 20
  );
create policy login_images_select on storage.objects for select to authenticated
  using (
    bucket_id = 'login-images'
    and (storage.foldername(name))[1] = (select app.current_tenant())::text
    and (select app.has_permission('core.settings.manage'))
  );
create policy login_images_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'login-images'
    and (storage.foldername(name))[1] = (select app.current_tenant())::text
    and (select app.has_permission('core.settings.manage'))
  );
