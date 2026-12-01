-- Smart Collab — L'invitation du premier administrateur est créée par l'équipe Smart Collab (app.provision_tenant),
-- hors de l'application : elle n'a pas d'auteur parmi les personnes de l'entreprise (invited_by vide).
alter table public.invitations alter column invited_by drop not null;
