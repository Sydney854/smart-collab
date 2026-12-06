"use client";

import {
  CONTRASTS,
  type ContrastLevel,
  ConfirmDialog,
  DEFAULT_TEXT_SETTINGS,
  FONT_KEYS,
  FONTS,
  type FontKey,
  TEXT_SIZES,
  TEXT_WEIGHTS,
  type TextSize,
  type TextWeight,
  contrastColors,
  contrastRatio,
  fontStack,
  formatMoney,
  resolveColors,
  useAppearance,
  useScTheme,
} from "@smart-collab/ui";
import { Button } from "@smart-collab/ui/components/ui/button";
import { Checkbox } from "@smart-collab/ui/components/ui/checkbox";
import { CircleCheckIcon, RotateCcwIcon, TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Choice } from "./settings/Choice";
import { Setting } from "./settings/Setting";

const SIZE_KEYS = Object.keys(TEXT_SIZES) as TextSize[];
const LEVELS = Object.keys(CONTRASTS) as ContrastLevel[];
/** Échelle de l'illustration : titre de page, titre de bloc, texte courant, étiquette, note (rapport au texte courant) */
const SCALE = [
  ["page", 1.45],
  ["block", 1.08],
  ["body", 1],
  ["label", 0.86],
  ["note", 0.8],
] as const;
const ratio = (n: number, locale: string) => n.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/**
 * Paramètres → Personnalisation → Texte (maquette « Texte et icônes » du 06/12/2026, onglets 1 à 3) :
 * taille, épaisseur, police et contraste, réglés par chaque personne et appliqués tout de suite à toute l'application.
 * Une illustration (fiche produit) suit les réglages en direct.
 */
export function TextSettings() {
  const t = useTranslations("settings.text");
  const tp = useTranslations("settings.personalization");
  const { textSize, textWeight, font, contrast, contrastAuto, set } = useAppearance();
  const { mode, accent } = useScTheme();
  const [confirmReset, setConfirmReset] = useState(false);
  const locale = t("locale");
  const byDefault = tp("default");
  const px = TEXT_SIZES[textSize];

  // Contraste obtenu, pour le tableau de l'illustration (mode clair ou sombre en cours)
  const base = resolveColors(mode, accent);
  const eff = { ...base, "accent-text": base["accent-strong"], ...contrastColors(mode, accent, contrast, contrastAuto === "on") };
  const rows = [
    ["main", eff.ink],
    ["secondary", eff.muted],
    ["link", eff["accent-text"]],
    ["alert", eff["amber-strong"]],
  ] as const;
  const min = CONTRASTS[contrast];

  const reset = () => {
    for (const [k, v] of Object.entries(DEFAULT_TEXT_SETTINGS)) set(k as keyof typeof DEFAULT_TEXT_SETTINGS, v as never);
  };

  return (
    <div className="grid gap-7 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      {/* Illustration : d'abord sur téléphone, collée à droite sur grand écran */}
      <aside aria-label={t("illustration")} data-testid="text-preview" className="order-first flex flex-col gap-2 @4xl:order-last">
        <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-card @4xl:sticky @4xl:top-4">
          <p className="text-xs font-semibold text-muted-foreground uppercase">{t("illustration")}</p>
          {/* Base de l'échelle = texte courant (text-sm), pour que chaque taille affichée soit la taille réelle */}
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1 border-b pb-3 text-sm" data-testid="text-scale">
            {SCALE.map(([k, f]) => (
              <div key={k} className="contents">
                <span className="text-xs text-muted-foreground tabular-nums" data-px={Math.round(px * f)}>
                  {Math.round(px * f)} px
                </span>
                <span style={{ fontSize: `${f}em` }} data-scale={k} className={k === "page" || k === "block" ? "font-semibold" : undefined}>
                  {t(`scale.${k}`)}
                </span>
              </div>
            ))}
          </div>
          <div>
            <h3 className="text-lg font-semibold">{t("sample.product")}</h3>
            <p className="text-sm text-muted-foreground">{t("sample.reference")}</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-1 font-medium">{t("sample.site")}</th>
                  <th className="py-1 text-right font-medium">{t("sample.stock")}</th>
                  <th className="py-1 text-right font-medium">{t("sample.price")}</th>
                  <th className="py-1 text-right font-medium">{t("sample.margin")}</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                <tr className="border-b">
                  <td className="py-1">{t("sample.siteA")}</td>
                  <td className="py-1 text-right">2</td>
                  <td className="py-1 text-right whitespace-nowrap">{formatMoney(7500)}</td>
                  <td className="py-1 text-right">{new Intl.NumberFormat(locale, { style: "percent" }).format(0.22)}</td>
                </tr>
                <tr>
                  <td className="py-1">{t("sample.siteB")}</td>
                  <td className="py-1 text-right">18</td>
                  <td className="py-1 text-right whitespace-nowrap">{formatMoney(7500)}</td>
                  <td className="py-1 text-right">{new Intl.NumberFormat(locale, { style: "percent" }).format(0.22)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="flex items-start gap-1.5 text-sm text-amber-strong">
            <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
            {t("sample.lowStock")}
          </p>
          <span className="text-sm font-medium text-gold-strong underline-offset-4 hover:underline">{t("sample.link")}</span>
          <table className="w-full text-sm" data-testid="text-contrast-table">
            <caption className="pb-1 text-left text-xs text-muted-foreground">{t("contrastTable", { min: ratio(min, locale) })}</caption>
            <tbody>
              {rows.map(([k, c]) => {
                const r = contrastRatio(c, eff.card);
                return (
                  <tr key={k} className="border-t" data-row={k}>
                    <td className="py-1">
                      <span className="mr-1.5 inline-block size-3 rounded-sm align-[-1px]" style={{ background: c }} aria-hidden />
                      {t(`rows.${k}`)}
                    </td>
                    <td className="py-1 text-right tabular-nums">
                      {ratio(r, locale)} : 1{" "}
                      {r >= min ? (
                        <CircleCheckIcon className="inline size-3.5 text-green-strong" aria-label={t("readable")} />
                      ) : (
                        <TriangleAlertIcon className="inline size-3.5 text-red-strong" aria-label={t("tooPale")} />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col gap-7">
        <Setting id="set-text-size" testId="setting-text-size" title={t("size")} hint={t("sizeHint", { px })}>
          <div role="radiogroup" aria-labelledby="set-text-size" className="grid grid-cols-2 gap-3 @xl:grid-cols-3 @3xl:grid-cols-5">
            {SIZE_KEYS.map((s) => (
              <Choice key={s} checked={textSize === s} onSelect={() => set("textSize", s)} label={t(`sizes.${s}`)} hint={`${TEXT_SIZES[s]} px${s === DEFAULT_TEXT_SETTINGS.textSize ? ` · ${byDefault}` : ""}`} data={{ "data-value": s }}>
                <span aria-hidden className="grid h-10 place-items-center font-semibold" style={{ fontSize: `${TEXT_SIZES[s] * 1.5}px` }}>
                  Aa
                </span>
              </Choice>
            ))}
          </div>
        </Setting>

        <Setting id="set-text-weight" testId="setting-text-weight" title={t("weight")} hint={t("weightHint")}>
          <div role="radiogroup" aria-labelledby="set-text-weight" className="grid grid-cols-2 gap-3 @2xl:max-w-xl">
            {TEXT_WEIGHTS.map((w: TextWeight) => (
              <Choice key={w} checked={textWeight === w} onSelect={() => set("textWeight", w)} label={t(`weights.${w}`)} hint={w === DEFAULT_TEXT_SETTINGS.textWeight ? byDefault : undefined} data={{ "data-value": w }}>
                <span aria-hidden className="text-base" style={{ fontWeight: w === "strong" ? 500 : 400 }}>
                  {t("weightSample")} <b style={{ fontWeight: w === "strong" ? 700 : 600 }}>{t("weightSampleBold")}</b>
                </span>
              </Choice>
            ))}
          </div>
        </Setting>

        <Setting id="set-font" testId="setting-font" title={t("font")} hint={t("fontHint")}>
          <div role="radiogroup" aria-labelledby="set-font" className="grid grid-cols-1 gap-3 @md:grid-cols-2 @3xl:grid-cols-3">
            {FONT_KEYS.map((f: FontKey) => (
              <Choice key={f} checked={font === f} onSelect={() => set("font", f)} label={FONTS[f][0]} labelStyle={{ fontFamily: fontStack(f) }} hint={`${t(`fonts.${f}`)}${f === DEFAULT_TEXT_SETTINGS.font ? ` · ${byDefault}` : ""}`} data={{ "data-value": f }}>
                <span aria-hidden className="text-2xl" style={{ fontFamily: fontStack(f) }}>
                  Aa Éé 123
                </span>
              </Choice>
            ))}
          </div>
        </Setting>

        <Setting id="set-contrast" testId="setting-contrast" title={t("contrast")} hint={t(`contrastHints.${contrast}`)}>
          <div role="radiogroup" aria-labelledby="set-contrast" className="grid grid-cols-1 gap-3 @xl:grid-cols-3">
            {LEVELS.map((c) => {
              const colors = { ...resolveColors(mode, accent), ...contrastColors(mode, accent, c, false) };
              return (
                <Choice key={c} checked={contrast === c} onSelect={() => set("contrast", c)} label={t(`contrasts.${c}`)} hint={`${ratio(CONTRASTS[c], locale)} : 1${c === DEFAULT_TEXT_SETTINGS.contrast ? ` · ${byDefault}` : ""}`} data={{ "data-value": c }}>
                  <span aria-hidden className="flex w-full flex-col gap-0.5 rounded-lg border-2 p-2 text-left" style={{ background: colors.card, borderColor: colors.line }}>
                    <span className="text-sm font-semibold" style={{ color: colors.ink }}>
                      {t("sample.product")}
                    </span>
                    <span className="text-xs" style={{ color: colors.muted }}>
                      {t("sample.short")}
                    </span>
                  </span>
                </Choice>
              );
            })}
          </div>
          <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={contrastAuto === "on"} onCheckedChange={(v) => set("contrastAuto", v === true ? "on" : "off")} data-testid="setting-contrast-auto" className="mt-0.5" />
            <span>
              <span className="font-medium">{t("auto")}</span>
              <span className="block text-muted-foreground">{t("autoHint")}</span>
            </span>
          </label>
        </Setting>

        <div className="flex flex-wrap items-center gap-3 border-t pt-4">
          <Button variant="outline" onClick={() => setConfirmReset(true)} data-testid="text-reset">
            <RotateCcwIcon />
            {t("reset")}
          </Button>
          <p className="text-sm text-muted-foreground">{t("instant")}</p>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title={t("resetTitle")}
        description={t("resetText")}
        confirmLabel={t("resetConfirm")}
        onConfirm={reset}
      />
    </div>
  );
}
