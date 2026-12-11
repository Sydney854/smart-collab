-- Smart Collab — Journal d'audit : contrôle de sécurité du 05/12/2026 (lot 1, étape 7.2)
-- * Les profils de l'auteur sont toujours recalculés par la base (une valeur fournie par l'appelant est ignorée).
-- * Le seuil et la durée ne sont gardés que pour un blocage.
create or replace function app.audit_actor_roles() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.actor_roles := null;
  if new.user_id is not null then
    select coalesce(jsonb_agg(r.name order by r.code), '[]'::jsonb) into new.actor_roles
    from public.user_roles ur
    join public.roles r on r.tenant_id = ur.tenant_id and r.id = ur.role_id
    where ur.tenant_id = new.tenant_id and ur.user_id = new.user_id;
  end if;
  return new;
end $$;
revoke all on function app.audit_actor_roles() from public, anon, authenticated;

create or replace function public.record_access(p_email text, p_event text, p_tenant uuid default null,
                                                p_ip inet default null, p_user_agent text default null, p_reason text default null,
                                                p_lock_max int default null, p_lock_minutes int default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  insert into public.access_log (tenant_id, email, event, ip, user_agent, reason, lock_max, lock_minutes)
  values (p_tenant, lower(trim(p_email)), p_event, p_ip, left(p_user_agent, 300), p_reason,
          case when p_event = 'locked' then p_lock_max end, case when p_event = 'locked' then p_lock_minutes end);
  if p_event = 'login' then
    update public.users set last_login_at = now() where lower(email) = lower(trim(p_email));
  end if;
end $$;
revoke all on function public.record_access(text, text, uuid, inet, text, text, int, int) from public, anon, authenticated;
grant execute on function public.record_access(text, text, uuid, inet, text, text, int, int) to service_role;
