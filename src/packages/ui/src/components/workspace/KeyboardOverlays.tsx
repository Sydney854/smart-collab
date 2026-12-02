"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";

const Kbd = ({ children }: { children: ReactNode }) => (
  <kbd className="inline-flex h-6 items-center rounded-md border border-b-2 bg-muted px-1.5 font-sans text-xs font-semibold whitespace-nowrap">{children}</kbd>
);

/** Aide des raccourcis (Alt + I), proposition B4 validée le 02/12/2026 */
export function ShortcutsHelp({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("ui.keys");
  const rows: [string, ReactNode][] = [
    [t("minimize"), <><Kbd>Alt</Kbd>+<Kbd>R</Kbd></>],
    [t("close"), <><Kbd>Alt</Kbd>+<Kbd>F</Kbd> <span className="text-muted-foreground">{t("closeAlt")}</span> <Kbd>Alt</Kbd>+<Kbd>X</Kbd></>],
    [t("maximize"), <><Kbd>Alt</Kbd>+<Kbd>A</Kbd></>],
    [t("next"), <><Kbd>Alt</Kbd>+<Kbd>N</Kbd></>],
    [t("overview"), <><Kbd>Alt</Kbd>+<Kbd>{t("enterKey")}</Kbd></>],
    [t("help"), <><Kbd>Alt</Kbd>+<Kbd>I</Kbd></>],
    [t("letter"), <><Kbd>Alt Gr</Kbd>+<Kbd>{t("letterKey")}</Kbd></>],
  ];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg" data-testid="shortcuts-help">
        <DialogHeader>
          <DialogTitle>{t("helpTitle")}</DialogTitle>
          <DialogDescription>{t("helpHint")}</DialogDescription>
        </DialogHeader>
        <dl className="flex flex-col text-sm">
          {rows.map(([label, keys]) => (
            <div key={label} className="flex items-center justify-between gap-3 border-b py-2 last:border-b-0">
              <dt>{label}</dt>
              <dd className="flex shrink-0 items-center gap-1">{keys}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-muted-foreground">{t("letterHint")}</p>
      </DialogContent>
    </Dialog>
  );
}

export type OverviewItem = { key: string; label: string; icon: ReactNode; minimized: boolean };

/** Toutes les fenêtres ouvertes (Alt + Entrée), comme la vue des tâches de Windows */
export function WindowsOverview({
  open,
  onOpenChange,
  items,
  current,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: OverviewItem[];
  current: string | null;
  onPick: (key: string) => void;
}) {
  const t = useTranslations("ui.keys");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl" data-testid="windows-overview">
        {/* Recréé à chaque ouverture : la sélection part de l'écran courant */}
        <OverviewGrid items={items} current={current} onPick={onPick} title={t("overviewTitle")} hint={t("overviewHint")} empty={t("overviewEmpty")} minimizedLabel={t("minimized")} />
      </DialogContent>
    </Dialog>
  );
}

function OverviewGrid({
  items,
  current,
  onPick,
  title,
  hint,
  empty,
  minimizedLabel,
}: {
  items: OverviewItem[];
  current: string | null;
  onPick: (key: string) => void;
  title: string;
  hint: string;
  empty: string;
  minimizedLabel: string;
}) {
  const [sel, setSel] = useState(() => Math.max(0, items.findIndex((i) => i.key === current)));
  return (
    <>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{hint}</DialogDescription>
      </DialogHeader>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <div
          role="listbox"
          aria-label={title}
          tabIndex={0}
          // biome-ignore lint/a11y/noAutofocus: la vue s'ouvre au clavier, on choisit tout de suite
          autoFocus
          aria-activedescendant={`sc-ov-${sel}`}
          className="grid grid-cols-1 gap-3 outline-none sm:grid-cols-2"
          onKeyDown={(e) => {
            // Deux colonnes : gauche / droite d'une case, haut / bas d'une ligne
            const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 2, ArrowUp: -2 }[e.key];
            if (step) {
              e.preventDefault();
              setSel((i) => Math.min(Math.max(i + step, 0), items.length - 1));
            } else if (e.key === "Enter" && !e.altKey) {
              e.preventDefault();
              onPick(items[sel].key);
            }
          }}
        >
          {items.map((it, i) => (
            <div
              key={it.key}
              id={`sc-ov-${i}`}
              role="option"
              aria-selected={i === sel}
              tabIndex={-1}
              data-window={it.key}
              onMouseEnter={() => setSel(i)}
              onClick={() => onPick(it.key)}
              onKeyDown={(e) => e.key === "Enter" && onPick(it.key)}
              className="flex cursor-pointer items-center gap-3 rounded-xl border-2 bg-card p-4 aria-selected:border-primary aria-selected:bg-primary/5 [&_svg]:size-6"
            >
              {it.icon}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{it.label}</span>
                {it.minimized && <span className="text-xs text-muted-foreground">{minimizedLabel}</span>}
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
