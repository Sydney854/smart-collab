-- Smart Collab — Page de connexion : dépôt limité aux noms attendus (contrôle de sécurité du 10/12/2026)
-- Un administrateur ne peut déposer dans le dossier de son entreprise que des fichiers nommés comme l'application les
-- nomme (identifiant tiré au hasard + .jpg, .png ou .webp) : aucun nom libre.
drop policy if exists login_images_insert on storage.objects;
create policy login_images_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'login-images'
    and (storage.foldername(name))[1] = (select app.current_tenant())::text
    and name ~ ('^' || (select app.current_tenant())::text || '/[0-9a-f-]{36}\.(jpg|png|webp)$')
    and (select app.has_permission('core.settings.manage'))
    and (select app.login_images_count()) < 20
  );
