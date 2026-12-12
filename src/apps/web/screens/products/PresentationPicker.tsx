"use client";

import { ToggleGroup, ToggleGroupItem } from "@smart-collab/ui/components/ui/toggle-group";
import { useCatalogPresentation } from "@smart-collab/ui/hooks/use-catalog-presentation";
import { CATALOG_PRESENTATIONS, type CatalogPresentation } from "@smart-collab/ui/lib/products";
import { InfoIcon } from "lucide-react";
import { useTranslations } from "next-intl";

/**
 * Sélecteur de présentation de la page de démonstration (le même réglage que
 * Paramètres → Personnalisation → Présentation du catalogue).
 */
export function PresentationPicker() {
  const t = useTranslations("ui.products.presentation");
  const [value, set] = useCatalogPresentation();
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed bg-muted/30 px-3 py-2 text-sm" data-testid="presentation-picker">
      <InfoIcon className="size-4 text-muted-foreground" />
      <span className="font-medium">{t("demoLabel")}</span>
      <ToggleGroup type="single" size="sm" variant="outline" value={value} onValueChange={(v) => v && set(v as CatalogPresentation)} aria-label={t("label")}>
        {CATALOG_PRESENTATIONS.map((p) => (
          <ToggleGroupItem key={p} value={p}>
            {t(`${p}.name`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <span className="text-xs text-muted-foreground">{t("demoHint")}</span>
    </div>
  );
}
