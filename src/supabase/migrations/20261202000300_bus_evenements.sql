-- Smart Collab — Bus d'événements en arrière-plan et applications ponts (lot 1, étape 7.1 ; 16_CONTRAT_APPLICATION.md § 4, 6, 8)
-- * qui écoute quoi : catalogue des abonnements (§ 8) ; une application non installée n'est pas abonnée ;
-- * event_outbox traitée en arrière-plan : une livraison par application abonnée et installée, relances espacées,
--   jamais perdu (après 10 échecs : mis de côté, gardé, visible) ;
-- * ponts : s'installent seuls quand les deux applications sont présentes, s'archivent à la désinstallation de l'une ;
-- * planification : pg_cron toutes les 10 secondes sur Supabase (absent de la base de test locale : les tests appellent
--   directement app.process_outbox).

-- ─────────────────────────────────────────────
-- Abonnements (qui écoute quoi)
-- ─────────────────────────────────────────────
create table public.event_subscriptions (
  app_id      text not null references public.apps(id),
  event_type  text not null,            -- '*' : tous les événements du socle (core.app.installed / uninstalled)
  mode        text not null default 'async' check (mode in ('sync', 'async')),
  primary key (app_id, event_type)
);
alter table public.event_subscriptions enable row level security;
alter table public.event_subscriptions force row level security;
create policy event_subscriptions_read on public.event_subscriptions for select to authenticated using (true);
grant select on public.event_subscriptions to authenticated;

insert into public.event_subscriptions (app_id, event_type, mode) values
  -- « core.app.installed / uninstalled » : écouté par toutes les applications installées
  ('core','core.app.*','async'), ('partners','core.app.*','async'), ('inventory','core.app.*','async'),
  ('finance','core.app.*','async'), ('pos','core.app.*','async'), ('sales','core.app.*','async'),
  ('crm','core.app.*','async'), ('purchase','core.app.*','async'), ('transfers','core.app.*','async'),
  ('studio','core.app.*','async'), ('control','core.app.*','async'), ('accounting','core.app.*','async'),
  ('studio','inventory.stock.moved','async'), ('control','inventory.stock.moved','async'),
  ('accounting','inventory.count.validated','async'), ('control','inventory.count.validated','async'),
  ('finance','pos.session.opened','async'), ('control','pos.session.opened','async'),
  ('finance','pos.session.closed','async'), ('control','pos.session.closed','async'),
  ('inventory','pos.sale.validated','sync'), ('finance','pos.sale.validated','sync'),
  ('crm','pos.sale.validated','async'), ('accounting','pos.sale.validated','async'), ('studio','pos.sale.validated','async'),
  ('inventory','pos.sale.refunded','sync'), ('finance','pos.sale.refunded','sync'),
  ('crm','pos.sale.refunded','async'), ('accounting','pos.sale.refunded','async'),
  ('finance','sales.invoice.issued','async'), ('accounting','sales.invoice.issued','async'), ('crm','sales.invoice.issued','async'),
  ('finance','sales.payment.received','sync'), ('accounting','sales.payment.received','async'),
  ('inventory','purchase.receipt.validated','sync'), ('accounting','purchase.receipt.validated','async'),
  ('finance','purchase.payment.made','sync'), ('accounting','purchase.payment.made','async'),
  ('inventory','transfers.transfer.shipped','sync'),
  ('inventory','transfers.transfer.received','sync'), ('control','transfers.transfer.received','async'),
  ('accounting','finance.movement.recorded','async'), ('studio','finance.movement.recorded','async'),
  ('finance','accounting.period.closed','async'), ('sales','accounting.period.closed','async'), ('purchase','accounting.period.closed','async')
on conflict do nothing;

-- ─────────────────────────────────────────────
-- Suivi du traitement : relances et livraisons
-- ─────────────────────────────────────────────
alter table public.event_outbox
  add column next_attempt_at timestamptz not null default now(),
  add column last_error      text,
  add column parked_at       timestamptz;          -- mis de côté après trop d'échecs (gardé, jamais supprimé)
-- Index des événements à traiter (l'ancien index sur occurred_at reste, sans gêne)
create index event_outbox_retry_idx on public.event_outbox (next_attempt_at) where processed_at is null and parked_at is null;

-- Une ligne par application qui a reçu l'événement (preuve de livraison, rejouable sans doublon)
create table public.event_deliveries (
  event_id      uuid not null references public.event_outbox(id),
  tenant_id     uuid not null references public.tenants(id),
  app_id        text not null references public.apps(id),
  delivered_at  timestamptz not null default now(),
  primary key (event_id, app_id)
);
create index event_deliveries_tenant_idx on public.event_deliveries (tenant_id, delivered_at);
alter table public.event_deliveries enable row level security;
alter table public.event_deliveries force row level security;
-- Lecture : membres de l'entreprise qui voient les applications ; écriture : jamais par l'application (tâche de fond seulement)
create policy event_deliveries_read on public.event_deliveries for select to authenticated
  using (tenant_id = app.current_tenant() and app.has_permission('core.apps.view'));
grant select on public.event_deliveries to authenticated;

-- ─────────────────────────────────────────────
-- Applications ponts (§ 6) : sans menu, installées seules quand les deux applications sont présentes
-- ─────────────────────────────────────────────
create table public.app_bridges (
  id      text primary key,
  app_a   text not null references public.apps(id),
  app_b   text not null references public.apps(id),
  name    jsonb not null,
  effect  jsonb not null
);
alter table public.app_bridges enable row level security;
alter table public.app_bridges force row level security;
create policy app_bridges_read on public.app_bridges for select to authenticated using (true);
grant select on public.app_bridges to authenticated;

insert into public.app_bridges (id, app_a, app_b, name, effect) values
  ('sales_accounting',    'sales',    'accounting', '{"fr":"Ventes ↔ Comptabilité","en":"Sales ↔ Accounting"}',
     '{"fr":"Écritures de vente automatiques","en":"Automatic sales entries"}'),
  ('purchase_accounting', 'purchase', 'accounting', '{"fr":"Achats ↔ Comptabilité","en":"Purchasing ↔ Accounting"}',
     '{"fr":"Écritures d''achat automatiques","en":"Automatic purchase entries"}'),
  ('pos_crm',             'pos',      'crm',        '{"fr":"Point de vente ↔ CRM","en":"Point of sale ↔ CRM"}',
     '{"fr":"Historique et segment du client mis à jour à chaque ticket","en":"Customer history and segment updated with each receipt"}')
on conflict (id) do nothing;

create table public.bridge_installations (
  tenant_id     uuid not null references public.tenants(id),
  bridge_id     text not null references public.app_bridges(id),
  status        text not null check (status in ('active', 'archived')),
  activated_at  timestamptz not null default now(),
  archived_at   timestamptz,
  primary key (tenant_id, bridge_id)
);
alter table public.bridge_installations enable row level security;
alter table public.bridge_installations force row level security;
create policy bridge_installations_read on public.bridge_installations for select to authenticated
  using (tenant_id = app.current_tenant() and app.has_permission('core.apps.view'));
grant select on public.bridge_installations to authenticated;

-- Remet les ponts d'une entreprise en accord avec ses applications installées (même transaction que l'installation)
create or replace function app.sync_bridges(p_tenant uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare b record; on_both boolean; cur text;
begin
  for b in select * from public.app_bridges loop
    on_both := (select count(*) from public.app_installations i
                where i.tenant_id = p_tenant and i.status = 'installed' and i.app_id in (b.app_a, b.app_b)) = 2;
    select status into cur from public.bridge_installations where tenant_id = p_tenant and bridge_id = b.id;
    if on_both and cur is distinct from 'active' then
      insert into public.bridge_installations (tenant_id, bridge_id, status) values (p_tenant, b.id, 'active')
      on conflict (tenant_id, bridge_id) do update set status = 'active', activated_at = now(), archived_at = null;
      insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id)
      values (p_tenant, auth.uid(), 'core', 'install', 'bridge', b.id);
    elsif not on_both and cur = 'active' then
      update public.bridge_installations set status = 'archived', archived_at = now() where tenant_id = p_tenant and bridge_id = b.id;
      insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id)
      values (p_tenant, auth.uid(), 'core', 'uninstall', 'bridge', b.id);
    end if;
  end loop;
end $$;

-- Ponts déclenchés à chaque changement d'installation (installer, désinstaller, réinstaller, assistant)
create or replace function app.on_installation_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform app.sync_bridges(new.tenant_id);
  return null;
end $$;
create trigger app_installations_bridges after insert or update of status on public.app_installations
  for each row execute function app.on_installation_change();

-- ─────────────────────────────────────────────
-- Traitement en arrière-plan
-- ─────────────────────────────────────────────
-- Ce que fait une application qui reçoit un événement. Au lot 1, les applications métier n'ont pas encore de réaction
-- (elles arrivent avec leur lot) : la livraison est enregistrée. Un essai « test.fail » permet de vérifier les relances.
create or replace function app.handle_event(p_app text, e public.event_outbox) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if e.type = 'test.fail' then
    raise exception 'Échec simulé pour %', p_app;
  end if;
end $$;

-- Applications qui doivent recevoir l'événement : abonnées et installées dans l'entreprise
create or replace function app.event_targets(e public.event_outbox) returns setof text
language sql stable security definer set search_path = '' as $$
  select distinct s.app_id from public.event_subscriptions s
  join public.app_installations i on i.app_id = s.app_id and i.tenant_id = e.tenant_id and i.status = 'installed'
  where s.mode = 'async'
    and (s.event_type = e.type or (s.event_type like '%.*' and e.type like replace(s.event_type, '*', '%'))
         or e.type = 'test.fail')
$$;

-- Traite un lot d'événements en attente. Chaque événement est traité à part : un échec n'arrête pas les autres.
-- Relances : 30 s, 1 min, 2 min, 4 min… ; après 10 échecs, l'événement est mis de côté (gardé, visible, rejouable).
create or replace function app.process_outbox(p_batch int default 200) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare e public.event_outbox; target text; done int := 0;
begin
  for e in select * from public.event_outbox
           where processed_at is null and parked_at is null and next_attempt_at <= now()
           order by occurred_at limit p_batch for update skip locked loop
    begin
      for target in select app.event_targets(e) loop
        if not exists (select 1 from public.event_deliveries where event_id = e.id and app_id = target) then
          perform app.handle_event(target, e);
          insert into public.event_deliveries (event_id, tenant_id, app_id) values (e.id, e.tenant_id, target);
        end if;
      end loop;
      update public.event_outbox set processed_at = now(), attempts = attempts + 1, last_error = null where id = e.id;
      done := done + 1;
    exception when others then
      -- Tout le travail de cet événement est annulé ; il sera rejoué entier (les livraisons sont sans doublon)
      update public.event_outbox
        set attempts = attempts + 1, last_error = left(sqlerrm, 500),
            next_attempt_at = now() + make_interval(secs => 30 * power(2, least(attempts, 10))),
            parked_at = case when attempts + 1 >= 10 then now() end
        where id = e.id;
    end;
  end loop;
  return done;
end $$;

-- Remettre en file un événement mis de côté (administrateur, après correction)
create or replace function public.replay_event(p_event uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if app.current_tenant() is null or not app.has_permission('core.apps.manage') then
    raise exception 'Action non autorisée' using errcode = 'insufficient_privilege';
  end if;
  update public.event_outbox set parked_at = null, attempts = 0, next_attempt_at = now(), last_error = null
  where id = p_event and tenant_id = app.current_tenant() and processed_at is null;
  if not found then raise exception 'Événement introuvable' using errcode = 'no_data_found'; end if;
  insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id)
  values (app.current_tenant(), auth.uid(), 'core', 'replay', 'event', p_event::text);
end $$;

revoke all on function app.sync_bridges(uuid) from public, anon, authenticated;
revoke all on function app.on_installation_change() from public, anon, authenticated;
revoke all on function app.handle_event(text, public.event_outbox) from public, anon, authenticated;
revoke all on function app.event_targets(public.event_outbox) from public, anon, authenticated;
revoke all on function app.process_outbox(int) from public, anon, authenticated;
revoke all on function public.replay_event(uuid) from public, anon;
grant execute on function public.replay_event(uuid) to authenticated;

-- Ponts des entreprises déjà existantes (démonstration)
select app.sync_bridges(id) from public.tenants;

-- ─────────────────────────────────────────────
-- Planification (Supabase) : toutes les 10 secondes
-- ─────────────────────────────────────────────
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.unschedule('smart-collab-outbox') where exists (select 1 from cron.job where jobname = 'smart-collab-outbox');
    perform cron.schedule('smart-collab-outbox', '10 seconds', 'select app.process_outbox(200)');
  end if;
end $$;
