"use client";

import {
  CONTRASTS,
  DEFAULT_EVENT_THEME,
  EVENT_ROLES,
  type EventIconStyle,
  companyDefault,
  type EventRole,
  type EventTheme,
  effectiveEventColor,
  useAppearance,
  useCompanyDefaults,
  useEventTheme,
  useScTheme,
  useUnsavedChanges,
} from "@smart-collab/ui";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { saveEventTheme } from "@/lib/events/actions";

/**
 * Brouillon du réglage des événements (couleurs et icônes) : modifié à l'écran, appliqué à toute l'application
 * seulement à l'enregistrement (réglage de l'entreprise). Alerte si l'on quitte sans enregistrer.
 */
export function useEventDraft() {
  const t = useTranslations("settings.events");
  const current = useEventTheme();
  // Style choisi par clic droit comme choix par défaut de l'entreprise (08/12/2026)
  const { defaults } = useCompanyDefaults();
  const { contrast, contrastAuto } = useAppearance();
  const { mode } = useScTheme();
  const saved: EventTheme = { colors: current.colors, iconStyle: current.iconStyle, icons: current.icons, iconsLinked: current.iconsLinked, iconColors: current.iconColors };
  const [draft, setDraft] = useState<EventTheme>(saved);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  useUnsavedChanges(dirty);
  const auto = contrastAuto === "on";
  const min = CONTRASTS[contrast];

  /** Couleurs effectives du brouillon (texte et icône) pour le mode en cours, comme les verra l'application */
  const preview = Object.fromEntries(
    EVENT_ROLES.map((r) => {
      const text = effectiveEventColor(draft.colors[r], mode, contrast, auto);
      const icon = draft.iconsLinked ? text : effectiveEventColor(draft.iconColors[r], mode, contrast, auto, 3);
      return [r, { text, icon }];
    }),
  ) as Record<EventRole, { text: string; icon: string }>;

  const save = async () => {
    setBusy(true);
    const r = await saveEventTheme(draft);
    setBusy(false);
    if (!r.ok || !r.theme) return toast.error(t("saveError"));
    current.set(r.theme);
    setDraft(r.theme);
    toast.success(r.demo ? t("savedDemo") : t("saved"));
  };

  return { draft, setDraft, dirty, busy, save, reset: () => setDraft({ ...DEFAULT_EVENT_THEME, iconStyle: companyDefault(defaults, "eventIconStyle") as EventIconStyle }), discard: () => setDraft(saved), preview, mode, contrast, auto, min };
}
