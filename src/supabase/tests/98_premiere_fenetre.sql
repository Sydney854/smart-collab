-- Première fenêtre après la connexion (lot 1, étape 6, décision A2 ; EF-GEN-03 journal, SEC-MO-03 droits côté serveur)
begin;
\ir fixtures.sql
-- L'administratrice d'A peut gérer les profils et les personnes
insert into public.role_permissions (tenant_id, role_id, permission)
  select tenant_id, id, p from public.roles, unnest(array['core.roles.manage', 'core.users.manage']) p
  where code = 'admin' and tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001' on conflict do nothing;
-- Un profil Caissier créé ensuite reçoit la Caisse comme première fenêtre
insert into public.roles (tenant_id, code, name) values ('aaaaaaaa-0000-0000-0000-000000000001', 'cashier', '{"fr":"Caissier","en":"Cashier"}');
do $$ begin
  assert (select first_screen from public.roles where code = 'cashier' and tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001') = 'pos', 'Caissier sans Caisse proposée';
  assert (select first_screen from public.roles where code = 'admin' and tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001') = 'dashboard', 'Administrateur sans Tableau de bord proposé';
end $$;

select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated","email":"alice@demo-a.test"}', true);
set local role authenticated;
do $$
declare admin_role uuid := (select id from public.roles where code = 'admin' and tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001');
declare p record;
begin
  -- Au départ : pas de choix personnel ; le profil Administrateur propose le Tableau de bord
  select * into p from public.my_first_screens();
  assert p.person is null and p.roles = array['dashboard'], 'Choix inattendu au départ';

  -- Profil : Ventes ; personne : Stock (prioritaire, l'application lit d'abord « person »)
  perform public.set_role_first_screen(admin_role, 'sales');
  perform public.set_member_first_screen('a1000000-0000-0000-0000-000000000001', 'stock');
  select * into p from public.my_first_screens();
  assert p.person = 'stock' and p.roles = array['sales'], 'Choix non relus';

  -- Retour à « comme son profil »
  perform public.set_member_first_screen('a1000000-0000-0000-0000-000000000001', '');
  assert (select person from public.my_first_screens()) is null, 'Choix personnel non effacé';

  -- Clé d'écran invalide : refusée
  begin perform public.set_role_first_screen(admin_role, '<script>'); assert false, 'Écran invalide accepté';
  exception when check_violation then null; end;
  begin perform public.set_member_first_screen('a1000000-0000-0000-0000-000000000001', 'Stock;drop'); assert false, 'Écran invalide accepté';
  exception when check_violation then null; end;

  -- Autre entreprise : rôle et personne introuvables (isolation)
  begin perform public.set_role_first_screen((select id from public.roles where tenant_id = 'bbbbbbbb-0000-0000-0000-000000000002' limit 1), 'pos');
    assert false, 'Profil d''une autre entreprise modifié';
  exception when no_data_found then null; end;
  begin perform public.set_member_first_screen('b2000000-0000-0000-0000-000000000002', 'pos');
    assert false, 'Personne d''une autre entreprise modifiée';
  exception when no_data_found then null; end;

  -- Écriture directe : interdite (seules les fonctions contrôlées modifient)
  begin update public.roles set first_screen = 'pos' where id = admin_role; assert not found, 'Écriture directe acceptée';
  exception when insufficient_privilege then null; end;
  begin update public.memberships set first_screen = 'pos' where user_id = 'a1000000-0000-0000-0000-000000000001'; assert not found, 'Écriture directe acceptée';
  exception when insufficient_privilege then null; end;

  -- Chaque changement est journalisé
  assert (select count(*) from public.audit_log where entity in ('role', 'membership') and new_value ? 'first_screen') = 3, 'Journal incomplet';
end $$;
reset role;

-- Sans le droit : refusé (Carla, comptable, dans l'entreprise A)
select set_config('request.jwt.claims', '{"sub":"c3000000-0000-0000-0000-000000000003","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated","email":"carla@cabinet.test"}', true);
set local role authenticated;
do $$
declare p record;
begin
  -- Elle lit seulement ses propres choix (aucun choix personnel), pas ceux de l'administratrice (« stock » effacé, « sales » sur le profil admin)
  select * into p from public.my_first_screens();
  assert p.person is null and not ('sales' = any(p.roles)), 'Choix d''une autre personne visibles';
  begin perform public.set_member_first_screen('c3000000-0000-0000-0000-000000000003', 'pos'); assert false, 'Sans droit : accepté';
  exception when insufficient_privilege then null; end;
  begin perform public.set_role_first_screen((select id from public.roles where code = 'admin' and tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001'), 'pos');
    assert false, 'Sans droit : accepté';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
