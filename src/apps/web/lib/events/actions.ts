"use server";

import { EVENT_ICON_STYLES, EVENT_ROLES, type EventTheme, isEventIconKey, isEventKey, normalizeEventTheme } from "@smart-collab/ui/events";
import { z } from "zod";
import { authConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

/**
 * Couleurs et icônes des événements de l'entreprise (Paramètres → Personnalisation, maquette du 06/12/2026).
 * Lecture et écriture au nom de la personne connectée ; la base vérifie le droit core.settings.manage,
 * garde chaque version et inscrit le changement au journal d'audit.
 */
export async function loadEventTheme(): Promise<EventTheme> {
  if (!authConfigured) return normalizeEventTheme(null);
  const supabase = await createClient();
  const { data } = await supabase.rpc("event_theme");
  return normalizeEventTheme(data);
}

/** Forme attendue : 7 couleurs #rrggbb, un des 4 styles, des icônes connues pour des événements connus */
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const colors = z.object(Object.fromEntries(EVENT_ROLES.map((r) => [r, color]))).strict();
const schema = z
  .object({
    colors,
    iconColors: colors,
    iconStyle: z.enum(EVENT_ICON_STYLES),
    iconsLinked: z.boolean(),
    icons: z.record(z.string().refine(isEventKey), z.string().refine(isEventIconKey)),
  })
  .strict();

export async function saveEventTheme(input: unknown): Promise<{ ok: boolean; demo?: boolean; theme?: EventTheme }> {
  // Valeur mal formée (couleur, style, icône ou clé inconnus) : refus plutôt que remplacement silencieux
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const theme = normalizeEventTheme(parsed.data);
  if (!authConfigured) return { ok: true, demo: true, theme };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_event_theme", { p_theme: theme });
  return error ? { ok: false } : { ok: true, theme };
}
