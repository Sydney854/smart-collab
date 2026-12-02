"use client";

import { XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { ScreenContainerContext } from "./context";

/** Taille virtuelle de l'écran réduit dans l'aperçu (format 16:10 pour toutes les fenêtres) */
const VW = 1200;
const VH = 750;

/**
 * Aperçu d'une fenêtre ouverte : son vrai contenu, réduit et inactif (ni clic, ni clavier, ni lecteur d'écran).
 * Sert au choix de l'autre côté (Diviser, Partiel), au sélecteur Alt + N et à la vue Alt + Entrée (02/12/2026).
 */
export function WindowPreview({
  id,
  windowKey,
  label,
  icon,
  width,
  selected,
  note,
  onPick,
  onHover,
  closeLabel,
  onClose,
  plain,
  children,
}: {
  /** Titre en clair sur fond bleu marine (Alt + N, choix de l'autre côté) ; sinon sur une étiquette blanche (Alt + Entrée) */
  plain?: boolean;
  id?: string;
  windowKey: string;
  label: string;
  icon: ReactNode;
  width: number;
  selected: boolean;
  note?: string;
  onPick: () => void;
  onHover?: () => void;
  closeLabel?: string;
  onClose?: () => void;
  children: ReactNode;
}) {
  const scale = width / VW;
  return (
    <div
      id={id}
      role="option"
      aria-selected={selected}
      aria-label={note ? `${label} · ${note}` : label}
      tabIndex={-1}
      data-preview-window={windowKey}
      onMouseEnter={onHover}
      onClick={onPick}
      onKeyDown={(e) => e.key === "Enter" && onPick()}
      className="group flex cursor-pointer flex-col gap-1.5 text-on-nav"
      style={{ width }}
    >
      <span className={`flex items-center gap-2 rounded-md px-2 py-0.5 text-sm font-semibold [&_svg]:size-4 ${plain ? "" : "bg-card/90 text-foreground shadow-sm"}`}>
        {icon}
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {note && <span className="shrink-0 text-xs font-normal opacity-75">{note}</span>}
        {onClose && (
          <button
            type="button"
            aria-label={closeLabel}
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="grid size-6 shrink-0 place-items-center rounded-md outline-none hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <XIcon className="!size-3.5" />
          </button>
        )}
      </span>
      <span
        className="relative block overflow-hidden rounded-lg border-2 border-transparent bg-background text-foreground shadow-lg group-hover:border-primary group-aria-selected:border-primary group-aria-selected:ring-4 group-aria-selected:ring-primary/40"
        style={{ height: Math.round(VH * scale) }}
      >
        <span inert aria-hidden className="pointer-events-none absolute top-0 left-0 block origin-top-left p-6" style={{ width: VW, height: VH, transform: `scale(${scale})` }}>
          <ScreenContainerContext.Provider value="window">{children}</ScreenContainerContext.Provider>
        </span>
      </span>
    </div>
  );
}
