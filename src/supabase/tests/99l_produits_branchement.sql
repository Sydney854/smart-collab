-- Lot 2 : branchement de l'écran Produits — création tout ou rien (produit, déclinaisons, stock d'ouverture),
-- modification, archivage avec motif, alertes, droits revérifiés, prix d'achat masqué, isolation entre entreprises
begin;
\ir fixtures.sql

insert into public.role_permissions (tenant_id, role_id, permission)
select tenant_id, id, p from public.roles, unnest(array['inventory.create','inventory.update','inventory.stock.update']) p
where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001' and code = 'admin';
-- Un acheteur (Carole, entreprise A) : crée des produits, ne voit pas le prix d'achat, ne saisit pas le stock
do $$
declare r uuid;
begin
  insert into public.roles (tenant_id, code, name) values ('aaaaaaaa-0000-0000-0000-000000000001', 'buyer_test', '{"fr":"Acheteur","en":"Buyer"}') returning id into r;
  insert into public.role_permissions (tenant_id, role_id, permission) values
    ('aaaaaaaa-0000-0000-0000-000000000001', r, 'inventory.view'), ('aaaaaaaa-0000-0000-0000-000000000001', r, 'inventory.create'),
    ('aaaaaaaa-0000-0000-0000-000000000001', r, 'inventory.update');
  insert into public.field_masks (tenant_id, role_id, entity, field) values ('aaaaaaaa-0000-0000-0000-000000000001', r, 'product_variant', 'cost_price');
  insert into public.user_roles (tenant_id, user_id, role_id) values ('aaaaaaaa-0000-0000-0000-000000000001', 'c3000000-0000-0000-0000-000000000003', r);
end $$;

create temporary table ids (k text primary key, v uuid) on commit drop;
grant select, insert on ids to authenticated;
insert into ids select 'siteA', id from public.sites where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001' and name = 'Site fixture';
insert into ids select 'siteB', id from public.sites where tenant_id = 'bbbbbbbb-0000-0000-0000-000000000002' and name = 'Site fixture';
insert into ids select 'supplier', id from public.partners where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001' and name = 'Fournisseur fixture';
insert into public.sites (tenant_id, name, city) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Second site', 'Ville test');
insert into ids select 'site2', id from public.sites where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001' and name = 'Second site';

select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$
declare p1 uuid; p2 uuid; v1 uuid; n int; site uuid := (select v from ids where k = 'siteA'); site2 uuid := (select v from ids where k = 'site2');
  sup uuid := (select v from ids where k = 'supplier'); bc text;
begin
  -- 1. Création : référence PRD-…, famille et sous-famille créées, une déclinaison par libellé, code-barres EAN-13 attribué,
  --    stock d'ouverture sur la première déclinaison, le tout dans la même transaction
  assert public.my_cost_visible(), 'Prix d''achat annoncé masqué pour l''administrateur';
  p1 := public.product_save(null, jsonb_build_object('name', ' Robe en lin ', 'category', 'Prêt-à-porter', 'sub_category', 'Robes',
          'supplier_id', sup, 'unit', 'piece', 'genre', 'women', 'vat', 18, 'promo', 0, 'purchase', 9000, 'sale', 23000,
          'min_stock', 4, 'max_stock', 20, 'variants', jsonb_build_array('Taille : S', 'Taille : M'),
          'opening', jsonb_build_object('site_id', site, 'qty', 12)));
  assert (select code ~ '^PRD-\d{4}$' and name = 'Robe en lin' and has_variants and main_supplier_id = sup from public.products where id = p1), 'Produit mal créé';
  assert (select c.name = 'Robes' and pc.name = 'Prêt-à-porter' from public.products p join public.categories c on c.id = p.category_id
          join public.categories pc on pc.id = c.parent_id where p.id = p1), 'Famille / sous-famille non rattachées';
  assert (select custom_fields ->> 'genre' = 'women' and (custom_fields ->> 'vat')::numeric = 18 from public.products where id = p1), 'Champs personnalisés absents';
  select count(*) into n from public.product_variants where product_id = p1;
  assert n = 2, 'Deux déclinaisons attendues';
  assert (select bool_and(barcode ~ '^20\d{11}$' and sale_price = 23000 and min_stock = 4 and max_stock = 20) from public.product_variants where product_id = p1), 'Déclinaisons incomplètes';
  select barcode into bc from public.product_variants where product_id = p1 order by sku limit 1;
  assert right(bc, 1)::int = (10 - (select sum(substr(bc, i, 1)::int * case when i % 2 = 0 then 3 else 1 end) from generate_series(1, 12) i) % 10) % 10, 'Clé EAN-13 fausse';
  select id into v1 from public.product_variants where product_id = p1 order by sku limit 1;
  assert (select qty_on_hand from public.stock_levels where variant_id = v1 and site_id = site) = 12, 'Stock d''ouverture absent';
  assert (select qty_received = 12 and qty_sold = 0 and qty_available = 12 from public.product_stock_summary() where variant_id = v1 and site_id = site), 'Résumé du stock faux';
  assert exists (select 1 from public.audit_log where entity = 'product' and entity_id = p1::text and action = 'create'), 'Création non tracée';
  insert into ids values ('p1', p1), ('v1', v1);

  -- sans déclinaison : une seule, de même référence que le produit
  p2 := public.product_save(null, '{"name":"Savon noir","category":"Cosmétique","sale":1500,"min_stock":3}');
  assert (select count(*) = 1 and bool_and(sku = (select code from public.products where id = p2)) from public.product_variants where product_id = p2), 'Déclinaison par défaut absente';
  assert (select code from public.products where id = p2) <> (select code from public.products where id = p1), 'Références identiques';
  insert into ids values ('p2', p2);
  -- fournisseur pas encore dans les tiers : son nom est gardé sur le produit, puis remplacé par le lien
  perform public.product_save(p2, '{"supplier_label":"Savanes Bio"}');
  assert (select custom_fields ->> 'supplier_label' = 'Savanes Bio' and main_supplier_id is null from public.products where id = p2), 'Nom du fournisseur non gardé';
  perform public.product_save(p2, jsonb_build_object('supplier_id', sup));
  assert (select not (custom_fields ? 'supplier_label') and main_supplier_id = sup from public.products where id = p2), 'Lien au fournisseur non posé';

  -- 2. Création tout ou rien : un site inconnu annule aussi le produit et ses déclinaisons
  select count(*) into n from public.products;
  begin
    perform public.product_save(null, jsonb_build_object('name', 'Sac à dos', 'opening', jsonb_build_object('site_id', gen_random_uuid(), 'qty', 3)));
    assert false, 'Site inconnu accepté';
  exception when check_violation then null; end;
  assert (select count(*) from public.products) = n, 'Produit créé malgré l''échec du stock';

  -- 3. Modification : seules les clés envoyées changent ; prix et seuils sur toutes les déclinaisons
  perform public.product_save(p1, '{"sale":24000,"min_stock":5}');
  assert (select bool_and(sale_price = 24000 and min_stock = 5 and max_stock = 20) from public.product_variants where product_id = p1), 'Modification des prix incorrecte';
  assert (select bool_and(c.cost_price = 9000) from public.variant_costs() c join public.product_variants v on v.id = c.variant_id where v.product_id = p1), 'Prix d''achat changé à tort';
  perform public.product_save(p1, '{"sub_category":"Robes longues"}');
  assert (select pc.name = 'Prêt-à-porter' and c.name = 'Robes longues' from public.products p join public.categories c on c.id = p.category_id
          join public.categories pc on pc.id = c.parent_id where p.id = p1), 'Sous-famille non changée dans la même famille';
  assert exists (select 1 from public.audit_log where entity = 'product_variant' and action = 'update'), 'Modification non tracée';

  -- 4. Contrôles
  begin perform public.product_save(null, '{"name":"A"}'); assert false, 'Désignation trop courte acceptée';
  exception when check_violation then null; end;
  begin perform public.product_save(null, '{"name":"Bougie","sale":-5}'); assert false, 'Prix négatif accepté';
  exception when check_violation then null; end;
  begin perform public.product_save(null, '{"name":"Bougie","sale":"cher"}'); assert false, 'Prix non numérique accepté';
  exception when check_violation then null; end;
  begin perform public.product_save(null, '{"name":"Bougie","genre":"robot"}'); assert false, 'Genre inconnu accepté';
  exception when check_violation then null; end;
  begin perform public.product_save(null, '{"name":"Bougie","min_stock":10,"max_stock":2}'); assert false, 'Maximum sous le seuil accepté';
  exception when check_violation then null; end;
  begin perform public.product_save(null, jsonb_build_object('name', 'Bougie', 'supplier_id', gen_random_uuid())); assert false, 'Fournisseur inconnu accepté';
  exception when check_violation then null; end;
  begin perform public.product_save(null, jsonb_build_object('name', 'Bougie', 'code', (select code from public.products where id = p1))); assert false, 'Référence en double acceptée';
  exception when unique_violation then null; end;
  begin perform public.product_save(p1, '{"variants":["XL"]}'); assert false, 'Déclinaisons modifiées après création';
  exception when check_violation then null; end;

  -- 5. Stock d'ouverture d'un second site ; un seul par site
  perform public.stock_opening(v1, site2, 30);
  assert (select qty_on_hand from public.stock_levels where variant_id = v1 and site_id = site2) = 30, 'Ouverture du second site absente';
  begin perform public.stock_opening(v1, site2, 5); assert false, 'Deuxième ouverture acceptée';
  exception when check_violation then null; end;
  begin perform public.stock_opening(v1, site, 0); assert false, 'Quantité nulle acceptée';
  exception when check_violation then null; end;

  -- 6. Alertes : surstock au-dessus du maximum (30 > 20), sous le seuil au seuil (5 ≤ 5), rupture
  assert (select alert from public.v_stock_alerts where variant_id = v1 and site_id = site2) = 'overstock', 'Surstock non signalé';
  insert into ids select 'v2', id from public.product_variants where product_id = p1 and id <> v1;
  perform public.stock_opening((select v from ids where k = 'v2'), site, 5);
  assert (select alert from public.v_stock_alerts where variant_id = (select v from ids where k = 'v2') and site_id = site) = 'below_min', 'Seuil atteint non signalé';
  assert not exists (select 1 from public.v_stock_alerts where variant_id = v1 and site_id = site), 'Alerte à tort (12 entre 5 et 20)';

  -- 7. Archivage : motif obligatoire, tracé ; les déclinaisons sortent des alertes ; plus de modification
  begin perform public.product_set_active(p1, false, ''); assert false, 'Archivage sans motif accepté';
  exception when check_violation then null; end;
  perform public.product_set_active(p1, false, 'Fin de collection');
  assert (select not is_active from public.products where id = p1), 'Produit non archivé';
  assert (select bool_and(not is_active) from public.product_variants where product_id = p1), 'Déclinaisons non archivées';
  assert not exists (select 1 from public.v_stock_alerts where variant_id = v1), 'Produit archivé encore en alerte';
  assert (select reason from public.audit_log where entity = 'product' and entity_id = p1::text and action = 'archive') = 'Fin de collection', 'Motif non tracé';
  begin perform public.product_save(p1, '{"sale":1}'); assert false, 'Produit archivé modifié';
  exception when check_violation then null; end;
  begin perform public.stock_opening(v1, site, 2); assert false, 'Stock saisi sur un produit archivé';
  exception when no_data_found then null; end;
  perform public.product_set_active(p1, true);
  assert (select is_active from public.products where id = p1), 'Produit non restauré';

  -- 8. Aucune écriture directe dans les tables
  begin insert into public.products (tenant_id, code, name) values (app.current_tenant(), 'X-1', 'Direct'); assert false, 'Écriture directe acceptée';
  exception when insufficient_privilege then null; end;
  begin delete from public.products where id = p2; assert false, 'Suppression acceptée';
  exception when insufficient_privilege then null; end;
end $$;

-- 9. Acheteur : crée sans prix d'achat ; prix d'achat et stock refusés
reset role;
select set_config('request.jwt.claims', '{"sub":"c3000000-0000-0000-0000-000000000003","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$
declare p uuid;
begin
  assert not public.my_cost_visible(), 'Prix d''achat annoncé visible malgré le masque';
  p := public.product_save(null, '{"name":"Panier tressé","sale":4000}');
  assert p is not null, 'Création refusée à l''acheteur';
  begin perform public.product_save(p, '{"purchase":1500}'); assert false, 'Prix d''achat accepté malgré le masque';
  exception when insufficient_privilege then null; end;
  begin perform public.product_save(null, jsonb_build_object('name', 'Coussin', 'opening', jsonb_build_object('site_id', (select v from ids where k = 'siteA'), 'qty', 2)));
    assert false, 'Stock saisi sans le droit';
  exception when insufficient_privilege then null; end;
  begin perform public.stock_opening((select v from ids where k = 'v1'), (select v from ids where k = 'siteA'), 1); assert false, 'Ouverture sans le droit';
  exception when insufficient_privilege then null; end;
  begin perform public.product_set_active((select v from ids where k = 'p2'), false, 'Erreur de saisie');
  exception when others then assert false, 'Archivage refusé avec inventory.update'; end;
end $$;

-- 10. Isolation : l'entreprise B ne voit ni ne modifie les produits de A
reset role;
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","tenant_id":"bbbbbbbb-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  assert not exists (select 1 from public.products where id = (select v from ids where k = 'p1')), 'B voit un produit de A';
  assert not exists (select 1 from public.product_stock_summary() where variant_id = (select v from ids where k = 'v1')), 'B voit le stock de A';
  begin perform public.product_save((select v from ids where k = 'p1'), '{"sale":1}'); assert false, 'B modifie un produit de A';
  exception when insufficient_privilege or no_data_found then null; end;
  begin perform public.product_set_active((select v from ids where k = 'p1'), false, 'Intrusion'); assert false, 'B archive un produit de A';
  exception when insufficient_privilege or no_data_found then null; end;
  begin perform public.stock_opening((select v from ids where k = 'v1'), (select v from ids where k = 'siteB'), 1); assert false, 'B saisit du stock chez A';
  exception when insufficient_privilege or no_data_found then null; end;
end $$;

-- 11. Visiteur non connecté : aucune fonction accessible
reset role;
set local role anon;
do $$
begin
  begin perform public.product_save(null, '{"name":"Anonyme"}'); assert false, 'Anonyme accepté';
  exception when insufficient_privilege then null; end;
  begin perform public.product_stock_summary(); assert false, 'Anonyme lit le stock';
  exception when insufficient_privilege then null; end;
end $$;

rollback;
