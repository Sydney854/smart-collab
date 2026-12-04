-- Smart Collab — Journal d'audit (lot 1, étape 7.2 ; EF-GEN-03, ENF-TRA-01, ENF-TRA-02)
-- * Décision du 03/12/2026 (question 2) : le journal est réservé à l'administrateur par défaut.
--   Les profils de direction préréglés (Gérant, Directeur réseau, Associé, Direction…) ne reçoivent plus
--   core.audit.view ; l'administrateur peut toujours le donner à un autre profil (Profils et droits).
-- * Lecture d'une période : index par entreprise et par date sur audit_log.
-- Aucune instruction destructrice sur la structure (pas de drop).

create or replace function app.role_presets(p_domain text)
returns table (code text, name jsonb, core_permissions text[])
language sql immutable set search_path = '' as $$
  with admin as (select array['core.settings.view','core.settings.manage','core.users.view','core.users.invite','core.users.manage',
                              'core.roles.view','core.roles.manage','core.apps.view','core.apps.manage','core.audit.view'] as p),
       lead as (select array['core.settings.view','core.users.view','core.roles.view','core.apps.view'] as p),
       presets(domain, code, fr, en, kind) as (values
    ('*', 'admin', 'Administrateur', 'Administrator', 'admin'),
    ('*', 'read_only', 'Lecture seule', 'Read only', 'none'),
    ('retail', 'manager', 'Gérant', 'Manager', 'lead'),
    ('retail', 'cashier', 'Caissier', 'Cashier', 'none'),
    ('retail', 'storekeeper', 'Magasinier', 'Storekeeper', 'none'),
    ('multisite', 'network_director', 'Directeur réseau', 'Network director', 'lead'),
    ('multisite', 'central_buyer', 'Acheteur central', 'Central buyer', 'none'),
    ('multisite', 'logistics_manager', 'Responsable logistique', 'Logistics manager', 'none'),
    ('multisite', 'picker', 'Préparateur', 'Picker', 'none'),
    ('multisite', 'store_manager', 'Gérant de boutique', 'Store manager', 'lead'),
    ('multisite', 'cashier', 'Caissier', 'Cashier', 'none'),
    ('multisite', 'storekeeper', 'Magasinier', 'Storekeeper', 'none'),
    ('consulting', 'partner', 'Associé / Direction', 'Partner / Management', 'lead'),
    ('consulting', 'sales', 'Commercial', 'Sales', 'none'),
    ('consulting', 'engagement_manager', 'Chef de mission', 'Engagement manager', 'none'),
    ('consulting', 'consultant', 'Consultant', 'Consultant', 'none'),
    ('consulting', 'finance', 'Finance', 'Finance', 'none'),
    ('consulting', 'assistant', 'Assistant(e)', 'Assistant', 'none'),
    ('electrical', 'management', 'Direction', 'Management', 'lead'),
    ('electrical', 'sales', 'Commercial', 'Sales', 'none'),
    ('electrical', 'designer', 'Projeteur (bureau d''études)', 'Designer (engineering office)', 'none'),
    ('electrical', 'buyer', 'Acheteur', 'Buyer', 'none'),
    ('electrical', 'storekeeper', 'Magasinier', 'Storekeeper', 'none'),
    ('electrical', 'seller_cashier', 'Vendeur / caissier', 'Seller / cashier', 'none'),
    ('electrical', 'site_manager', 'Chef de chantier', 'Site manager', 'none'),
    ('electrical', 'technician', 'Technicien', 'Technician', 'none'),
    ('electrical', 'finance', 'Finance', 'Finance', 'none'))
  select pr.code, jsonb_build_object('fr', pr.fr, 'en', pr.en),
         case pr.kind when 'admin' then (select p from admin) when 'lead' then (select p from lead) else '{}'::text[] end
  from presets pr where pr.domain in ('*', p_domain)
$$;
revoke all on function app.role_presets(text) from public, anon, authenticated;

-- Entreprises existantes : retrait du droit sur les profils de direction préréglés (même si un administrateur
-- l'avait redonné ; il peut le redonner dans Profils et droits), chaque retrait tracé dans le journal
-- (action système, auteur vide)
with lead_codes(code) as (values ('manager'),('network_director'),('store_manager'),('partner'),('management')),
gone as (
  delete from public.role_permissions rp
  using public.roles r
  where r.id = rp.role_id and r.tenant_id = rp.tenant_id and r.source_preset is not null
    and r.code in (select code from lead_codes) and rp.permission = 'core.audit.view'
  returning rp.tenant_id, rp.role_id
)
insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id, old_value, new_value, reason)
select tenant_id, null, 'core', 'update', 'role_permission', role_id::text,
       jsonb_build_object('permission','core.audit.view','granted',true),
       jsonb_build_object('permission','core.audit.view','granted',false),
       'Journal d''audit réservé à l''administrateur par défaut (décision du 03/12/2026)'
from gone;

create index if not exists audit_log_period_idx on public.audit_log (tenant_id, occurred_at desc);
