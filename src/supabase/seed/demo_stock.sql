-- Smart Collab — Données de démonstration du lot 2 : tiers, sites, catalogue et stock d'ouverture (FICTIVES)
-- Construites sur le MODÈLE d'un tableau de bord de commerce multi-sites fourni par la cheffe de projet (13/12/2026) :
-- même forme (entrepôt central qui reçoit + boutiques, 11 familles et leurs sous-familles, fournisseurs et déposants
-- en dépôt-vente, attributs genre / couleur / taille / contenance / grammage, prix d'achat HT et prix de vente,
-- coefficients et quantités du même ordre). AUCUNE valeur du fichier n'est reprise : noms, codes, sites, fournisseurs,
-- prix et quantités sont inventés et tirés au hasard (tirage reproductible).
-- À n'appliquer que sur une base de développement ou de démonstration (réglage allow_demo_data), après demo.sql.
-- Réexécutable : une entreprise qui a déjà des produits n'est pas touchée.
-- Le journal automatique est suspendu pendant le chargement (des milliers de lignes) et remplacé par UNE ligne de synthèse.

create or replace function pg_temp.ean13(p12 text) returns text language sql immutable as $$
  select p12 || ((10 - (sum(substr(p12, i, 1)::int * case when i % 2 = 0 then 3 else 1 end) % 10)) % 10)::text
  from generate_series(1, 12) i
$$;

do $$
declare
  t_retail uuid := 'a0000000-0000-4000-8000-0000000000a1';
  t_multi  uuid := 'a0000000-0000-4000-8000-0000000000b2';
  tbl text;
  audited text[] := array['partners','locations','categories','brands','units','products','product_variants','site_prices','stock_moves'];
  cfg record; t uuid; n_products int;
  fam record; sub_id uuid; fam_id uuid;
  sup uuid[]; supc boolean[]; brand_ids uuid[]; unit_pce uuid; unit_paire uuid; unit_kg uuid; unit_l uuid; unit_lot uuid;
  site_ids uuid[]; site_central uuid; i int; j int; k int; pid uuid; vid uuid; fi int; nm text; sub_ids uuid[];
  cost numeric; price numeric; coef numeric; nvar int; attrs jsonb; s uuid; q int; seq int := 0; unit_id uuid;
  sizes text[]; colors text[] := array['Noir','Blanc','Bleu nuit','Rouge','Vert','Or','Beige','Rose','Marron','Multicolore'];
  -- Familles (forme du modèle : 11 familles, poids et nombre de sous-familles semblables) ; noms génériques
  families jsonb := '[
    {"n":"Vêtements","w":38,"subs":["Robes","Chemises","Pantalons","Jupes","Ensembles","Boubous","Tuniques","Vestes","Tee-shirts","Enfants","Pagnes cousus","Accessoires de mode"],"items":["Robe","Chemise","Pantalon","Jupe","Ensemble","Boubou","Tunique","Veste","Tee-shirt","Kimono"],"attr":"taille"},
    {"n":"Bijoux","w":12,"subs":["Colliers","Bracelets","Boucles d''oreilles","Bagues","Parures","Chevillères","Broches","Perles","Montres"],"items":["Collier","Bracelet","Boucles","Bague","Parure","Chevillère","Broche","Sautoir"],"attr":"couleur"},
    {"n":"Sacs et maroquinerie","w":12,"subs":["Sacs à main","Pochettes","Cabas","Portefeuilles","Sacs à dos","Ceintures","Trousses","Bagagerie"],"items":["Sac","Pochette","Cabas","Portefeuille","Sac à dos","Ceinture","Trousse"],"attr":"couleur"},
    {"n":"Cosmétique et bien-être","w":9,"subs":["Savons","Beurres et huiles","Soins du visage","Soins des cheveux","Parfums","Bougies","Accessoires beauté","Coffrets"],"items":["Savon","Beurre de karité","Huile","Crème","Shampooing","Parfum","Bougie","Gommage"],"attr":"contenance"},
    {"n":"Décoration","w":8,"subs":["Statuettes","Masques","Paniers","Tableaux","Vannerie","Luminaires","Coussins"],"items":["Statuette","Masque","Panier","Tableau","Corbeille","Lampe","Coussin"],"attr":null},
    {"n":"Chaussures","w":7,"subs":["Sandales","Mules","Escarpins","Babouches","Baskets"],"items":["Sandale","Mule","Escarpin","Babouche","Basket"],"attr":"pointure"},
    {"n":"Textile maison","w":5,"subs":["Nappes","Linge de lit","Rideaux","Tissus au mètre"],"items":["Nappe","Parure de lit","Rideau","Coupon de tissu"],"attr":"couleur"},
    {"n":"Épicerie fine","w":4,"subs":["Épices","Thés et infusions","Confitures"],"items":["Épices","Infusion","Thé","Confiture","Miel"],"attr":"grammage"},
    {"n":"Papeterie","w":3,"subs":["Carnets","Cartes","Livres"],"items":["Carnet","Carte","Livre","Agenda"],"attr":null},
    {"n":"Remèdes naturels","w":1,"subs":["Plantes","Tisanes"],"items":["Mélange de plantes","Tisane"],"attr":"grammage"},
    {"n":"Divers","w":1,"subs":["Divers"],"items":["Article","Objet"],"attr":null}
  ]';
  adjectives text[] := array['Kente','Bogolan','Wax','Indigo','Raphia','Perlé','Tressé','Brodé','Lin','Coton','Cauris','Bronze','Ébène','Terracotta','Savane','Lagune','Baobab','Soleil','Néré','Karité'];
  sup_a text[] := array['Atelier','Maison','Comptoir','Collectif','Coopérative','Création','Studio','Fabrique','Galerie','Ets'];
  sup_b text[] := array['Nova','Akwaba','Sahel','Lagune','Baobab','Kora','Ébène','Indigo','Savane','Cauris','Djembé','Raphia','Teranga','Bassam','Wassa','Néré'];
begin
  if not app.setting_true('allow_demo_data') then
    raise exception 'Données de démonstration refusées : réglage allow_demo_data absent (base de production ?)';
  end if;
  if exists (select 1 from public.users where email !~* '\.test$') or exists (select 1 from auth.users where email !~* '\.test$') then
    raise exception 'Base non vide de comptes réels : données de démonstration refusées';
  end if;
  perform setseed(0.2026);

  for cfg in select * from (values (t_multi, 1200, true), (t_retail, 300, false)) v(tenant, products, multi) loop
    t := cfg.tenant;
    continue when not exists (select 1 from public.tenants where id = t);
    continue when exists (select 1 from public.products where tenant_id = t);

    foreach tbl in array audited loop
      execute format('alter table public.%I disable trigger audit_row', tbl);
    end loop;

    -- Sites : entrepôt central qui reçoit, boutiques qui vendent, transit (multi-sites) ; une boutique et sa réserve (commerce)
    if cfg.multi then
      insert into public.sites (tenant_id, code, name, city, kind, sells, is_main) values
        (t, 'ENT', 'Entrepôt central', 'Abidjan', 'warehouse', false, not exists (select 1 from public.sites where tenant_id = t and is_main)),
        (t, 'B01', 'Boutique Riviera', 'Abidjan', 'store', true, false),
        (t, 'B02', 'Boutique Zone 4', 'Abidjan', 'store', true, false),
        (t, 'B03', 'Boutique Yopougon', 'Abidjan', 'store', true, false),
        (t, 'B04', 'Boutique Grand-Bassam', 'Grand-Bassam', 'store', true, false),
        (t, 'B05', 'Boutique Yamoussoukro', 'Yamoussoukro', 'store', true, false),
        (t, 'TRS', 'En transit', 'Abidjan', 'transit', false, false)
      on conflict (tenant_id, name) do nothing;
    else
      insert into public.sites (tenant_id, code, name, city, kind, sells, is_main) values
        (t, 'BTQ', 'Boutique Cocody', 'Abidjan', 'store', true, not exists (select 1 from public.sites where tenant_id = t and is_main)),
        (t, 'RES', 'Réserve', 'Abidjan', 'depot', false, false)
      on conflict (tenant_id, name) do nothing;
    end if;
    select array_agg(id order by code) into site_ids from public.sites where tenant_id = t and kind in ('store', 'warehouse', 'depot');
    select id into site_central from public.sites where tenant_id = t and code in ('ENT', 'RES') limit 1;
    insert into public.locations (tenant_id, site_id, name)
    select t, s2.id, l from public.sites s2,
      unnest(case when s2.kind = 'warehouse' then array['Allée A','Allée B','Allée C','Allée D','Quai de réception']
                  when s2.kind = 'store' then array['Rayon','Vitrine','Réserve'] else array['Étagères'] end) l
    where s2.tenant_id = t and s2.kind <> 'transit'
    on conflict do nothing;

    -- Unités
    insert into public.units (tenant_id, code, name, decimals) values
      (t, 'pce', '{"fr":"pièce","en":"piece"}', 0), (t, 'paire', '{"fr":"paire","en":"pair"}', 0),
      (t, 'kg', '{"fr":"kilogramme","en":"kilogram"}', 3), (t, 'l', '{"fr":"litre","en":"litre"}', 3),
      (t, 'lot', '{"fr":"lot","en":"set"}', 0);
    select id into unit_pce from public.units where tenant_id = t and code = 'pce';
    select id into unit_paire from public.units where tenant_id = t and code = 'paire';
    select id into unit_kg from public.units where tenant_id = t and code = 'kg';
    select id into unit_l from public.units where tenant_id = t and code = 'l';
    select id into unit_lot from public.units where tenant_id = t and code = 'lot';

    -- Marques
    insert into public.brands (tenant_id, name)
    select t, b from unnest(array['Maison Akwaba','Kora Design','Sahel Line','Lagune Bleue','Baobab Studio','Indigo Craft',
                                  'Teranga Wear','Néré Nature','Cauris & Co','Savane Home','Ébène Atelier','Djembé']) b;
    select array_agg(id order by name) into brand_ids from public.brands where tenant_id = t;

    -- Tiers : fournisseurs (un quart en dépôt-vente = déposants), quelques clients
    for i in 1 .. case when cfg.multi then 60 else 20 end loop
      insert into public.partners (tenant_id, kind, is_supplier, is_consignor, code, name, phone, email, city, country)
      values (t, 'company', true, random() < 0.25, 'F' || lpad(i::text, 3, '0'),
              sup_a[1 + (i * 7) % array_length(sup_a, 1)] || ' ' || sup_b[1 + (i * 3 + i / 16) % array_length(sup_b, 1)] || case when i > 16 then ' ' || i::text else '' end,
              '+225 07 ' || lpad((100000 + (random() * 899999)::int)::text, 6, '0'),
              'contact' || i || '@fournisseur-demo.test',
              (array['Abidjan','Bouaflé','Dakar','Accra','Lomé','Abidjan','Korhogo'])[1 + (random() * 6)::int], 'CI')
      on conflict do nothing;
    end loop;
    insert into public.partners (tenant_id, kind, is_customer, code, name, phone, city, country)
    select t, 'person', true, 'C' || lpad(g::text, 3, '0'),
           (array['Aya','Koffi','Mariam','Ibrahim','Adjoua','Serge','Nadia','Paul'])[g] || ' ' || (array['Kouamé','Diallo','Bamba','Yao','Koné','N''Guessan','Touré','Aka'])[9 - g],
           '+225 05 ' || lpad((100000 + g * 77777)::text, 6, '0'), 'Abidjan', 'CI'
    from generate_series(1, 8) g;
    select array_agg(id order by code), array_agg(is_consignor order by code) into sup, supc
    from public.partners where tenant_id = t and is_supplier;

    -- Familles, sous-familles et produits ; déclinaisons ; stock d'ouverture
    n_products := cfg.products;
    for fam in select value as f, ordinality as o from jsonb_array_elements(families) with ordinality loop
      insert into public.categories (tenant_id, name) values (t, fam.f ->> 'n') returning id into fam_id;
      sub_ids := '{}';
      for nm in select jsonb_array_elements_text(fam.f -> 'subs') loop
        insert into public.categories (tenant_id, parent_id, name) values (t, fam_id, nm) returning id into sub_id;
        sub_ids := sub_ids || sub_id;
      end loop;
      for i in 1 .. greatest(1, round(n_products * (fam.f ->> 'w')::numeric / 100)) loop
        seq := seq + 1;
        -- fournisseur : quelques gros fournisseurs, une longue traîne (comme le modèle)
        k := 1 + floor(array_length(sup, 1) * power(random(), 2.2))::int;
        k := least(k, array_length(sup, 1));
        cost := greatest(500, round(exp(ln(1500) + random() * (ln(60000) - ln(1500))) / 100) * 100);
        coef := (array[1.4, 1.5, 1.6, 1.8, 2.0, 2.0, 2.2, 2.5, 2.8])[1 + floor(random() * 9)::int];
        price := round(cost * coef / 500) * 500;
        unit_id := case fam.f ->> 'attr' when 'pointure' then unit_paire when 'grammage' then unit_kg
                                         when 'contenance' then case when random() < 0.5 then unit_l else unit_pce end
                                         else case when random() < 0.04 then unit_lot else unit_pce end end;
        nm := (fam.f -> 'items' ->> floor(random() * jsonb_array_length(fam.f -> 'items'))::int) || ' '
              || adjectives[1 + floor(random() * array_length(adjectives, 1))::int];
        nvar := case when fam.f ->> 'attr' in ('taille', 'pointure') and random() < 0.35 then 3 + floor(random() * 2)::int
                     when fam.f ->> 'attr' = 'couleur' and random() < 0.2 then 2 + floor(random() * 2)::int
                     else 1 end;
        insert into public.products (tenant_id, code, name, category_id, brand_id, unit_id, main_supplier_id, supply_mode, has_variants, custom_fields)
        values (t, 'P' || lpad(seq::text, 5, '0'), nm, sub_ids[1 + floor(random() * array_length(sub_ids, 1))::int],
                case when random() < 0.6 then brand_ids[1 + floor(random() * array_length(brand_ids, 1))::int] end,
                unit_id, sup[k], case when supc[k] then 'consignment' else 'purchase' end, nvar > 1,
                case when random() < 0.24 and fam.f ->> 'attr' in ('taille', 'pointure', 'couleur')
                     then jsonb_build_object('genre', (array['Femme','Homme','Mixte','Enfant'])[1 + floor(random() * 4)::int]) else '{}' end)
        returning id into pid;
        sizes := case fam.f ->> 'attr' when 'pointure' then array['37','38','39','40','41','42','43']
                                       else array['S','M','L','XL','XXL'] end;
        for j in 1 .. nvar loop
          attrs := case fam.f ->> 'attr'
            when 'taille' then case when nvar > 1 then jsonb_build_object('taille', sizes[j]) else '{}' end
            when 'pointure' then case when nvar > 1 then jsonb_build_object('pointure', sizes[1 + j]) else '{}' end
            when 'couleur' then case when nvar > 1 or random() < 0.3 then jsonb_build_object('couleur', colors[1 + ((j + seq) % 10)]) else '{}' end
            when 'contenance' then jsonb_build_object('contenance', (array['100 ml','250 ml','500 ml','1 l'])[1 + floor(random() * 4)::int])
            when 'grammage' then jsonb_build_object('grammage', (array['50 g','100 g','250 g','500 g'])[1 + floor(random() * 4)::int])
            else '{}' end;
          insert into public.product_variants (tenant_id, product_id, sku, attributes, barcode, cost_price, sale_price, min_stock, max_stock)
          values (t, pid, 'P' || lpad(seq::text, 5, '0') || case when nvar > 1 then '-' || j else '' end, attrs,
                  pg_temp.ean13('20' || case when cfg.multi then '1' else '2' end || lpad(seq::text, 6, '0') || lpad(j::text, 3, '0')),
                  cost, price, case when random() < 0.85 then 1 else 2 end, 15 + floor(random() * 20))
          returning id into vid;
          -- Stock d'ouverture (01/12/2026) : l'entrepôt porte le gros du stock, chaque boutique quelques pièces ;
          -- beaucoup d'articles dormants, quelques ruptures et quelques surstocks (pour les alertes)
          foreach s in array site_ids loop
            q := case when s = site_central then floor(power(random(), 1.6) * 45)::int
                      else floor(power(random(), 2.5) * 9)::int end;
            if q > 0 then
              insert into public.stock_moves (tenant_id, variant_id, site_id, qty, unit_cost, reason, source_app, reason_note, occurred_at)
              values (t, vid, s, q, cost, 'opening', 'inventory', 'Stock d''ouverture (démonstration)', '2026-12-01 08:00:00+00');
              -- quelques articles comptés à zéro ensuite (écart d'inventaire) : ce sont les ruptures de la démonstration
              if random() < 0.04 then
                insert into public.stock_moves (tenant_id, variant_id, site_id, qty, unit_cost, reason, source_app, reason_note, occurred_at)
                values (t, vid, s, -q, cost, 'inventory_adjustment', 'inventory', 'Écart constaté au comptage (démonstration)', '2026-12-08 18:00:00+00');
              end if;
            end if;
          end loop;
        end loop;
        exit when seq >= n_products;
      end loop;
    end loop;
    seq := 0;

    foreach tbl in array audited loop
      execute format('alter table public.%I enable trigger audit_row', tbl);
    end loop;
    insert into public.audit_log (tenant_id, user_id, app_id, action, entity, entity_id, new_value, reason)
    select t, null, 'inventory', 'create', 'demo_data', 'lot-02',
           jsonb_build_object('products', (select count(*) from public.products where tenant_id = t),
                              'variants', (select count(*) from public.product_variants where tenant_id = t),
                              'partners', (select count(*) from public.partners where tenant_id = t),
                              'stock_moves', (select count(*) from public.stock_moves where tenant_id = t)),
           'Chargement des données de démonstration fictives du lot 2 (une ligne de synthèse au lieu d''une par enregistrement)';
  end loop;
end $$;
