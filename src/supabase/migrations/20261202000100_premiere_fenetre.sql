-- Étape 6 du lot 1 : première fenêtre après la connexion (décision A2 du 02/12/2026).
-- Réglée par profil (Paramètres → Profils et droits), ajustable par personne par l'administrateur
-- (fiche Collaborateur). Ordre : choix de la personne → profil → dernier écran ouvert (sur l'appareil) → Tableau de bord.
-- Un écran retiré ou interdit est sauté côté application (liste des écrans permis), avec un message.

-- Clé d'écran : lettres minuscules, chiffres et tirets (ex. « pos », « stock », « dashboard »)
create or replace function app.is_screen_key(p text) returns boolean
language sql immutable set search_path = '' as $$
  select p is not null and p ~ '^[a-z][a-z0-9-]{0,39}$'
$$;

alter table public.roles add column first_screen text check (first_screen is null or app.is_screen_key(first_screen));
alter table public.memberships add column first_screen text check (first_screen is null or app.is_screen_key(first_screen));

-- Valeurs proposées selon le métier : la caisse pour les caissiers, le stock pour les magasiniers
update public.roles set first_screen = 'pos' where first_screen is null and code in ('cashier', 'seller_cashier');
update public.roles set first_screen = 'stock' where first_screen is null and code in ('storekeeper');

-- Profil : réservé à core.roles.manage ; null = pas de choix (on passe à l'étape suivante)
create or replace function public.set_role_first_screen(p_role uuid, p_screen text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare t uuid := app.current_tenant(); old text; v text := nullif(trim(coalesce(p_screen, '')), '');
begin
  if t is null or not app.has_permission('core.roles.manage') then
    raise exception 'Action non autorisée' using errcode = 'insufficient_privilege';
  end if;
  if v is not null and not app.is_screen_key(v) then
    raise exception 'Écran inconnu' using errcode = 'check_violation';
  end if;
  select first_screen into old from public.roles where id = p_role and tenant_id = t;
  if not found then raise exception 'Rôle inconnu' using errcode = 'no_data_found'; end if;
  update public.roles set first_screen = v where id = p_role and tenant_id = t;
  insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id, old_value, new_value)
  values (t, auth.uid(), 'core', 'update', 'role', p_role::text, jsonb_build_object('first_screen', old), jsonb_build_object('first_screen', v));
end $$;

-- Personne : réservé à core.users.manage ; null = « comme son profil »
create or replace function public.set_member_first_screen(p_user uuid, p_screen text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare t uuid := app.current_tenant(); old text; v text := nullif(trim(coalesce(p_screen, '')), '');
begin
  if t is null or not app.has_permission('core.users.manage') then
    raise exception 'Action non autorisée' using errcode = 'insufficient_privilege';
  end if;
  if v is not null and not app.is_screen_key(v) then
    raise exception 'Écran inconnu' using errcode = 'check_violation';
  end if;
  select first_screen into old from public.memberships where tenant_id = t and user_id = p_user;
  if not found then raise exception 'Personne inconnue' using errcode = 'no_data_found'; end if;
  update public.memberships set first_screen = v where tenant_id = t and user_id = p_user;
  insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id, old_value, new_value)
  values (t, auth.uid(), 'core', 'update', 'membership', p_user::text, jsonb_build_object('first_screen', old), jsonb_build_object('first_screen', v));
end $$;

-- Ce que la personne connectée doit voir en premier : son choix, puis ceux de ses profils actifs (ordre du nom de code)
create or replace function public.my_first_screens() returns table (person text, roles text[])
language sql stable security definer set search_path = '' as $$
  select
    (select m.first_screen from public.memberships m where m.tenant_id = app.current_tenant() and m.user_id = auth.uid() and m.is_active),
    coalesce((select array_agg(r.first_screen order by r.code) from public.user_roles ur
              join public.roles r on r.id = ur.role_id and r.tenant_id = ur.tenant_id and r.is_active
              where ur.tenant_id = app.current_tenant() and ur.user_id = auth.uid() and r.first_screen is not null), '{}')
$$;

revoke all on function public.set_role_first_screen(uuid, text) from public, anon;
revoke all on function public.set_member_first_screen(uuid, text) from public, anon;
revoke all on function public.my_first_screens() from public, anon;
grant execute on function public.set_role_first_screen(uuid, text) to authenticated;
grant execute on function public.set_member_first_screen(uuid, text) to authenticated;
grant execute on function public.my_first_screens() to authenticated;

-- Profils créés plus tard (assistant, nouvelles entreprises) : même valeur proposée selon le code
create or replace function app.default_first_screen() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.first_screen is null then
    new.first_screen := case when new.code in ('cashier', 'seller_cashier') then 'pos' when new.code = 'storekeeper' then 'stock' end;
  end if;
  return new;
end $$;
create trigger roles_default_first_screen before insert on public.roles for each row execute function app.default_first_screen();
