-- Lot 2, étape 2 : module Fournisseurs — types par entreprise, conditions, écritures par fonctions serveur,
-- archivage avec motif tracé (EF-GEN-02, EF-GEN-03, ENF-SEC-01)
begin;
\ir fixtures.sql

-- 1. Chaque entreprise reçoit les deux types par défaut ; le fournisseur de la fixture est rattaché à « Achat ferme »
do $$
declare a uuid := 'aaaaaaaa-0000-0000-0000-000000000001'; t uuid;
begin
  assert (select count(*) from public.supplier_types where tenant_id = a) = 2, 'Types par défaut absents (A)';
  assert (select count(*) from public.supplier_types where tenant_id = 'bbbbbbbb-0000-0000-0000-000000000002') = 2, 'Types par défaut absents (B)';
  assert (select st.mode from public.partners p join public.supplier_types st on st.id = p.supplier_type_id
          where p.tenant_id = a and p.name = 'Fournisseur fixture') = 'purchase', 'Fournisseur sans type par défaut';
  -- une entreprise créée plus tard reçoit aussi ses types
  insert into public.tenants (legal_name, business_domain, plan_id) values ('Nouvelle entreprise', 'retail', 'business') returning id into t;
  assert (select count(*) from public.supplier_types where tenant_id = t) = 2, 'Nouvelle entreprise sans types';
  -- un déposant créé sans type reçoit « Dépôt-vente » et les conditions par défaut (prix de cession, échéance le 10)
  insert into public.partners (tenant_id, name, is_consignor) values (a, 'Déposant direct', true);
  assert (select consignment_settlement || '/' || payment_due_day || '/' || is_supplier from public.partners where name = 'Déposant direct')
         = 'cession_price/10/true', 'Conditions par défaut du dépôt-vente absentes';
  -- lien vers le type d'une autre entreprise impossible
  begin
    insert into public.partners (tenant_id, name, is_supplier, supplier_type_id)
      values (a, 'Pirate', true, (select id from public.supplier_types where tenant_id = 'bbbbbbbb-0000-0000-0000-000000000002' limit 1));
    assert false, 'Fournisseur de A rattaché à un type de B';
  exception when foreign_key_violation then null; end;
  -- aucune suppression physique d'un type
  begin delete from public.supplier_types where tenant_id = a; assert false, 'Type supprimé';
  exception when insufficient_privilege then null; end;
end $$;

-- Alice (administratrice de A) reçoit les droits du module
insert into public.role_permissions (tenant_id, role_id, permission)
select tenant_id, id, p from public.roles, unnest(array['partners.create','partners.update','partners.settings.manage']) p
where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001' and code = 'admin';

select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
create temporary table ids (k text primary key, v uuid) on commit drop;
grant select, insert on ids to authenticated;
with c as (insert into public.partners (tenant_id, name, is_customer) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Client fixture', true) returning id)
insert into ids select 'client', id from c;
set local role authenticated;
do $$
declare dv uuid; af uuid; id1 uuid; id2 uuid; n int;
begin
  select id into af from public.supplier_types where code = 'purchase';
  select id into dv from public.supplier_types where code = 'consignment';
  assert (select count(*) from public.supplier_types) = 2, 'Alice voit des types d''une autre entreprise';

  -- 2. Création : code attribué (F001…), conditions du dépôt-vente par défaut
  id1 := public.supplier_save(null, jsonb_build_object('name', 'Atelier Test', 'type_id', af, 'phone', '+225 07 11 22 33', 'payment_terms_days', 30));
  id2 := public.supplier_save(null, jsonb_build_object('name', 'Déposante Test', 'type_id', dv, 'city', 'Abidjan'));
  assert (select code from public.partners where id = id1) ~ '^F\d{3}$', 'Code non attribué';
  assert (select code from public.partners where id = id2) <> (select code from public.partners where id = id1), 'Codes identiques';
  assert (select is_consignor from public.partners where id = id2), 'Déposante non marquée dépôt-vente';
  assert (select consignment_settlement = 'cession_price' and payment_due_day = 10 and settlement_day is null from public.partners where id = id2),
         'Conditions par défaut (prix de cession, dernier jour du mois, échéance le 10) absentes';
  insert into ids values ('af', id1), ('dv', id2);

  -- 3. Modification partielle : seules les clés envoyées changent ; changement de type → indicateurs suivis
  perform public.supplier_save(id1, '{"city":"Bouaflé"}');
  assert (select city = 'Bouaflé' and phone = '+225 07 11 22 33' and payment_terms_days = 30 from public.partners where id = id1), 'Modification partielle incorrecte';
  perform public.supplier_save(id1, jsonb_build_object('type_id', dv, 'consignment_settlement', 'sale_percent', 'consignment_percent', 60));
  assert (select is_consignor and consignment_percent = 60 from public.partners where id = id1), 'Changement de type non suivi';
  perform public.supplier_save(id1, jsonb_build_object('type_id', af));
  assert (select not is_consignor and consignment_settlement is null and consignment_percent is null from public.partners where id = id1),
         'Retour en achat ferme : conditions de dépôt-vente non effacées';

  -- 4. Contrôles : nom, type, pourcentage sans valeur, code en double, valeur numérique, client modifié par ce biais
  begin perform public.supplier_save(null, jsonb_build_object('name', 'X', 'type_id', af)); assert false, 'Nom trop court accepté';
  exception when check_violation then null; end;
  begin perform public.supplier_save(null, '{"name":"Sans type"}'); assert false, 'Fournisseur sans type accepté';
  exception when check_violation then null; end;
  begin perform public.supplier_save(null, '{"name":"Type faux","type_id":"pas-un-uuid"}'); assert false, 'Type invalide accepté';
  exception when check_violation then null; end;
  begin perform public.supplier_save(id2, '{"consignment_settlement":"sale_percent"}'); assert false, 'Pourcentage manquant accepté';
  exception when check_violation then null; end;
  begin perform public.supplier_save(id2, jsonb_build_object('code', (select code from public.partners where id = id1))); assert false, 'Code en double accepté';
  exception when unique_violation then null; end;
  begin perform public.supplier_save(id2, '{"lead_time_days":"dix"}'); assert false, 'Délai non numérique accepté';
  exception when check_violation then null; end;
  begin perform public.supplier_save(id1, '{"min_order":"NaN"}'); assert false, 'Minimum de commande NaN accepté';
  exception when check_violation then null; end;
  begin perform public.supplier_save(id1, '{"min_order":"Infinity"}'); assert false, 'Minimum de commande infini accepté';
  exception when check_violation then null; end;
  begin perform public.supplier_save((select v from ids where k = 'client'), '{"name":"Client"}');
    assert false, 'Client modifié par la fonction fournisseur';
  exception when no_data_found then null; end;

  -- 5. Archivage : motif obligatoire ; archivé = non modifiable ; restauration
  begin perform public.supplier_set_active(id2, false, ''); assert false, 'Archivage sans motif accepté';
  exception when check_violation then null; end;
  perform public.supplier_set_active(id2, false, 'Ne livre plus');
  assert not (select is_active from public.partners where id = id2), 'Archivage non appliqué';
  begin perform public.supplier_save(id2, '{"city":"Dakar"}'); assert false, 'Fournisseur archivé modifié';
  exception when check_violation then null; end;
  perform public.supplier_set_active(id2, true);

  -- 6. Types : création, fonctionnement non modifiable s'il est utilisé, désactivation refusée s'il sert
  perform public.supplier_type_save(null, 'commission', 'Commission', 'Commission', 'consignment');
  assert (select count(*) from public.supplier_types) = 3, 'Type non créé';
  -- Désactiver un type : motif obligatoire ; restaurer un fournisseur dont le type est désactivé : refusé
  perform public.supplier_save(id2, jsonb_build_object('type_id', (select id from public.supplier_types where code = 'commission')));
  perform public.supplier_set_active(id2, false, 'Pause');
  begin perform public.supplier_type_save((select id from public.supplier_types where code = 'commission'), null, 'Commission', 'Commission', 'consignment', false);
    assert false, 'Type désactivé sans motif';
  exception when check_violation then null; end;
  perform public.supplier_type_save((select id from public.supplier_types where code = 'commission'), null, 'Commission', 'Commission', 'consignment', false, 'Plus utilisé');
  begin perform public.supplier_set_active(id2, true); assert false, 'Restauré vers un type désactivé';
  exception when check_violation then null; end;
  perform public.supplier_type_save((select id from public.supplier_types where code = 'commission'), null, 'Commission', 'Commission', 'consignment', true);
  perform public.supplier_set_active(id2, true);
  perform public.supplier_save(id2, jsonb_build_object('type_id', dv));
  begin perform public.supplier_type_save(dv, null, 'Dépôt', 'Consignment', 'purchase'); assert false, 'Fonctionnement d''un type utilisé changé';
  exception when check_violation then null; end;
  begin perform public.supplier_type_save(dv, null, 'Dépôt-vente', 'Consignment', 'consignment', false); assert false, 'Type utilisé désactivé';
  exception when check_violation then null; end;

  -- 7. Aucune écriture directe
  begin insert into public.supplier_types (tenant_id, code, name, mode) values ('aaaaaaaa-0000-0000-0000-000000000001', 'x_y', '{"fr":"xx","en":"xx"}', 'purchase');
    assert false, 'Écriture directe d''un type';
  exception when insufficient_privilege then null; end;
  begin update public.partners set name = 'Direct' where id = id1; assert false, 'Écriture directe d''un fournisseur';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- 8. Journal : création, modification, archivage avec son motif, restauration, auteur = Alice
do $$
declare id2 uuid := (select v from ids where k = 'dv'); id1 uuid := (select v from ids where k = 'af');
begin
  assert exists (select 1 from public.audit_log where entity = 'partner' and entity_id = id1::text and action = 'create'
                 and user_id = 'a1000000-0000-0000-0000-000000000001'), 'Création non tracée (ou sans auteur)';
  assert (select new_value from public.audit_log where entity = 'partner' and entity_id = id1::text and action = 'update'
          order by occurred_at, id limit 1) = '{"city":"Bouaflé"}'::jsonb, 'Modification mal tracée';
  assert exists (select 1 from public.audit_log where entity = 'partner' and entity_id = id2::text and action = 'archive' and reason = 'Ne livre plus'),
         'Motif d''archivage absent du journal';
  assert exists (select 1 from public.audit_log where entity = 'partner' and entity_id = id2::text and action = 'restore' and reason is null),
         'Restauration non tracée (ou motif resté collé)';
  assert exists (select 1 from public.audit_log where entity = 'supplier_type' and action = 'create' and new_value ->> 'code' = 'commission'),
         'Création de type non tracée';
  assert exists (select 1 from public.audit_log where entity = 'supplier_type' and action = 'archive' and reason = 'Plus utilisé'),
         'Motif de désactivation du type absent du journal';
end $$;

-- 9. Sans droit : Bob (B) ne voit ni ne modifie les fournisseurs de A ; un acheteur sans « gérer les types » ne crée pas de type
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","tenant_id":"bbbbbbbb-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
do $$
declare id1 uuid := (select v from ids where k = 'af');
begin
  assert not exists (select 1 from public.supplier_types where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 'Bob voit les types de A';
  begin perform public.supplier_save(id1, '{"name":"Piraté"}'); assert false, 'Bob modifie un fournisseur de A';
  exception when insufficient_privilege then null; end;
  begin perform public.supplier_set_active(id1, false, 'Piratage'); assert false, 'Bob archive un fournisseur de A';
  exception when insufficient_privilege then null; end;
  begin perform public.supplier_type_save(null, 'pirate', 'Pirate', 'Pirate', 'purchase'); assert false, 'Bob crée un type sans le droit';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Bob reçoit tous les droits du module dans B : les fournisseurs et les types de A restent introuvables pour lui
insert into public.role_permissions (tenant_id, role_id, permission)
select tenant_id, id, p from public.roles, unnest(array['partners.create','partners.update','partners.settings.manage']) p
where tenant_id = 'bbbbbbbb-0000-0000-0000-000000000002' and code = 'admin';
insert into ids select 'typeA', id from public.supplier_types where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001' and code = 'purchase';
set local role authenticated;
do $$ begin
  begin perform public.supplier_save((select v from ids where k = 'af'), '{"name":"Piraté"}'); assert false, 'Fournisseur de A modifié depuis B';
  exception when no_data_found then null; end;
  begin perform public.supplier_set_active((select v from ids where k = 'af'), false, 'Piratage'); assert false, 'Fournisseur de A archivé depuis B';
  exception when no_data_found then null; end;
  begin perform public.supplier_save(null, jsonb_build_object('name', 'Pirate', 'type_id', (select v from ids where k = 'typeA'))); assert false, 'Fournisseur de B créé avec un type de A';
  exception when check_violation then null; end;
  begin perform public.supplier_type_save((select v from ids where k = 'typeA'), null, 'Piraté', 'Hacked', 'purchase'); assert false, 'Type de A modifié depuis B';
  exception when no_data_found then null; end;
end $$;
reset role;
rollback;
