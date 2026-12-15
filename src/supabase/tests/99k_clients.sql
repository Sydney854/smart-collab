-- Lot 2, étape 3 : module Clients — identité, coordonnées, préférences et consentements ; écritures par fonctions
-- serveur ; archivage avec motif tracé ; isolation entre entreprises (EF-GEN-02, EF-GEN-03, ENF-SEC-01)
begin;
\ir fixtures.sql

insert into public.role_permissions (tenant_id, role_id, permission)
select tenant_id, id, p from public.roles, unnest(array['partners.create','partners.update']) p
where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001' and code = 'admin';

create temporary table ids (k text primary key, v uuid) on commit drop;
grant select, insert on ids to authenticated;
insert into ids select 'siteA', id from public.sites where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001' and name = 'Site fixture';
insert into ids select 'siteB', id from public.sites where tenant_id = 'bbbbbbbb-0000-0000-0000-000000000002' and name = 'Site fixture';
insert into ids select 'supplier', id from public.partners where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001' and name = 'Fournisseur fixture';

select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$
declare c1 uuid; c2 uuid; c3 uuid; site uuid := (select v from ids where k = 'siteA');
begin
  -- 1. Création d'une personne : nom composé, code C0001…, consentements datés, boutique et commercial de l'entreprise
  c1 := public.customer_save(null, jsonb_build_object('first_name', ' Aïcha ', 'last_name', 'Assi', 'phone', '+225 07 20 10 11',
          'birth_day', 12, 'birth_month', 3, 'preferred_site_id', site, 'consent_sms', true,
          'account_manager_id', 'c3000000-0000-0000-0000-000000000003', 'email', 'Aicha@Client-Demo.test'));
  assert (select name = 'Aïcha Assi' and kind = 'person' and is_customer and not is_supplier from public.partners where id = c1), 'Nom ou nature incorrects';
  assert (select code from public.partners where id = c1) ~ '^C\d{4}$', 'Code client non attribué';
  assert (select consent_sms and not consent_whatsapp and consents_updated_at is not null from public.partners where id = c1), 'Consentements mal enregistrés';
  assert (select email from public.partners where id = c1) = 'aicha@client-demo.test', 'E-mail non mis en minuscules';
  -- une entreprise cliente : raison sociale, pas de prénom
  c2 := public.customer_save(null, '{"kind":"company","name":"Hôtel Lagune","city":"Assinie"}');
  assert (select code from public.partners where id = c2) <> (select code from public.partners where id = c1), 'Codes identiques';
  assert (select first_name is null and consents_updated_at is null from public.partners where id = c2), 'Entreprise mal enregistrée';
  insert into ids values ('c1', c1), ('c2', c2);

  -- 2. Modification partielle : seules les clés envoyées changent ; consentement modifié = date mise à jour
  perform public.customer_save(c1, '{"district":"Riviera 3"}');
  assert (select district = 'Riviera 3' and phone = '+225 07 20 10 11' and birth_day = 12 and consent_sms from public.partners where id = c1), 'Modification partielle incorrecte';
  perform public.customer_save(c1, '{"first_name":"Aïcha Marie"}');
  assert (select name from public.partners where id = c1) = 'Aïcha Marie Assi', 'Nom non recomposé';
  perform public.customer_save(c1, '{"consent_whatsapp":true,"consent_sms":false}');
  assert (select consent_whatsapp and not consent_sms from public.partners where id = c1), 'Consentements non modifiés';

  -- 3. Contrôles
  begin perform public.customer_save(null, '{"first_name":"A"}'); assert false, 'Nom trop court accepté';
  exception when check_violation then null; end;
  begin perform public.customer_save(null, '{"kind":"company"}'); assert false, 'Entreprise sans nom acceptée';
  exception when check_violation then null; end;
  begin perform public.customer_save(null, '{"kind":"robot","name":"Robot"}'); assert false, 'Nature inconnue acceptée';
  exception when check_violation then null; end;
  begin perform public.customer_save(c1, '{"birth_day":31,"birth_month":4}'); assert false, '31 avril accepté';
  exception when check_violation then null; end;
  begin perform public.customer_save(c1, '{"birth_day":5,"birth_month":null}'); assert false, 'Jour sans mois accepté';
  exception when check_violation then null; end;
  begin perform public.customer_save(c1, '{"birth_day":"cinq"}'); assert false, 'Jour non numérique accepté';
  exception when check_violation then null; end;
  begin perform public.customer_save(c1, '{"consent_email":"oui"}'); assert false, 'Consentement non booléen accepté';
  exception when check_violation then null; end;
  begin perform public.customer_save(c1, '{"phone":12345678}'); assert false, 'Téléphone non texte accepté';
  exception when check_violation then null; end;
  begin perform public.customer_save(c1, '{"email":"pas-un-email"}'); assert false, 'E-mail invalide accepté';
  exception when check_violation then null; end;
  begin perform public.customer_save(c1, '{"message_locale":"de"}'); assert false, 'Langue inconnue acceptée';
  exception when check_violation then null; end;
  perform public.customer_save(c2, '{"code":"CLT-PRO-01"}');
  begin perform public.customer_save(c1, '{"code":"CLT-PRO-01"}'); assert false, 'Code en double accepté';
  exception when unique_violation then null; end;
  -- Codes C + chiffres réservés à la numérotation automatique ; renvoyer son propre code reste permis
  begin perform public.customer_save(c1, '{"code":"C999999"}'); assert false, 'Code C + chiffres saisi accepté';
  exception when check_violation then null; end;
  perform public.customer_save(c1, jsonb_build_object('code', (select code from public.partners where id = c1)));
  begin perform public.customer_save(null, '{"first_name":"Test","code":"C0500"}'); assert false, 'Code C + chiffres saisi à la création accepté';
  exception when check_violation then null; end;
  -- Types vérifiés à l'entrée : pays, jour et mois d'anniversaire
  begin perform public.customer_save(c1, '{"birth_day":"12","birth_month":3}'); assert false, 'Jour non numérique accepté';
  exception when check_violation then null; end;
  begin perform public.customer_save(c1, '{"country":225}'); assert false, 'Pays non texte accepté';
  exception when check_violation then null; end;
  begin perform public.customer_save(c1, jsonb_build_object('preferred_site_id', (select v from ids where k = 'siteB'))); assert false, 'Boutique d''une autre entreprise acceptée';
  exception when check_violation then null; end;
  begin perform public.customer_save(c1, '{"preferred_site_id":"pas-un-uuid"}'); assert false, 'Identifiant invalide accepté';
  exception when check_violation then null; end;
  begin perform public.customer_save(c1, '{"account_manager_id":"b2000000-0000-0000-0000-000000000002"}'); assert false, 'Commercial d''une autre entreprise accepté';
  exception when check_violation then null; end;
  begin perform public.customer_save(c1, '{"account_manager_id":"d4000000-0000-0000-0000-000000000004"}'); assert false, 'Ancien membre accepté comme commercial';
  exception when check_violation then null; end;
  begin perform public.customer_save((select v from ids where k = 'supplier'), '{"name":"Client"}'); assert false, 'Fournisseur modifié par la fonction client';
  exception when no_data_found then null; end;

  -- 4. Archivage : motif obligatoire ; archivé = non modifiable ; restauration
  begin perform public.customer_set_active(c2, false, 'x'); assert false, 'Archivage sans motif accepté';
  exception when check_violation then null; end;
  perform public.customer_set_active(c2, false, 'Doublon de fiche');
  assert not (select is_active from public.partners where id = c2), 'Archivage non appliqué';
  begin perform public.customer_save(c2, '{"city":"Dakar"}'); assert false, 'Client archivé modifié';
  exception when check_violation then null; end;
  perform public.customer_set_active(c2, true);

  -- 5. Aucune écriture directe, aucune suppression
  begin update public.partners set consent_email = true where id = c1; assert false, 'Écriture directe d''un client';
  exception when insufficient_privilege then null; end;
  begin delete from public.partners where id = c1; assert false, 'Client supprimé';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- 6. Journal : création avec auteur, consentements tracés, archivage avec motif, restauration sans motif
do $$
declare c1 uuid := (select v from ids where k = 'c1'); c2 uuid := (select v from ids where k = 'c2');
begin
  assert exists (select 1 from public.audit_log where entity = 'partner' and entity_id = c1::text and action = 'create'
                 and user_id = 'a1000000-0000-0000-0000-000000000001'), 'Création non tracée (ou sans auteur)';
  assert exists (select 1 from public.audit_log where entity = 'partner' and entity_id = c1::text and action = 'update'
                 and new_value ? 'consent_whatsapp' and old_value ->> 'consent_sms' = 'true'), 'Changement de consentement non tracé';
  assert exists (select 1 from public.audit_log where entity = 'partner' and entity_id = c2::text and action = 'archive' and reason = 'Doublon de fiche'),
         'Motif d''archivage absent du journal';
  assert exists (select 1 from public.audit_log where entity = 'partner' and entity_id = c2::text and action = 'restore' and reason is null),
         'Restauration non tracée (ou motif resté collé)';
end $$;

-- 7. Bob (B) sans droit : ni lecture ni écriture des clients de A
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","tenant_id":"bbbbbbbb-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
do $$ begin
  assert not exists (select 1 from public.partners where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 'Bob voit les clients de A';
  begin perform public.customer_save((select v from ids where k = 'c1'), '{"city":"Piraté"}'); assert false, 'Bob modifie un client de A';
  exception when insufficient_privilege then null; end;
  begin perform public.customer_set_active((select v from ids where k = 'c1'), false, 'Piratage'); assert false, 'Bob archive un client de A';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Bob reçoit les droits dans B : les clients de A restent introuvables, la boutique de A refusée
insert into public.role_permissions (tenant_id, role_id, permission)
select tenant_id, id, p from public.roles, unnest(array['partners.create','partners.update']) p
where tenant_id = 'bbbbbbbb-0000-0000-0000-000000000002' and code = 'admin';
set local role authenticated;
do $$ declare b uuid; begin
  begin perform public.customer_save((select v from ids where k = 'c1'), '{"city":"Piraté"}'); assert false, 'Client de A modifié depuis B';
  exception when no_data_found then null; end;
  begin perform public.customer_set_active((select v from ids where k = 'c1'), false, 'Piratage'); assert false, 'Client de A archivé depuis B';
  exception when no_data_found then null; end;
  begin perform public.customer_save(null, jsonb_build_object('first_name', 'Pirate', 'last_name', 'B', 'preferred_site_id', (select v from ids where k = 'siteA')));
    assert false, 'Client de B rattaché à une boutique de A';
  exception when check_violation then null; end;
  -- Bob crée bien un client dans B, avec un code propre à B
  b := public.customer_save(null, '{"first_name":"Client","last_name":"De B"}');
  assert (select code from public.partners where id = b) = 'C0001', 'Numérotation non propre à l''entreprise';
end $$;
reset role;
rollback;
