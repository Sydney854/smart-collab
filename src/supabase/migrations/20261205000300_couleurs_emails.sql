-- Smart Collab — Couleurs des e-mails de l'entreprise (décision du 05/12/2026 ; Paramètres → Apparence → E-mails)
-- Rangées dans la configuration versionnée (config_items « theme » / code « email », app core) : chaque changement crée
-- une version (rien n'est écrasé) et s'inscrit au journal d'audit. Réservé à core.settings.manage.
-- Valeur : {"palette": "default|smart|eclat|ivoire|vert|custom", "primary": "#rrggbb", "accent": "#rrggbb"}.

create or replace function public.set_email_theme(p_theme jsonb)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  t uuid := app.current_tenant();
  item uuid;
  prev jsonb;
  v int;
  pal text := p_theme ->> 'palette';
  c1 text := lower(p_theme ->> 'primary');
  c2 text := lower(p_theme ->> 'accent');
begin
  if t is null or not app.has_permission('core.settings.manage') then
    raise exception 'Action non autorisée' using errcode = 'insufficient_privilege';
  end if;
  if pal is null or pal not in ('default', 'smart', 'eclat', 'ivoire', 'vert', 'custom')
     or c1 is null or c1 !~ '^#[0-9a-f]{6}$' or c2 is null or c2 !~ '^#[0-9a-f]{6}$' then
    raise exception 'Couleurs des e-mails invalides' using errcode = 'check_violation';
  end if;
  insert into public.config_items (tenant_id, app_id, kind, code) values (t, 'core', 'theme', 'email')
    on conflict (tenant_id, app_id, kind, code) do update set code = excluded.code
    returning id into item;
  select cv.definition, cv.version into prev, v from public.config_versions cv
    where cv.config_item_id = item order by cv.version desc limit 1;
  insert into public.config_versions (tenant_id, config_item_id, version, valid_from, definition, created_by)
    values (t, item, coalesce(v, 0) + 1, current_date,
            jsonb_build_object('palette', pal, 'primary', c1, 'accent', c2), auth.uid());
  insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id, old_value, new_value)
    values (t, auth.uid(), 'core', 'update', 'email_theme', 'email', prev,
            jsonb_build_object('palette', pal, 'primary', c1, 'accent', c2));
end $$;
revoke all on function public.set_email_theme(jsonb) from public, anon;
grant execute on function public.set_email_theme(jsonb) to authenticated;

-- Thème en vigueur de l'entreprise courante (vide : valeurs par défaut de l'application)
create or replace function public.email_theme()
returns jsonb language sql stable security definer set search_path = '' as $$
  select cv.definition
  from public.config_items ci
  join public.config_versions cv on cv.config_item_id = ci.id
  where ci.tenant_id = app.current_tenant() and ci.app_id = 'core' and ci.kind = 'theme' and ci.code = 'email'
  order by cv.version desc limit 1
$$;
revoke all on function public.email_theme() from public, anon;
grant execute on function public.email_theme() to authenticated;
