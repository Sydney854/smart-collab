-- Smart Collab — Couleurs des e-mails communs à toutes les entreprises (décision R1 du 05/12/2026) :
-- « mot de passe oublié » et « mot de passe modifié » partent avec la palette par défaut, personnalisable par
-- l'équipe Smart Collab seulement. Valeur rangée dans les réglages de la plateforme (app.settings, clé « email_theme »),
-- modifiés par l'éditeur Supabase ou par migration, jamais par une entreprise.
-- Exemple (équipe Smart Collab) :
--   insert into app.settings (key, value) values ('email_theme', '{"palette":"custom","primary":"#0b296f","accent":"#0b009e"}')
--   on conflict (key) do update set value = excluded.value;
-- Sans valeur : la palette par défaut de l'application.

create or replace function public.platform_email_theme()
returns jsonb language sql stable security definer set search_path = '' as $$
  select s.value from app.settings s where s.key = 'email_theme'
$$;
revoke all on function public.platform_email_theme() from public, anon, authenticated;
grant execute on function public.platform_email_theme() to service_role;
