"use server";

import { type EventTheme, isEventIconKey, isEventKey, normalizeEventTheme } from "@smart-collab/ui/events";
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

export async function saveEventTheme(input: unknown): Promise<{ ok: boolean; demo?: boolean; theme?: EventTheme }> {
  const theme = normalizeEventTheme(input);
  // Valeur reçue différente une fois normalisée (couleur, style ou icône inconnus) : refus plutôt que remplacement silencieux
  if (!sameShape(input, theme)) return { ok: false };
  if (!authConfigured) return { ok: true, demo: true, theme };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_event_theme", { p_theme: theme });
  return error ? { ok: false } : { ok: true, theme };
}

/** La valeur reçue est déjà propre : mêmes couleurs, même style, mêmes icônes (aux icônes d'origine près) */
function sameShape(input: unknown, theme: EventTheme): boolean {
  const o = (input ?? {}) as Partial<EventTheme>;
  const lower = (r?: Record<string, string>) => JSON.stringify(Object.fromEntries(Object.entries(r ?? {}).map(([k, v]) => [k, String(v).toLowerCase()])));
  const iconsOk = Object.entries(o.icons ?? {}).every(([k, i]) => isEventKey(k) && isEventIconKey(i));
  return iconsOk && lower(o.colors) === lower(theme.colors) && lower(o.iconColors) === lower(theme.iconColors) && o.iconStyle === theme.iconStyle && (o.iconsLinked ?? true) === theme.iconsLinked;
}
