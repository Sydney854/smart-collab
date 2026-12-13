-- Lot 2, étape 1 : base des tiers et du stock (EF-STK-02, EF-STK-03, EF-GEN-01 à 03, ENF-SEC-01)
begin;
\ir fixtures.sql

-- Données de travail dans A : un site boutique, un site de transit, une déclinaison suivie
do $$
declare
  a uuid := 'aaaaaaaa-0000-0000-0000-000000000001'; b uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  s1 uuid; st uuid; v uuid; pr uuid; cat_b uuid; n int;
begin
  insert into public.sites (tenant_id, code, name, city, kind) values (a, 'BTQ', 'Boutique test', 'Abidjan', 'store') returning id into s1;
  insert into public.sites (tenant_id, code, name, city, kind, sells) values (a, 'TRS', 'Transit test', 'Abidjan', 'transit', false) returning id into st;
  insert into public.products (tenant_id, code, name) values (a, 'T-1', 'Robe test') returning id into pr;
  insert into public.product_variants (tenant_id, product_id, sku, attributes, cost_price, sale_price, min_stock, max_stock)
    values (a, pr, 'T-1-M', '{"taille":"M"}', 4000, 9000, 3, 10) returning id into v;

  -- 1. Liens entre entreprises impossibles (clés composées) : produit de A rangé dans une famille de B
  select id into cat_b from public.categories where tenant_id = b limit 1;
  begin
    insert into public.products (tenant_id, code, name, category_id) values (a, 'X-1', 'Pirate', cat_b);
    assert false, 'Produit de A rattaché à une famille de B';
  exception when foreign_key_violation then null; end;
  begin
    insert into public.stock_moves (tenant_id, variant_id, site_id, qty, reason, source_app)
      values (b, v, (select id from public.sites where tenant_id = b limit 1), 1, 'opening', 'inventory');
    assert false, 'Mouvement de B sur une déclinaison de A';
  exception when foreign_key_violation then null; end;

  -- 2. Stock = somme des mouvements (cache tenu dans la même transaction)
  begin
    insert into public.stock_moves (tenant_id, variant_id, site_id, qty, unit_cost, reason, source_app)
      values (a, v, s1, 12, 4000, 'opening', 'inventory'), (a, v, s1, -2, 4000, 'manual_correction', 'inventory');
    assert false, 'Correction sans motif acceptée';
  exception when check_violation then null; end;
  -- la ligne de correction sans motif a annulé tout l'ordre (tout ou rien) : rien n'a été enregistré
  assert not exists (select 1 from public.stock_levels where variant_id = v), 'Mouvement partiel enregistré';
  insert into public.stock_moves (tenant_id, variant_id, site_id, qty, unit_cost, reason, source_app, reason_note)
    values (a, v, s1, 12, 4000, 'opening', 'inventory', null),
           (a, v, s1, -2, 4000, 'manual_correction', 'inventory', 'Article abîmé'),
           (a, v, s1, 1, 4000, 'manual_correction', 'inventory', 'Recompté'),
           (a, v, st, 4, 4000, 'transfer_in', 'inventory', null);
  assert (select qty_on_hand from public.stock_levels where variant_id = v and site_id = s1) = 11, 'Stock du site ≠ somme des mouvements';
  assert (select qty_on_hand from public.stock_levels where variant_id = v and site_id = s1)
       = (select sum(qty) from public.stock_moves where variant_id = v and site_id = s1), 'Cache incohérent';
  assert not exists (select 1 from app.stock_level_drift()), 'Écart entre le cache et les mouvements';

  -- 3. Disponible = physique − réservations actives ; une réservation annulée ne compte plus ; le transit n'est pas vendable
  insert into public.stock_reservations (tenant_id, variant_id, site_id, qty_reserved, qty_issued, source_app, ref_type, ref_id)
    values (a, v, s1, 3, 1, 'inventory', 'test', gen_random_uuid()),
           (a, v, s1, 5, 0, 'inventory', 'test', gen_random_uuid());
  update public.stock_reservations set status = 'cancelled' where variant_id = v and qty_reserved = 5;
  assert (select qty_available from public.v_stock_available where variant_id = v and site_id = s1) = 9, 'Disponible ≠ 11 − (3 − 1)';
  assert not exists (select 1 from public.v_stock_available where site_id = st), 'Le transit apparaît comme disponible';

  -- 4. Alertes : rien entre min et max ; surstock au-dessus de 10 ; sous le minimum ; rupture
  assert not exists (select 1 from public.v_stock_alerts where variant_id = v), 'Alerte à tort (9 entre 3 et 10)';
  insert into public.stock_moves (tenant_id, variant_id, site_id, qty, reason, source_app) values (a, v, s1, 5, 'purchase_receipt', 'inventory');
  assert (select alert from public.v_stock_alerts where variant_id = v) = 'overstock', 'Surstock non signalé';
  insert into public.stock_moves (tenant_id, variant_id, site_id, qty, reason, source_app) values (a, v, s1, -12, 'sale', 'inventory');
  assert (select alert from public.v_stock_alerts where variant_id = v) = 'below_min', 'Sous le minimum non signalé';
  insert into public.stock_moves (tenant_id, variant_id, site_id, qty, reason, source_app) values (a, v, s1, -4, 'sale', 'inventory');
  assert (select alert from public.v_stock_alerts where variant_id = v) = 'out_of_stock', 'Rupture non signalée';

  -- 5. Mouvements en ajout seul, même pour le propriétaire de la base
  begin update public.stock_moves set qty = 100 where variant_id = v; assert false, 'Mouvement modifié';
  exception when insufficient_privilege then null; end;
  begin delete from public.stock_moves where variant_id = v; assert false, 'Mouvement supprimé';
  exception when insufficient_privilege then null; end;
  begin truncate public.stock_moves cascade; assert false, 'Mouvements vidés';
  exception when insufficient_privilege then null; end;

  -- 6. Aucune suppression physique des produits, déclinaisons, tiers : archivage
  begin delete from public.product_variants where id = v; assert false, 'Déclinaison supprimée';
  exception when insufficient_privilege then null; end;
  begin delete from public.partners where tenant_id = a; assert false, 'Tiers supprimé';
  exception when insufficient_privilege then null; end;

  -- 7. Journal automatique : création, modification (seulement les champs changés), archivage, annulation
  update public.products set name = 'Robe test longue' where id = pr;
  update public.products set is_active = false where id = pr;
  assert exists (select 1 from public.audit_log where entity = 'product' and entity_id = pr::text and action = 'create' and app_id = 'inventory'), 'Création non tracée';
  assert (select new_value from public.audit_log where entity = 'product' and entity_id = pr::text and action = 'update')
         = '{"name":"Robe test longue"}'::jsonb, 'Modification mal tracée';
  assert exists (select 1 from public.audit_log where entity = 'product' and entity_id = pr::text and action = 'archive'), 'Archivage non tracé';
  assert (select count(*) from public.audit_log where entity = 'stock_move' and new_value ->> 'variant_id' = v::text) = 7, 'Mouvements non tracés';
  assert exists (select 1 from public.audit_log where entity = 'stock_reservation' and action = 'cancel'), 'Annulation non tracée';
  assert (select sensitive_values -> 'new' ->> 'cost_price' from public.audit_log where entity = 'product_variant' and entity_id = v::text and action = 'create') = '4000.00',
         'Valeur sensible non conservée à part';
  assert (select new_value ->> 'cost_price' from public.audit_log where entity = 'product_variant' and entity_id = v::text) = 'masqué', 'Prix d''achat non masqué dans le journal';
  select count(*) into n from public.audit_log where entity = 'partner' and action = 'create';
  assert n >= 2, 'Création de tiers non tracée';
end $$;

-- 8. Lecture depuis l'écran : Alice (administratrice de A) voit le stock, ne lit pas le prix d'achat directement,
--    le lit par la vue ; aucune écriture directe
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$ begin
  assert (select count(*) from public.product_variants) >= 2, 'Alice ne voit pas les déclinaisons';
  assert (select count(*) from public.v_stock_alerts) >= 1, 'Alice ne voit pas les alertes';
  assert (select count(*) from public.variant_costs()) >= 2, 'Alice (administratrice) doit voir les prix d''achat';
  assert (select count(*) from public.variant_costs()) = (select count(*) from public.product_variants where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 'Coûts d''une autre entreprise';
  assert (select count(*) from public.stock_move_costs()) >= 1, 'Alice (administratrice) doit voir le coût des mouvements';
  assert (select count(*) from public.stock_move_costs()) = (select count(*) from public.stock_moves where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 'Coûts de mouvements d''une autre entreprise';
  -- Journal : le prix d'achat n'y figure qu'en « masqué » ; la valeur est dans une colonne illisible depuis l'écran
  assert not exists (select 1 from public.audit_log where entity = 'product_variant' and (new_value ->> 'cost_price') is distinct from 'masqué'), 'Prix d''achat en clair dans le journal';
  begin perform sensitive_values from public.audit_log; assert false, 'Valeurs sensibles du journal lisibles';
  exception when insufficient_privilege then null; end;
  begin perform cost_price from public.product_variants; assert false, 'Prix d''achat lisible directement';
  exception when insufficient_privilege then null; end;
  begin perform unit_cost from public.stock_moves; assert false, 'Coût des mouvements lisible directement';
  exception when insufficient_privilege then null; end;
  begin insert into public.partners (tenant_id, name) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Direct'); assert false, 'Écriture directe d''un tiers';
  exception when insufficient_privilege then null; end;
  begin update public.product_variants set sale_price = 1; assert false, 'Écriture directe d''un prix';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- 9. Sans le droit inventory.view : rien n'est lisible ; prix d'achat masqué par rôle même avec le droit
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
do $$
declare r uuid := gen_random_uuid();
begin
  -- Alice passe vendeuse : profil avec inventory.view et le prix d'achat masqué
  insert into public.roles (id, tenant_id, code, name) values (r, 'aaaaaaaa-0000-0000-0000-000000000001', 'vendeur_test', '{"fr":"Vendeur","en":"Seller"}');
  insert into public.role_permissions (tenant_id, role_id, permission) values ('aaaaaaaa-0000-0000-0000-000000000001', r, 'inventory.view');
  insert into public.field_masks (tenant_id, role_id, entity, field) values ('aaaaaaaa-0000-0000-0000-000000000001', r, 'product_variant', 'cost_price');
  delete from public.user_roles where user_id = 'a1000000-0000-0000-0000-000000000001';
  insert into public.user_roles (tenant_id, user_id, role_id) values ('aaaaaaaa-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', r);
end $$;
set local role authenticated;
do $$ begin
  assert (select count(*) from public.products) >= 1, 'Le vendeur doit voir les produits';
  assert (select count(*) from public.partners) = 0, 'Le vendeur voit les tiers sans le droit partners.view';
end $$;
reset role;
-- Le vendeur reçoit « clients seulement » : il voit les clients, jamais les fournisseurs ni les déposants
insert into public.partners (tenant_id, name, is_customer) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Cliente test', true);
insert into public.role_permissions (tenant_id, role_id, permission)
  select tenant_id, id, 'partners.customers.view' from public.roles where code = 'vendeur_test';
set local role authenticated;
do $$ begin
  assert (select count(*) from public.partners) = 1, 'Le vendeur doit voir le client';
  assert not exists (select 1 from public.partners where is_supplier or is_consignor or not is_customer), 'Le vendeur voit un fournisseur';
  assert (select count(*) from public.variant_costs()) = 0, 'Prix d''achat visible malgré le masque';
  assert (select count(*) from public.stock_move_costs()) = 0, 'Coût des mouvements visible malgré le masque';
end $$;
reset role;
rollback;
