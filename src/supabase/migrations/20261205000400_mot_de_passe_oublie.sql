-- Smart Collab — Mot de passe oublié et e-mails envoyés par Smart Collab (décision Q1 du 05/12/2026 ;
-- fiches core.forgot-password et core.reset-password).
-- 1. Deux nouveaux événements au journal des accès : demande de lien et mot de passe changé.
-- 2. Limitation des demandes de lien (SEC-MO-07) : par adresse e-mail et par adresse réseau.
-- 3. Contenu de l'e-mail d'invitation, lu par la personne qui vient d'inviter (et elle seule).

alter table public.access_log drop constraint if exists access_log_event_check;
alter table public.access_log add constraint access_log_event_check
  check (event in ('login', 'login_failed', 'logout', 'role_changed', 'locked', 'password_reset_requested', 'password_changed'));

-- Trop de demandes de lien : 3 par adresse e-mail ou 10 par adresse réseau en 15 minutes (valeurs fixées ici,
-- réglables par l'entreprise avec Paramètres → Sécurité). En cas de doute, l'application refuse.
create or replace function public.reset_limited(p_email text, p_ip inet,
                                                p_max_email int default 3, p_max_ip int default 10, p_minutes int default 15)
returns boolean language sql stable security definer set search_path = '' as $$
  select
    (select count(*) from public.access_log a
      where a.event = 'password_reset_requested' and a.email = lower(trim(p_email))
        and a.occurred_at > now() - make_interval(mins => p_minutes)) >= p_max_email
    or (p_ip is not null and (select count(*) from public.access_log a
      where a.event = 'password_reset_requested' and a.ip = p_ip
        and a.occurred_at > now() - make_interval(mins => p_minutes)) >= p_max_ip)
$$;
revoke all on function public.reset_limited(text, inet, int, int, int) from public, anon, authenticated;
grant execute on function public.reset_limited(text, inet, int, int, int) to service_role;

-- E-mail d'invitation : invité, entreprise, profil (fr / en) et nom de la personne qui invite.
-- Seulement pour une invitation en attente, créée par la personne connectée, dans son entreprise courante.
create or replace function public.invitation_mail(p_token text)
returns table (email text, full_name text, locale text, company text, role_name jsonb, inviter text)
language sql stable security definer set search_path = '' as $$
  select i.email, i.full_name, i.locale, t.legal_name, r.name, u.full_name
  from public.invitations i
  join public.tenants t on t.id = i.tenant_id
  join public.roles r on r.tenant_id = i.tenant_id and r.id = i.role_id
  join public.users u on u.id = i.invited_by
  where i.token_hash = app.token_hash(p_token) and i.status = 'pending' and i.expires_at > now()
    and i.invited_by = auth.uid() and i.tenant_id = app.current_tenant()
$$;
revoke all on function public.invitation_mail(text) from public, anon;
grant execute on function public.invitation_mail(text) to authenticated;

-- Vérifier la limite et inscrire la demande d'un seul bloc (des demandes simultanées ne peuvent pas la contourner) :
-- verrou par adresse e-mail puis par adresse réseau, toujours dans cet ordre. Renvoie false si la limite est atteinte.
create or replace function public.claim_password_reset(p_email text, p_ip inet, p_tenant uuid default null, p_user_agent text default null)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('reset-email:' || lower(trim(p_email))));
  if p_ip is not null then
    perform pg_advisory_xact_lock(hashtext('reset-ip:' || host(p_ip)));
  end if;
  if public.reset_limited(p_email, p_ip) then
    return false;
  end if;
  perform public.record_access(p_email, 'password_reset_requested', p_tenant, p_ip, p_user_agent);
  return true;
end $$;
revoke all on function public.claim_password_reset(text, inet, uuid, text) from public, anon, authenticated;
grant execute on function public.claim_password_reset(text, inet, uuid, text) to service_role;
