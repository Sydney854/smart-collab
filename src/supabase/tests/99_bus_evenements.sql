-- Bus d'événements en arrière-plan et ponts (16_CONTRAT_APPLICATION.md § 4, 6, 9.3)
begin;
\ir fixtures.sql
update public.tenants set plan_id = 'business' where id in ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002');
insert into public.role_permissions (tenant_id, role_id, permission)
  select tenant_id, id, p from public.roles, unnest(array['core.apps.view', 'core.apps.manage']) p where code = 'admin' on conflict do nothing;

-- A installe Point de vente puis CRM : le pont « pos_crm » s'active seul
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$ begin
  perform public.install_app('pos');
  assert not exists (select 1 from public.bridge_installations where status = 'active'), 'Pont actif avec une seule application';
  perform public.install_app('crm');
  assert (select status from public.bridge_installations where bridge_id = 'pos_crm') = 'active', 'Pont pos_crm non activé';
  -- Une personne connectée ne peut ni écrire les livraisons ni lancer le traitement
  begin insert into public.event_deliveries (event_id, tenant_id, app_id) select id, tenant_id, 'core' from public.event_outbox limit 1;
    assert false, 'Livraison écrite directement'; exception when insufficient_privilege then null; end;
  begin perform app.process_outbox(10); assert false, 'Traitement lancé par une personne connectée';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Traitement en arrière-plan : chaque événement livré aux seules applications abonnées et installées
do $$
declare n int; ev uuid;
begin
  n := app.process_outbox(500);
  assert n >= 5, format('Événements traités : %s', n);  -- partners, inventory, finance, pos, crm
  assert not exists (select 1 from public.event_outbox where tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001' and processed_at is null),
    'Événement d''installation non traité';
  select id into ev from public.event_outbox where type = 'core.app.installed' and payload ->> 'app_id' = 'crm';
  -- core.app.installed : écouté par toutes les applications installées (core, partners, inventory, finance, pos, crm)
  assert (select array_agg(app_id order by app_id) from public.event_deliveries where event_id = ev)
         = array['core','crm','finance','inventory','partners','pos'], 'Livraisons de core.app.installed';
  -- Une application non installée (ventes) ne reçoit rien
  assert not exists (select 1 from public.event_deliveries where app_id = 'sales'), 'Application non installée abonnée';
  -- Rejouer ne crée pas de doublon
  assert app.process_outbox(500) = 0, 'Événement traité deux fois';
end $$;

-- Échec d'un abonné : relance espacée, autres événements non bloqués, mis de côté après 10 échecs, jamais supprimé
-- (réaction remplacée le temps du test : elle échoue pour « core.app.test_fail » ; la transaction est annulée à la fin)
create or replace function app.handle_event(p_app text, e public.event_outbox) returns void
language plpgsql volatile security definer set search_path = '' as $f$
begin
  if e.type = 'core.app.test_fail' then raise exception 'Échec simulé pour %', p_app; end if;
end $f$;
do $$
declare ev uuid; ok uuid;
begin
  insert into public.event_outbox (tenant_id, type, payload) values ('aaaaaaaa-0000-0000-0000-000000000001', 'core.app.test_fail', '{}') returning id into ev;
  insert into public.event_outbox (tenant_id, type, payload) values ('aaaaaaaa-0000-0000-0000-000000000001', 'inventory.stock.moved', '{}') returning id into ok;
  perform app.process_outbox(10);
  assert (select attempts from public.event_outbox where id = ev) = 1, 'Échec non compté';
  assert (select last_error from public.event_outbox where id = ev) like 'Échec simulé%', 'Erreur non gardée';
  assert (select next_attempt_at from public.event_outbox where id = ev) > now(), 'Relance non espacée';
  assert (select processed_at from public.event_outbox where id = ok) is not null, 'Un échec bloque les autres événements';
  assert not exists (select 1 from public.event_deliveries where event_id = ev), 'Livraison partielle gardée après échec';
  for i in 2..10 loop
    update public.event_outbox set next_attempt_at = now() where id = ev;
    perform app.process_outbox(10);
  end loop;
  assert (select parked_at from public.event_outbox where id = ev) is not null, 'Événement non mis de côté après 10 échecs';
  update public.event_outbox set next_attempt_at = now() where id = ev;
  perform app.process_outbox(10);
  assert (select attempts from public.event_outbox where id = ev) = 10, 'Événement mis de côté encore relancé';
  assert exists (select 1 from public.event_outbox where id = ev), 'Événement perdu';
end $$;

-- Désinstaller CRM : le pont s'archive ; l'autre entreprise ne voit ni livraisons ni ponts de A
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$ begin
  perform public.uninstall_app('crm', 'fin de l''essai');
  assert (select status from public.bridge_installations where bridge_id = 'pos_crm') = 'archived', 'Pont non archivé';
  perform public.install_app('crm');
  assert (select status from public.bridge_installations where bridge_id = 'pos_crm') = 'active', 'Pont non réactivé';
  -- Rejouer un événement mis de côté (administrateur)
  perform public.replay_event((select id from public.event_outbox where type = 'core.app.test_fail'));
  assert (select parked_at from public.event_outbox where type = 'core.app.test_fail') is null, 'Événement non remis en file';
end $$;
reset role;
do $$ begin
  assert exists (select 1 from public.audit_log where entity = 'bridge' and entity_id = 'pos_crm' and action = 'install'), 'Pont non tracé';
  assert exists (select 1 from public.audit_log where entity = 'event' and action = 'replay'), 'Relance non tracée';
end $$;
select set_config('sc.event_a', (select id::text from public.event_outbox where type = 'core.app.test_fail'), true);
update public.event_outbox set parked_at = now() where type = 'core.app.test_fail';
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","tenant_id":"bbbbbbbb-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
do $$ begin
  assert (select count(*) from public.event_deliveries) > 0, 'B ne voit pas ses propres livraisons';
  assert (select count(*) from public.bridge_installations) > 0, 'B ne voit pas ses propres ponts';
  assert (select count(*) from public.event_deliveries where tenant_id <> 'bbbbbbbb-0000-0000-0000-000000000002') = 0, 'B voit les livraisons de A';
  assert (select count(*) from public.bridge_installations where tenant_id <> 'bbbbbbbb-0000-0000-0000-000000000002') = 0, 'B voit les ponts de A';
  begin perform public.replay_event(current_setting('sc.event_a')::uuid); assert false, 'B rejoue un événement de A';
  exception when no_data_found or insufficient_privilege then null; end;
end $$;
reset role;
rollback;
