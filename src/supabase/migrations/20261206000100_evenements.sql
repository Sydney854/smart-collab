-- Smart Collab — Couleurs et icônes des événements de l'entreprise (maquette « Texte et icônes » du 06/12/2026, onglets 4 et 5)
-- Rangées dans la configuration versionnée (config_items « theme » / code « events », app core) : chaque changement crée
-- une version et s'inscrit au journal d'audit. Réservé à core.settings.manage.
-- Valeur : {"colors": {rôle: "#rrggbb"}, "iconStyle": "trait|douce|plein|carre", "icons": {événement: icône},
--          "iconsLinked": booléen, "iconColors": {rôle: "#rrggbb"}} — l'application normalise, la base revérifie la forme.

create or replace function app.valid_event_colors(c jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select jsonb_typeof(c) = 'object'
     and (select count(*) from jsonb_object_keys(c)) = 7
     and not exists (
       select 1 from jsonb_each(c) e
       where e.key not in ('action', 'evenement', 'alerte', 'validation', 'succes', 'echec', 'neutre')
          or jsonb_typeof(e.value) <> 'string' or (e.value #>> '{}') !~ '^#[0-9a-f]{6}$')
$$;

create or replace function public.set_event_theme(p_theme jsonb)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  t uuid := app.current_tenant();
  item uuid;
  prev jsonb;
  v int;
  icons jsonb := p_theme -> 'icons';
begin
  if t is null or not app.has_permission('core.settings.manage') then
    raise exception 'Action non autorisée' using errcode = 'insufficient_privilege';
  end if;
  if jsonb_typeof(p_theme) <> 'object'
     or not app.valid_event_colors(p_theme -> 'colors') or not app.valid_event_colors(p_theme -> 'iconColors')
     or coalesce(p_theme ->> 'iconStyle', '') not in ('trait', 'douce', 'plein', 'carre')
     or jsonb_typeof(p_theme -> 'iconsLinked') <> 'boolean'
     or jsonb_typeof(icons) <> 'object'
     or (select count(*) from jsonb_object_keys(icons)) > 60
     or exists (select 1 from jsonb_each(icons) e
                where e.key !~ '^[a-z]{2,20}$' or jsonb_typeof(e.value) <> 'string' or (e.value #>> '{}') !~ '^[a-z-]{2,30}$')
     or exists (select 1 from jsonb_object_keys(p_theme) k where k not in ('colors', 'iconStyle', 'icons', 'iconsLinked', 'iconColors')) then
    raise exception 'Réglage des événements invalide' using errcode = 'check_violation';
  end if;
  insert into public.config_items (tenant_id, app_id, kind, code) values (t, 'core', 'theme', 'events')
    on conflict (tenant_id, app_id, kind, code) do update set code = excluded.code
    returning id into item;
  select cv.definition, cv.version into prev, v from public.config_versions cv
    where cv.config_item_id = item order by cv.version desc limit 1;
  insert into public.config_versions (tenant_id, config_item_id, version, valid_from, definition, created_by)
    values (t, item, coalesce(v, 0) + 1, current_date, p_theme, auth.uid());
  insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id, old_value, new_value)
    values (t, auth.uid(), 'core', 'update', 'event_theme', 'events', prev, p_theme);
end $$;
revoke all on function public.set_event_theme(jsonb) from public, anon;
grant execute on function public.set_event_theme(jsonb) to authenticated;

-- Réglage en vigueur de l'entreprise courante (vide : valeurs d'origine de l'application)
create or replace function public.event_theme()
returns jsonb language sql stable security definer set search_path = '' as $$
  select cv.definition
  from public.config_items ci
  join public.config_versions cv on cv.config_item_id = ci.id
  where ci.tenant_id = app.current_tenant() and ci.app_id = 'core' and ci.kind = 'theme' and ci.code = 'events'
  order by cv.version desc limit 1
$$;
revoke all on function public.event_theme() from public, anon;
grant execute on function public.event_theme() to authenticated;
