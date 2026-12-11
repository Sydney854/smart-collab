"use client";

import { ConfirmDialog, EVENT_ROLE_COLORS, EVENT_ROLES, EventGlyph, EVENTS, type EventKey, effectiveEventColor, eventContrast, eventIcon, hueGap, onColor } from "@smart-collab/ui";
import { Button } from "@smart-collab/ui/components/ui/button";
import { CheckIcon, CircleCheckIcon, RotateCcwIcon, TriangleAlertIcon, Undo2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Setting } from "../settings/Setting";
import { useEventDraft } from "./useEventDraft";

/** Journal de l'illustration : heure, événement, détail (données fictives) */
const JOURNAL: [string, EventKey][] = [
  ["16:08", "evenement"],
  ["15:15", "alerte"],
  ["14:40", "validation"],
  ["13:20", "succes"],
  ["12:05", "echec"],
  ["11:30", "action"],
];
/** Icône montrée à côté de chaque type de message (Neutre : « Annulé ») */
const ROLE_EVENT: Record<(typeof EVENT_ROLES)[number], EventKey> = { action: "action", evenement: "evenement", alerte: "alerte", validation: "validation", succes: "succes", echec: "echec", neutre: "annule" };
const ratio = (n: number, locale: string) => n.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/**
 * Paramètres → Personnalisation → Couleurs d'événements (maquette « Texte et icônes » du 06/12/2026, onglet 4) :
 * une couleur par type de message, réglage de l'entreprise (core.settings.manage), enregistré et tracé.
 */
export function EventColorSettings() {
  const t = useTranslations("settings.events");
  const { draft, setDraft, dirty, busy, save, reset, discard, preview, contrast, auto, min } = useEventDraft();
  const [confirmReset, setConfirmReset] = useState(false);
  const locale = t("locale");
  const close = hueGap(draft.colors.succes, draft.colors.echec) < 45;
  const setColor = (role: (typeof EVENT_ROLES)[number], c: string) => setDraft({ ...draft, colors: { ...draft.colors, [role]: c.toLowerCase() } });

  return (
    <div className="grid gap-7 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <aside aria-label={t("journalTitle")} data-testid="events-preview" className="order-first @4xl:order-last">
        <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-card @4xl:sticky @4xl:top-4">
          <p className="text-xs font-semibold text-muted-foreground uppercase">{t("journalTitle")}</p>
          <ol className="flex flex-col gap-3">
            {JOURNAL.map(([h, ev]) => {
              const role = EVENTS[ev][1];
              return (
                <li key={ev} className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-start gap-2 text-sm" data-preview-event={ev}>
                  <span className="pt-0.5 text-xs text-muted-foreground tabular-nums">{h}</span>
                  <EventGlyph role={role} icon={eventIcon(draft, ev)} iconStyle={draft.iconStyle} colors={preview[role]} className="size-6" />
                  <span>
                    <b style={{ color: preview[role].text }}>{t(`journal.${ev}.title`)}</b>
                    <span className="block text-muted-foreground">{t(`journal.${ev}.detail`)}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col gap-6">
        <Setting id="set-ev-colors" testId="setting-event-colors" title={t("colorsTitle")} hint={t("colorsHint", { min: ratio(min, locale), level: t(`levels.${contrast}`) })} scope="company">
          <ul className="flex flex-col gap-2">
            {EVENT_ROLES.map((role) => {
              const c = draft.colors[role];
              // Contraste de chaque mode avec la couleur réellement affichée dans ce mode (ajustée si l'ajustement automatique est actif)
              const light = eventContrast(effectiveEventColor(c, "light", contrast, auto), "light");
              const dark = eventContrast(effectiveEventColor(c, "dark", contrast, auto), "dark");
              return (
                <li key={role} data-role={role} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-xl border bg-card p-2.5 @2xl:grid-cols-[9rem_minmax(0,1fr)_auto]">
                  <span className="flex items-center gap-2">
                    <EventGlyph role={role} icon={eventIcon(draft, ROLE_EVENT[role])} iconStyle="douce" colors={preview[role]} className="size-6" />
                    <span>
                      <b className="block text-sm" style={{ color: preview[role].text }}>{t(`roles.${role}.name`)}</b>
                      <span className="text-xs text-muted-foreground">{t(`roles.${role}.hint`)}</span>
                    </span>
                  </span>
                  <span role="radiogroup" aria-label={t("colorOf", { role: t(`roles.${role}.name`) })} className="col-span-2 flex flex-wrap items-center gap-1.5 @2xl:col-span-1">
                    {EVENT_ROLE_COLORS[role][1].map((p, i, all) => (
                      <button
                        key={p}
                        type="button"
                        role="radio"
                        aria-checked={c === p}
                        aria-label={t("proposal", { n: i + 1, total: all.length })}
                        data-color={p}
                        onClick={() => setColor(role, p)}
                        className="grid size-7 place-items-center rounded-full outline-none ring-offset-2 ring-offset-card focus-visible:ring-2 focus-visible:ring-ring aria-checked:ring-2 aria-checked:ring-foreground"
                        style={{ background: p }}
                      >
                        {c === p && <CheckIcon className="size-3.5" style={{ color: onColor(p) }} aria-hidden />}
                      </button>
                    ))}
                    <label className="ml-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <input type="color" value={c} onChange={(e) => setColor(role, e.target.value)} data-testid={`event-color-${role}`} className="size-7 cursor-pointer rounded-md border bg-card p-0.5" />
                      {t("custom")}
                    </label>
                  </span>
                  <span className="row-start-1 col-start-2 flex flex-col items-end text-xs tabular-nums @2xl:row-auto @2xl:col-auto" data-testid={`event-contrast-${role}`}>
                    {(["light", "dark"] as const).map((m) => {
                      const r = m === "light" ? light : dark;
                      return (
                        <span key={m} className="flex items-center gap-1 whitespace-nowrap">
                          {t(`modes.${m}`)} {ratio(r, locale)} : 1
                          {r >= min ? <CircleCheckIcon className="size-3.5 text-green-strong" aria-label={t("readable")} /> : <TriangleAlertIcon className="size-3.5 text-red-strong" aria-label={t("tooPale")} />}
                        </span>
                      );
                    })}
                  </span>
                </li>
              );
            })}
          </ul>
          {close && (
            <p role="alert" className="flex items-start gap-2 rounded-lg border border-amber/40 bg-amber-l p-3 text-sm text-amber-strong" data-testid="event-close-warning">
              <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
              {t("tooClose")}
            </p>
          )}
          {!auto && <p className="text-xs text-muted-foreground">{t("autoOff")}</p>}
        </Setting>
        <SaveBar dirty={dirty} busy={busy} onSave={save} onDiscard={discard} onReset={() => setConfirmReset(true)} />
      </div>
      <ConfirmDialog open={confirmReset} onOpenChange={setConfirmReset} title={t("resetTitle")} description={t("resetText")} confirmLabel={t("resetConfirm")} onConfirm={reset} />
    </div>
  );
}

/** Barre d'enregistrement commune aux deux rubriques d'événements */
export function SaveBar({ dirty, busy, onSave, onDiscard, onReset }: { dirty: boolean; busy: boolean; onSave: () => void; onDiscard: () => void; onReset: () => void }) {
  const t = useTranslations("settings.events");
  return (
    <div className="flex flex-wrap items-center gap-3 border-t pt-4">
      <Button onClick={onSave} disabled={busy || !dirty} data-testid="events-save">
        {t("save")}
      </Button>
      {/* Retour aux valeurs enregistrées (comme dans Profils et droits, décision G4) */}
      <Button variant="outline" onClick={onDiscard} disabled={busy || !dirty} data-testid="events-discard">
        <Undo2Icon />
        {t("discard")}
      </Button>
      <Button variant="ghost" onClick={onReset} disabled={busy} data-testid="events-reset">
        <RotateCcwIcon />
        {t("reset")}
      </Button>
      <p className="text-sm text-muted-foreground">{dirty ? t("unsaved") : t("forEveryone")}</p>
    </div>
  );
}
