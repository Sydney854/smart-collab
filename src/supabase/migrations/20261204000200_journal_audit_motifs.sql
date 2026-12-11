-- Smart Collab — Journal d'audit, ajustements validés le 04/12/2026 (lot 1, étape 7.2 ; ENF-TRA-02)
-- * Motif d'une connexion échouée : nouvelle colonne access_log.reason, écrite par record_access.
-- * Échecs avant le choix de l'entreprise : l'échec d'un mot de passe est inscrit sans entreprise (on ne sait pas encore
--   laquelle). La fonction audit_access les montre à l'entreprise dont la personne est membre, sans dupliquer la ligne
--   (le verrouillage compte toujours une ligne par échec).

alter table public.access_log add column if not exists reason text
  check (reason in ('password', 'code', 'recovery', 'lockout'));

-- record_access reçoit le motif (nouvelle signature : l'ancienne est remplacée, appelée par le serveur seulement)
drop function if exists public.record_access(text, text, uuid, inet, text);
create function public.record_access(p_email text, p_event text, p_tenant uuid default null,
                                     p_ip inet default null, p_user_agent text default null, p_reason text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  insert into public.access_log (tenant_id, email, event, ip, user_agent, reason)
  values (p_tenant, lower(trim(p_email)), p_event, p_ip, left(p_user_agent, 300), p_reason);
  if p_event = 'login' then
    update public.users set last_login_at = now() where lower(email) = lower(trim(p_email));
  end if;
end $$;
revoke all on function public.record_access(text, text, uuid, inet, text, text) from public, anon, authenticated;
grant execute on function public.record_access(text, text, uuid, inet, text, text) to service_role;

-- Lecture du journal des connexions d'une période pour l'entreprise courante :
-- ses lignes, plus les lignes sans entreprise (échecs, blocages) des adresses e-mail de ses membres.
-- Réservé à core.audit.view ; 1001 lignes au plus (l'écran signale la coupure au-delà de 1000).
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
           or (a.tenant_id is null and a.email in (
                 select lower(u.email) from public.memberships m join public.users u on u.id = m.user_id
                 where m.tenant_id = t)))
    order by a.occurred_at desc
    limit 1001;
end $$;
create index if not exists access_log_email_idx on public.access_log (email, occurred_at);
revoke all on function public.audit_access(timestamptz, timestamptz) from public, anon;
grant execute on function public.audit_access(timestamptz, timestamptz) to authenticated;
