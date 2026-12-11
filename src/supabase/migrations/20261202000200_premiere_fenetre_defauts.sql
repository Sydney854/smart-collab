-- Étape 6 (contrôle de cohérence) : comme dans la maquette validée, Administrateur et Gérant ouvrent le Tableau de bord par défaut
update public.roles set first_screen = 'dashboard' where first_screen is null and code in ('admin', 'manager');

create or replace function app.default_first_screen() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.first_screen is null then
    new.first_screen := case when new.code in ('cashier', 'seller_cashier') then 'pos'
                             when new.code = 'storekeeper' then 'stock'
                             when new.code in ('admin', 'manager') then 'dashboard' end;
  end if;
  return new;
end $$;
