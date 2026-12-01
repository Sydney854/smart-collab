-- Assistant de première configuration (lot 1, étape 5 ; EF-GEN-01 tout ou rien, EF-GEN-03, SEC-MO-03)
begin;
\ir fixtures.sql
insert into public.role_permissions (tenant_id, role_id, permission)
  select tenant_id, id, p from public.roles, unnest(array['core.apps.view', 'core.apps.manage', 'core.users.invite']) p
  where code = 'admin' on conflict do nothing;

-- Les entreprises créées par Smart Collab arrivent « à configurer »
do $$ begin
  assert (select configured_at from public.tenants where id = 'aaaaaaaa-0000-0000-0000-000000000001') is null, 'Entreprise déjà configurée à la création';
end $$;

-- A : l'administratrice termine l'assistant (métier changé : Commerce → Multi-sites)
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated","email":"alice@demo-a.test"}', true);
set local role authenticated;
do $$
declare r jsonb;
begin
  -- Pays hors UEMOA : refusé
  begin perform public.complete_setup('{"legal_name":"Réseau Démo A","country":"FR","locale":"fr","business_domain":"multisite","sites":[{"name":"Siège","city":"Paris"}]}');
    assert false, 'Pays hors UEMOA accepté';
  exception when check_violation then null; end;
  -- Liste des sites absente : refusée (appel direct de la base)
  begin perform public.complete_setup('{"legal_name":"Réseau Démo A","country":"SN","locale":"fr","business_domain":"multisite"}');
    assert false, 'Assistant sans liste de sites accepté';
  exception when check_violation then null; end;
  -- Identifiant légal trop long : refusé
  begin perform public.complete_setup(jsonb_build_object('legal_name','Réseau Démo A','country','SN','locale','fr','business_domain','multisite',
      'rccm', repeat('X', 61), 'sites', '[{"name":"Site","city":"Dakar"}]'::jsonb));
    assert false, 'Identifiant trop long accepté';
  exception when check_violation then null; end;
  -- Aucun site : refusé
  begin perform public.complete_setup('{"legal_name":"Réseau Démo A","country":"SN","locale":"fr","business_domain":"multisite","sites":[]}');
    assert false, 'Assistant sans site accepté';
  exception when check_violation then null; end;

  r := public.complete_setup('{"legal_name":"Réseau Démo A SARL","country":"SN","locale":"fr","business_domain":"multisite",
    "phone":"+221 77 000 00 00","rccm":"SN-DKR-2026-B-00000","fiscal_id":"0000000 2G3",
    "sites":[{"name":"Boutique Plateau","city":"Dakar"},{"name":"Dépôt Rufisque","city":"Rufisque"}],
    "apps":["pos","transfers"],
    "invitations":[{"email":"Gerant@Demo-A.test","full_name":"Awa Diallo","role":"network_director"},{"email":"caisse@demo-a.test","role":"cashier"}]}');
  assert jsonb_array_length(r -> 'invitations') = 2, 'Liens d''invitation non rendus';
  assert length(r -> 'invitations' -> 0 ->> 'token') >= 32, 'Jeton d''invitation trop court';
end $$;
reset role;
do $$ begin
  assert (select configured_at is not null and country = 'SN' and timezone = 'Africa/Dakar' and business_domain = 'multisite'
          and legal_ids ->> 'rccm' = 'SN-DKR-2026-B-00000' from public.tenants where id = 'aaaaaaaa-0000-0000-0000-000000000001'), 'Entreprise non complétée';
  assert (select count(*) from public.sites where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001' and name in ('Boutique Plateau', 'Dépôt Rufisque')) = 2, 'Sites non créés';
  assert (select name from public.sites where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001' and is_main) = 'Boutique Plateau', 'Site principal';
  assert (select count(*) from public.app_installations where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001' and status = 'installed'
          and app_id in ('pos', 'inventory', 'finance', 'partners', 'transfers')) = 5, 'Applications et dépendances non installées';
  assert exists (select 1 from public.roles where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001' and code = 'network_director'), 'Rôles du nouveau métier absents';
  assert (select count(*) from public.invitations where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001' and status = 'pending' and email in ('gerant@demo-a.test', 'caisse@demo-a.test')) = 2, 'Invitations non créées';
  assert (select full_name is null from public.invitations where email = 'caisse@demo-a.test'), 'Nom facultatif refusé';
  assert (select email from public.invitations where full_name = 'Awa Diallo') = 'gerant@demo-a.test', 'Adresse non mise en minuscules';
  assert exists (select 1 from public.audit_log where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001' and action = 'configure' and entity = 'tenant'), 'Configuration non tracée';
end $$;

-- Une seconde fois : refusé (entreprise déjà configurée)
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated","email":"alice@demo-a.test"}', true);
set local role authenticated;
do $$ begin
  begin perform public.complete_setup('{"legal_name":"Autre","country":"CI","locale":"fr","business_domain":"retail","sites":[{"name":"Autre site","city":"Abidjan"}]}');
    assert false, 'Assistant rejoué sur une entreprise configurée';
  exception when check_violation then null; end;
end $$;
reset role;

-- B : tout ou rien. Un rôle inconnu dans une invitation annule tout (EF-GEN-01) ; B ne voit pas les sites de A
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","tenant_id":"bbbbbbbb-0000-0000-0000-000000000002","role":"authenticated","email":"bob@demo-b.test"}', true);
set local role authenticated;
do $$ begin
  assert (select count(*) from public.sites where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001') = 0, 'B voit les sites de A';
  begin perform public.complete_setup('{"legal_name":"Réseau Démo B","country":"CI","locale":"fr","business_domain":"multisite",
      "sites":[{"name":"Boutique Cocody","city":"Abidjan"}],"apps":["pos"],"invitations":[{"email":"x@demo-b.test","role":"editeur_inexistant"}]}');
    assert false, 'Rôle inconnu accepté';
  exception when check_violation then null; end;
end $$;
reset role;
do $$ begin
  assert (select configured_at from public.tenants where id = 'bbbbbbbb-0000-0000-0000-000000000002') is null, 'Échec partiel : entreprise marquée configurée';
  assert (select count(*) from public.sites where tenant_id = 'bbbbbbbb-0000-0000-0000-000000000002' and name = 'Boutique Cocody') = 0, 'Échec partiel : sites créés';
  assert (select count(*) from public.app_installations where tenant_id = 'bbbbbbbb-0000-0000-0000-000000000002' and app_id = 'pos') = 0, 'Échec partiel : application installée';
end $$;

-- Sans droit (membre sans « Modifier les paramètres ») : refusé
update public.memberships set is_active = true where user_id = 'd4000000-0000-0000-0000-000000000004';
select set_config('request.jwt.claims', '{"sub":"d4000000-0000-0000-0000-000000000004","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$ begin
  begin perform public.complete_setup('{"legal_name":"X","country":"CI","locale":"fr","business_domain":"retail","sites":[{"name":"Site X","city":"Abidjan"}]}');
    assert false, 'Assistant sans droit';
  exception when insufficient_privilege then null; end;
  -- Les rôles d'un métier se lisent pour l'étape 4
  assert (select count(*) from public.role_presets_for('multisite') where code = 'network_director') = 1, 'Rôles du métier illisibles';
end $$;
reset role;

-- Création d'entreprise : entrées contrôlées
do $$ begin
  begin perform app.provision_tenant('X', 'multisite', 'business', 'admin@demo-c.test'); assert false, 'Nom trop court accepté';
  exception when check_violation then null; end;
  begin perform app.provision_tenant('Réseau Démo D', 'multisite', 'business', 'pas-une-adresse'); assert false, 'Adresse invalide acceptée';
  exception when check_violation then null; end;
end $$;

-- Création d'entreprise par l'équipe Smart Collab : entreprise « à configurer », socle, rôles du métier, invitation de l'administrateur
do $$
declare tok text; t uuid;
begin
  tok := app.provision_tenant('Réseau Démo C', 'multisite', 'business', 'Admin@Demo-C.test', null);
  assert length(tok) >= 32, 'Jeton d''invitation de l''administrateur';
  select id into t from public.tenants where legal_name = 'Réseau Démo C';
  assert (select configured_at from public.tenants where id = t) is null, 'Nouvelle entreprise marquée configurée';
  assert exists (select 1 from public.app_installations where tenant_id = t and app_id = 'core' and status = 'installed'), 'Socle non installé';
  assert exists (select 1 from public.roles where tenant_id = t and code = 'network_director'), 'Rôles du métier absents';
  assert (select r.code from public.invitations i join public.roles r on r.id = i.role_id where i.tenant_id = t and i.email = 'admin@demo-c.test') = 'admin', 'Invitation administrateur';
end $$;

-- Création d'entreprise par Smart Collab : pas appelable depuis l'application
do $$ begin
  assert not has_function_privilege('authenticated', 'app.provision_tenant(text, text, text, text, text)', 'execute'), 'Création d''entreprise ouverte';
  assert not has_function_privilege('anon', 'public.complete_setup(jsonb)', 'execute'), 'Assistant ouvert aux visiteurs';
end $$;
rollback;
