-- Smart Collab — Choix par défaut de l'entreprise pour la Personnalisation (décision du 07/12/2026 : clic droit
-- « Définir comme choix par défaut » sur une carte de choix). Rangés dans la configuration versionnée
-- (config_items « theme » / code « appearance », app core) : chaque changement crée une version et s'inscrit
-- au journal d'audit. Réservé à core.settings.manage.
-- Valeur : {réglage: valeur}, par exemple {"iconStyle": "multi", "textSize": "l"} ; un réglage absent suit la valeur
-- d'origine de l'application. L'application vérifie la liste exacte des valeurs, la base revérifie la forme.

create or replace function public.set_appearance_default(p_key text, p_value text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  t uuid := app.current_tenant();
  item uuid;
  prev jsonb;
  nxt jsonb;
  v int;
begin
  if t is null or not app.has_permission('core.settings.manage') then
    raise exception 'Action non autorisée' using errcode = 'insufficient_privilege';
  end if;
  if p_key is null
     or p_key not in ('iconStyle', 'iconPalette', 'iconSize', 'layoutMode', 'barPosition', 'overviewVeil', 'weekStart',
                      'textSize', 'textWeight', 'font', 'contrast')
     or (p_value is not null and p_value !~ '^[a-z0-9-]{1,20}$') then
    raise exception 'Choix par défaut invalide' using errcode = 'check_violation';
  end if;
  insert into public.config_items (tenant_id, app_id, kind, code) values (t, 'core', 'theme', 'appearance')
    on conflict (tenant_id, app_id, kind, code) do update set code = excluded.code
    returning id into item;
  select cv.definition, cv.version into prev, v from public.config_versions cv
    where cv.config_item_id = item order by cv.version desc limit 1;
  -- Valeur absente (null) : retour à la valeur d'origine de l'application pour ce réglage
  nxt := case when p_value is null then coalesce(prev, '{}'::jsonb) - p_key
              else coalesce(prev, '{}'::jsonb) || jsonb_build_object(p_key, p_value) end;
  insert into public.config_versions (tenant_id, config_item_id, version, valid_from, definition, created_by)
    values (t, item, coalesce(v, 0) + 1, current_date, nxt, auth.uid());
  insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id, old_value, new_value)
    values (t, auth.uid(), 'core', 'update', 'appearance_defaults', p_key,
            jsonb_build_object(p_key, prev -> p_key), jsonb_build_object(p_key, nxt -> p_key));
  return nxt;
end $$;
revoke all on function public.set_appearance_default(text, text) from public, anon;
grant execute on function public.set_appearance_default(text, text) to authenticated;

-- Choix par défaut en vigueur dans l'entreprise courante (vide : valeurs d'origine) ; lisible par toute personne
-- de l'entreprise, car ils s'appliquent à chacun tant qu'il n'a rien choisi
create or replace function public.appearance_defaults()
returns jsonb language sql stable security definer set search_path = '' as $$
  select cv.definition
  from public.config_items ci
  join public.config_versions cv on cv.config_item_id = ci.id
  where ci.tenant_id = app.current_tenant() and ci.app_id = 'core' and ci.kind = 'theme' and ci.code = 'appearance'
  order by cv.version desc limit 1
$$;
revoke all on function public.appearance_defaults() from public, anon;
grant execute on function public.appearance_defaults() to authenticated;
