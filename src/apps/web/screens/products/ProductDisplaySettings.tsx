"use client";

import { Button } from "@smart-collab/ui/components/ui/button";
import { useProductCreation, useProductSheet } from "@smart-collab/ui/hooks/use-product-display";
import { DEFAULT_PRODUCT_CREATION, DEFAULT_PRODUCT_SHEET, PRODUCT_CREATIONS, PRODUCT_SHEETS } from "@smart-collab/ui/lib/products";
import { Undo2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Choice } from "../settings/Choice";

const cell = "rounded-[2px] bg-muted-foreground/25";
const bar = (w: string, tone = cell) => <span className={`h-1.5 ${w} ${tone}`} />;

/** Petit dessin de chaque option (fiche produit et création) */
function Illustration({ kind }: { kind: string }) {
  const box = "flex h-16 w-28 gap-1 rounded-md border bg-background p-1.5";
  if (kind === "page")
    // Page DreamsERP : photo à gauche, onglets et lignes à droite
    return (
      <span aria-hidden className={box}>
        <span className="w-8 rounded-[3px] bg-primary/30" />
        <span className="flex flex-1 flex-col gap-1">
          <span className="flex gap-0.5">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1.5 flex-1 rounded-[2px] ${i ? "bg-muted-foreground/25" : "bg-primary/60"}`} />)}</span>
          {bar("w-full")}
          {bar("w-4/5")}
          {bar("w-full")}
        </span>
      </span>
    );
  if (kind === "visual")
    // Fiche visuelle : grande photo, 4 boutons rapides, barres de stock
    return (
      <span aria-hidden className={box}>
        <span className="w-10 rounded-[3px] bg-primary/30" />
        <span className="flex flex-1 flex-col gap-1">
          <span className="grid grid-cols-4 gap-0.5">{[0, 1, 2, 3].map((i) => <span key={i} className="h-3 rounded-[2px] border border-muted-foreground/30" />)}</span>
          {bar("w-full", "rounded-full bg-green/60")}
          {bar("w-3/5", "rounded-full bg-amber/60")}
          {bar("w-4/5", "rounded-full bg-green/60")}
        </span>
      </span>
    );
  if (kind === "wizard")
    // Assistant : 4 étapes numérotées puis une carte
    return (
      <span aria-hidden className={`${box} flex-col`}>
        <span className="flex gap-0.5">{[0, 1, 2, 3].map((i) => <span key={i} className={`size-2.5 rounded-full ${i ? "bg-muted-foreground/25" : "bg-primary/70"}`} />)}</span>
        <span className="flex flex-1 flex-col gap-1 rounded-[3px] border p-1">
          {bar("w-full")}
          {bar("w-3/4")}
        </span>
      </span>
    );
  if (kind === "short")
    // Écran court : peu de cases à gauche, aperçu à droite
    return (
      <span aria-hidden className={box}>
        <span className="flex flex-1 flex-col gap-1">
          {bar("w-full")}
          {bar("w-full")}
          {bar("w-2/3", "rounded-[2px] bg-blue/40")}
        </span>
        <span className="w-8 rounded-[3px] border border-dashed border-primary/60" />
      </span>
    );
  // Page complète : plusieurs cartes à gauche, photo et statut à droite
  return (
    <span aria-hidden className={box}>
      <span className="flex flex-1 flex-col gap-1">
        {[0, 1, 2].map((i) => (
          <span key={i} className="flex flex-1 flex-col justify-center gap-0.5 rounded-[2px] border px-0.5">
            {bar("w-full")}
          </span>
        ))}
      </span>
      <span className="flex w-8 flex-col gap-1">
        <span className="flex-1 rounded-[3px] border border-dashed border-primary/60" />
        <span className="h-2.5 rounded-[2px] border" />
      </span>
    </span>
  );
}

/**
 * Paramètres → Personnalisation → Produits (8e tour, administrateur) : fiche produit (page DreamsERP ou
 * fiche visuelle, par défaut) et façon de créer un produit (assistant, écran court, page complète par défaut).
 * Le choix ne change que l'affichage ; il est gardé dans ce navigateur pour l'instant.
 */
export function ProductDisplaySettings() {
  const t = useTranslations("ui.products.displaySettings");
  const [sheet, setSheet, resetSheet] = useProductSheet();
  const [creation, setCreation, resetCreation] = useProductCreation();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h4 className="text-sm font-semibold">{t("sheetLabel")}</h4>
        <div role="radiogroup" aria-label={t("sheetLabel")} className="grid grid-cols-2 gap-3 sm:max-w-md" data-testid="setting-sheet">
          {PRODUCT_SHEETS.map((k, i) => (
            <Choice key={k} checked={sheet === k} onSelect={() => setSheet(k)} label={t("option", { n: i + 1, name: t(`sheet.${k}.name`) })} hint={t(`sheet.${k}.hint`)} data={{ "data-sheet": k }}>
              <Illustration kind={k} />
            </Choice>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <h4 className="text-sm font-semibold">{t("creationLabel")}</h4>
        <div role="radiogroup" aria-label={t("creationLabel")} className="grid grid-cols-2 gap-3 sm:max-w-xl sm:grid-cols-3" data-testid="setting-creation">
          {PRODUCT_CREATIONS.map((k, i) => (
            <Choice key={k} checked={creation === k} onSelect={() => setCreation(k)} label={t("option", { n: i + 1, name: t(`creation.${k}.name`) })} hint={t(`creation.${k}.hint`)} data={{ "data-creation": k }}>
              <Illustration kind={k === "page" ? "fullPage" : k} />
            </Choice>
          ))}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">{t("rule")}</p>
      <p className="text-xs text-muted-foreground">{t("storage")}</p>
      <div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            resetSheet();
            resetCreation();
          }}
          disabled={sheet === DEFAULT_PRODUCT_SHEET && creation === DEFAULT_PRODUCT_CREATION}
        >
          <Undo2Icon />
          {t("reset")}
        </Button>
      </div>
    </div>
  );
}
