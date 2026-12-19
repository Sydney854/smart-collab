-- Smart Collab — Lot 2 : branchement de l'écran Produits sur les vraies données (décision du 19/12/2026)
-- * Écritures uniquement par fonctions serveur qui revérifient l'entreprise et le droit (aucune écriture directe) :
--   product_save (produit + déclinaisons + stock d'ouverture, tout ou rien, EF-GEN-01), product_set_active
--   (archivage avec motif, EF-GEN-02), stock_opening (stock d'ouverture d'un site).
-- * Lecture : product_stock_summary (stock, entrées, ventes, réservations par déclinaison et par site), au nom de la
--   personne connectée (l'isolation par entreprise et le droit inventory.view s'appliquent).
-- * Alertes : « sous le seuil » dès que le disponible atteint le seuil (même règle que l'écran validé : stock ≤ seuil).
-- * Journal : chaque écriture passe par les déclencheurs audit_row déjà posés (EF-GEN-03).

-- ─────────────────────────────────────────────
-- Alertes : même règle que l'écran (stock ≤ seuil = sous le seuil)
-- ─────────────────────────────────────────────
create or replace view public.v_stock_alerts with (security_invoker = true) as
select a.tenant_id, a.variant_id, a.site_id, a.qty_available, v.min_stock, v.max_stock,
       case when a.qty_available <= 0 then 'out_of_stock'
            when a.qty_available <= v.min_stock then 'below_min'
            else 'overstock' end as alert
from public.v_stock_available a
join public.product_variants v on v.id = a.variant_id and v.is_active
where a.qty_available <= 0 or a.qty_available <= v.min_stock
   or (v.max_stock is not null and a.qty_available > v.max_stock);
revoke all on public.v_stock_alerts from anon, authenticated;
grant select on public.v_stock_alerts to authenticated;

-- ─────────────────────────────────────────────
-- Codes attribués par la base
-- ─────────────────────────────────────────────
-- Référence suivante : PRD-0001, PRD-0002… (le plus grand numéro des références « PRD- » + 1)
create or replace function app.next_product_code(p_tenant uuid) returns text
language sql stable security definer set search_path = '' as $$
  select 'PRD-' || lpad((coalesce(max(substring(code from '^PRD-(\d{1,8})$')::int), 0) + 1)::text, 4, '0')
  from public.products where tenant_id = p_tenant
$$;
revoke all on function app.next_product_code(uuid) from public, anon, authenticated;

-- Code-barres EAN-13 interne (préfixe 20, réservé à l'usage en magasin), attribué à l'enregistrement, jamais saisi
create or replace function app.ean13(p_body text) returns text
language sql immutable set search_path = '' as $$
  select p_body || ((10 - (sum(substr(p_body, i, 1)::int * case when i % 2 = 0 then 3 else 1 end) % 10)) % 10)::text
  from generate_series(1, 12) i
$$;
revoke all on function app.ean13(text) from public, anon, authenticated;

create or replace function app.next_barcode(p_tenant uuid) returns text
language sql stable security definer set search_path = '' as $$
  select app.ean13('20' || lpad((coalesce(max(substring(barcode from '^20(\d{10})\d$')::bigint), 0) + 1)::text, 10, '0'))
  from public.product_variants where tenant_id = p_tenant
$$;
revoke all on function app.next_barcode(uuid) from public, anon, authenticated;

-- Famille / sous-famille et unité retrouvées par leur nom (ou code), créées si besoin
create or replace function app.ensure_category(p_tenant uuid, p_name text, p_parent uuid) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare rid uuid; n text := nullif(trim(coalesce(p_name, '')), '');
begin
  if n is null then return null; end if;
  select id into rid from public.categories
  where tenant_id = p_tenant and parent_id is not distinct from p_parent and lower(name) = lower(n) limit 1;
  if rid is null then
    insert into public.categories (tenant_id, parent_id, name) values (p_tenant, p_parent, n) returning id into rid;
  end if;
  return rid;
end $$;
revoke all on function app.ensure_category(uuid, text, uuid) from public, anon, authenticated;

create or replace function app.ensure_unit(p_tenant uuid, p_code text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare rid uuid; c text := lower(nullif(trim(coalesce(p_code, '')), ''));
begin
  if c is null then return null; end if;
  if c !~ '^[a-z0-9_]{1,12}$' then raise exception 'Unité invalide' using errcode = 'check_violation'; end if;
  select id into rid from public.units where tenant_id = p_tenant and code = c;
  if rid is null then
    insert into public.units (tenant_id, code, name) values (p_tenant, c, jsonb_build_object('fr', c, 'en', c)) returning id into rid;
  end if;
  return rid;
end $$;
revoke all on function app.ensure_unit(uuid, text) from public, anon, authenticated;

-- Nombre positif ou nul lu dans p_data (null si la clé est absente ou vide) ; tout autre type est refusé
create or replace function app.json_amount(p_data jsonb, p_key text) returns numeric
language plpgsql immutable set search_path = '' as $$
declare j jsonb := p_data -> p_key;
begin
  if j is null or jsonb_typeof(j) = 'null' then return null; end if;
  if jsonb_typeof(j) <> 'number' or (j #>> '{}')::numeric < 0 then
    raise exception 'Valeur invalide pour %', p_key using errcode = 'check_violation';
  end if;
  return (j #>> '{}')::numeric;
end $$;
revoke all on function app.json_amount(jsonb, text) from public, anon, authenticated;

-- ─────────────────────────────────────────────
-- Stock d'ouverture (un seul par déclinaison et par site ; ensuite, correction avec motif)
-- ─────────────────────────────────────────────
create or replace function app.opening_move(p_tenant uuid, p_variant uuid, p_site uuid, p_qty numeric, p_cost numeric) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_qty is null or p_qty <= 0 then raise exception 'Quantité d''ouverture invalide' using errcode = 'check_violation'; end if;
  if not exists (select 1 from public.sites where tenant_id = p_tenant and id = p_site and is_active and kind <> 'transit') then
    raise exception 'Site inconnu' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.stock_moves where tenant_id = p_tenant and variant_id = p_variant and site_id = p_site and reason = 'opening') then
    raise exception 'Stock d''ouverture déjà saisi pour ce site' using errcode = 'check_violation';
  end if;
  insert into public.stock_moves (tenant_id, variant_id, site_id, qty, unit_cost, reason, source_app, created_by)
  values (p_tenant, p_variant, p_site, p_qty, coalesce(p_cost, 0), 'opening', 'inventory', auth.uid());
end $$;
revoke all on function app.opening_move(uuid, uuid, uuid, numeric, numeric) from public, anon, authenticated;

create or replace function public.stock_opening(p_variant uuid, p_site uuid, p_qty numeric) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare t uuid := app.current_tenant(); cost numeric;
begin
  if t is null or not app.has_permission('inventory.stock.update') then
    raise exception 'Action non autorisée' using errcode = 'insufficient_privilege';
  end if;
  select v.cost_price into cost from public.product_variants v join public.products p on p.id = v.product_id
  where v.tenant_id = t and v.id = p_variant and v.is_active and p.is_active;
  if not found then raise exception 'Déclinaison inconnue' using errcode = 'no_data_found'; end if;
  perform app.opening_move(t, p_variant, p_site, p_qty, cost);
end $$;

-- ─────────────────────────────────────────────
-- Création et modification d'un produit
-- ─────────────────────────────────────────────
-- Crée (p_id vide) ou modifie un produit. p_data : seules les clés présentes sont changées.
-- Clés : name, code, category, sub_category, supplier_id, supplier_label, unit, supply_mode, description, genre, vat, promo, lead_time,
-- purchase, sale, min_stock, max_stock ; à la création seulement : barcode, variants (liste de libellés),
-- opening ({site_id, qty}, posé sur la première déclinaison, droit inventory.stock.update).
-- Prix et seuils s'appliquent à toutes les déclinaisons du produit.
-- supplier_label : nom d'un fournisseur pas encore enregistré dans les tiers ; gardé sur le produit (l'application
-- Produits n'écrit pas dans les tiers) et remplacé par le lien dès qu'un supplier_id est donné.
create or replace function public.product_save(p_id uuid, p_data jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  t uuid := app.current_tenant(); cur public.products; rid uuid; cat uuid; sub uuid; sup uuid; uni uuid;
  purchase numeric; sale numeric; mn numeric; mx numeric; promo numeric; vat numeric; lead_days numeric;
  custom jsonb := '{}'; labels jsonb; lbl jsonb; i int := 0; vid uuid; first_v uuid; s text; ref text;
  txt constant text[] := array['name','code','category','sub_category','unit','supply_mode','description','genre','barcode','supplier_label'];
  site uuid; qty numeric;
begin
  if t is null or not app.has_permission(case when p_id is null then 'inventory.create' else 'inventory.update' end) then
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
  if p_id is not null then
    select * into cur from public.products where id = p_id and tenant_id = t for update;
    if cur.id is null then raise exception 'Produit inconnu' using errcode = 'no_data_found'; end if;
    if not cur.is_active then raise exception 'Produit archivé : le restaurer avant de le modifier' using errcode = 'check_violation'; end if;
    if p_data ?| array['barcode', 'variants', 'opening'] then
      raise exception 'Code-barres, déclinaisons et stock d''ouverture se saisissent à la création' using errcode = 'check_violation';
    end if;
  end if;
  if (p_data ? 'name' or p_id is null) and length(trim(coalesce(p_data ->> 'name', ''))) < 2 then
    raise exception 'Désignation obligatoire (2 caractères au moins)' using errcode = 'check_violation';
  end if;
  if p_data ? 'supply_mode' and coalesce(p_data ->> 'supply_mode', '') not in ('purchase', 'consignment') then
    raise exception 'Mode d''approvisionnement inconnu' using errcode = 'check_violation';
  end if;
  if p_data ? 'genre' and coalesce(p_data ->> 'genre', 'none') not in ('women', 'men', 'unisex', 'none') then
    raise exception 'Genre inconnu' using errcode = 'check_violation';
  end if;
  purchase := app.json_amount(p_data, 'purchase');
  sale := app.json_amount(p_data, 'sale');
  mn := app.json_amount(p_data, 'min_stock');
  mx := app.json_amount(p_data, 'max_stock');
  promo := app.json_amount(p_data, 'promo');
  vat := app.json_amount(p_data, 'vat');
  lead_days := app.json_amount(p_data, 'lead_time');
  if vat > 100 then raise exception 'Taux de TVA invalide' using errcode = 'check_violation'; end if;
  -- Le prix d'achat n'est saisi que par qui peut le voir (champ sensible masqué selon le rôle)
  if p_data ? 'purchase' and not app.field_visible('product_variant', 'cost_price') then
    raise exception 'Prix d''achat non autorisé pour ce profil' using errcode = 'insufficient_privilege';
  end if;
  if p_data ? 'supplier_id' and nullif(p_data ->> 'supplier_id', '') is not null then
    begin
      sup := (p_data ->> 'supplier_id')::uuid;
    exception when invalid_text_representation then sup := null;
    end;
    if sup is null or not exists (select 1 from public.partners where tenant_id = t and id = sup and is_active and (is_supplier or is_consignor)) then
      raise exception 'Fournisseur inconnu ou archivé' using errcode = 'check_violation';
    end if;
  end if;
  if p_data ? 'category' or p_data ? 'sub_category' then
    -- famille actuelle : la catégorie du produit, ou sa famille mère quand c'est une sous-famille
    cat := app.ensure_category(t, case when p_data ? 'category' then p_data ->> 'category' else
             (select coalesce(pc.name, c.name) from public.categories c left join public.categories pc on pc.id = c.parent_id
              where c.id = cur.category_id) end, null);
    sub := case when cat is null then null else app.ensure_category(t, p_data ->> 'sub_category', cat) end;
  end if;
  if p_data ? 'unit' then uni := app.ensure_unit(t, p_data ->> 'unit'); end if;
  if p_data ? 'genre' then custom := custom || jsonb_build_object('genre', p_data ->> 'genre'); end if;
  if p_data ? 'vat' then custom := custom || jsonb_build_object('vat', vat); end if;
  if p_data ? 'promo' then custom := custom || jsonb_build_object('promo', coalesce(promo, 0)); end if;
  if p_data ? 'lead_time' then custom := custom || jsonb_build_object('lead_time', lead_days); end if;
  if p_data ? 'supplier_label' and length(trim(coalesce(p_data ->> 'supplier_label', ''))) > 80 then
    raise exception 'Nom de fournisseur trop long' using errcode = 'check_violation';
  end if;
  if sup is null and nullif(trim(coalesce(p_data ->> 'supplier_label', '')), '') is not null then
    custom := custom || jsonb_build_object('supplier_label', trim(p_data ->> 'supplier_label'));
  end if;
  labels := coalesce(p_data -> 'variants', '[]');
  if jsonb_typeof(labels) <> 'array' or jsonb_array_length(labels) > 50
     or exists (select 1 from jsonb_array_elements(labels) e where jsonb_typeof(e) <> 'string' or length(trim(e #>> '{}')) not between 1 and 80) then
    raise exception 'Déclinaisons invalides' using errcode = 'check_violation';
  end if;
  if p_data ? 'opening' and jsonb_typeof(p_data -> 'opening') = 'object' then
    qty := app.json_amount(p_data -> 'opening', 'qty');
    if coalesce(qty, 0) > 0 then
      if not app.has_permission('inventory.stock.update') then
        raise exception 'Saisie du stock non autorisée pour ce profil' using errcode = 'insufficient_privilege';
      end if;
      begin
        site := (p_data -> 'opening' ->> 'site_id')::uuid;
      exception when invalid_text_representation then site := null;
      end;
    end if;
  end if;

  begin
    if p_id is null then
      ref := coalesce(nullif(trim(p_data ->> 'code'), ''), app.next_product_code(t));
      insert into public.products (tenant_id, code, name, category_id, unit_id, main_supplier_id, supply_mode, has_variants,
                                   description, custom_fields, created_by)
      values (t, ref, trim(p_data ->> 'name'), coalesce(sub, cat), coalesce(uni, app.ensure_unit(t, 'piece')), sup,
              coalesce(nullif(p_data ->> 'supply_mode', ''), 'purchase'), jsonb_array_length(labels) > 0,
              nullif(trim(p_data ->> 'description'), ''), custom, auth.uid())
      returning id into rid;
      -- Une déclinaison par libellé ; sans libellé, une seule déclinaison « par défaut »
      for lbl in select e from jsonb_array_elements(case when jsonb_array_length(labels) = 0 then '[null]'::jsonb else labels end) e loop
        i := i + 1;
        insert into public.product_variants (tenant_id, product_id, sku, attributes, barcode, cost_price, sale_price, min_stock, max_stock)
        values (t, rid, case when jsonb_array_length(labels) = 0 then ref else ref || '-' || i end,
                case when jsonb_typeof(lbl) = 'string' then jsonb_build_object('label', trim(lbl #>> '{}')) else '{}' end,
                case when i = 1 and nullif(trim(p_data ->> 'barcode'), '') is not null then trim(p_data ->> 'barcode') else app.next_barcode(t) end,
                coalesce(purchase, 0), coalesce(sale, 0), coalesce(mn, 0), mx)
        returning id into vid;
        if first_v is null then first_v := vid; end if;
      end loop;
      if coalesce(qty, 0) > 0 then perform app.opening_move(t, first_v, site, qty, coalesce(purchase, 0)); end if;
    else
      update public.products set
        name = case when p_data ? 'name' then trim(p_data ->> 'name') else name end,
        code = case when p_data ? 'code' then coalesce(nullif(trim(p_data ->> 'code'), ''), code) else code end,
        category_id = case when p_data ? 'category' or p_data ? 'sub_category' then coalesce(sub, cat) else category_id end,
        unit_id = case when p_data ? 'unit' then coalesce(uni, unit_id) else unit_id end,
        main_supplier_id = case when p_data ? 'supplier_id' then sup else main_supplier_id end,
        supply_mode = case when p_data ? 'supply_mode' then p_data ->> 'supply_mode' else supply_mode end,
        description = case when p_data ? 'description' then nullif(trim(p_data ->> 'description'), '') else description end,
        custom_fields = case when sup is not null or (p_data ? 'supplier_label' and nullif(trim(coalesce(p_data ->> 'supplier_label', '')), '') is null)
                             then custom_fields - 'supplier_label' else custom_fields end || custom,
        updated_by = auth.uid(), updated_at = now()
      where id = p_id
      returning id into rid;
      if p_data ?| array['purchase', 'sale', 'min_stock', 'max_stock'] then
        update public.product_variants set
          cost_price = case when p_data ? 'purchase' then coalesce(purchase, 0) else cost_price end,
          sale_price = case when p_data ? 'sale' then coalesce(sale, 0) else sale_price end,
          min_stock = case when p_data ? 'min_stock' then coalesce(mn, 0) else min_stock end,
          max_stock = case when p_data ? 'max_stock' then mx else max_stock end
        where tenant_id = t and product_id = p_id;
      end if;
    end if;
  exception
    when unique_violation then raise exception 'Cette référence ou ce code-barres est déjà utilisé' using errcode = 'unique_violation';
    when invalid_text_representation or numeric_value_out_of_range then
      raise exception 'Valeur numérique invalide' using errcode = 'check_violation';
    when check_violation then
      raise exception '%', case when sqlerrm like '%max_stock%' or sqlerrm like '%product_variants_check%'
                                then 'Stock maximum inférieur au seuil' else sqlerrm end using errcode = 'check_violation';
  end;
  return rid;
end $$;

-- Archive (motif obligatoire) ou restaure un produit et ses déclinaisons ; le motif est inscrit au journal
create or replace function public.product_set_active(p_id uuid, p_active boolean, p_reason text default null) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare t uuid := app.current_tenant(); cur public.products;
begin
  if t is null or not app.has_permission('inventory.update') then
    raise exception 'Action non autorisée' using errcode = 'insufficient_privilege';
  end if;
  select * into cur from public.products where id = p_id and tenant_id = t for update;
  if cur.id is null then raise exception 'Produit inconnu' using errcode = 'no_data_found'; end if;
  if not p_active and length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Motif obligatoire (3 caractères au moins)' using errcode = 'check_violation';
  end if;
  if cur.is_active = p_active then return; end if;
  perform set_config('app.audit_reason', left(trim(coalesce(p_reason, '')), 500), true);
  update public.products set is_active = p_active, updated_by = auth.uid(), updated_at = now() where id = p_id;
  update public.product_variants set is_active = p_active where tenant_id = t and product_id = p_id;
  perform set_config('app.audit_reason', '', true);
end $$;

-- ─────────────────────────────────────────────
-- Lecture : stock, entrées et ventes par déclinaison et par site (au nom de la personne connectée)
-- ─────────────────────────────────────────────
create or replace function public.product_stock_summary()
returns table (variant_id uuid, site_id uuid, qty_on_hand numeric, qty_received numeric, qty_sold numeric,
               qty_reserved numeric, qty_available numeric)
language sql stable security invoker set search_path = '' as $$
  select l.variant_id, l.site_id, l.qty_on_hand,
         coalesce(m.received, 0), coalesce(m.sold, 0), coalesce(a.qty_reserved, 0), coalesce(a.qty_available, l.qty_on_hand)
  from public.stock_levels l
  left join public.v_stock_available a on a.variant_id = l.variant_id and a.site_id = l.site_id
  left join (
    select sm.variant_id, sm.site_id,
           sum(sm.qty) filter (where sm.qty > 0 and sm.reason in ('opening', 'purchase_receipt', 'transfer_in')) as received,
           -sum(sm.qty) filter (where sm.reason in ('sale', 'sale_return')) as sold
    from public.stock_moves sm group by sm.variant_id, sm.site_id
  ) m on m.variant_id = l.variant_id and m.site_id = l.site_id
$$;

-- L'écran demande si le prix d'achat lui est visible (pour griser la case, la base refuse de toute façon)
create or replace function public.my_cost_visible() returns boolean
language sql stable security invoker set search_path = '' as $$
  select app.has_permission('inventory.view') and app.field_visible('product_variant', 'cost_price')
$$;

revoke all on function public.product_save(uuid, jsonb), public.product_set_active(uuid, boolean, text),
  public.stock_opening(uuid, uuid, numeric), public.product_stock_summary(), public.my_cost_visible() from public, anon;
grant execute on function public.product_save(uuid, jsonb), public.product_set_active(uuid, boolean, text),
  public.stock_opening(uuid, uuid, numeric), public.product_stock_summary(), public.my_cost_visible() to authenticated;
