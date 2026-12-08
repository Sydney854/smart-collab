"use client";

import {
  ConfirmDialog,
  EVENT_GROUPS,
  EVENT_ICON_CATEGORIES,
  EVENT_ICON_COMPONENTS,
  EVENT_ICON_KEYS,
  EVENT_ICON_STYLES,
  EVENT_ICONS,
  EVENT_KEYS,
  EVENT_ROLES,
  EventGlyph,
  EVENTS,
  type EventGroup,
  type EventIconCategory,
  type EventIconKey,
  type EventKey,
  eventIcon,
} from "@smart-collab/ui";
import { Checkbox } from "@smart-collab/ui/components/ui/checkbox";
import { Button } from "@smart-collab/ui/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@smart-collab/ui/components/ui/dialog";
import { Input } from "@smart-collab/ui/components/ui/input";
import { useIsMobile } from "@smart-collab/ui/hooks/use-mobile";
import { RotateCcwIcon, SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Choice } from "../settings/Choice";
import { Setting } from "../settings/Setting";
import { SaveBar } from "./EventColorSettings";
import { useEventDraft } from "./useEventDraft";

const NOTIFS: EventKey[] = ["attente", "stockbas", "echecco", "mention", "retard", "inventaire"];
const TOASTS: EventKey[] = ["vente", "payko", "horsligne", "export"];
const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Paramètres → Personnalisation → Icônes d'événements (maquette « Texte et icônes » du 06/12/2026, onglet 5) :
 * style des icônes, icône de chacun des 38 événements choisie dans une bibliothèque Lucide, couleur des icônes.
 * Réglage de l'entreprise (core.settings.manage), enregistré et tracé avec les couleurs des événements.
 */
export function EventIconSettings() {
  const t = useTranslations("settings.events");
  const { draft, setDraft, dirty, busy, save, reset, discard, preview } = useEventDraft();
  const [selected, setSelected] = useState<EventKey>("succes");
  const [group, setGroup] = useState<EventGroup | "all">("all");
  const [cat, setCat] = useState<EventIconCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  // Téléphone : la bibliothèque s'ouvre en plein écran quand on touche un événement (décision E-5 du 06/12/2026)
  const phone = useIsMobile() === true;
  const [libOpen, setLibOpen] = useState(false);
  const glyph = (ev: EventKey, className = "size-6") => {
    const role = EVENTS[ev][1];
    return <EventGlyph role={role} icon={eventIcon(draft, ev)} iconStyle={draft.iconStyle} colors={preview[role]} className={className} />;
  };
  const pick = (icon: EventIconKey) => {
    const icons = { ...draft.icons };
    if (icon === EVENTS[selected][2]) delete icons[selected];
    else icons[selected] = icon;
    setDraft({ ...draft, icons });
  };
  const q = norm(query.trim());
  const library = EVENT_ICON_KEYS.filter((k) => (cat === "all" || EVENT_ICONS[k] === cat) && (!q || norm(t(`icons.${k}`)).includes(q) || k.includes(q)));
  const events = EVENT_KEYS.filter((k) => group === "all" || EVENTS[k][0] === group);
  const selRole = EVENTS[selected][1];
  const chip = "rounded-full border px-2.5 py-1 text-xs font-medium outline-none hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-selection aria-pressed:bg-selection/10";

  // En plein écran (téléphone) la grille prend toute la hauteur restante (07/12/2026)
  const libraryPanel = (full: boolean) => (
          <div className={`flex flex-col gap-3 rounded-xl border bg-muted/50 p-3 ${full ? "min-h-0 flex-1" : ""}`} data-testid="icon-library">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-sm font-semibold">
                {glyph(selected)}
                {t("iconFor", { event: t(`list.${selected}`) })}
                <span className="font-normal text-muted-foreground">· {t(`roles.${selRole}.name`)}</span>
              </p>
              <button type="button" onClick={() => pick(EVENTS[selected][2])} disabled={!draft.icons[selected]} data-testid="icon-restore" className="inline-flex items-center gap-1 text-sm font-medium text-gold-strong disabled:text-muted-foreground disabled:opacity-60">
                <RotateCcwIcon className="size-3.5" aria-hidden />
                {t("restore")}
              </button>
            </div>
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} aria-label={t("search")} className="pl-8" data-testid="icon-search" />
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("catFilter")}>
              {(["all", ...EVENT_ICON_CATEGORIES] as const).map((c) => (
                <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className={chip}>
                  {t(`cats.${c}`)}
                </button>
              ))}
            </div>
            <div role="radiogroup" aria-label={t("library")} className={`grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] content-start gap-1.5 overflow-y-auto p-0.5 ${full ? "min-h-0 flex-1" : "max-h-80"}`}>
              {library.map((k) => {
                const Icon = EVENT_ICON_COMPONENTS[k];
                const on = eventIcon(draft, selected) === k;
                return (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    data-icon={k}
                    onClick={() => pick(k)}
                    className="flex flex-col items-center gap-1 rounded-lg border bg-card p-2 text-center text-xs outline-none hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring aria-checked:border-selection aria-checked:bg-selection/10"
                  >
                    <Icon className="size-5" style={{ color: preview[selRole].icon }} aria-hidden />
                    <span className="leading-tight">{t(`icons.${k}`)}</span>
                  </button>
                );
              })}
              {library.length === 0 && <p className="col-span-full p-3 text-sm text-muted-foreground">{t("noIcon")}</p>}
            </div>
          </div>
  );

  return (
    <div className="grid gap-7 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <aside aria-label={t("notifTitle")} data-testid="event-icons-preview" className="order-first @4xl:order-last">
        <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-card @4xl:sticky @4xl:top-4">
          <p className="text-xs font-semibold text-muted-foreground uppercase">{t("notifTitle")}</p>
          <ul className="flex flex-col divide-y rounded-lg border">
            {NOTIFS.map((ev) => (
              <li key={ev} className="flex items-start gap-2.5 p-2.5 text-sm" data-preview-event={ev}>
                {glyph(ev)}
                <span>
                  <b className="block">{t(`notif.${ev}.title`)}</b>
                  <span className="text-xs text-muted-foreground">{t(`notif.${ev}.when`)}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs font-semibold text-muted-foreground uppercase">{t("toastTitle")}</p>
          <ul className="flex flex-col gap-2">
            {TOASTS.map((ev) => (
              <li key={ev} className="flex items-start gap-2.5 rounded-lg border bg-card p-2.5 text-sm shadow-card" data-preview-event={ev}>
                {glyph(ev, "size-5")}
                <span>
                  <b className="block">{t(`toast.${ev}.title`)}</b>
                  <span className="text-xs text-muted-foreground">{t(`toast.${ev}.detail`)}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col gap-7">
        <Setting id="set-ev-style" testId="setting-event-icon-style" title={t("styleTitle")} hint={t("styleHint")} scope="company">
          {/* Autant de cartes par ligne que la place le permet, en fenêtre comme en plein écran : l'aperçu ne déborde jamais */}
          <div role="radiogroup" aria-labelledby="set-ev-style" className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-3">
            {EVENT_ICON_STYLES.map((st) => (
              <Choice key={st} checked={draft.iconStyle === st} onSelect={() => setDraft({ ...draft, iconStyle: st })} label={t(`styles.${st}`)} hint={st === "douce" ? t("default") : undefined} data={{ "data-value": st }}>
                <span className="flex max-w-full gap-1.5 pr-4" aria-hidden>
                  {(["succes", "alerte", "echec"] as EventKey[]).map((ev) => (
                    <EventGlyph key={ev} role={EVENTS[ev][1]} icon={eventIcon(draft, ev)} iconStyle={st} colors={preview[EVENTS[ev][1]]} className="size-7 min-w-0 shrink" />
                  ))}
                </span>
              </Choice>
            ))}
          </div>
        </Setting>

        <Setting id="set-ev-icons" testId="setting-event-icons" title={t("iconsTitle")} hint={t("iconsHint")} scope="company">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("groupFilter")}>
            {(["all", ...EVENT_GROUPS] as const).map((g) => (
              <button key={g} type="button" aria-pressed={group === g} onClick={() => setGroup(g)} className={chip}>
                {t(`groups.${g}`)}
              </button>
            ))}
          </div>
          <div role="radiogroup" aria-label={t("eventList")} className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-1.5" data-testid="event-list">
            {events.map((ev) => (
              <button
                key={ev}
                type="button"
                role="radio"
                aria-checked={selected === ev}
                data-event={ev}
                onClick={() => {
                  setSelected(ev);
                  if (phone) setLibOpen(true);
                }}
                className="flex items-center gap-2 rounded-lg border bg-card px-2.5 py-2 text-left text-sm outline-none hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring aria-checked:border-selection aria-checked:bg-selection/5"
              >
                {glyph(ev, "size-5")}
                <span className="min-w-0 flex-1">{t(`list.${ev}`)}</span>
                {draft.icons[ev] && (
                  <span className="size-1.5 shrink-0 rounded-full bg-primary">
                    <span className="sr-only">{t("changed")}</span>
                  </span>
                )}
              </button>
            ))}
          </div>

          {phone ? (
            <Dialog open={libOpen} onOpenChange={setLibOpen}>
              <DialogContent showCloseButton={false} className="flex h-dvh w-screen max-w-none flex-col gap-3 overflow-hidden rounded-none p-4 sm:max-w-none" data-testid="icon-library-full">
                <div className="flex items-center justify-between gap-2">
                  <DialogTitle>{t("library")}</DialogTitle>
                  <Button size="sm" onClick={() => setLibOpen(false)} data-testid="icon-library-done">
                    {t("done")}
                  </Button>
                </div>
                <DialogDescription className="sr-only">{t("libraryHint")}</DialogDescription>
                {libraryPanel(true)}
              </DialogContent>
            </Dialog>
          ) : (
            libraryPanel(false)
          )}
        </Setting>

        <Setting id="set-ev-icon-colors" testId="setting-event-icon-colors" title={t("iconColorTitle")} hint={t("iconColorHint")} scope="company">
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={draft.iconsLinked} onCheckedChange={(v) => setDraft({ ...draft, iconsLinked: v === true })} data-testid="event-icons-linked" />
            {t("linked")}
          </label>
          {!draft.iconsLinked && (
            <div className="grid grid-cols-2 gap-2 @xl:grid-cols-4">
              {EVENT_ROLES.map((r) => (
                <label key={r} className="flex items-center gap-2 rounded-lg border bg-card p-2 text-sm">
                  <input type="color" value={draft.iconColors[r]} onChange={(e) => setDraft({ ...draft, iconColors: { ...draft.iconColors, [r]: e.target.value.toLowerCase() } })} className="size-7 cursor-pointer rounded-md border bg-card p-0.5" data-testid={`event-icon-color-${r}`} />
                  {t(`roles.${r}.name`)}
                </label>
              ))}
            </div>
          )}
        </Setting>
        <SaveBar dirty={dirty} busy={busy} onSave={save} onDiscard={discard} onReset={() => setConfirmReset(true)} />
      </div>
      <ConfirmDialog open={confirmReset} onOpenChange={setConfirmReset} title={t("resetTitle")} description={t("resetText")} confirmLabel={t("resetConfirm")} onConfirm={reset} />
    </div>
  );
}
