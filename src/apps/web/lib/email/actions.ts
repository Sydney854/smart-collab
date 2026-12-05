"use server";

import { authConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_EMAIL_THEME, type EmailTheme, normalizeTheme } from "./render";

/**
 * Couleurs des e-mails de l'entreprise (Paramètres → Apparence → E-mails, décision du 05/12/2026).
 * Lecture et écriture au nom de la personne connectée ; la base vérifie le droit core.settings.manage,
 * garde chaque version et inscrit le changement au journal d'audit.
 */
export async function loadEmailTheme(): Promise<{ theme: EmailTheme; demo: boolean }> {
  if (!authConfigured) return { theme: DEFAULT_EMAIL_THEME, demo: true };
  const supabase = await createClient();
  const { data } = await supabase.rpc("email_theme");
  return { theme: normalizeTheme(data), demo: false };
}

export async function saveEmailTheme(input: EmailTheme): Promise<{ ok: boolean; demo?: boolean; theme?: EmailTheme }> {
  const theme = normalizeTheme(input);
  // Valeur reçue différente de la valeur valide : refus plutôt que remplacement silencieux
  if (theme.palette !== input.palette || theme.primary !== input.primary?.toLowerCase() || theme.accent !== input.accent?.toLowerCase()) return { ok: false };
  if (!authConfigured) return { ok: true, demo: true, theme };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_email_theme", { p_theme: theme });
  return error ? { ok: false } : { ok: true, theme };
}
