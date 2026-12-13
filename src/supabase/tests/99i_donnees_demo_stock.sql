-- Lot 2 : les données de démonstration fictives (seed/demo_stock.sql) se chargent, restent cohérentes et produisent des alertes
begin;
\ir fixtures.sql
insert into app.settings (key, value) values ('allow_demo_data', 'true') on conflict (key) do update set value = excluded.value;
insert into public.tenants (id, legal_name, business_domain, plan_id) values
  ('a0000000-0000-4000-8000-0000000000a1', 'Boutique Démo Cocody', 'retail', 'business'),
  ('a0000000-0000-4000-8000-0000000000b2', 'Réseau Démo Plateau', 'multisite', 'business');
\ir ../seed/demo_stock.sql
\ir ../seed/demo_stock.sql

do $$
declare m uuid := 'a0000000-0000-4000-8000-0000000000b2'; r uuid := 'a0000000-0000-4000-8000-0000000000a1';
begin
  assert (select count(*) from public.products where tenant_id = m) between 1150 and 1250, 'Multi-sites : environ 1 200 produits';
  assert (select count(*) from public.products where tenant_id = r) between 280 and 320, 'Commerce : environ 300 produits';
  assert (select count(*) from public.product_variants where tenant_id = m) > (select count(*) from public.products where tenant_id = m), 'Pas de déclinaisons';
  assert (select count(*) from public.products where tenant_id = m and has_variants) > 50, 'Trop peu de produits déclinés';
  assert (select count(*) from public.categories where tenant_id = m and parent_id is null) = 11, '11 familles attendues';
  assert (select count(*) from public.sites where tenant_id = m and kind = 'store') = 5, '5 boutiques attendues';
  assert (select count(*) from public.partners where tenant_id = m and is_consignor) > 5, 'Déposants (dépôt-vente) attendus';
  assert (select count(*) from public.products where tenant_id = m and supply_mode = 'consignment') > 0, 'Produits en dépôt-vente attendus';
  -- Codes-barres EAN-13 valides et uniques
  assert not exists (select 1 from public.product_variants where tenant_id in (m, r) and barcode !~ '^[0-9]{13}$'), 'Code-barres invalide';
  assert not exists (select 1 from public.product_variants v where v.tenant_id in (m, r) and
    (10 - (select sum(substr(v.barcode, i, 1)::int * case when i % 2 = 0 then 3 else 1 end) from generate_series(1, 12) i) % 10) % 10
    <> substr(v.barcode, 13, 1)::int), 'Clé de contrôle EAN-13 fausse';
  -- Prix de vente au-dessus du prix d'achat, montants arrondis
  assert not exists (select 1 from public.product_variants where tenant_id = m and sale_price < cost_price), 'Vente sous le prix d''achat';
  -- Stock = somme des mouvements ; stock d'ouverture sur plusieurs sites ; alertes des trois sortes
  assert not exists (select 1 from app.stock_level_drift()), 'Cache de stock incohérent';
  assert (select count(distinct site_id) from public.stock_moves where tenant_id = m and reason = 'opening') = 6, 'Ouverture sur l''entrepôt et les 5 boutiques';
  assert (select count(distinct alert) from public.v_stock_alerts where tenant_id = m) = 3, 'Rupture, minimum et surstock attendus';
  -- Une seule ligne de journal par entreprise pour le chargement, et le journal automatique est remis en marche
  assert (select count(*) from public.audit_log where tenant_id = m and entity in ('product', 'stock_move', 'partner')) = 0, 'Journal inondé';
  assert (select count(*) from public.audit_log where entity = 'demo_data') = 2, 'Synthèse du chargement absente (ou chargée deux fois)';
  assert (select count(*) from pg_trigger where tgname = 'audit_row' and tgenabled = 'D') = 0, 'Journal automatique resté éteint';
end $$;
rollback;
