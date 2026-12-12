"use client";

import { Button } from "@smart-collab/ui/components/ui/button";
import { useCatalogPresentation } from "@smart-collab/ui/hooks/use-catalog-presentation";
import { CATALOG_PRESENTATIONS, DEFAULT_CATALOG_PRESENTATION } from "@smart-collab/ui/lib/products";
import { Undo2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Choice } from "../settings/Choice";

/** Petit dessin de chaque présentation : tableau + fiche en page (A), mosaïque + boutons rapides (D) */
function Illustration({ kind }: { kind: "dreamserp" | "terrain" }) {
  const cell = "rounded-[2px] bg-muted-foreground/25";
  return (
    <span aria-hidden className="flex h-16 w-28 flex-col gap-1 rounded-md border bg-background p-1.5">
      {kind === "dreamserp" ? (
        <>
          <span className="h-1.5 w-full rounded-[2px] bg-primary/60" />
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="grid grid-cols-[1fr_3fr_2fr] gap-1">
              <span className={`h-1.5 ${cell}`} />
              <span className={`h-1.5 ${cell}`} />
              <span className={`h-1.5 ${cell}`} />
            </span>
          ))}
        </>
      ) : (
        <span className="grid flex-1 grid-cols-4 gap-1">
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i} className={`${i % 3 === 0 ? "bg-primary/40" : "bg-muted-foreground/25"} rounded-[3px]`} />
          ))}
        </span>
      )}
    </span>
  );
}

/**
 * Paramètres → Personnalisation → Présentation du catalogue (décision du 12/12/2026).
 * La présentation ne change que l'affichage ; le choix est gardé dans ce navigateur pour l'instant.
 */
export function CatalogPresentationSettings() {
  const t = useTranslations("ui.products.presentation");
  const [value, set, reset] = useCatalogPresentation();
  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label={t("label")} className="grid grid-cols-2 gap-3 sm:max-w-md">
        {CATALOG_PRESENTATIONS.map((p) => (
          <Choice key={p} checked={value === p} onSelect={() => set(p)} label={t(`${p}.name`)} hint={t(`${p}.hint`)} data={{ "data-presentation": p }}>
            <Illustration kind={p} />
          </Choice>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{t("rule")}</p>
      <p className="text-xs text-muted-foreground">{t("storage")}</p>
      <div>
        <Button variant="outline" size="sm" onClick={reset} disabled={value === DEFAULT_CATALOG_PRESENTATION}>
          <Undo2Icon />
          {t("reset")}
        </Button>
      </div>
    </div>
  );
}
