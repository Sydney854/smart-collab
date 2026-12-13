-- Choix par défaut de l'entreprise (clic droit, 07/12/2026) : réservés à l'administrateur, versionnés, tracés,
-- propres à chaque entreprise, lisibles par toute personne de l'entreprise
begin;
\ir fixtures.sql
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  assert public.appearance_defaults() is null, 'Choix par défaut présents avant tout changement';
  perform public.set_appearance_default('iconStyle', 'multi');
  perform public.set_appearance_default('textSize', 'l');
  -- Couleur de sélection (08/12/2026) : réglage accepté, puis retiré
  perform public.set_appearance_default('selection', 'blue');
  assert public.appearance_defaults() ->> 'selection' = 'blue', 'Couleur de sélection non enregistrée';
  perform public.set_appearance_default('selection', null);
  -- Style des icônes d'événements (08/12/2026) : réglage accepté, puis retiré
  perform public.set_appearance_default('eventIconStyle', 'carre');
  assert public.appearance_defaults() ->> 'eventIconStyle' = 'carre', 'Style des icônes d''événements non enregistré';
  perform public.set_appearance_default('eventIconStyle', null);
  perform public.set_appearance_default('pageWidth', 'comfort');
  assert public.appearance_defaults() ->> 'pageWidth' = 'comfort', 'Largeur des écrans non enregistrée';
  perform public.set_appearance_default('pageWidth', null);
  assert public.appearance_defaults() = '{"iconStyle":"multi","textSize":"l"}'::jsonb, 'Choix par défaut mal enregistrés';
  -- Retour à la valeur d'origine pour un seul réglage
  perform public.set_appearance_default('iconStyle', null);
  assert public.appearance_defaults() = '{"textSize":"l"}'::jsonb, 'Retour à l''origine non appliqué';
  assert (select count(*) from public.audit_log where entity = 'appearance_defaults') = 7, 'Changement non tracé';
  assert (select new_value from public.audit_log where entity = 'appearance_defaults' and entity_id = 'textSize') = '{"textSize":"l"}'::jsonb, 'Trace incomplète';
  begin perform public.set_appearance_default('autre', 'x'); assert false, 'Réglage inconnu accepté';
  exception when check_violation then null; end;
  begin perform public.set_appearance_default('font', '<script>'); assert false, 'Valeur invalide acceptée';
  exception when check_violation then null; end;
  begin perform public.set_appearance_default(null, 'l'); assert false, 'Réglage vide accepté';
  exception when check_violation then null; end;
end $$;
reset role;
-- Autre entreprise : ne voit pas ces choix
select set_config('request.jwt.claims', '{"sub":"b2000000-0000-0000-0000-000000000002","tenant_id":"bbbbbbbb-0000-0000-0000-000000000002","role":"authenticated"}', true);
set local role authenticated;
do $$ begin
  assert public.appearance_defaults() is null, 'Choix par défaut d''une autre entreprise visibles';
  -- Son administrateur écrit ses propres choix, sans toucher à ceux de l'entreprise A
  perform public.set_appearance_default('textSize', 's');
  assert public.appearance_defaults() = '{"textSize":"s"}'::jsonb, 'Choix de l''entreprise B mal enregistrés';
end $$;
reset role;
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$ begin
  assert public.appearance_defaults() = '{"textSize":"l"}'::jsonb, 'Une autre entreprise a modifié les choix par défaut';
end $$;
reset role;
-- Caissier de la même entreprise : lit les choix par défaut, ne peut pas les changer
update public.memberships set is_active = true where user_id = 'd4000000-0000-0000-0000-000000000004';
select set_config('request.jwt.claims', '{"sub":"d4000000-0000-0000-0000-000000000004","tenant_id":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$ begin
  assert public.appearance_defaults() ->> 'textSize' = 'l', 'Le caissier ne lit pas les choix par défaut';
  begin perform public.set_appearance_default('textSize', 'xl'); assert false, 'Le caissier change les choix par défaut';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
