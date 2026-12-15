-- Lot 2, étape 3 : module Clients (maquette validée le 15/12/2026, 05_UI_UX/maquettes/crm.module.md)
-- Base clients dans la table commune partners (lignes is_customer) : identité, coordonnées, préférences,
-- consentements par canal, boutique préférée, commercial attitré, anniversaire (jour et mois).
-- Écritures uniquement par fonctions serveur (droits vérifiés, entreprise lue dans la session) ;
-- archivage avec motif, jamais de suppression (EF-GEN-02) ; tout passe au journal d'audit (EF-GEN-03).
-- Le segment, les visites, le CA et le portefeuille se calculent avec les ventes (lot 3) et le CRM (lot 5) :
-- rien n'est stocké ici pour eux.

alter table public.partners
  add column first_name          text check (first_name is null or length(trim(first_name)) between 1 and 60),
  add column last_name           text check (last_name is null or length(trim(last_name)) between 1 and 60),
  add column whatsapp            text check (whatsapp is null or length(trim(whatsapp)) between 6 and 40),
  add column district            text check (district is null or length(trim(district)) <= 80),
  add column usual_size          text check (usual_size is null or length(trim(usual_size)) <= 20),
  add column message_locale      text check (message_locale in ('fr', 'en')),
  add column birth_day           smallint check (birth_day between 1 and 31),
  add column birth_month         smallint check (birth_month between 1 and 12),
  add column preferred_site_id   uuid,
  add column account_manager_id  uuid references public.users(id),
  add column consent_sms         boolean not null default false,
  add column consent_whatsapp    boolean not null default false,
  add column consent_email       boolean not null default false,
  add column consents_updated_at timestamptz,
  add constraint partners_preferred_site_fk foreign key (tenant_id, preferred_site_id) references public.sites (tenant_id, id),
  -- anniversaire : jour et mois ensemble, date possible (29 février accepté)
  add constraint partners_birthday_valid check (
    (birth_day is null) = (birth_month is null)
    and (birth_day is null or birth_day <= case when birth_month = 2 then 29 when birth_month in (4, 6, 9, 11) then 30 else 31 end));
create index partners_customer_site_idx on public.partners (tenant_id, preferred_site_id) where is_customer;

-- Code client suivant (C0001, C0002…), propre à chaque entreprise
create or replace function app.next_customer_code(p_tenant uuid) returns text
language sql stable security definer set search_path = '' as $$
  select 'C' || lpad((coalesce(max(substring(code from '^C(\d{1,6})$')::int), 0) + 1)::text, 4, '0')
  from public.partners where tenant_id = p_tenant
$$;
revoke all on function app.next_customer_code(uuid) from public, anon, authenticated;

-- Enregistrer un client : création (p_id null) ou modification partielle (seules les clés envoyées changent)
create or replace function public.customer_save(p_id uuid, p_data jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  t uuid := app.current_tenant(); cur public.partners; rid uuid; s text;
  v_kind text; v_first text; v_last text; v_name text; v_site uuid; v_manager uuid;
  txt constant text[] := array['kind','name','first_name','last_name','phone','whatsapp','email','city','district','address',
                               'tax_id','usual_size','message_locale','code','preferred_site_id','account_manager_id'];
  bools constant text[] := array['consent_sms','consent_whatsapp','consent_email'];
  consents_changed boolean := false;
begin
  if t is null or not app.has_permission(case when p_id is null then 'partners.create' else 'partners.update' end) then
    raise exception 'Action non autorisée' using errcode = 'insufficient_privilege';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'Données manquantes' using errcode = 'check_violation';
  end if;
  foreach s in array txt loop
    if p_data ? s and jsonb_typeof(p_data -> s) not in ('string', 'null') then
      raise exception 'Valeur invalide pour %', s using errcode = 'check_violation';
    end if;
  end loop;
  foreach s in array bools loop
    if p_data ? s and jsonb_typeof(p_data -> s) <> 'boolean' then
      raise exception 'Valeur invalide pour %', s using errcode = 'check_violation';
    end if;
    if p_id is null and p_data ? s then consents_changed := consents_changed or (p_data -> s)::boolean; end if;
  end loop;
  if p_id is not null then
    select * into cur from public.partners where id = p_id and tenant_id = t and is_customer for update;
    if cur.id is null then raise exception 'Client inconnu' using errcode = 'no_data_found'; end if;
    if not cur.is_active then raise exception 'Client archivé : le restaurer avant de le modifier' using errcode = 'check_violation'; end if;
  end if;

  -- Nature et nom : une personne a un prénom et/ou un nom ; une entreprise a une raison sociale
  v_kind := case when p_data ? 'kind' then p_data ->> 'kind' else coalesce(cur.kind, 'person') end;
  if v_kind not in ('person', 'company') then raise exception 'Nature inconnue' using errcode = 'check_violation'; end if;
  v_first := case when p_data ? 'first_name' then nullif(trim(p_data ->> 'first_name'), '') else cur.first_name end;
  v_last := case when p_data ? 'last_name' then nullif(trim(p_data ->> 'last_name'), '') else cur.last_name end;
  if v_kind = 'person' then
    if p_id is null or p_data ?| array['first_name', 'last_name', 'kind'] then
      v_name := trim(concat_ws(' ', v_first, v_last));
    else
      v_name := cur.name;
    end if;
  else
    v_first := null; v_last := null;
    v_name := case when p_data ? 'name' or p_id is null then trim(coalesce(p_data ->> 'name', '')) else cur.name end;
  end if;
  if length(coalesce(v_name, '')) < 2 then
    raise exception 'Nom obligatoire (2 caractères au moins)' using errcode = 'check_violation';
  end if;

  -- Boutique préférée et commercial attitré : uniquement ceux de l'entreprise
  begin
    v_site := case when p_data ? 'preferred_site_id' then nullif(p_data ->> 'preferred_site_id', '')::uuid else cur.preferred_site_id end;
    v_manager := case when p_data ? 'account_manager_id' then nullif(p_data ->> 'account_manager_id', '')::uuid else cur.account_manager_id end;
  exception when invalid_text_representation then
    raise exception 'Identifiant invalide' using errcode = 'check_violation';
  end;
  if v_site is not null and not exists (select 1 from public.sites where tenant_id = t and id = v_site) then
    raise exception 'Boutique inconnue' using errcode = 'check_violation';
  end if;
  if v_manager is not null and v_manager is distinct from cur.account_manager_id
     and not exists (select 1 from public.memberships where tenant_id = t and user_id = v_manager and is_active) then
    raise exception 'Commercial inconnu dans cette entreprise' using errcode = 'check_violation';
  end if;
  if p_id is not null then
    consents_changed := (p_data ? 'consent_sms' and (p_data -> 'consent_sms')::boolean <> cur.consent_sms)
                     or (p_data ? 'consent_whatsapp' and (p_data -> 'consent_whatsapp')::boolean <> cur.consent_whatsapp)
                     or (p_data ? 'consent_email' and (p_data -> 'consent_email')::boolean <> cur.consent_email);
  end if;

  begin
    if p_id is null then
      insert into public.partners (tenant_id, kind, is_customer, code, name, first_name, last_name, phone, whatsapp, email, city, district,
                                   address, country, tax_id, usual_size, message_locale, birth_day, birth_month, preferred_site_id,
                                   account_manager_id, consent_sms, consent_whatsapp, consent_email, consents_updated_at, created_by)
      values (t, v_kind, true, coalesce(nullif(trim(p_data ->> 'code'), ''), app.next_customer_code(t)), v_name, v_first, v_last,
              nullif(trim(p_data ->> 'phone'), ''), nullif(trim(p_data ->> 'whatsapp'), ''), nullif(lower(trim(p_data ->> 'email')), ''),
              nullif(trim(p_data ->> 'city'), ''), nullif(trim(p_data ->> 'district'), ''), nullif(trim(p_data ->> 'address'), ''),
              upper(nullif(trim(p_data ->> 'country'), '')), nullif(trim(p_data ->> 'tax_id'), ''), nullif(trim(p_data ->> 'usual_size'), ''),
              nullif(p_data ->> 'message_locale', ''), (p_data ->> 'birth_day')::smallint, (p_data ->> 'birth_month')::smallint,
              v_site, v_manager, coalesce((p_data -> 'consent_sms')::boolean, false), coalesce((p_data -> 'consent_whatsapp')::boolean, false),
              coalesce((p_data -> 'consent_email')::boolean, false), case when consents_changed then now() end, auth.uid())
      returning id into rid;
    else
      update public.partners set
        kind = v_kind, name = v_name, first_name = v_first, last_name = v_last,
        code = case when p_data ? 'code' then coalesce(nullif(trim(p_data ->> 'code'), ''), code) else code end,
        phone = case when p_data ? 'phone' then nullif(trim(p_data ->> 'phone'), '') else phone end,
        whatsapp = case when p_data ? 'whatsapp' then nullif(trim(p_data ->> 'whatsapp'), '') else whatsapp end,
        email = case when p_data ? 'email' then nullif(lower(trim(p_data ->> 'email')), '') else email end,
        city = case when p_data ? 'city' then nullif(trim(p_data ->> 'city'), '') else city end,
        district = case when p_data ? 'district' then nullif(trim(p_data ->> 'district'), '') else district end,
        address = case when p_data ? 'address' then nullif(trim(p_data ->> 'address'), '') else address end,
        country = case when p_data ? 'country' then upper(nullif(trim(p_data ->> 'country'), '')) else country end,
        tax_id = case when p_data ? 'tax_id' then nullif(trim(p_data ->> 'tax_id'), '') else tax_id end,
        usual_size = case when p_data ? 'usual_size' then nullif(trim(p_data ->> 'usual_size'), '') else usual_size end,
        message_locale = case when p_data ? 'message_locale' then nullif(p_data ->> 'message_locale', '') else message_locale end,
        birth_day = case when p_data ? 'birth_day' then (p_data ->> 'birth_day')::smallint else birth_day end,
        birth_month = case when p_data ? 'birth_month' then (p_data ->> 'birth_month')::smallint else birth_month end,
        preferred_site_id = v_site, account_manager_id = v_manager,
        consent_sms = coalesce((p_data -> 'consent_sms')::boolean, consent_sms),
        consent_whatsapp = coalesce((p_data -> 'consent_whatsapp')::boolean, consent_whatsapp),
        consent_email = coalesce((p_data -> 'consent_email')::boolean, consent_email),
        consents_updated_at = case when consents_changed then now() else consents_updated_at end,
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

-- Archiver (motif obligatoire) ou restaurer un client
create or replace function public.customer_set_active(p_id uuid, p_active boolean, p_reason text default null) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare t uuid := app.current_tenant(); cur public.partners;
begin
  if t is null or not app.has_permission('partners.update') then
    raise exception 'Action non autorisée' using errcode = 'insufficient_privilege';
  end if;
  select * into cur from public.partners where id = p_id and tenant_id = t and is_customer for update;
  if cur.id is null then raise exception 'Client inconnu' using errcode = 'no_data_found'; end if;
  if not p_active and length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Motif obligatoire (3 caractères au moins)' using errcode = 'check_violation';
  end if;
  if cur.is_active = p_active then return; end if;
  perform set_config('app.audit_reason', left(trim(coalesce(p_reason, '')), 500), true);
  update public.partners set is_active = p_active, updated_by = auth.uid(), updated_at = now() where id = p_id;
  perform set_config('app.audit_reason', '', true);
end $$;

revoke all on function public.customer_save(uuid, jsonb), public.customer_set_active(uuid, boolean, text) from public, anon;
grant execute on function public.customer_save(uuid, jsonb), public.customer_set_active(uuid, boolean, text) to authenticated;
