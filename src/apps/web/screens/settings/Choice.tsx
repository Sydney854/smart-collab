"use client";

import { type CompanyDefaultKey, companyDefault, originDefault, useCompanyDefaults } from "@smart-collab/ui";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuTrigger } from "@smart-collab/ui/components/ui/context-menu";
import { CheckIcon, PinIcon, Undo2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { CSSProperties, ReactNode } from "react";
import { toast } from "sonner";
import { useCan } from "@/lib/permissions";

export type ChoiceProps = {
  checked: boolean;
  onSelect: () => void;
  label: string;
  hint?: string;
  children?: ReactNode;
  data?: Record<`data-${string}`, string>;
  labelStyle?: CSSProperties;
  /** Réglage et valeur de la carte : « Par défaut » suit le choix de l'entreprise, clic droit pour le changer (07/12/2026) */
  setting?: CompanyDefaultKey;
  value?: string;
};

/** Carte de choix (bouton radio) : dessin ou aperçu + nom, bordure or quand choisie. */
export function Choice({ checked, onSelect, label, hint, children, data, labelStyle, setting, value }: ChoiceProps) {
  const tp = useTranslations("settings.personalization");
  const { defaults } = useCompanyDefaults();
  const isDefault = setting !== undefined && value !== undefined && companyDefault(defaults, setting) === value;
  const fullHint = [hint, isDefault ? tp("default") : null].filter(Boolean).join(" · ");
  const card = (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      {...data}
      data-default={isDefault || undefined}
      className="relative flex min-w-0 flex-col items-center gap-2 rounded-xl border-2 bg-card p-2.5 text-center text-sm font-medium outline-none transition hover:border-selection/60 focus-visible:ring-2 focus-visible:ring-ring aria-checked:border-selection aria-checked:bg-selection/5 data-[state=open]:border-dashed data-[state=open]:border-selection"
    >
      {checked && (
        <span className="absolute top-2 right-2 z-10 grid size-5 place-items-center rounded-full bg-selection text-selection-foreground">
          <CheckIcon className="size-3" aria-hidden />
        </span>
      )}
      {children}
      <span className="leading-tight" style={labelStyle}>
        {label}
      </span>
      {fullHint && <span className="text-xs font-normal text-muted-foreground">{fullHint}</span>}
    </button>
  );
  if (setting === undefined || value === undefined) return card;
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{card}</ContextMenuTrigger>
      <DefaultMenu setting={setting} value={value} label={label} isDefault={isDefault} onSelect={onSelect} />
    </ContextMenu>
  );
}

/**
 * Menu du clic droit (appui long sur téléphone, touche Menu ou Maj + F10 au clavier) : choisir pour soi ;
 * pour l'administrateur, en faire le choix par défaut de l'entreprise ou revenir au choix d'origine (décision du 07/12/2026).
 */
function DefaultMenu({ setting, value, label, isDefault, onSelect }: { setting: CompanyDefaultKey; value: string; label: string; isDefault: boolean; onSelect: () => void }) {
  const t = useTranslations("settings.defaults");
  const can = useCan();
  const { defaults, set } = useCompanyDefaults();
  const manage = can("core.settings.manage");
  const save = async (next: string | null, done: string) => {
    if (await set(setting, next)) toast.success(done);
    else toast.error(t("error"));
  };
  return (
    <ContextMenuContent className="min-w-64" data-testid="default-menu">
      <ContextMenuLabel className="text-xs font-normal text-muted-foreground">
        {t(`keys.${setting}`)} · {label}
      </ContextMenuLabel>
      <ContextMenuSeparator />
      <ContextMenuItem onSelect={onSelect} data-testid="default-menu-choose">
        <CheckIcon />
        {/* Style des icônes d'événements : réglage de l'entreprise, choisi puis enregistré (pas un choix personnel) */}
        {t(setting === "eventIconStyle" ? "chooseDraft" : "choose")}
      </ContextMenuItem>
      {manage ? (
        <>
          <ContextMenuItem disabled={isDefault} onSelect={() => save(value, t("setDone", { label }))} data-testid="default-menu-set">
            <PinIcon />
            {t("set")}
            <span className="ml-auto pl-3 text-xs text-muted-foreground">{t("company")}</span>
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem disabled={defaults[setting] === undefined || defaults[setting] === originDefault(setting)} onSelect={() => save(null, t("originDone"))} data-testid="default-menu-origin">
            <Undo2Icon />
            {t("origin")}
          </ContextMenuItem>
        </>
      ) : (
        <p className="px-2 py-1.5 text-xs text-muted-foreground">{t("adminOnly")}</p>
      )}
    </ContextMenuContent>
  );
}
