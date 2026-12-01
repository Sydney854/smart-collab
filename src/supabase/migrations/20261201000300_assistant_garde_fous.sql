-- Smart Collab — Assistant : renforcements demandés par le contrôle de sécurité du 01/12/2026
-- (liste des sites absente refusée, identifiants légaux limités à 60 caractères, rôles visés par une invitation
-- en attente jamais retirés, contrôles des entrées de app.provision_tenant).

create or replace function app.provision_tenant(p_legal_name text, p_domain text, p_plan text, p_admin_email text, p_admin_name text default null)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare t uuid; rid uuid; token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if length(trim(coalesce(p_legal_name, ''))) not between 2 and 200
     or coalesce(p_domain, '') not in ('retail', 'multisite', 'consulting', 'electrical', 'mixed')
     or not exists (select 1 from public.plans where id = p_plan)
     or coalesce(p_admin_email, '') !~* '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$'
     or (p_admin_name is not null and length(trim(p_admin_name)) > 120) then
    raise exception 'Création d''entreprise : informations invalides' using errcode = 'check_violation';
  end if;
  insert into public.tenants (legal_name, business_domain, plan_id, status, trial_ends_at)
  values (trim(p_legal_name), p_domain, p_plan, 'trial', now() + interval '30 days') returning id into t;
  perform app.install_core(t);
  perform app.install_role_presets(t);
  select id into rid from public.roles where tenant_id = t and code = 'admin';
  insert into public.invitations (tenant_id, email, full_name, role_id, locale, token_hash, expires_at)
  values (t, lower(trim(p_admin_email)), nullif(trim(p_admin_name), ''), rid, 'fr', app.token_hash(token), now() + interval '7 days');
  insert into public.audit_log (tenant_id, app_id, action, entity, entity_id, new_value)
  values (t, 'core', 'create', 'tenant', t::text, jsonb_build_object('domain', p_domain, 'plan', p_plan, 'admin', lower(trim(p_admin_email))));
  return token;
end $$;
create or replace function public.complete_setup(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  t uuid := app.current_tenant();
  old_domain text;
  dom text := p ->> 'business_domain';
  v_country text := p ->> 'country';
  s jsonb; i jsonb; a text; rid uuid; tok text; n int := 0;
  links jsonb := '[]'::jsonb;
begin
  if t is null or not app.has_permission('core.settings.manage') then
    raise exception 'Action non autorisée' using errcode = 'insufficient_privilege';
  end if;
  perform pg_advisory_xact_lock(hashtext('setup:' || t::text));
  select business_domain into old_domain from public.tenants where id = t and configured_at is null;
  if not found then
    raise exception 'Entreprise déjà configurée' using errcode = 'check_violation';
  end if;
  -- Contrôles (le formulaire les fait aussi ; le serveur les refait toujours)
  if length(trim(coalesce(p ->> 'legal_name', ''))) not between 2 and 200 then
    raise exception 'Raison sociale invalide' using errcode = 'check_violation';
  end if;
  if app.country_timezone(v_country) is null then
    raise exception 'Pays hors UEMOA' using errcode = 'check_violation';
  end if;
  if coalesce(p ->> 'locale', '') not in ('fr', 'en') or dom not in ('retail', 'multisite', 'consulting', 'electrical', 'mixed') then
    raise exception 'Langue ou métier invalide' using errcode = 'check_violation';
  end if;
  if coalesce(jsonb_typeof(p -> 'sites'), '') <> 'array' or jsonb_array_length(p -> 'sites') not between 1 and 20 then
    raise exception 'Au moins un site' using errcode = 'check_violation';
  end if;
  if length(coalesce(p ->> 'rccm', '')) > 60 or length(coalesce(p ->> 'fiscal_id', '')) > 60 then
    raise exception 'Identifiant légal trop long' using errcode = 'check_violation';
  end if;
  if jsonb_array_length(coalesce(p -> 'invitations', '[]')) > 50 then
    raise exception 'Trop d''invitations' using errcode = 'check_violation';
  end if;

  update public.tenants set
    legal_name = trim(p ->> 'legal_name'), country = v_country, timezone = app.country_timezone(v_country),
    default_locale = p ->> 'locale', business_domain = dom,
    phone = nullif(trim(coalesce(p ->> 'phone', '')), ''),
    legal_ids = jsonb_strip_nulls(jsonb_build_object('rccm', nullif(trim(coalesce(p ->> 'rccm', '')), ''),
                                                    'fiscal_id', nullif(trim(coalesce(p ->> 'fiscal_id', '')), ''))),
    configured_at = now()
  where id = t;

  -- Sites : le premier est le site principal
  for s in select * from jsonb_array_elements(p -> 'sites') loop
    insert into public.sites (tenant_id, name, city, is_main) values (t, trim(s ->> 'name'), trim(s ->> 'city'), n = 0);
    n := n + 1;
  end loop;

  -- Métier changé : rôles du nouveau métier ; les rôles de l'ancien sans personne sont retirés
  if dom is distinct from old_domain then
    delete from public.role_permissions rp using public.roles r
    where rp.role_id = r.id and r.tenant_id = t and r.source_preset = old_domain and r.code <> 'admin'
      and not exists (select 1 from public.user_roles ur where ur.role_id = r.id)
      and not exists (select 1 from public.invitations iv where iv.role_id = r.id and iv.status = 'pending');
    delete from public.roles r where r.tenant_id = t and r.source_preset = old_domain and r.code <> 'admin'
      and not exists (select 1 from public.user_roles ur where ur.role_id = r.id)
      and not exists (select 1 from public.invitations iv where iv.role_id = r.id and iv.status = 'pending');
  end if;
  perform app.install_role_presets(t);

  -- Applications et dépendances (formule, droits et journal vérifiés par install_app)
  for a in select jsonb_array_elements_text(coalesce(p -> 'apps', '[]')) loop
    perform public.install_app(a);
  end loop;

  -- Invitations : rôles de cette entreprise seulement (jamais un rôle de l'éditeur, contrôlé par create_invitation)
  for i in select * from jsonb_array_elements(coalesce(p -> 'invitations', '[]')) loop
    select id into rid from public.roles where tenant_id = t and code = i ->> 'role';
    if rid is null then
      raise exception 'Rôle inconnu' using errcode = 'check_violation';
    end if;
    tok := public.create_invitation(i ->> 'email', i ->> 'full_name', rid, p ->> 'locale');
    links := links || jsonb_build_object('email', lower(trim(i ->> 'email')), 'full_name', nullif(trim(coalesce(i ->> 'full_name', '')), ''),
                                         'role', i ->> 'role', 'token', tok);
  end loop;

  insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id, new_value)
  values (t, auth.uid(), 'core', 'configure', 'tenant', t::text,
          jsonb_build_object('domain', dom, 'country', v_country, 'sites', n, 'invitations', jsonb_array_length(links)));
  return jsonb_build_object('invitations', links);
end $$;
