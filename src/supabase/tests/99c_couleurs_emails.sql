-- Couleurs des e-mails (05/12/2026) : réservées à l'administrateur, versionnées, tracées, propres à chaque entreprise
begin;
\ir fixtures.sql
-- Alice, administratrice de A (fixture : core.settings.manage)
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$ begin
  assert public.email_theme() is null, 'Thème présent avant tout réglage';
  perform public.set_email_theme('{"palette":"custom","primary":"#0B296F","accent":"#0b009e"}');
  perform public.set_email_theme('{"palette":"smart","primary":"#16213a","accent":"#d19a2e"}');
  assert public.email_theme() ->> 'palette' = 'smart', 'Dernière version non lue';
  assert (select count(*) from public.config_versions cv join public.config_items ci on ci.id = cv.config_item_id where ci.code = 'email') = 2, 'Une version par changement attendue';
  assert (select count(*) from public.audit_log where entity = 'email_theme') = 2, 'Changement non tracé';
  assert (select old_value ->> 'primary' from public.audit_log where entity = 'email_theme' order by id desc limit 1) = '#0b296f',
         'Ancienne valeur absente du journal';
  begin perform public.set_email_theme('{"palette":"custom","primary":"red","accent":"#000000"}'); assert false, 'Couleur invalide acceptée';
  exception when check_violation then null; end;
  begin perform public.set_email_theme('{"palette":"autre","primary":"#000000","accent":"#000000"}'); assert false, 'Palette inconnue acceptée';
  exception when check_violation then null; end;
end $$;
reset role;
-- Bob, administrateur de B : ne voit pas le thème de A
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","tenant_id":"bbbbbbbb-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
do $$ begin
  assert public.email_theme() is null, 'Thème d''une autre entreprise visible';
end $$;
reset role;
-- Dan, caissier de A sans le droit : refusé
update public.memberships set is_active = true where user_id = 'd4000000-0000-0000-0000-000000000004';
select set_config('request.jwt.claims', '{"sub":"d4000000-0000-0000-0000-000000000004","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$ begin
  begin perform public.set_email_theme('{"palette":"smart","primary":"#16213a","accent":"#d19a2e"}'); assert false, 'Le caissier change les couleurs';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
