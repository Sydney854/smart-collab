"use client";

import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./config";

/**
 * Client Supabase du navigateur, au nom de la personne connectée : seulement l'adresse et la clé publique (SEC-MO-02).
 * Utilisé pour déposer les images de la page de connexion directement dans le stockage (4 Mo, hors limite des fonctions) ;
 * les règles du stockage limitent le dépôt au dossier de l'entreprise et à l'administrateur.
 */
let client: ReturnType<typeof createBrowserClient> | undefined;
export function browserClient() {
  client ??= createBrowserClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  return client;
}
