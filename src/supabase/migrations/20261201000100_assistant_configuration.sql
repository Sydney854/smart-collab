-- Smart Collab — Assistant de première configuration (lot 1, étape 5 ; fiche core.setup-wizard ;
-- maquette validée le 01/12/2026 ; EF-GEN-01 tout ou rien, EF-GEN-03 journal, EF-APP-02/06, SEC-MO-03).
-- * L'équipe Smart Collab crée l'entreprise et invite son premier administrateur (app.provision_tenant) ;
-- * à sa première connexion, l'assistant complète l'entreprise en une seule opération (public.complete_setup) :
--   informations, sites, métier, applications et dépendances, rôles du métier, invitations ;
-- * refusé si l'entreprise est déjà configurée.

-- ─────────────────────────────────────────────
-- Entreprise : téléphone, identifiants légaux, repère « configuration terminée »
-- ─────────────────────────────────────────────
alter table public.tenants
  add column if not exists phone text check (phone is null or length(trim(phone)) between 6 and 40),
  add column if not exists legal_ids jsonb not null default '{}'::jsonb,
  add column if not exists configured_at timestamptz;
-- Les entreprises existantes (démonstration) sont considérées comme configurées
update public.tenants set configured_at = created_at where configured_at is null;

-- ─────────────────────────────────────────────
-- Sites (forme simple ; le lot 2 ajoute adresses, entrepôts et périmètre des droits)
-- ─────────────────────────────────────────────
create table public.sites (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references public.tenants(id),
  name        text not null check (length(trim(name)) between 2 and 80),
  city        text not null check (length(trim(city)) between 1 and 80),
  is_main     boolean not null default false,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (tenant_id, name)
);
create unique index sites_one_main on public.sites (tenant_id) where is_main;
alter table public.sites enable row level security;
alter table public.sites force row level security;
create policy tenant_isolation on public.sites for select to authenticated
  using (tenant_id = (select app.current_tenant()));
grant select on public.sites to authenticated;

-- ─────────────────────────────────────────────
-- Invitations : nom facultatif (la personne le saisit en acceptant ; décision du 01/12/2026)
-- ─────────────────────────────────────────────
alter table public.invitations alter column full_name drop not null;
alter table public.invitations drop constraint if exists invitations_full_name_check;
alter table public.invitations add constraint invitations_full_name_check
  check (full_name is null or length(trim(full_name)) between 2 and 120);

create or replace function public.create_invitation(p_email text, p_full_name text, p_role uuid, p_locale text default 'fr')
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  t uuid := app.current_tenant();
  token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  e text := lower(trim(p_email));
  inv uuid;
begin
  if t is null or not app.has_permission('core.users.invite') then
    raise exception 'Action non autorisée' using errcode = 'insufficient_privilege';
  end if;
  perform app.check_invitable_role(p_role);
  if exists (select 1 from public.memberships m join public.users u on u.id = m.user_id
             where m.tenant_id = t and lower(u.email) = e and m.is_active) then
    raise exception 'Cette personne est déjà membre' using errcode = 'unique_violation';
  end if;
  update public.invitations set status = 'cancelled' where tenant_id = t and email = e and status = 'pending';
  insert into public.invitations (tenant_id, email, full_name, role_id, locale, token_hash, expires_at, invited_by)
  values (t, e, nullif(trim(p_full_name), ''), p_role, p_locale, app.token_hash(token), now() + interval '7 days', auth.uid())
  returning id into inv;
  insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id, new_value)
  values (t, auth.uid(), 'core', 'create', 'invitation', inv::text,
          jsonb_build_object('email', e, 'role_id', p_role, 'expires_in_days', 7));
  return token;
end $$;

-- Acceptation : nom obligatoire si l'invitation n'en porte pas
create or replace function public.accept_invitation(p_token text, p_full_name text default null)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  inv public.invitations;
  me uuid := auth.uid();
  my_email text := lower(auth.jwt() ->> 'email');
begin
  if me is null then
    raise exception 'Connexion requise' using errcode = 'insufficient_privilege';
  end if;
  select i.* into inv from public.invitations i
  join public.tenants t on t.id = i.tenant_id and t.status in ('trial', 'active')
  where i.token_hash = app.token_hash(p_token) and i.status = 'pending' and i.expires_at > now()
  for update of i;
  if inv.id is null then
    raise exception 'Invitation non valable' using errcode = 'no_data_found';
  end if;
  if my_email is null or inv.email is distinct from my_email then
    raise exception 'Invitation destinée à une autre adresse' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.users where id = me)
     and coalesce(nullif(trim(p_full_name), ''), inv.full_name) is null then
    raise exception 'Nom requis' using errcode = 'check_violation';
  end if;
  insert into public.users (id, email, full_name, locale)
  values (me, inv.email, coalesce(nullif(trim(p_full_name), ''), inv.full_name), inv.locale)
  on conflict (id) do nothing;
  insert into public.memberships (tenant_id, user_id, is_active) values (inv.tenant_id, me, true)
  on conflict (tenant_id, user_id) do update set is_active = true;
  insert into public.user_roles (tenant_id, user_id, role_id) values (inv.tenant_id, me, inv.role_id)
  on conflict do nothing;
  update public.invitations set status = 'accepted', accepted_by = me where id = inv.id;
  update public.users set current_tenant_id = inv.tenant_id where id = me and current_tenant_id is null;
  insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id, new_value)
  values (inv.tenant_id, me, 'core', 'accept', 'invitation', inv.id::text, jsonb_build_object('role_id', inv.role_id));
  return inv.tenant_id;
end $$;

-- ─────────────────────────────────────────────
-- Registre : Finance au lot 5, comme le plan des lots (décision du 01/12/2026)
-- ─────────────────────────────────────────────
update public.apps set manifest = manifest || '{"lot":5}' where id = 'finance';

-- ─────────────────────────────────────────────
-- Fuseau horaire déduit du pays (UEMOA)
-- ─────────────────────────────────────────────
create or replace function app.country_timezone(p_country text) returns text
language sql immutable set search_path = '' as $$
  select case p_country
    when 'CI' then 'Africa/Abidjan' when 'SN' then 'Africa/Dakar' when 'BF' then 'Africa/Ouagadougou'
    when 'ML' then 'Africa/Bamako' when 'BJ' then 'Africa/Porto-Novo' when 'TG' then 'Africa/Lome'
    when 'NE' then 'Africa/Niamey' when 'GW' then 'Africa/Bissau' end
$$;

-- Rôles préréglés d'un métier (libellés seulement), pour l'étape 4 de l'assistant
create or replace function public.role_presets_for(p_domain text)
returns table (code text, name jsonb) language sql stable security definer set search_path = '' as $$
  select r.code, r.name from app.role_presets(p_domain) r
  where p_domain in ('retail', 'multisite', 'consulting', 'electrical', 'mixed') and app.current_tenant() is not null
$$;

-- ─────────────────────────────────────────────
-- Création d'une entreprise par l'équipe Smart Collab (pas d'accès depuis l'application)
-- ─────────────────────────────────────────────
create or replace function app.provision_tenant(p_legal_name text, p_domain text, p_plan text, p_admin_email text, p_admin_name text default null)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare t uuid; rid uuid; token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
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
revoke all on function app.provision_tenant(text, text, text, text, text) from public, anon, authenticated;
revoke all on function app.country_timezone(text) from public, anon, authenticated;

-- ─────────────────────────────────────────────
-- « Terminer » : tout ou rien (EF-GEN-01). L'entreprise est celle de la connexion (SEC-MO-03).
-- ─────────────────────────────────────────────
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
  if jsonb_typeof(p -> 'sites') <> 'array' or jsonb_array_length(p -> 'sites') not between 1 and 20 then
    raise exception 'Au moins un site' using errcode = 'check_violation';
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
      and not exists (select 1 from public.user_roles ur where ur.role_id = r.id);
    delete from public.roles r where r.tenant_id = t and r.source_preset = old_domain and r.code <> 'admin'
      and not exists (select 1 from public.user_roles ur where ur.role_id = r.id);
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
revoke all on function public.complete_setup(jsonb) from public, anon;
revoke all on function public.role_presets_for(text) from public, anon;
grant execute on function public.complete_setup(jsonb) to authenticated;
grant execute on function public.role_presets_for(text) to authenticated;
