"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@smart-collab/ui/components/ui/select";
import { useTranslations } from "next-intl";
import { SCREEN_NEEDS, useScreens } from "@/screens/registry";

const NONE = "__none__";

/**
 * Choix de la première fenêtre après la connexion (étape 6, décision A2) : un écran du menu, ou « rien de réglé ».
 * Seuls les écrans du menu (applications installées et permises) sont proposés.
 */
export function FirstScreenSelect({
  value,
  onChange,
  noneLabel,
  ariaLabel,
  disabled,
  testId,
  permissions,
}: {
  value: string | null;
  onChange: (screen: string) => void;
  noneLabel: string;
  ariaLabel: string;
  disabled?: boolean;
  testId?: string;
  /** Droits du ou des profils : seuls les écrans permis sont proposés (maquette validée) ; « all » pour l'administrateur */
  permissions: string[] | "all";
}) {
  const screens = useScreens().filter((s) => !s.hidden && (permissions === "all" || !SCREEN_NEEDS[s.key] || [SCREEN_NEEDS[s.key]].flat().some((n) => permissions.includes(n))));
  const tApps = useTranslations("apps");
  const tFirst = useTranslations("firstScreen");
  // Écran réglé mais plus proposé (application retirée) : on le garde affiché pour ne pas le perdre en silence
  const known = !value || screens.some((s) => s.key === value);
  return (
    <Select value={value ?? NONE} onValueChange={(v) => onChange(v === NONE ? "" : v)} disabled={disabled}>
      <SelectTrigger aria-label={ariaLabel} className="h-9 w-full max-sm:h-11" data-testid={testId}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NONE}>{noneLabel}</SelectItem>
        {screens.map((s) => (
          <SelectItem key={s.key} value={s.key}>
            {s.label}
          </SelectItem>
        ))}
        {!known && value && <SelectItem value={value}>{tApps.has(value) ? tApps(value) : tFirst("removed")}</SelectItem>}
      </SelectContent>
    </Select>
  );
}
