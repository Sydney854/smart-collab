-- Page de connexion (10/12/2026) : réglage réservé à l'administrateur, versionné, tracé ; images seulement dans le
-- dossier de son entreprise ; lecture publique limitée à l'affichage d'une entreprise active
begin;
\ir fixtures.sql
insert into storage.buckets (id, name, public) values ('login-images', 'login-images', true) on conflict (id) do nothing;
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$
declare
  img text := 'aaaaaaaa-0000-0000-0000-000000000001/11111111-1111-1111-1111-111111111111.jpg';
begin
  assert public.login_page('aaaaaaaa-0000-0000-0000-000000000001') is null, 'Page présente avant tout réglage';
  -- Dépôt d'une image dans le dossier de son entreprise : accepté ; dans celui d'une autre : refusé
  insert into storage.objects (bucket_id, name) values ('login-images', img);
  begin
    insert into storage.objects (bucket_id, name) values ('login-images', 'bbbbbbbb-0000-0000-0000-000000000002/x.jpg');
    assert false, 'Image déposée dans le dossier d''une autre entreprise';
  exception when insufficient_privilege then null; end;
  -- Nom libre ou type non prévu dans son propre dossier : refusé
  begin
    insert into storage.objects (bucket_id, name) values ('login-images', 'aaaaaaaa-0000-0000-0000-000000000001/page.html');
    assert false, 'Fichier au nom libre déposé';
  exception when insufficient_privilege then null; end;
  perform public.set_login_page(jsonb_build_object('mode', 'images', 'images', jsonb_build_array(img), 'delay', 5, 'veil', 40));
  assert public.login_page('aaaaaaaa-0000-0000-0000-000000000001') ->> 'mode' = 'images', 'Réglage non enregistré';
  perform public.set_login_page('{"mode":"modules","groups":[["sales","pos","stock"],["finance","accounting"]]}');
  assert jsonb_array_length(public.login_page('aaaaaaaa-0000-0000-0000-000000000001') -> 'groups') = 2, 'Groupes non enregistrés';
  assert (select count(*) from public.audit_log where entity = 'login_page') = 2, 'Changement non tracé';
  perform public.set_appearance_default('iconStyle', 'grad');
  -- Refus : mode inconnu, image absente ou d'une autre entreprise, trop d'images, groupe vide, durée hors limites
  begin perform public.set_login_page('{"mode":"video"}'); assert false, 'Mode inconnu accepté';
  exception when check_violation then null; end;
  begin perform public.set_login_page('{"mode":"images","images":["aaaaaaaa-0000-0000-0000-000000000001/22222222-2222-2222-2222-222222222222.jpg"]}');
    assert false, 'Image absente acceptée';
  exception when check_violation then null; end;
  begin perform public.set_login_page('{"mode":"images","images":["bbbbbbbb-0000-0000-0000-000000000002/11111111-1111-1111-1111-111111111111.jpg"]}');
    assert false, 'Image d''une autre entreprise acceptée';
  exception when check_violation then null; end;
  begin perform public.set_login_page(jsonb_build_object('mode', 'images', 'images', (select jsonb_agg(img) from generate_series(1, 11))));
    assert false, 'Plus de 10 images acceptées';
  exception when check_violation then null; end;
  begin perform public.set_login_page('{"mode":"modules","groups":[[]]}'); assert false, 'Groupe vide accepté';
  exception when check_violation then null; end;
  begin perform public.set_login_page('{"mode":"modules","groups":[["sales"]],"delay":21}'); assert false, 'Durée trop longue acceptée';
  exception when check_violation then null; end;
  begin perform public.set_login_page('{"mode":"modules","groups":[["sales"]],"delay":3}'); assert false, 'Durée de 3 s acceptée';
  exception when check_violation then null; end;
  begin perform public.set_login_page('{"mode":"modules","groups":[["sales"]],"delay":1}'); assert false, 'Durée trop courte acceptée';
  exception when check_violation then null; end;
end $$;
reset role;
-- Visiteur sans session (page de connexion) : lit l'affichage, ne peut rien écrire
set local role anon;
select set_config('request.jwt.claims', '', true);
do $$ begin
  assert public.login_page('aaaaaaaa-0000-0000-0000-000000000001') ->> 'mode' = 'modules', 'Page illisible avant connexion';
  assert public.login_brand('aaaaaaaa-0000-0000-0000-000000000001') ->> 'company' = 'Boutique Démo A', 'Nom de l''entreprise illisible avant connexion';
  assert public.login_brand('aaaaaaaa-0000-0000-0000-000000000001') ->> 'iconStyle' = 'grad', 'Style d''icônes par défaut de l''entreprise non lu';
  assert public.login_brand('00000000-0000-0000-0000-000000000000') is null, 'Entreprise inconnue lue';
  begin perform public.set_login_page('{"mode":"current"}'); assert false, 'Visiteur sans session a modifié la page';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Autre entreprise : sa propre page, sans toucher à celle de l'entreprise A ; ne voit pas ses fichiers
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","tenant_id":"bbbbbbbb-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
do $$ begin
  perform public.set_login_page('{"mode":"current"}');
  assert public.login_page('bbbbbbbb-0000-0000-0000-000000000002') ->> 'mode' = 'current', 'Page de B non enregistrée';
  assert public.login_page('aaaaaaaa-0000-0000-0000-000000000001') ->> 'mode' = 'modules', 'B a modifié la page de A';
  assert (select count(*) from storage.objects where bucket_id = 'login-images') = 0, 'B voit les images de A';
  delete from storage.objects where bucket_id = 'login-images';
end $$;
reset role;
do $$ begin
  assert (select count(*) from storage.objects where bucket_id = 'login-images') = 1, 'B a retiré une image de A';
end $$;
-- Caissier de l'entreprise A : ni réglage, ni dépôt d'image
update public.memberships set is_active = true where user_id = 'd4000000-0000-0000-0000-000000000004';
select set_config('request.jwt.claims', '{"sub":"d4000000-0000-0000-0000-000000000004","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$ begin
  begin perform public.set_login_page('{"mode":"current"}'); assert false, 'Le caissier change la page';
  exception when insufficient_privilege then null; end;
  begin
    insert into storage.objects (bucket_id, name) values ('login-images', 'aaaaaaaa-0000-0000-0000-000000000001/33333333-3333-3333-3333-333333333333.png');
    assert false, 'Le caissier dépose une image';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
