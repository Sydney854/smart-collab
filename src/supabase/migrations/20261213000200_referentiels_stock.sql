-- Smart Collab — Référentiels et stock (lot 2, étape 1 : la base de données)
-- Applications : partners (tiers) et inventory (produits, sites, stock). Source : 02_SPECIFICATIONS/sql/002_referentiels_stock.sql,
-- adaptée au socle (schéma app, fonctions app.current_tenant / app.has_permission, sites déjà créés au lot 1).
-- Règles :
-- * chaque table porte tenant_id ; isolation imposée par la base (RLS activée ET forcée) ; les liens entre tables
--   vérifient aussi l'entreprise (clés étrangères composées tenant_id + id) : impossible de rattacher une ligne
--   d'une entreprise à une ligne d'une autre ;
-- * lecture seule pour les personnes connectées, et seulement avec le droit de l'application (partners.view, inventory.view) ;
--   les écritures passeront par des fonctions serveur (étapes suivantes) qui revérifient les droits ;
-- * le stock n'est jamais saisi : il est la somme des mouvements (stock_moves, ajout seul) ; stock_levels est un cache
--   tenu à jour dans la même transaction que le mouvement (EF-STK-02) ; disponible = physique − réservations (EF-STK-03) ;
-- * toute création ou modification écrit dans audit_log, par la base elle-même (EF-GEN-03) ; aucune suppression
--   physique des tiers, produits, déclinaisons, mouvements et réservations (EF-GEN-02 : archivage par is_active ou statut) ;
-- * prix d'achat et coût des mouvements : champs sensibles, lus seulement à travers une vue qui applique les masques par rôle ;
-- * montants en numeric. Les tables d'inventaire (comptage) viendront avec le lot de l'inventaire.
-- Aucune instruction destructrice sur la structure existante (pas de drop de table).

-- ─────────────────────────────────────────────
-- Outils communs : journal automatique, interdiction de suppression
-- ─────────────────────────────────────────────
-- Valeurs sensibles du journal (prix d'achat, coût des mouvements) : rangées à part, dans une colonne que l'écran ne lit pas
-- directement ; old_value / new_value n'indiquent que « masqué » (contrôle de sécurité du 13/12/2026 : le journal ne doit pas
-- contourner le masque du prix d'achat). Lecture future par une fonction qui applique le masque du lecteur.
alter table public.audit_log add column if not exists sensitive_values jsonb;
revoke select on public.audit_log from authenticated;
grant select (id, tenant_id, occurred_at, user_id, device_id, app_id, action, entity, entity_id, old_value, new_value,
              reason, severity, actor_roles) on public.audit_log to authenticated;

create or replace function app.audit_mask(v jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select case when v is null then null else
    (select coalesce(jsonb_object_agg(key, case when key in ('cost_price', 'unit_cost') then to_jsonb('masqué'::text) else value end), '{}')
     from jsonb_each(v)) end
$$;
create or replace function app.audit_sensitive(o jsonb, n jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select nullif(jsonb_strip_nulls(jsonb_build_object(
    'old', nullif(coalesce(o, '{}') - array(select k from jsonb_object_keys(coalesce(o, '{}')) k where k not in ('cost_price', 'unit_cost')), '{}'),
    'new', nullif(coalesce(n, '{}') - array(select k from jsonb_object_keys(coalesce(n, '{}')) k where k not in ('cost_price', 'unit_cost')), '{}'))), '{}')
$$;
revoke all on function app.audit_mask(jsonb), app.audit_sensitive(jsonb, jsonb) from public, anon, authenticated;

-- Écrit une ligne d'audit pour chaque création ou modification (seulement les champs changés).
-- Arguments : application, entité. L'auteur est la personne connectée si elle est membre de l'entreprise, sinon vide (action système).
create or replace function app.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  n jsonb := to_jsonb(new); o jsonb; t uuid := (to_jsonb(new) ->> 'tenant_id')::uuid;
  before_v jsonb := '{}'; after_v jsonb := '{}'; k text; act text; who uuid;
  eid text := coalesce(to_jsonb(new) ->> 'id', concat_ws(':', to_jsonb(new) ->> 'variant_id', to_jsonb(new) ->> 'site_id', to_jsonb(new) ->> 'user_id'));
begin
  select m.user_id into who from public.memberships m where m.tenant_id = t and m.user_id = auth.uid();
  if tg_op = 'INSERT' then
    insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id, new_value, sensitive_values)
    values (t, who, tg_argv[0], 'create', tg_argv[1], eid, app.audit_mask(n - 'tenant_id'), app.audit_sensitive(null, n));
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
  insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id, old_value, new_value, sensitive_values)
  values (t, who, tg_argv[0], act, tg_argv[1], eid, app.audit_mask(before_v), app.audit_mask(after_v), app.audit_sensitive(before_v, after_v));
  return new;
end $$;
revoke all on function app.audit_row() from public, anon, authenticated;

create or replace function app.forbid_delete() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'Suppression interdite sur % : archiver la ligne (is_active ou statut) avec un motif', tg_table_name
    using errcode = 'insufficient_privilege';
end $$;
revoke all on function app.forbid_delete() from public, anon, authenticated;

-- ─────────────────────────────────────────────
-- Tiers (application partners)
-- ─────────────────────────────────────────────
create table public.partners (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants(id),
  kind            text not null default 'company' check (kind in ('company', 'person')),
  is_customer     boolean not null default false,
  is_supplier     boolean not null default false,
  is_consignor    boolean not null default false,       -- déposant (dépôt-vente)
  is_prospect     boolean not null default false,
  code            text check (code is null or length(trim(code)) between 1 and 30),
  name            text not null check (length(trim(name)) between 2 and 120),
  phone           text check (phone is null or length(trim(phone)) between 6 and 40),
  email           text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  city            text check (city is null or length(trim(city)) <= 80),
  country         char(2),
  tax_id          text check (tax_id is null or length(trim(tax_id)) <= 40),   -- numéro de compte contribuable
  custom_fields   jsonb not null default '{}',
  is_active       boolean not null default true,
  created_by      uuid references public.users(id),
  created_at      timestamptz not null default now(),
  updated_by      uuid references public.users(id),
  updated_at      timestamptz,
  unique (tenant_id, id)
);
create index partners_name_idx  on public.partners (tenant_id, lower(name));
create index partners_phone_idx on public.partners (tenant_id, phone);
create unique index partners_code_uq on public.partners (tenant_id, code) where code is not null;

-- ─────────────────────────────────────────────
-- Lieux : la table des sites existe depuis le lot 1 (assistant) ; on la complète
-- ─────────────────────────────────────────────
alter table public.sites
  add column if not exists code text,
  add column if not exists kind text not null default 'store'
    check (kind in ('store', 'warehouse', 'depot', 'transit', 'work_site', 'office')),
  add column if not exists sells boolean not null default true,      -- a une caisse
  add column if not exists parent_id uuid;
update public.sites s set code = 'S' || lpad(x.n::text, 2, '0')
from (select id, row_number() over (partition by tenant_id order by is_main desc, created_at, name) as n from public.sites) x
where x.id = s.id and s.code is null;
alter table public.sites
  alter column code set default ('S' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  alter column code set not null,
  add constraint sites_code_check check (length(trim(code)) between 1 and 20),
  add constraint sites_tenant_code_uq unique (tenant_id, code),
  add constraint sites_tenant_id_uq unique (tenant_id, id),
  add constraint sites_parent_fk foreign key (tenant_id, parent_id) references public.sites (tenant_id, id);

create table public.locations (                        -- emplacements d'un site (rayon, réserve, zone)
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants(id),
  site_id         uuid not null,
  name            text not null check (length(trim(name)) between 1 and 60),
  is_active       boolean not null default true,
  unique (site_id, name),
  unique (tenant_id, id),
  foreign key (tenant_id, site_id) references public.sites (tenant_id, id)
);

create table public.user_sites (                       -- sites sur lesquels une personne travaille (périmètre des droits)
  tenant_id       uuid not null references public.tenants(id),
  user_id         uuid not null,
  site_id         uuid not null,
  primary key (user_id, site_id),
  foreign key (tenant_id, user_id) references public.memberships (tenant_id, user_id),
  foreign key (tenant_id, site_id) references public.sites (tenant_id, id)
);

-- ─────────────────────────────────────────────
-- Catalogue
-- ─────────────────────────────────────────────
create table public.categories (                       -- famille ; parent_id renseigné = sous-famille
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants(id),
  parent_id       uuid,
  name            text not null check (length(trim(name)) between 1 and 80),
  is_active       boolean not null default true,
  unique nulls not distinct (tenant_id, parent_id, name),
  unique (tenant_id, id),
  foreign key (tenant_id, parent_id) references public.categories (tenant_id, id)
);

create table public.brands (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants(id),
  name            text not null check (length(trim(name)) between 1 and 80),
  is_active       boolean not null default true,
  unique (tenant_id, name),
  unique (tenant_id, id)
);

create table public.units (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants(id),
  code            text not null check (code ~ '^[a-z0-9_]{1,12}$'),   -- pce, kg, m, l
  name            jsonb not null,                                      -- {"fr": "pièce", "en": "piece"}
  decimals        smallint not null default 0 check (decimals between 0 and 3),
  is_active       boolean not null default true,
  unique (tenant_id, code),
  unique (tenant_id, id)
);

create table public.products (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants(id),
  code            text not null check (length(trim(code)) between 1 and 40),
  name            text not null check (length(trim(name)) between 1 and 160),
  category_id     uuid,
  brand_id        uuid,
  unit_id         uuid,
  main_supplier_id uuid,
  supply_mode     text not null default 'purchase' check (supply_mode in ('purchase', 'consignment')),
  is_stockable    boolean not null default true,        -- false = service
  has_variants    boolean not null default false,
  description     text,
  custom_fields   jsonb not null default '{}',
  is_active       boolean not null default true,
  created_by      uuid references public.users(id),
  created_at      timestamptz not null default now(),
  updated_by      uuid references public.users(id),
  updated_at      timestamptz,
  unique (tenant_id, code),
  unique (tenant_id, id),
  foreign key (tenant_id, category_id) references public.categories (tenant_id, id),
  foreign key (tenant_id, brand_id) references public.brands (tenant_id, id),
  foreign key (tenant_id, unit_id) references public.units (tenant_id, id),
  foreign key (tenant_id, main_supplier_id) references public.partners (tenant_id, id)
);
create index products_name_idx on public.products (tenant_id, lower(name));
create index products_category_idx on public.products (tenant_id, category_id);
create index products_supplier_idx on public.products (tenant_id, main_supplier_id);

-- Déclinaison = ce qui est réellement stocké et vendu (un produit sans déclinaison en a une seule, par défaut)
create table public.product_variants (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants(id),
  product_id      uuid not null,
  sku             text not null check (length(trim(sku)) between 1 and 60),
  attributes      jsonb not null default '{}',           -- {"taille": "M", "couleur": "Bleu"}
  barcode         text check (barcode is null or barcode ~ '^[0-9A-Za-z-]{4,40}$'),
  cost_price      numeric(14,2) not null default 0 check (cost_price >= 0),   -- champ sensible
  sale_price      numeric(14,2) not null default 0 check (sale_price >= 0),
  min_stock       numeric(14,3) not null default 0 check (min_stock >= 0),
  max_stock       numeric(14,3) check (max_stock is null or max_stock >= min_stock),
  is_active       boolean not null default true,
  unique (tenant_id, sku),
  unique (tenant_id, id),
  foreign key (tenant_id, product_id) references public.products (tenant_id, id)
);
create unique index product_variants_barcode_uq on public.product_variants (tenant_id, barcode) where barcode is not null;
create index product_variants_product_idx on public.product_variants (tenant_id, product_id);

create table public.product_images (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants(id),
  product_id      uuid not null,
  storage_key     text not null,
  position        smallint not null default 0,
  foreign key (tenant_id, product_id) references public.products (tenant_id, id)
);

-- Prix par site (facultatif ; à défaut, sale_price de la déclinaison)
create table public.site_prices (
  tenant_id       uuid not null references public.tenants(id),
  variant_id      uuid not null,
  site_id         uuid not null,
  sale_price      numeric(14,2) not null check (sale_price >= 0),
  valid_from      date not null default current_date,
  primary key (variant_id, site_id, valid_from),
  foreign key (tenant_id, variant_id) references public.product_variants (tenant_id, id),
  foreign key (tenant_id, site_id) references public.sites (tenant_id, id)
);

-- ─────────────────────────────────────────────
-- Stock
-- ─────────────────────────────────────────────
create table public.stock_moves (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants(id),
  variant_id      uuid not null,
  site_id         uuid not null,
  location_id     uuid,
  qty             numeric(14,3) not null check (qty <> 0),  -- + entrée, − sortie
  unit_cost       numeric(14,2) not null default 0 check (unit_cost >= 0),  -- champ sensible
  reason          text not null check (reason in ('opening', 'sale', 'sale_return', 'purchase_receipt', 'purchase_return',
                                                  'transfer_out', 'transfer_in', 'transfer_variance', 'inventory_adjustment',
                                                  'consumption', 'site_return', 'manual_correction')),
  source_app      text not null references public.apps(id),  -- application qui a créé le mouvement
  ref_type        text,                                  -- 'pos_ticket', 'purchase_receipt', 'stock_transfer'...
  ref_id          uuid,
  reason_note     text,
  created_by      uuid references public.users(id),
  occurred_at     timestamptz not null default now(),    -- heure réelle (hors ligne compris)
  created_at      timestamptz not null default now(),
  check (reason <> 'manual_correction' or length(trim(coalesce(reason_note, ''))) >= 3),   -- correction : motif obligatoire
  foreign key (tenant_id, variant_id) references public.product_variants (tenant_id, id),
  foreign key (tenant_id, site_id) references public.sites (tenant_id, id),
  foreign key (tenant_id, location_id) references public.locations (tenant_id, id)
);
create index stock_moves_variant_site_idx on public.stock_moves (tenant_id, variant_id, site_id, occurred_at);
create index stock_moves_ref_idx on public.stock_moves (tenant_id, ref_type, ref_id);
create index stock_moves_period_idx on public.stock_moves (tenant_id, occurred_at desc);
create trigger stock_moves_append_only before update or delete on public.stock_moves
  for each row execute function app.forbid_change();
create trigger stock_moves_no_truncate before truncate on public.stock_moves
  for each statement execute function app.forbid_change();

-- Cache : quantité physique par déclinaison et par site (recalculable depuis les mouvements)
create table public.stock_levels (
  tenant_id       uuid not null references public.tenants(id),
  variant_id      uuid not null,
  site_id         uuid not null,
  qty_on_hand     numeric(14,3) not null default 0,
  updated_at      timestamptz not null default now(),
  primary key (variant_id, site_id),
  foreign key (tenant_id, variant_id) references public.product_variants (tenant_id, id),
  foreign key (tenant_id, site_id) references public.sites (tenant_id, id)
);
create index stock_levels_site_idx on public.stock_levels (tenant_id, site_id);

-- Mise à jour du cache dans la même transaction que le mouvement (tout ou rien, EF-GEN-01)
create or replace function app.apply_stock_move() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.stock_levels (tenant_id, variant_id, site_id, qty_on_hand, updated_at)
  values (new.tenant_id, new.variant_id, new.site_id, new.qty, now())
  on conflict (variant_id, site_id)
  do update set qty_on_hand = public.stock_levels.qty_on_hand + excluded.qty_on_hand, updated_at = now();
  return new;
end $$;
revoke all on function app.apply_stock_move() from public, anon, authenticated;
create trigger stock_moves_apply after insert on public.stock_moves
  for each row execute function app.apply_stock_move();

-- Contrôle : écarts entre le cache et la somme des mouvements (doit toujours être vide)
create or replace function app.stock_level_drift()
returns table (tenant_id uuid, variant_id uuid, site_id uuid, cached numeric, from_moves numeric)
language sql stable security definer set search_path = '' as $$
  select coalesce(l.tenant_id, m.tenant_id), coalesce(l.variant_id, m.variant_id), coalesce(l.site_id, m.site_id),
         coalesce(l.qty_on_hand, 0), coalesce(m.total, 0)
  from public.stock_levels l
  full join (select sm.tenant_id, sm.variant_id, sm.site_id, sum(sm.qty) as total from public.stock_moves sm
             group by sm.tenant_id, sm.variant_id, sm.site_id) m
    on m.variant_id = l.variant_id and m.site_id = l.site_id
  where coalesce(l.qty_on_hand, 0) <> coalesce(m.total, 0)
$$;
revoke all on function app.stock_level_drift() from public, anon, authenticated;

-- Réservations (commande client, chantier) : bloquent la vente sans toucher au physique
create table public.stock_reservations (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants(id),
  variant_id      uuid not null,
  site_id         uuid not null,
  qty_reserved    numeric(14,3) not null check (qty_reserved > 0),
  qty_issued      numeric(14,3) not null default 0 check (qty_issued >= 0),
  source_app      text not null references public.apps(id),
  ref_type        text not null,
  ref_id          uuid not null,
  status          text not null default 'active' check (status in ('active', 'closed', 'cancelled')),
  created_by      uuid references public.users(id),
  created_at      timestamptz not null default now(),
  check (qty_issued <= qty_reserved),
  foreign key (tenant_id, variant_id) references public.product_variants (tenant_id, id),
  foreign key (tenant_id, site_id) references public.sites (tenant_id, id)
);
create index stock_reservations_active_idx on public.stock_reservations (tenant_id, variant_id, site_id) where status = 'active';

-- ─────────────────────────────────────────────
-- Vues de lecture
-- ─────────────────────────────────────────────
-- Disponible à la vente = physique − réservations actives (EF-STK-03). Le site « transit » n'est jamais vendable.
create view public.v_stock_available with (security_invoker = true) as
select sl.tenant_id, sl.variant_id, sl.site_id, sl.qty_on_hand,
       coalesce(r.reserved, 0) as qty_reserved,
       sl.qty_on_hand - coalesce(r.reserved, 0) as qty_available
from public.stock_levels sl
join public.sites s on s.id = sl.site_id and s.kind <> 'transit'
left join (
  select sr.variant_id, sr.site_id, sum(sr.qty_reserved - sr.qty_issued) as reserved
  from public.stock_reservations sr where sr.status = 'active'
  group by sr.variant_id, sr.site_id
) r on r.variant_id = sl.variant_id and r.site_id = sl.site_id;

-- Alertes : rupture (≤ 0), sous le minimum, surstock (au-dessus du maximum)
create view public.v_stock_alerts with (security_invoker = true) as
select a.tenant_id, a.variant_id, a.site_id, a.qty_available, v.min_stock, v.max_stock,
       case when a.qty_available <= 0 then 'out_of_stock'
            when a.qty_available < v.min_stock then 'below_min'
            else 'overstock' end as alert
from public.v_stock_available a
join public.product_variants v on v.id = a.variant_id and v.is_active
where a.qty_available <= 0 or a.qty_available < v.min_stock
   or (v.max_stock is not null and a.qty_available > v.max_stock);

-- Prix d'achat et coûts : seulement pour qui a le droit inventory.view et dont le rôle ne masque pas le champ
-- (vue au nom du propriétaire, filtrée explicitement par entreprise ; les colonnes ne sont pas lisibles directement)
create view public.v_variant_costs with (security_barrier = true) as
select v.tenant_id, v.id as variant_id, v.cost_price
from public.product_variants v
where v.tenant_id = (select app.current_tenant())
  and (select app.has_permission('inventory.view'))
  and (select app.field_visible('product_variant', 'cost_price'));
create view public.v_stock_move_costs with (security_barrier = true) as
select m.tenant_id, m.id as move_id, m.unit_cost
from public.stock_moves m
where m.tenant_id = (select app.current_tenant())
  and (select app.has_permission('inventory.view'))
  and (select app.field_visible('product_variant', 'cost_price'));

-- ─────────────────────────────────────────────
-- Journal automatique et interdiction de suppression
-- ─────────────────────────────────────────────
do $$
declare r record;
begin
  for r in select * from (values
      ('partners', 'partners', 'partner'), ('locations', 'inventory', 'location'), ('user_sites', 'inventory', 'user_site'),
      ('categories', 'inventory', 'category'), ('brands', 'inventory', 'brand'), ('units', 'inventory', 'unit'),
      ('products', 'inventory', 'product'), ('product_variants', 'inventory', 'product_variant'),
      ('product_images', 'inventory', 'product_image'), ('site_prices', 'inventory', 'site_price'),
      ('stock_moves', 'inventory', 'stock_move'), ('stock_reservations', 'inventory', 'stock_reservation')) v(tbl, app_id, entity)
  loop
    execute format('create trigger audit_row after insert or update on public.%I for each row execute function app.audit_row(%L, %L)',
                   r.tbl, r.app_id, r.entity);
  end loop;
  foreach r.tbl in array array['partners', 'products', 'product_variants', 'stock_reservations', 'categories', 'brands', 'units', 'locations'] loop
    execute format('create trigger no_delete before delete on public.%I for each row execute function app.forbid_delete()', r.tbl);
  end loop;
end $$;

-- ─────────────────────────────────────────────
-- Droits (catalogue des permissions des deux applications)
-- ─────────────────────────────────────────────
insert into public.permissions (code, app_id, action, label) values
  ('partners.view',             'partners',  'view',   '{"fr":"Voir tous les tiers (clients, fournisseurs, déposants)","en":"View all partners (customers, suppliers, consignors)"}'),
  ('partners.customers.view',   'partners',  'view',   '{"fr":"Voir les clients seulement","en":"View customers only"}'),
  ('partners.create',           'partners',  'create', '{"fr":"Créer des tiers","en":"Create partners"}'),
  ('partners.update',           'partners',  'update', '{"fr":"Modifier ou archiver des tiers","en":"Edit or archive partners"}'),
  ('inventory.view',            'inventory', 'view',   '{"fr":"Voir les produits et le stock","en":"View products and stock"}'),
  ('inventory.create',          'inventory', 'create', '{"fr":"Créer des produits","en":"Create products"}'),
  ('inventory.update',          'inventory', 'update', '{"fr":"Modifier ou archiver des produits","en":"Edit or archive products"}'),
  ('inventory.stock.update',    'inventory', 'update', '{"fr":"Saisir des mouvements de stock (ouverture, correction)","en":"Record stock movements (opening, correction)"}'),
  ('inventory.settings.manage', 'inventory', 'manage', '{"fr":"Gérer sites, emplacements, catégories, marques et unités","en":"Manage sites, locations, categories, brands and units"}')
on conflict (code) do nothing;
insert into public.sensitive_fields (app_id, entity, field, label) values
  ('inventory', 'product_variant', 'cost_price', '{"fr":"Prix d''achat et coût du stock","en":"Purchase price and stock cost"}')
on conflict (entity, field) do nothing;

-- Droits du lot 2 par profil préréglé (s'ajoutent aux droits du socle)
create or replace function app.lot2_permissions(p_code text) returns text[]
language sql immutable set search_path = '' as $$
  select case
    when p_code = 'admin' then array['partners.view','partners.create','partners.update','inventory.view','inventory.create',
                                     'inventory.update','inventory.stock.update','inventory.settings.manage']
    when p_code in ('manager','network_director','store_manager','partner','management') then array['partners.view','inventory.view']
    when p_code in ('storekeeper','logistics_manager','picker') then array['partners.view','inventory.view','inventory.stock.update']
    when p_code in ('central_buyer','buyer') then array['partners.view','partners.create','partners.update','inventory.view','inventory.create','inventory.update']
    -- décision du 13/12/2026 : caissier et vendeur voient les clients, pas les fournisseurs ni les déposants
    when p_code in ('cashier','seller_cashier','sales','site_manager','technician','designer') then array['partners.customers.view','inventory.view']
    else '{}'::text[] end
$$;
revoke all on function app.lot2_permissions(text) from public, anon, authenticated;

-- Les nouvelles entreprises reçoivent ces droits à l'installation des profils préréglés
create or replace function app.install_role_presets(p_tenant uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare d text; r record; rid uuid;
begin
  select business_domain into d from public.tenants where id = p_tenant;
  for r in select * from app.role_presets(d) loop
    insert into public.roles (tenant_id, code, name, source_preset) values (p_tenant, r.code, r.name, d)
    on conflict (tenant_id, code) do nothing;
    select id into rid from public.roles where tenant_id = p_tenant and code = r.code;
    insert into public.role_permissions (tenant_id, role_id, permission)
    select p_tenant, rid, p from unnest(r.core_permissions || app.lot2_permissions(r.code)) p on conflict do nothing;
  end loop;
end $$;
revoke all on function app.install_role_presets(uuid) from public, anon, authenticated;

-- Entreprises existantes : les profils préréglés (et tout profil « admin ») reçoivent les droits du lot 2, chaque ajout tracé
with added as (
  insert into public.role_permissions (tenant_id, role_id, permission)
  select r.tenant_id, r.id, p from public.roles r, unnest(app.lot2_permissions(r.code)) p
  where r.source_preset is not null or r.code = 'admin'
  on conflict do nothing
  returning tenant_id, role_id, permission
)
insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id, new_value, reason)
select tenant_id, null, 'core', 'update', 'role_permission', role_id::text,
       jsonb_build_object('permission', permission, 'granted', true),
       'Droits du lot 2 (tiers, produits et stock) ajoutés aux profils préréglés'
from added;

-- ─────────────────────────────────────────────
-- Isolation par entreprise (RLS) et droits de lecture
-- ─────────────────────────────────────────────
do $$
declare t text; perm text;
begin
  foreach t in array array['partners','locations','user_sites','categories','brands','units','products',
    'product_variants','product_images','site_prices','stock_moves','stock_levels','stock_reservations'] loop
    perm := case when t = 'partners' then 'partners.view' else 'inventory.view' end;
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    if t = 'partners' then
      -- tous les tiers avec partners.view ; les clients seulement avec partners.customers.view (décision du 13/12/2026)
      execute 'create policy tenant_isolation on public.partners for select to authenticated using '
              '(tenant_id = (select app.current_tenant()) and ((select app.has_permission(''partners.view''))'
              ' or (is_customer and (select app.has_permission(''partners.customers.view'')))))';
    else
      execute format('create policy tenant_isolation on public.%I for select to authenticated using '
                     '(tenant_id = (select app.current_tenant()) and (select app.has_permission(%L)))', t, perm);
    end if;
    execute format('revoke all on public.%I from anon, authenticated', t);
    if t not in ('product_variants', 'stock_moves') then
      execute format('grant select on public.%I to authenticated', t);
    end if;
  end loop;
end $$;
-- Champs sensibles non lisibles directement (lus par v_variant_costs / v_stock_move_costs)
grant select (id, tenant_id, product_id, sku, attributes, barcode, sale_price, min_stock, max_stock, is_active)
  on public.product_variants to authenticated;
grant select (id, tenant_id, variant_id, site_id, location_id, qty, reason, source_app, ref_type, ref_id, reason_note,
              created_by, occurred_at, created_at)
  on public.stock_moves to authenticated;
revoke all on public.v_stock_available, public.v_stock_alerts, public.v_variant_costs, public.v_stock_move_costs from anon, authenticated;
grant select on public.v_stock_available, public.v_stock_alerts, public.v_variant_costs, public.v_stock_move_costs to authenticated;
