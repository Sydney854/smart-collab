-- Smart Collab — Bus d'événements, garde-fous (contrôle de sécurité de l'étape 7.1, 02/12/2026)
-- * l'échec simulé « test.fail » sort du code réel (les tests remplacent la réaction dans leur propre transaction) ;
-- * seule un événement mis de côté peut être relancé ;
-- * la file des événements (et ses messages d'erreur) n'est lisible qu'avec le droit « voir les applications ».

create or replace function app.handle_event(p_app text, e public.event_outbox) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  -- Au lot 1, les applications métier n'ont pas encore de réaction : la livraison est seulement enregistrée.
  -- Règle pour les lots suivants : une réaction doit pouvoir être rejouée sans effet en double.
  null;
end $$;

create or replace function app.event_targets(e public.event_outbox) returns setof text
language sql stable security definer set search_path = '' as $$
  select distinct s.app_id from public.event_subscriptions s
  join public.app_installations i on i.app_id = s.app_id and i.tenant_id = e.tenant_id and i.status = 'installed'
  where s.mode = 'async'
    and (s.event_type = e.type or (s.event_type like '%.*' and e.type like replace(s.event_type, '*', '%')))
$$;

create or replace function public.replay_event(p_event uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if app.current_tenant() is null or not app.has_permission('core.apps.manage') then
    raise exception 'Action non autorisée' using errcode = 'insufficient_privilege';
  end if;
  update public.event_outbox set parked_at = null, attempts = 0, next_attempt_at = now(), last_error = null
  where id = p_event and tenant_id = app.current_tenant() and processed_at is null and parked_at is not null;
  if not found then raise exception 'Événement introuvable' using errcode = 'no_data_found'; end if;
  insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id)
  values (app.current_tenant(), auth.uid(), 'core', 'replay', 'event', p_event::text);
end $$;

alter policy tenant_isolation on public.event_outbox
  using (tenant_id = (select app.current_tenant()) and app.has_permission('core.apps.view'))
  with check (tenant_id = (select app.current_tenant()) and app.has_permission('core.apps.view'));

revoke all on function app.handle_event(text, public.event_outbox) from public, anon, authenticated;
revoke all on function app.event_targets(public.event_outbox) from public, anon, authenticated;
revoke all on function public.replay_event(uuid) from public, anon;
grant execute on function public.replay_event(uuid) to authenticated;
