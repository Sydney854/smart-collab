"use server";

import { EMAIL_PALETTES } from "@smart-collab/ui/tokens";
import { z } from "zod";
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

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/).transform((s) => s.toLowerCase());
const Input = z.object({ palette: z.enum([...(Object.keys(EMAIL_PALETTES) as [string, ...string[]]), "custom"]), primary: hex, accent: hex });

export async function saveEmailTheme(input: EmailTheme): Promise<{ ok: boolean; demo?: boolean; theme?: EmailTheme }> {
  const parsed = Input.safeParse(input);
  if (!parsed.success) return { ok: false };
  const theme = normalizeTheme(parsed.data);
  // Couleurs reçues différentes de celles de la palette : refus plutôt que remplacement silencieux
  if (theme.primary !== parsed.data.primary || theme.accent !== parsed.data.accent) return { ok: false };
  if (!authConfigured) return { ok: true, demo: true, theme };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_email_theme", { p_theme: theme });
  return error ? { ok: false } : { ok: true, theme };
}
