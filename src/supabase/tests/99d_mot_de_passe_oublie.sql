-- Mot de passe oublié et e-mail d'invitation (05/12/2026) : limitation des demandes de lien,
-- nouveaux événements du journal des accès, contenu de l'invitation lisible par l'invitant seulement
begin;
\ir fixtures.sql
-- 1. Limitation : 3 demandes par adresse e-mail, 10 par adresse réseau, en 15 minutes
do $$ begin
  assert not public.reset_limited('alice@demo-a.test', '203.0.113.7'), 'Limité sans aucune demande';
  for i in 1..3 loop
    perform public.record_access('alice@demo-a.test', 'password_reset_requested', null, '203.0.113.7');
  end loop;
  assert public.reset_limited(' Alice@Demo-A.test ', '198.51.100.1'), 'Pas de limite par adresse e-mail';
  assert not public.reset_limited('autre@demo-a.test', '198.51.100.1'), 'Une autre adresse est bloquée à tort';
  for i in 1..7 loop
    perform public.record_access(format('p%s@demo-a.test', i), 'password_reset_requested', null, '203.0.113.7');
  end loop;
  assert public.reset_limited('nouvelle@demo-a.test', '203.0.113.7'), 'Pas de limite par adresse réseau';
  -- Vérifier et inscrire d'un seul bloc : 3 demandes acceptées, la 4e refusée et non inscrite
  assert public.claim_password_reset('carla@demo-a.test', '192.0.2.5'), '1re demande refusée';
  assert public.claim_password_reset('carla@demo-a.test', '192.0.2.5'), '2e demande refusée';
  assert public.claim_password_reset('carla@demo-a.test', '192.0.2.5'), '3e demande refusée';
  assert not public.claim_password_reset('carla@demo-a.test', '192.0.2.5'), '4e demande acceptée';
  assert (select count(*) from public.access_log where email = 'carla@demo-a.test') = 3, 'Demande refusée inscrite ou demande manquante';
  perform public.record_access('alice@demo-a.test', 'password_changed', 'aaaaaaaa-0000-0000-0000-000000000001');
  assert (select count(*) from public.access_log where event = 'password_changed') = 1, 'Changement de mot de passe non tracé';
  -- Couleurs des e-mails communs (R1) : vides par défaut, réglées par l'équipe Smart Collab dans app.settings
  assert public.platform_email_theme() is null, 'Couleurs de plateforme présentes sans réglage';
  insert into app.settings (key, value) values ('email_theme', '{"palette":"smart","primary":"#16213a","accent":"#d19a2e"}');
  assert public.platform_email_theme() ->> 'palette' = 'smart', 'Couleurs de plateforme non lues';
end $$;
-- Fonction réservée au serveur
set local role authenticated;
do $$ begin
  begin perform public.reset_limited('alice@demo-a.test', null); assert false, 'reset_limited ouvert aux comptes connectés';
  exception when insufficient_privilege then null; end;
  begin perform public.claim_password_reset('alice@demo-a.test', null); assert false, 'claim_password_reset ouvert aux comptes connectés';
  exception when insufficient_privilege then null; end;
  begin perform public.platform_email_theme(); assert false, 'Couleurs de la plateforme lisibles par une entreprise';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- 2. Contenu de l'e-mail d'invitation : seulement l'invitant, dans son entreprise
insert into public.role_permissions (tenant_id, role_id, permission)
  select tenant_id, id, p from public.roles, unnest(array['core.users.invite', 'core.roles.manage']) p
  where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001' and code = 'admin';
create temporary table tok(v text) on commit drop;
grant all on tok to authenticated;
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$
declare r uuid; t text; m record;
begin
  select id into r from public.roles where code = 'admin';
  t := public.create_invitation('invitee@demo-a.test', 'Nouvelle Personne', r, 'en');
  insert into tok values (t);
  select * into m from public.invitation_mail(t);
  assert m.email = 'invitee@demo-a.test' and m.locale = 'en' and m.company is not null and m.inviter is not null
         and m.role_name ? 'fr', 'Contenu de l''invitation incomplet';
  assert (select count(*) from public.invitation_mail('faux')) = 0, 'Un lien faux renvoie une invitation';
end $$;
reset role;
-- Bob, administrateur de B : ne lit pas l'invitation de A, même avec le lien
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","tenant_id":"bbbbbbbb-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
do $$ begin
  assert (select count(*) from public.invitation_mail((select v from tok))) = 0, 'Invitation d''une autre entreprise lisible';
end $$;
reset role;
-- Sans connexion : refusé
set local role anon;
do $$ begin
  begin perform public.invitation_mail('x'); assert false, 'invitation_mail ouvert sans connexion';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
