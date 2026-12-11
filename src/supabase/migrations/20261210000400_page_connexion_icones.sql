-- Smart Collab — Page de connexion : icônes des modules (décision du 10/12/2026)
-- Les tuiles de la page de connexion suivent le style et la palette choisis par défaut par l'entreprise
-- (Personnalisation → Icônes, clic droit) ; sans choix : Multicolore et Ivoire (repli fait par l'application).
-- Une seule lecture publique, limitée au nom et à ces deux choix d'une entreprise en essai ou active.
drop function if exists public.login_company(uuid);
create or replace function public.login_brand(p_tenant uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'company', te.legal_name,
    'iconStyle', d.definition ->> 'iconStyle',
    'iconPalette', d.definition ->> 'iconPalette')
  from public.tenants te
  left join lateral (
    select cv.definition from public.config_items ci
    join public.config_versions cv on cv.config_item_id = ci.id
    where ci.tenant_id = te.id and ci.app_id = 'core' and ci.kind = 'theme' and ci.code = 'appearance'
    order by cv.version desc limit 1
  ) d on true
  where te.id = p_tenant and te.status in ('trial', 'active')
$$;
revoke all on function public.login_brand(uuid) from public;
grant execute on function public.login_brand(uuid) to anon, authenticated;
