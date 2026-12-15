-- Smart Collab — Lot 2, étape 2 : module Fournisseurs (maquette validée le 14/12/2026, fiche suppliers.overview.md)
-- * Types de fournisseur propres à chaque entreprise (supplier_types) ; chaque type porte un fonctionnement :
--   achat ferme (purchase) ou dépôt-vente (consignment). Deux types installés par défaut, pour toute entreprise.
-- * Chaque fournisseur (ligne de partners) porte son type ; les indicateurs is_supplier / is_consignor sont tenus
--   à jour par la base d'après le type (un seul endroit fait foi).
-- * Conditions : délai, minimum et règlement (achat ferme) ; reversement, jour du point mensuel et échéance (dépôt-vente).
--   Valeurs par défaut validées le 14/12/2026 : prix de cession par article, point le dernier jour du mois, échéance le 10.
-- * Écritures uniquement par fonctions serveur qui revérifient l'entreprise et le droit (aucune écriture directe) ;
--   archivage avec motif obligatoire, inscrit au journal (EF-GEN-02, EF-GEN-03). Aucune suppression physique.

-- ─────────────────────────────────────────────
-- Journal automatique : le motif d'une action (archivage…) est repris s'il a été posé pour la transaction
-- (même fonction que l'étape 1, plus la colonne reason)
-- ─────────────────────────────────────────────
create or replace function app.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  n jsonb := to_jsonb(new); o jsonb; t uuid := (to_jsonb(new) ->> 'tenant_id')::uuid;
  before_v jsonb := '{}'; after_v jsonb := '{}'; k text; act text; who uuid;
  eid text := coalesce(to_jsonb(new) ->> 'id', concat_ws(':', to_jsonb(new) ->> 'variant_id', to_jsonb(new) ->> 'site_id', to_jsonb(new) ->> 'user_id'));
  why text := nullif(current_setting('app.audit_reason', true), '');
begin
  select m.user_id into who from public.memberships m where m.tenant_id = t and m.user_id = auth.uid();
  if tg_op = 'INSERT' then
    insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id, new_value, sensitive_values, reason)
    values (t, who, tg_argv[0], 'create', tg_argv[1], eid, app.audit_mask(n - 'tenant_id'), app.audit_sensitive(null, n), why);
    return new;
  end if;
  o := to_jsonb(old);
  for k in select key from jsonb_each(n) where key not in ('updated_at', 'updated_by') loop
    if n -> k is distinct from o -> k then
      before_v := before_v || jsonb_build_object(k, o -> k);
      after_v := after_v || jsonb_build_object(k, n -> k);
    end if;
  end loop;
  if after_v = '{}' then return new; end if;
  act := case when (o ->> 'is_active') = 'true' and (n ->> 'is_active') = 'false' then 'archive'
              when (o ->> 'is_active') = 'false' and (n ->> 'is_active') = 'true' then 'restore'
              when (o ->> 'status') is distinct from (n ->> 'status') and (n ->> 'status') = 'cancelled' then 'cancel'
              else 'update' end;
  insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id, old_value, new_value, sensitive_values, reason)
  values (t, who, tg_argv[0], act, tg_argv[1], eid, app.audit_mask(before_v), app.audit_mask(after_v), app.audit_sensitive(before_v, after_v), why);
  return new;
end $$;
revoke all on function app.audit_row() from public, anon, authenticated;

-- ─────────────────────────────────────────────
-- Types de fournisseur
-- ─────────────────────────────────────────────
create table public.supplier_types (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants(id),
  code            text not null check (code ~ '^[a-z0-9_]{2,30}$'),
  name            jsonb not null check (length(trim(coalesce(name ->> 'fr', ''))) between 2 and 60
                                        and length(trim(coalesce(name ->> 'en', ''))) between 2 and 60),
  mode            text not null check (mode in ('purchase', 'consignment')),
  position        smallint not null default 0,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  unique (tenant_id, code),
  unique (tenant_id, id)
);

create or replace function app.install_supplier_types(p_tenant uuid) returns void
language sql volatile security definer set search_path = '' as $$
  insert into public.supplier_types (tenant_id, code, name, mode, position) values
    (p_tenant, 'purchase', '{"fr":"Achat ferme","en":"Outright purchase"}', 'purchase', 1),
    (p_tenant, 'consignment', '{"fr":"Dépôt-vente","en":"Consignment"}', 'consignment', 2)
  on conflict (tenant_id, code) do nothing
$$;
revoke all on function app.install_supplier_types(uuid) from public, anon, authenticated;

create or replace function app.tenant_supplier_types() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform app.install_supplier_types(new.id);
  return new;
end $$;
revoke all on function app.tenant_supplier_types() from public, anon, authenticated;
create trigger tenants_supplier_types after insert on public.tenants
  for each row execute function app.tenant_supplier_types();
select app.install_supplier_types(id) from public.tenants;

-- ─────────────────────────────────────────────
-- Fournisseur : type et conditions
-- ─────────────────────────────────────────────
alter table public.partners
  add column supplier_type_id       uuid,
  add column contact_name           text check (contact_name is null or length(trim(contact_name)) between 2 and 80),
  add column address                text check (address is null or length(trim(address)) <= 200),
  add column lead_time_days         smallint check (lead_time_days is null or lead_time_days between 0 and 365),
  add column min_order              numeric(14,2) check (min_order is null or min_order between 0 and 999999999999),  -- exclut aussi NaN et l'infini
  add column payment_terms_days     smallint check (payment_terms_days is null or payment_terms_days between 0 and 180),  -- 0 = comptant
  add column consignment_settlement text check (consignment_settlement in ('cession_price', 'sale_percent')),
  add column consignment_percent    numeric(5,2) check (consignment_percent is null or (consignment_percent > 0 and consignment_percent < 100)),
  add column settlement_day         smallint check (settlement_day is null or settlement_day between 1 and 28),   -- vide = dernier jour du mois
  add column payment_due_day        smallint check (payment_due_day is null or payment_due_day between 1 and 28), -- jour du mois suivant
  add constraint partners_supplier_type_fk foreign key (tenant_id, supplier_type_id) references public.supplier_types (tenant_id, id),
  add constraint partners_sale_percent_needs_value
    check (consignment_settlement is distinct from 'sale_percent' or consignment_percent is not null);
create index partners_supplier_type_idx on public.partners (tenant_id, supplier_type_id);

-- Le type fait foi : un fournisseur sans type reçoit le type par défaut de son fonctionnement ;
-- is_supplier / is_consignor suivent le type ; un déposant reçoit les conditions par défaut du dépôt-vente
create or replace function app.partner_supplier_type() returns trigger
language plpgsql security definer set search_path = '' as $$
declare m text;
begin
  if new.supplier_type_id is null and (new.is_supplier or new.is_consignor) then
    select st.id into new.supplier_type_id from public.supplier_types st
    where st.tenant_id = new.tenant_id and st.is_active
      and st.mode = case when new.is_consignor then 'consignment' else 'purchase' end
    order by st.position, st.created_at limit 1;
  end if;
  if new.supplier_type_id is not null then
    select st.mode into m from public.supplier_types st where st.tenant_id = new.tenant_id and st.id = new.supplier_type_id;
    if m is null then
      raise exception 'Type de fournisseur introuvable pour cette entreprise' using errcode = 'foreign_key_violation';
    end if;
    new.is_supplier := true;
    new.is_consignor := (m = 'consignment');
    if m = 'consignment' then
      new.consignment_settlement := coalesce(new.consignment_settlement, 'cession_price');
      new.payment_due_day := coalesce(new.payment_due_day, 10);
    else
      new.consignment_settlement := null; new.consignment_percent := null; new.settlement_day := null;
    end if;
  end if;
  return new;
end $$;
revoke all on function app.partner_supplier_type() from public, anon, authenticated;
create trigger partners_supplier_type before insert or update on public.partners
  for each row execute function app.partner_supplier_type();

-- Fournisseurs existants : rattachés au type par défaut de leur fonctionnement (une seule ligne de synthèse au journal)
alter table public.partners disable trigger audit_row;
update public.partners set supplier_type_id = null where (is_supplier or is_consignor) and supplier_type_id is null;
alter table public.partners enable trigger audit_row;
insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id, new_value, reason)
select tenant_id, null, 'partners', 'update', 'partner', 'all',
       jsonb_build_object('supplier_type', 'défaut', 'suppliers', count(*)),
       'Types de fournisseur installés : fournisseurs existants rattachés au type par défaut'
from public.partners where supplier_type_id is not null group by tenant_id;

alter table public.partners add constraint partners_supplier_has_type
  check (not (is_supplier or is_consignor) or supplier_type_id is not null) not valid;
alter table public.partners validate constraint partners_supplier_has_type;

-- ─────────────────────────────────────────────
-- Journal, suppression interdite, isolation, droits
-- ─────────────────────────────────────────────
create trigger audit_row after insert or update on public.supplier_types
  for each row execute function app.audit_row('partners', 'supplier_type');
create trigger no_delete before delete on public.supplier_types
  for each row execute function app.forbid_delete();

alter table public.supplier_types enable row level security;
alter table public.supplier_types force row level security;
create policy tenant_isolation on public.supplier_types for select to authenticated
  using (tenant_id = (select app.current_tenant()) and (select app.has_permission('partners.view')));
revoke all on public.supplier_types from anon, authenticated;
grant select on public.supplier_types to authenticated;

insert into public.permissions (code, app_id, action, label) values
  ('partners.settings.manage', 'partners', 'manage', '{"fr":"Gérer les types de fournisseur","en":"Manage supplier types"}')
on conflict (code) do nothing;

create or replace function app.lot2_permissions(p_code text) returns text[]
language sql immutable set search_path = '' as $$
  select case
    when p_code = 'admin' then array['partners.view','partners.create','partners.update','partners.settings.manage','inventory.view',
                                     'inventory.create','inventory.update','inventory.stock.update','inventory.settings.manage']
    when p_code in ('manager','network_director','store_manager','partner','management') then array['partners.view','inventory.view']
    when p_code in ('storekeeper','logistics_manager','picker') then array['partners.view','inventory.view','inventory.stock.update']
    when p_code in ('central_buyer','buyer') then array['partners.view','partners.create','partners.update','inventory.view','inventory.create','inventory.update']
    -- décision du 13/12/2026 : caissier et vendeur voient les clients, pas les fournisseurs ni les déposants
    when p_code in ('cashier','seller_cashier','sales','site_manager','technician','designer') then array['partners.customers.view','inventory.view']
    else '{}'::text[] end
$$;
revoke all on function app.lot2_permissions(text) from public, anon, authenticated;

with added as (
  insert into public.role_permissions (tenant_id, role_id, permission)
  select r.tenant_id, r.id, 'partners.settings.manage' from public.roles r where r.code = 'admin'
  on conflict do nothing
  returning tenant_id, role_id, permission
)
insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id, new_value, reason)
select tenant_id, null, 'core', 'update', 'role_permission', role_id::text,
       jsonb_build_object('permission', permission, 'granted', true),
       'Droit « Gérer les types de fournisseur » ajouté à l''administrateur'
from added;

-- ─────────────────────────────────────────────
-- Fonctions serveur (seule voie d'écriture)
-- ─────────────────────────────────────────────
-- Code suivant : F001, F002… (le plus grand numéro des codes « F » + 1)
create or replace function app.next_supplier_code(p_tenant uuid) returns text
language sql stable security definer set search_path = '' as $$
  select 'F' || lpad((coalesce(max(substring(code from '^F(\d{1,6})$')::int), 0) + 1)::text, 3, '0')
  from public.partners where tenant_id = p_tenant
$$;
revoke all on function app.next_supplier_code(uuid) from public, anon, authenticated;

-- Crée (p_id vide) ou modifie un fournisseur. p_data : seules les clés présentes sont changées.
-- Clés : name, code, type_id, phone, email, city, country, tax_id, contact_name, address, lead_time_days, min_order,
-- payment_terms_days, consignment_settlement, consignment_percent, settlement_day, payment_due_day.
create or replace function public.supplier_save(p_id uuid, p_data jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  t uuid := app.current_tenant(); cur public.partners; rid uuid; typ uuid; s text;
  txt constant text[] := array['phone','email','city','tax_id','contact_name','address','code'];
begin
  if t is null or not app.has_permission(case when p_id is null then 'partners.create' else 'partners.update' end) then
    raise exception 'Action non autorisée' using errcode = 'insufficient_privilege';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'Données manquantes' using errcode = 'check_violation';
  end if;
  if p_id is not null then
    select * into cur from public.partners where id = p_id and tenant_id = t and (is_supplier or is_consignor) for update;
    if cur.id is null then raise exception 'Fournisseur inconnu' using errcode = 'no_data_found'; end if;
    if not cur.is_active then raise exception 'Fournisseur archivé : le restaurer avant de le modifier' using errcode = 'check_violation'; end if;
  end if;
  if p_data ? 'type_id' or p_id is null then
    begin
      typ := nullif(p_data ->> 'type_id', '')::uuid;
    exception when invalid_text_representation then typ := null;
    end;
    if typ is null or not exists (select 1 from public.supplier_types where id = typ and tenant_id = t and is_active) then
      raise exception 'Type de fournisseur inconnu ou désactivé' using errcode = 'check_violation';
    end if;
  else
    typ := cur.supplier_type_id;
  end if;
  if (p_data ? 'name' or p_id is null) and length(trim(coalesce(p_data ->> 'name', ''))) < 2 then
    raise exception 'Nom obligatoire (2 caractères au moins)' using errcode = 'check_violation';
  end if;
  foreach s in array txt loop
    if p_data ? s and jsonb_typeof(p_data -> s) not in ('string', 'null') then
      raise exception 'Valeur invalide pour %', s using errcode = 'check_violation';
    end if;
  end loop;
  begin
    if p_id is null then
      insert into public.partners (tenant_id, kind, is_supplier, supplier_type_id, code, name, phone, email, city, country, tax_id,
                                   contact_name, address, lead_time_days, min_order, payment_terms_days, consignment_settlement,
                                   consignment_percent, settlement_day, payment_due_day, created_by)
      values (t, 'company', true, typ,
              coalesce(nullif(trim(p_data ->> 'code'), ''), app.next_supplier_code(t)), trim(p_data ->> 'name'),
              nullif(trim(p_data ->> 'phone'), ''), nullif(trim(p_data ->> 'email'), ''), nullif(trim(p_data ->> 'city'), ''),
              upper(nullif(trim(p_data ->> 'country'), '')), nullif(trim(p_data ->> 'tax_id'), ''),
              nullif(trim(p_data ->> 'contact_name'), ''), nullif(trim(p_data ->> 'address'), ''),
              (p_data ->> 'lead_time_days')::smallint, (p_data ->> 'min_order')::numeric, (p_data ->> 'payment_terms_days')::smallint,
              nullif(p_data ->> 'consignment_settlement', ''), (p_data ->> 'consignment_percent')::numeric,
              (p_data ->> 'settlement_day')::smallint, (p_data ->> 'payment_due_day')::smallint, auth.uid())
      returning id into rid;
    else
      update public.partners set
        supplier_type_id = typ,
        name = case when p_data ? 'name' then trim(p_data ->> 'name') else name end,
        code = case when p_data ? 'code' then coalesce(nullif(trim(p_data ->> 'code'), ''), code) else code end,
        phone = case when p_data ? 'phone' then nullif(trim(p_data ->> 'phone'), '') else phone end,
        email = case when p_data ? 'email' then nullif(trim(p_data ->> 'email'), '') else email end,
        city = case when p_data ? 'city' then nullif(trim(p_data ->> 'city'), '') else city end,
        country = case when p_data ? 'country' then upper(nullif(trim(p_data ->> 'country'), '')) else country end,
        tax_id = case when p_data ? 'tax_id' then nullif(trim(p_data ->> 'tax_id'), '') else tax_id end,
        contact_name = case when p_data ? 'contact_name' then nullif(trim(p_data ->> 'contact_name'), '') else contact_name end,
        address = case when p_data ? 'address' then nullif(trim(p_data ->> 'address'), '') else address end,
        lead_time_days = case when p_data ? 'lead_time_days' then (p_data ->> 'lead_time_days')::smallint else lead_time_days end,
        min_order = case when p_data ? 'min_order' then (p_data ->> 'min_order')::numeric else min_order end,
        payment_terms_days = case when p_data ? 'payment_terms_days' then (p_data ->> 'payment_terms_days')::smallint else payment_terms_days end,
        consignment_settlement = case when p_data ? 'consignment_settlement' then nullif(p_data ->> 'consignment_settlement', '') else consignment_settlement end,
        consignment_percent = case when p_data ? 'consignment_percent' then (p_data ->> 'consignment_percent')::numeric else consignment_percent end,
        settlement_day = case when p_data ? 'settlement_day' then (p_data ->> 'settlement_day')::smallint else settlement_day end,
        payment_due_day = case when p_data ? 'payment_due_day' then (p_data ->> 'payment_due_day')::smallint else payment_due_day end,
        updated_by = auth.uid(), updated_at = now()
      where id = p_id
      returning id into rid;
    end if;
  exception
    when unique_violation then raise exception 'Ce code est déjà utilisé par un autre tiers' using errcode = 'unique_violation';
    when invalid_text_representation or numeric_value_out_of_range then
      raise exception 'Valeur numérique invalide' using errcode = 'check_violation';
  end;
  return rid;
end $$;

-- Archive (motif obligatoire) ou restaure un fournisseur ; le motif est inscrit au journal
create or replace function public.supplier_set_active(p_id uuid, p_active boolean, p_reason text default null) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare t uuid := app.current_tenant(); cur public.partners;
begin
  if t is null or not app.has_permission('partners.update') then
    raise exception 'Action non autorisée' using errcode = 'insufficient_privilege';
  end if;
  select * into cur from public.partners where id = p_id and tenant_id = t and (is_supplier or is_consignor) for update;
  if cur.id is null then raise exception 'Fournisseur inconnu' using errcode = 'no_data_found'; end if;
  if not p_active and length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Motif obligatoire (3 caractères au moins)' using errcode = 'check_violation';
  end if;
  if cur.is_active = p_active then return; end if;
  -- Restaurer un fournisseur dont le type a été désactivé : changer d'abord de type
  if p_active and not exists (select 1 from public.supplier_types st where st.tenant_id = t and st.id = cur.supplier_type_id and st.is_active) then
    raise exception 'Type de fournisseur désactivé : choisir un autre type avant de restaurer' using errcode = 'check_violation';
  end if;
  perform set_config('app.audit_reason', left(trim(coalesce(p_reason, '')), 500), true);
  update public.partners set is_active = p_active, updated_by = auth.uid(), updated_at = now() where id = p_id;
  perform set_config('app.audit_reason', '', true);
end $$;

-- Crée (p_id vide) ou modifie un type de fournisseur (administrateur)
create or replace function public.supplier_type_save(p_id uuid, p_code text, p_name_fr text, p_name_en text, p_mode text, p_active boolean default true, p_reason text default null)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare t uuid := app.current_tenant(); cur public.supplier_types; rid uuid;
begin
  if t is null or not app.has_permission('partners.settings.manage') then
    raise exception 'Action non autorisée' using errcode = 'insufficient_privilege';
  end if;
  if p_mode not in ('purchase', 'consignment') then
    raise exception 'Fonctionnement inconnu' using errcode = 'check_violation';
  end if;
  if p_id is null then
    begin
      insert into public.supplier_types (tenant_id, code, name, mode, position, is_active)
      values (t, lower(trim(coalesce(p_code, ''))), jsonb_build_object('fr', trim(coalesce(p_name_fr, '')), 'en', trim(coalesce(p_name_en, ''))),
              p_mode, coalesce((select max(position) + 1 from public.supplier_types where tenant_id = t), 1), coalesce(p_active, true))
      returning id into rid;
    exception when unique_violation then raise exception 'Ce code de type existe déjà' using errcode = 'unique_violation';
    end;
    return rid;
  end if;
  select * into cur from public.supplier_types where id = p_id and tenant_id = t for update;
  if cur.id is null then raise exception 'Type inconnu' using errcode = 'no_data_found'; end if;
  if p_mode <> cur.mode and exists (select 1 from public.partners where tenant_id = t and supplier_type_id = p_id) then
    raise exception 'Fonctionnement non modifiable : des fournisseurs ont ce type' using errcode = 'check_violation';
  end if;
  if not coalesce(p_active, true) and exists (select 1 from public.partners where tenant_id = t and supplier_type_id = p_id and is_active) then
    raise exception 'Type utilisé par des fournisseurs actifs : changer d''abord leur type' using errcode = 'check_violation';
  end if;
  -- Désactiver un type : motif obligatoire, inscrit au journal (comme l'archivage d'un fournisseur)
  if cur.is_active and not coalesce(p_active, true) and length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Motif obligatoire (3 caractères au moins)' using errcode = 'check_violation';
  end if;
  perform set_config('app.audit_reason', left(trim(coalesce(p_reason, '')), 500), true);
  update public.supplier_types
  set name = jsonb_build_object('fr', trim(coalesce(p_name_fr, '')), 'en', trim(coalesce(p_name_en, ''))),
      mode = p_mode, is_active = coalesce(p_active, true)
  where id = p_id;
  perform set_config('app.audit_reason', '', true);
  return p_id;
end $$;

revoke all on function public.supplier_save(uuid, jsonb), public.supplier_set_active(uuid, boolean, text),
                        public.supplier_type_save(uuid, text, text, text, text, boolean, text) from public, anon;
grant execute on function public.supplier_save(uuid, jsonb), public.supplier_set_active(uuid, boolean, text),
                          public.supplier_type_save(uuid, text, text, text, text, boolean, text) to authenticated;
