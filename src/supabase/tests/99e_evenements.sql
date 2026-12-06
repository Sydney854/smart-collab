-- Couleurs et icônes des événements (06/12/2026) : réservées à l'administrateur, versionnées, tracées, propres à chaque entreprise
begin;
\ir fixtures.sql
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$
declare
  c jsonb := '{"action":"#2f5bd3","evenement":"#0e7490","alerte":"#b45309","validation":"#7c3aed","succes":"#15803d","echec":"#b91c1c","neutre":"#475569"}';
  ok jsonb;
begin
  assert public.event_theme() is null, 'Réglage présent avant tout changement';
  ok := jsonb_build_object('colors', c, 'iconStyle', 'douce', 'icons', '{}'::jsonb, 'iconsLinked', true, 'iconColors', c);
  perform public.set_event_theme(ok);
  perform public.set_event_theme(ok || '{"iconStyle":"carre","icons":{"rupture":"package"}}');
  assert public.event_theme() ->> 'iconStyle' = 'carre', 'Dernière version non lue';
  assert (select count(*) from public.audit_log where entity = 'event_theme') = 2, 'Changement non tracé';
  begin perform public.set_event_theme(ok || jsonb_build_object('colors', c || '{"succes":"red"}')); assert false, 'Couleur invalide acceptée';
  exception when check_violation then null; end;
  begin perform public.set_event_theme(ok || '{"iconStyle":"pastille"}'); assert false, 'Style inconnu accepté';
  exception when check_violation then null; end;
  begin perform public.set_event_theme(ok || '{"icons":{"rupture":"<script>"}}'); assert false, 'Icône invalide acceptée';
  exception when check_violation then null; end;
  begin perform public.set_event_theme(ok || '{"autre":1}'); assert false, 'Clé inconnue acceptée';
  exception when check_violation then null; end;
  begin perform public.set_event_theme(ok - 'icons'); assert false, 'Rubrique manquante acceptée (icons)';
  exception when check_violation then null; end;
  begin perform public.set_event_theme(ok - 'iconsLinked'); assert false, 'Rubrique manquante acceptée (iconsLinked)';
  exception when check_violation then null; end;
end $$;
reset role;
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","tenant_id":"bbbbbbbb-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
do $$ begin
  assert public.event_theme() is null, 'Réglage d''une autre entreprise visible';
end $$;
reset role;
update public.memberships set is_active = true where user_id = 'd4000000-0000-0000-0000-000000000004';
select set_config('request.jwt.claims', '{"sub":"d4000000-0000-0000-0000-000000000004","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$ begin
  begin perform public.set_event_theme('{}'); assert false, 'Le caissier change les événements';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
