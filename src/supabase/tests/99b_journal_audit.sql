-- Lot 1, étape 7.2 (ajustements du 04/12/2026) : motif des échecs, échecs d'avant le choix de l'entreprise
begin;
\ir fixtures.sql
-- Échecs inscrits par le serveur sans entreprise (le mot de passe est faux, l'entreprise n'est pas encore choisie)
select public.record_access('alice@demo-a.test', 'login_failed', null, '203.0.113.7', 'Test', 'password');
select public.record_access('alice@demo-a.test', 'locked', null, '203.0.113.7', 'Test', 'lockout', 5, 15);
select public.record_access('inconnu@demo.test', 'login_failed', null, '203.0.113.8', 'Test', 'password');
-- Connexion de Bob inscrite dans l'entreprise B
select public.record_access('bob@demo-b.test', 'login', 'bbbbbbbb-0000-0000-0000-000000000002', '203.0.113.11', 'Test', null);
-- Carla (membre de A et de B) : son échec est visible des deux ; sa déconnexion sans entreprise ne l'est d'aucune
select public.record_access('carla@cabinet.test', 'login_failed', null, '203.0.113.9', 'Test', 'password');
select public.record_access('carla@cabinet.test', 'logout', null, '203.0.113.9', 'Test', null);
-- Dan (adhésion à A inactive à ce stade) : son échec n'est pas montré à A
select public.record_access('dan@demo-a.test', 'login_failed', null, '203.0.113.10', 'Test', 'password');
-- Profil de l'auteur gardé au moment de l'action (décision du 05/12/2026) ; aucun pour une action automatique
insert into public.audit_log (tenant_id, user_id, action, entity, entity_id)
  values ('aaaaaaaa-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'update', 'test_profil', '1');
insert into public.audit_log (tenant_id, action, entity, entity_id)
  values ('aaaaaaaa-0000-0000-0000-000000000001', 'update', 'test_profil', '2');
-- Carla, membre de A et de B avec des profils différents : une ligne de A ne montre que son profil dans A
insert into public.roles (tenant_id, code, name) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'test_a', '{"fr":"Profil A","en":"Profile A"}'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'test_b', '{"fr":"Profil B","en":"Profile B"}');
insert into public.user_roles (tenant_id, user_id, role_id)
  select tenant_id, 'c3000000-0000-0000-0000-000000000003', id from public.roles where code in ('test_a', 'test_b');
insert into public.audit_log (tenant_id, user_id, action, entity, entity_id, actor_roles)
  values ('aaaaaaaa-0000-0000-0000-000000000001', 'c3000000-0000-0000-0000-000000000003', 'update', 'test_profil', '3',
          '[{"fr":"Faux profil","en":"Fake"}]');
select public.record_access('alice@demo-a.test', 'login', 'aaaaaaaa-0000-0000-0000-000000000001', null, null, null, 5, 15);
-- Dan (membre sans profil) : liste vide, distincte d'une action automatique
insert into public.audit_log (tenant_id, user_id, action, entity, entity_id)
  values ('aaaaaaaa-0000-0000-0000-000000000001', 'd4000000-0000-0000-0000-000000000004', 'update', 'test_profil', '4');
do $$ begin
  assert (select actor_roles from public.audit_log where entity = 'test_profil' and entity_id = '4') = '[]'::jsonb,
         'Personne sans profil : liste vide attendue';
  assert (select actor_roles from public.audit_log where entity = 'test_profil' and entity_id = '3')
         = '[{"fr":"Profil A","en":"Profile A"}]'::jsonb, 'Profil d''une autre entreprise ou profil fourni gardé';
  assert not exists (select 1 from public.access_log where event = 'login' and lock_max is not null),
         'Seuil gardé sur une connexion réussie';
end $$;
do $$ begin
  assert (select actor_roles from public.audit_log where entity = 'test_profil' and entity_id = '1')
         @> '[{"fr":"Administrateur"}]'::jsonb, 'Profil de l''auteur non gardé';
  assert (select actor_roles from public.audit_log where entity = 'test_profil' and entity_id = '2') is null,
         'Profil inventé pour une action automatique';
end $$;
do $$ begin
  begin
    perform public.record_access('alice@demo-a.test', 'login_failed', null, null, null, 'autre');
    assert false, 'Motif inconnu accepté';
  exception when check_violation then null; end;
end $$;

-- Alice, administratrice de A : voit ses échecs avec leur motif, pas ceux d'une adresse inconnue
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$ begin
  assert (select count(*) from public.audit_access(now() - interval '1 day', now() + interval '1 minute')
          where email = 'alice@demo-a.test' and event = 'login_failed' and reason = 'password') = 1, 'Échec d''Alice absent ou sans motif';
  assert (select count(*) from public.audit_access(now() - interval '1 day', now() + interval '1 minute')
          where event = 'locked' and reason = 'lockout' and lock_max = 5 and lock_minutes = 15) = 1, 'Blocage d''Alice absent ou sans seuil';
  assert not exists (select 1 from public.audit_access(now() - interval '1 day', now() + interval '1 minute')
          where email = 'inconnu@demo.test'), 'Adresse inconnue visible';
  assert exists (select 1 from public.audit_access(now() - interval '1 day', now() + interval '1 minute')
          where email = 'carla@cabinet.test' and event = 'login_failed'), 'Échec d''une membre de A absent';
  assert not exists (select 1 from public.audit_access(now() - interval '1 day', now() + interval '1 minute')
          where email = 'carla@cabinet.test' and event = 'logout'), 'Déconnexion sans entreprise visible';
  assert not exists (select 1 from public.audit_access(now() - interval '1 day', now() + interval '1 minute')
          where email = 'dan@demo-a.test'), 'Échec d''un membre inactif visible';
  assert not exists (select 1 from public.audit_access(now() - interval '1 day', now() + interval '1 minute')
          where email = 'bob@demo-b.test'), 'Ligne de l''entreprise B visible';
end $$;
reset role;

-- Bob, administrateur de B : ne voit pas les échecs d'Alice (membre de A seulement)
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","tenant_id":"bbbbbbbb-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
do $$ begin
  assert not exists (select 1 from public.audit_access(now() - interval '1 day', now() + interval '1 minute')
          where email = 'alice@demo-a.test'), 'Échecs d''une autre entreprise visibles';
  assert exists (select 1 from public.audit_access(now() - interval '1 day', now() + interval '1 minute')
          where email = 'carla@cabinet.test' and event = 'login_failed'), 'Échec d''une membre de B absent';
end $$;
reset role;

-- Dan, caissier de A sans le droit : refusé
update public.memberships set is_active = true where user_id = 'd4000000-0000-0000-0000-000000000004';
select set_config('request.jwt.claims', '{"sub":"d4000000-0000-0000-0000-000000000004","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$ begin
  begin
    perform public.audit_access(now() - interval '1 day', now());
    assert false, 'Le caissier lit le journal des connexions';
  exception when insufficient_privilege then null; end;
  begin
    perform public.record_access('x@demo.test', 'login', null, null, null, null);
    assert false, 'Le navigateur écrit au journal des accès';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
