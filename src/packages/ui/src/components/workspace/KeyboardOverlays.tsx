"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { WindowPreview } from "./WindowPreview";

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

export type OverviewItem = { key: string; label: string; icon: ReactNode; minimized: boolean; content: ReactNode };

/**
 * Toutes les fenêtres ouvertes (Alt + Entrée), comme la vue des tâches de Windows (02/12/2026) :
 * bureau assombri, aperçu en grand du contenu de chaque fenêtre, ✕ pour fermer, flèches puis Entrée, Échap pour revenir.
 */
export function WindowsOverview({
  open,
  onOpenChange,
  items,
  current,
  onPick,
  onClose,
  cardWidth,
  veil = "clear",
  image,
}: {
  /** Voile : presque transparent (par défaut), léger ou plus marqué ; image d'arrière-plan facultative (02/12/2026) */
  veil?: "clear" | "light" | "strong";
  image?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: OverviewItem[];
  current: string | null;
  onPick: (key: string) => void;
  onClose: (key: string) => void;
  cardWidth: number;
}) {
  const t = useTranslations("ui.keys");
  const tw = useTranslations("ui.window");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        overlayClassName="bg-transparent supports-backdrop-filter:backdrop-blur-none"
        className={`top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col items-center justify-center gap-6 rounded-none border-0 bg-cover bg-center p-8 text-foreground ring-0 sm:max-w-none ${VEILS[veil]}`}
        // Le voile choisi reste posé par-dessus l'image d'arrière-plan
        style={image ? { backgroundImage: `linear-gradient(${VEIL_TINT[veil]}, ${VEIL_TINT[veil]}), url("${image.replace(/"/g, "")}")` } : undefined}
        data-veil={veil}
        data-testid="windows-overview"
      >
        <OverviewGrid items={items} current={current} onPick={onPick} onClose={onClose} cardWidth={cardWidth} closeLabel={(name) => tw("close", { name })}
          title={t("overviewTitle")} hint={t("overviewHint")} empty={t("overviewEmpty")} minimizedLabel={t("minimized")} />
      </DialogContent>
    </Dialog>
  );
}

function OverviewGrid({
  items,
  current,
  onPick,
  onClose,
  cardWidth,
  closeLabel,
  title,
  hint,
  empty,
  minimizedLabel,
}: {
  items: OverviewItem[];
  current: string | null;
  onPick: (key: string) => void;
  onClose: (key: string) => void;
  cardWidth: number;
  closeLabel: (name: string) => string;
  title: string;
  hint: string;
  empty: string;
  minimizedLabel: string;
}) {
  // Recréé à chaque ouverture : la sélection part de l'écran courant
  const [sel, setSel] = useState(() => Math.max(0, items.findIndex((i) => i.key === current)));
  const perRow = Math.min(3, Math.max(items.length, 1));
  const cur = Math.min(sel, Math.max(items.length - 1, 0));
  return (
    <>
      <DialogHeader className="sr-only">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{hint}</DialogDescription>
      </DialogHeader>
      {items.length === 0 ? (
        <p className="rounded-full bg-card/90 px-3 py-1 text-sm text-foreground shadow-sm">{empty}</p>
      ) : (
        <div
          role="listbox"
          aria-label={title}
          tabIndex={0}
          // biome-ignore lint/a11y/noAutofocus: la vue s'ouvre au clavier, on choisit tout de suite
          autoFocus
          aria-activedescendant={`sc-ov-${cur}`}
          className="flex max-h-[85dvh] max-w-full flex-wrap justify-center gap-6 overflow-auto p-2 outline-none"
          onKeyDown={(e) => {
            // Gauche / droite d'une fenêtre, haut / bas d'une rangée
            const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: perRow, ArrowUp: -perRow }[e.key];
            if (step) {
              e.preventDefault();
              setSel(Math.min(Math.max(cur + step, 0), items.length - 1));
            } else if (e.key === "Enter" && !e.altKey) {
              e.preventDefault();
              onPick(items[cur].key);
            }
          }}
        >
          {items.map((it, i) => (
            <WindowPreview
              key={it.key}
              id={`sc-ov-${i}`}
              windowKey={it.key}
              label={it.label}
              icon={it.icon}
              width={cardWidth}
              selected={i === cur}
              note={it.minimized ? minimizedLabel : undefined}
              onHover={() => setSel(i)}
              onPick={() => onPick(it.key)}
              closeLabel={closeLabel(it.label)}
              onClose={() => onClose(it.key)}
            >
              {it.content}
            </WindowPreview>
          ))}
        </div>
      )}
      <p className="rounded-full bg-card/90 px-3 py-1 text-sm text-foreground shadow-sm">{hint}</p>
    </>
  );
}

/** Voile blanc flou de la vue Alt + Entrée (on devine les fenêtres derrière) */
const VEIL_TINT = {
  clear: "color-mix(in oklab, var(--color-card) 10%, transparent)",
  light: "color-mix(in oklab, var(--color-card) 30%, transparent)",
  strong: "color-mix(in oklab, var(--color-card) 55%, transparent)",
};
const VEILS = {
  clear: "bg-card/10 backdrop-blur-[3px]",
  light: "bg-card/30 backdrop-blur-[6px]",
  strong: "bg-card/55 backdrop-blur-[10px]",
} as const;

/** Sélecteur Alt maintenu + N : aperçus des fenêtres, une par une ; relâcher Alt ouvre la fenêtre choisie */
export function WindowSwitcher({ items, selected, width = 320 }: { items: OverviewItem[]; selected: string; width?: number }) {
  const t = useTranslations("ui.keys");
  // Même taille et même rangement que la vue Alt + Entrée : 3 aperçus par rangée au plus ;
  // bandeau clair en thème jour, sombre en thème nuit (décision du 02/12/2026)
  const perRow = Math.min(3, Math.max(items.length, 1));
  return (
    <div className="pointer-events-none fixed inset-0 z-[10050] grid place-items-center p-4" data-testid="window-switcher">
      <div role="listbox" aria-label={t("overviewTitle")} className="flex max-w-full flex-wrap justify-center gap-6 rounded-2xl border bg-card/95 p-4 text-card-foreground shadow-2xl backdrop-blur-md" style={{ width: perRow * width + (perRow - 1) * 24 + 36 }}>
        {items.map((it) => (
          <WindowPreview plain key={it.key} windowKey={it.key} label={it.label} icon={it.icon} width={width} selected={it.key === selected} note={it.minimized ? t("minimized") : undefined} onPick={() => {}}>
            {it.content}
          </WindowPreview>
        ))}
      </div>
      <span className="sr-only" aria-live="polite">{items.find((i) => i.key === selected)?.label}</span>
    </div>
  );
}

/** Choix d'une fenêtre par aperçu (autre côté de Diviser / Partiel) : flèches puis Entrée, Échap pour ignorer */
export function PreviewPicker({ items, width, label, onPick, onCancel }: { items: OverviewItem[]; width: number; label: string; onPick: (key: string) => void; onCancel: () => void }) {
  const [sel, setSel] = useState(0);
  const cur = Math.min(sel, Math.max(items.length - 1, 0));
  return (
    <div
      role="listbox"
      aria-label={label}
      tabIndex={0}
      // biome-ignore lint/a11y/noAutofocus: la zone apparaît juste après le choix de la disposition, on choisit tout de suite
      autoFocus
      aria-activedescendant={`sc-pick-${cur}`}
      className="flex max-h-[75%] flex-wrap justify-center gap-4 overflow-auto rounded-lg p-1 outline-none focus-visible:ring-2 focus-visible:ring-on-nav/60"
      onKeyDown={(e) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (step) {
          e.preventDefault();
          setSel(Math.min(Math.max(cur + step, 0), items.length - 1));
        } else if (e.key === "Enter" && items[cur]) {
          e.preventDefault();
          onPick(items[cur].key);
        } else if (e.key === "Escape") {
          e.preventDefault();
          onCancel();
        }
      }}
    >
      {items.map((it, i) => (
        <WindowPreview plain key={it.key} id={`sc-pick-${i}`} windowKey={it.key} label={it.label} icon={it.icon} width={width} selected={i === cur} note={it.minimized ? undefined : undefined} onHover={() => setSel(i)} onPick={() => onPick(it.key)}>
          {it.content}
        </WindowPreview>
      ))}
    </div>
  );
}
