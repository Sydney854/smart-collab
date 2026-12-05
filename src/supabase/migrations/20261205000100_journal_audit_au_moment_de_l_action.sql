-- Smart Collab — Journal d'audit : les faits tels qu'ils étaient au moment de l'action (décision du 05/12/2026, lot 1, étape 7.2)
-- * audit_log.actor_roles : noms des profils de l'auteur au moment de l'action (fr / en), remplis par la base à chaque
--   nouvelle ligne ; les lignes écrites avant restent vides (l'écran montre alors le profil actuel).
-- * access_log.lock_max / lock_minutes : seuil et durée appliqués lors d'un blocage, fournis par le serveur.

alter table public.audit_log add column if not exists actor_roles jsonb;
alter table public.access_log
  add column if not exists lock_max smallint check (lock_max between 1 and 100),
  add column if not exists lock_minutes smallint check (lock_minutes between 1 and 1440);

-- Profils de l'auteur, pris au moment de l'écriture (quel que soit le code qui écrit au journal)
create or replace function app.audit_actor_roles() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is not null and new.actor_roles is null then
    select coalesce(jsonb_agg(r.name order by r.code), '[]'::jsonb) into new.actor_roles
    from public.user_roles ur
    join public.roles r on r.tenant_id = ur.tenant_id and r.id = ur.role_id
    where ur.tenant_id = new.tenant_id and ur.user_id = new.user_id;
  end if;
  return new;
end $$;
revoke all on function app.audit_actor_roles() from public, anon, authenticated;
drop trigger if exists audit_log_actor_roles on public.audit_log;
create trigger audit_log_actor_roles before insert on public.audit_log
  for each row execute function app.audit_actor_roles();

-- record_access : seuil et durée du blocage (nouvelle signature, appelée par le serveur seulement)
drop function if exists public.record_access(text, text, uuid, inet, text, text);
create function public.record_access(p_email text, p_event text, p_tenant uuid default null,
                                     p_ip inet default null, p_user_agent text default null, p_reason text default null,
                                     p_lock_max int default null, p_lock_minutes int default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  insert into public.access_log (tenant_id, email, event, ip, user_agent, reason, lock_max, lock_minutes)
  values (p_tenant, lower(trim(p_email)), p_event, p_ip, left(p_user_agent, 300), p_reason, p_lock_max, p_lock_minutes);
  if p_event = 'login' then
    update public.users set last_login_at = now() where lower(email) = lower(trim(p_email));
  end if;
end $$;
revoke all on function public.record_access(text, text, uuid, inet, text, text, int, int) from public, anon, authenticated;
grant execute on function public.record_access(text, text, uuid, inet, text, text, int, int) to service_role;

-- Lecture des connexions : même règle que le 04/12 (échecs des membres actifs), avec le seuil et la durée
drop function if exists public.audit_access(timestamptz, timestamptz);
create function public.audit_access(p_from timestamptz, p_to timestamptz)
returns table (id bigint, occurred_at timestamptz, email text, event text, reason text, ip inet, user_agent text,
               lock_max smallint, lock_minutes smallint)
language plpgsql stable security definer set search_path = '' as $$
declare t uuid := app.current_tenant();
begin
  if t is null or not app.has_permission('core.audit.view') then
    raise exception 'Action non autorisée' using errcode = 'insufficient_privilege';
  end if;
  return query
    select a.id, a.occurred_at, a.email, a.event, a.reason, a.ip, a.user_agent, a.lock_max, a.lock_minutes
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
