-- Données fictives de test : deux entreprises (A = Commerce de détail, B = Multi-sites), une ligne par table et par entreprise.
-- alice : A seulement ; bob : B seulement ; carla (comptable) : A et B, entreprise choisie B ; dan : appartenance à A désactivée.
-- Base de test = démonstration : double authentification des administrateurs facultative (réglage explicite)
insert into app.settings (key, value) values ('require_admin_mfa', 'false') on conflict (key) do update set value = excluded.value;
insert into public.plans (id, name) values ('business', '{"fr":"Business","en":"Business"}') on conflict do nothing;
insert into public.apps (id, version, category, name, is_core, manifest) values
  ('core', '1.0.0', 'core', '{"fr":"Socle","en":"Core"}', true, '{}'),
  ('pos', '1.0.0', 'sales', '{"fr":"Point de vente","en":"Point of sale"}', false, '{}')
on conflict (id) do nothing;
insert into public.app_dependencies values ('pos', 'core') on conflict do nothing;
insert into public.plan_apps values ('business', 'core'), ('business', 'pos') on conflict do nothing;

insert into public.tenants (id, legal_name, business_domain, plan_id) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Boutique Démo A', 'retail', 'business'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'Réseau Démo B', 'multisite', 'business');

insert into auth.users (id, email) values
  ('a1000000-0000-0000-0000-000000000001', 'alice@demo-a.test'),
  ('b2000000-0000-0000-0000-000000000002', 'bob@demo-b.test'),
  ('c3000000-0000-0000-0000-000000000003', 'carla@cabinet.test'),
  ('d4000000-0000-0000-0000-000000000004', 'dan@demo-a.test');
insert into public.users (id, email, full_name, current_tenant_id) values
  ('a1000000-0000-0000-0000-000000000001', 'alice@demo-a.test', 'Alice Démo', null),
  ('b2000000-0000-0000-0000-000000000002', 'bob@demo-b.test', 'Bob Démo', null),
  ('c3000000-0000-0000-0000-000000000003', 'carla@cabinet.test', 'Carla Comptable', 'bbbbbbbb-0000-0000-0000-000000000002'),
  ('d4000000-0000-0000-0000-000000000004', 'dan@demo-a.test', 'Dan Ancien', null);
insert into public.memberships (tenant_id, user_id, is_active) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', true),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-000000000002', true),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'c3000000-0000-0000-0000-000000000003', true),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'c3000000-0000-0000-0000-000000000003', true),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'd4000000-0000-0000-0000-000000000004', false);

do $$
declare
  t uuid; u uuid; r uuid; c uuid; d uuid; k uuid; s uuid; pa uuid; ca uuid; br uuid; un uuid; pr uuid; v uuid;
begin
  foreach t in array array['aaaaaaaa-0000-0000-0000-000000000001'::uuid, 'bbbbbbbb-0000-0000-0000-000000000002'::uuid] loop
    u := case when t::text like 'aaaa%' then 'a1000000-0000-0000-0000-000000000001'::uuid else 'b2000000-0000-0000-0000-000000000002'::uuid end;
    insert into public.subscriptions (tenant_id, plan_id, starts_on, ends_on, amount) values (t, 'business', '2026-01-01', '2027-01-01', 1200000);
    insert into public.app_installations (tenant_id, app_id, status, installed_version) values (t, 'core', 'installed', '1.0.0') on conflict do nothing;
    insert into public.roles (tenant_id, code, name) values (t, 'admin', '{"fr":"Administrateur","en":"Administrator"}') returning id into r;
    insert into public.role_permissions (tenant_id, role_id, permission) values (t, r, 'core.settings.manage'), (t, r, 'core.audit.view'), (t, r, 'core.users.view'), (t, r, 'core.roles.view'), (t, r, 'core.apps.view');
    insert into public.user_roles (tenant_id, user_id, role_id) values (t, u, r);
    insert into public.field_masks (tenant_id, role_id, entity, field) values (t, r, 'product', 'cost_price');
    insert into public.config_items (tenant_id, app_id, kind, code) values (t, 'core', 'theme', 'default') returning id into c;
    insert into public.config_versions (tenant_id, config_item_id, version, valid_from, definition) values (t, c, 1, '2026-01-01', '{}');
    insert into public.number_sequences (tenant_id, code, prefix) values (t, 'pos.ticket', 'T');
    insert into public.sites (tenant_id, name, city) values (t, 'Site fixture', 'Abidjan') returning id into s;
    -- Lot 2 : une ligne par table de tiers et de stock ; droits de lecture pour l'administrateur
    insert into public.role_permissions (tenant_id, role_id, permission) values (t, r, 'partners.view'), (t, r, 'inventory.view');
    insert into public.partners (tenant_id, name, is_supplier) values (t, 'Fournisseur fixture', true) returning id into pa;
    insert into public.locations (tenant_id, site_id, name) values (t, s, 'Réserve');
    insert into public.user_sites (tenant_id, user_id, site_id) values (t, u, s);
    insert into public.categories (tenant_id, name) values (t, 'Famille fixture') returning id into ca;
    insert into public.brands (tenant_id, name) values (t, 'Marque fixture') returning id into br;
    insert into public.units (tenant_id, code, name) values (t, 'pce', '{"fr":"pièce","en":"piece"}') returning id into un;
    insert into public.products (tenant_id, code, name, category_id, brand_id, unit_id, main_supplier_id)
      values (t, 'P-1', 'Produit fixture', ca, br, un, pa) returning id into pr;
    insert into public.product_variants (tenant_id, product_id, sku, cost_price, sale_price, min_stock)
      values (t, pr, 'P-1', 1000, 1800, 2) returning id into v;
    insert into public.product_images (tenant_id, product_id, storage_key) values (t, pr, 'fixture.png');
    insert into public.site_prices (tenant_id, variant_id, site_id, sale_price) values (t, v, s, 1900);
    insert into public.stock_moves (tenant_id, variant_id, site_id, qty, unit_cost, reason, source_app) values (t, v, s, 5, 1000, 'opening', 'inventory');
    insert into public.stock_reservations (tenant_id, variant_id, site_id, qty_reserved, source_app, ref_type, ref_id)
      values (t, v, s, 1, 'inventory', 'fixture', gen_random_uuid());
    insert into public.audit_log (tenant_id, user_id, action, entity, entity_id) values (t, u, 'install', 'app', 'core');
    insert into public.access_log (tenant_id, email, event) values (t, 'x@demo.test', 'login');
    insert into public.event_outbox (tenant_id, type, payload, processed_at) values (t, 'core.app.installed', '{}', now()) returning id into k;
    insert into public.event_deliveries (event_id, tenant_id, app_id) values (k, t, 'core');
    insert into public.bridge_installations (tenant_id, bridge_id, status, archived_at) values (t, 'pos_crm', 'archived', now());
    insert into public.delete_requests (tenant_id, entity, entity_id, reason, requested_by) values (t, 'doc', '1', 'Erreur de saisie', u);
    insert into public.devices (tenant_id, label, number_prefix) values (t, 'Caisse 1', 'C1') returning id into d;
    k := gen_random_uuid();
    insert into public.sync_operations (idempotency_key, tenant_id, device_id, operation, payload, performed_at) values (k, t, d, 'pos.sale.create', '{}', now());
    insert into public.sync_conflicts (tenant_id, idempotency_key, kind, detail) values (t, k, 'price_changed', '{}');
    insert into public.invitations (tenant_id, email, full_name, role_id, token_hash, expires_at, invited_by)
      values (t, 'invite-' || left(t::text, 4) || '@demo.test', 'Personne Invitée', r, md5(t::text || 'x'), now() + interval '7 days', u);
  end loop;
end $$;
