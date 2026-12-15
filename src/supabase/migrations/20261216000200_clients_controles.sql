-- Lot 2, étape 3 : module Clients, contrôles renforcés après le contrôle de sécurité du 15/12/2026
-- - pays, jour et mois d'anniversaire : type vérifié à l'entrée, comme les autres champs ;
-- - codes « C » + chiffres réservés à la numérotation automatique (évite qu'un code saisi bloque la suite).

create or replace function public.customer_save(p_id uuid, p_data jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  t uuid := app.current_tenant(); cur public.partners; rid uuid; s text;
  v_kind text; v_first text; v_last text; v_name text; v_site uuid; v_manager uuid;
  txt constant text[] := array['kind','name','first_name','last_name','phone','whatsapp','email','city','district','address',
                               'tax_id','usual_size','message_locale','code','preferred_site_id','account_manager_id','country'];
  nums constant text[] := array['birth_day','birth_month'];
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
  foreach s in array nums loop
    if p_data ? s and jsonb_typeof(p_data -> s) not in ('number', 'null') then
      raise exception 'Valeur invalide pour %', s using errcode = 'check_violation';
    end if;
  end loop;
  if p_id is not null then
    select * into cur from public.partners where id = p_id and tenant_id = t and is_customer for update;
    if cur.id is null then raise exception 'Client inconnu' using errcode = 'no_data_found'; end if;
    if not cur.is_active then raise exception 'Client archivé : le restaurer avant de le modifier' using errcode = 'check_violation'; end if;
  end if;

  -- Les codes « C » + chiffres sont réservés à la numérotation automatique (un code saisi comme C999999
  -- bloquerait la suite) ; un code déjà porté par la fiche peut être renvoyé tel quel
  if nullif(trim(p_data ->> 'code'), '') ~ '^C[0-9]+$' and trim(p_data ->> 'code') is distinct from cur.code then
    raise exception 'Les codes C + chiffres sont attribués automatiquement' using errcode = 'check_violation';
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

