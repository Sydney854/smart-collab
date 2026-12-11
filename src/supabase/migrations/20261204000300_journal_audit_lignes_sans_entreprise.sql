-- Smart Collab — Journal d'audit : lignes sans entreprise (contrôle de sécurité du 04/12/2026, lot 1, étape 7.2)
-- Une ligne écrite avant le choix de l'entreprise n'est montrée à une entreprise que si :
-- * c'est un échec ou un blocage (une déconnexion ou une connexion faite ailleurs ne la regarde pas) ;
-- * la personne est un membre actif de cette entreprise.
-- Règle : l'échec d'une personne membre de plusieurs entreprises est visible de chacune (sécurité de son compte).
create or replace function public.audit_access(p_from timestamptz, p_to timestamptz)
returns table (id bigint, occurred_at timestamptz, email text, event text, reason text, ip inet, user_agent text)
language plpgsql stable security definer set search_path = '' as $$
declare t uuid := app.current_tenant();
begin
  if t is null or not app.has_permission('core.audit.view') then
    raise exception 'Action non autorisée' using errcode = 'insufficient_privilege';
  end if;
  return query
    select a.id, a.occurred_at, a.email, a.event, a.reason, a.ip, a.user_agent
    from public.access_log a
    where a.occurred_at between p_from and p_to
      and (a.tenant_id = t
           or (a.tenant_id is null and a.event in ('login_failed', 'locked') and a.email in (
                 select lower(u.email) from public.memberships m join public.users u on u.id = m.user_id
                 where m.tenant_id = t and m.is_active)))
    order by a.occurred_at desc
    limit 1001;
end $$;
revoke all on function public.audit_access(timestamptz, timestamptz) from public, anon;
grant execute on function public.audit_access(timestamptz, timestamptz) to authenticated;
