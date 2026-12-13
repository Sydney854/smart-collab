-- Smart Collab — Lot 2, étape 1 (suite) : prix d'achat et coût des mouvements lus par fonction serveur
-- L'outil de contrôle de Supabase classe les vues « au nom du propriétaire » en erreur (security_definer_view).
-- Les deux vues v_variant_costs et v_stock_move_costs, créées juste avant et lues par aucun écran, sont remplacées
-- par deux fonctions qui appliquent les mêmes règles : entreprise de la session, droit inventory.view, masque du rôle.
drop view if exists public.v_variant_costs;
drop view if exists public.v_stock_move_costs;

create or replace function public.variant_costs(p_variants uuid[] default null)
returns table (variant_id uuid, cost_price numeric)
language sql stable security definer set search_path = '' as $$
  select v.id, v.cost_price
  from public.product_variants v
  where v.tenant_id = app.current_tenant()
    and app.has_permission('inventory.view')
    and app.field_visible('product_variant', 'cost_price')
    and (p_variants is null or v.id = any (p_variants))
$$;

create or replace function public.stock_move_costs(p_variant uuid default null)
returns table (move_id uuid, unit_cost numeric)
language sql stable security definer set search_path = '' as $$
  select m.id, m.unit_cost
  from public.stock_moves m
  where m.tenant_id = app.current_tenant()
    and app.has_permission('inventory.view')
    and app.field_visible('product_variant', 'cost_price')
    and (p_variant is null or m.variant_id = p_variant)
$$;
revoke all on function public.variant_costs(uuid[]), public.stock_move_costs(uuid) from public, anon;
grant execute on function public.variant_costs(uuid[]), public.stock_move_costs(uuid) to authenticated;
