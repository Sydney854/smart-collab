"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import type { LayoutKind, LayoutSide } from "./layouts";

type Zone = { x: number; y: number; w: number; h: number; side?: LayoutSide; label?: string };

/**
 * Menu des dispositions (survol du bouton agrandir), validé le 02/12/2026 :
 * chaque dessin est cliquable par zone (côté gauche ou droit, quart voulu).
 */
export function LayoutMenu({
  title,
  onPick,
  focusFirst,
  placement = "below",
}: {
  title: string;
  onPick: (kind: LayoutKind, side?: LayoutSide) => void;
  focusFirst?: boolean;
  /** « below » : sous le bouton (barre de titre) ; « left » : à gauche (barre verticale de la fenêtre agrandie) */
  placement?: "below" | "left";
}) {
  const t = useTranslations("ui.layout");
  const ref = useRef<HTMLDivElement>(null);
  // Ouvert au clavier (flèche bas sur le bouton agrandir) : le focus va sur la première zone
  useEffect(() => {
    if (focusFirst) ref.current?.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus();
  }, [focusFirst]);
  const move = (step: number) => {
    const all = [...(ref.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") ?? [])];
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    all[(i + step + all.length) % all.length]?.focus();
  };
  const items: { kind: LayoutKind; zones: Zone[]; inert?: Zone[] }[] = [
    { kind: "split", zones: [{ x: 4, y: 6, w: 44, h: 88, side: "L", label: t("left") }, { x: 52, y: 6, w: 44, h: 88, side: "R", label: t("right") }] },
    { kind: "part", zones: [{ x: 4, y: 6, w: 58, h: 88, side: "L", label: t("left") }, { x: 66, y: 6, w: 30, h: 88, side: "R", label: t("right") }] },
    { kind: "full", zones: [{ x: 4, y: 6, w: 92, h: 88 }] },
    { kind: "float", zones: [{ x: 58, y: 52, w: 38, h: 42 }], inert: [{ x: 4, y: 6, w: 92, h: 88 }] },
    {
      kind: "quarter",
      zones: ([0, 1, 2, 3] as const).map((q) => ({ x: 4 + (q % 2) * 47, y: 6 + Math.floor(q / 2) * 46, w: 45, h: 42, side: q, label: t(`q${q}`) })),
    },
  ];
  return (
    <div
      ref={ref}
      role="menu"
      // Flèches : zone suivante ou précédente, dans l'ordre des dessins
      onKeyDown={(e) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (step) {
          e.preventDefault();
          move(step);
        }
      }}
      aria-label={t("title", { name: title })}
      data-testid="layout-menu"
      className={`absolute z-[10001] ${placement === "left" ? "top-0 right-full mr-2" : "top-full right-0 mt-1"} grid w-max grid-cols-2 gap-1.5 rounded-xl border bg-card p-2.5 text-card-foreground shadow-lg`}
    >
      <p className="col-span-2 px-1 pb-0.5 text-xs font-medium text-muted-foreground">{t("title", { name: title })}</p>
      {items.map(({ kind, zones, inert }) => (
        <div key={kind} className="flex flex-col items-center gap-1 rounded-lg p-1.5 text-xs font-semibold" data-layout={kind}>
          <span className="relative block h-12 w-20 rounded-md border bg-muted">
            {inert?.map((z) => (
              <span key="bg" aria-hidden className="absolute rounded-sm bg-foreground/15" style={{ left: `${z.x}%`, top: `${z.y}%`, width: `${z.w}%`, height: `${z.h}%` }} />
            ))}
            {zones.map((z, i) => (
              <button
                key={i}
                type="button"
                role="menuitem"
                aria-label={z.label ? `${t(kind)} · ${z.label}` : t(kind)}
                data-side={z.side ?? ""}
                onClick={(e) => {
                  e.stopPropagation();
                  onPick(kind, z.side);
                }}
                className="absolute rounded-sm bg-foreground/25 outline-none hover:bg-primary focus-visible:bg-primary"
                style={{ left: `${z.x}%`, top: `${z.y}%`, width: `${z.w}%`, height: `${z.h}%` }}
              />
            ))}
          </span>
          {t(kind)}
        </div>
      ))}
    </div>
  );
}

/**
 * Bouton avec le menu des dispositions au survol (court délai, comme ChromeOS) ou à la flèche bas.
 * Sert au bouton « remettre en fenêtre » de la fenêtre agrandie (décision du 02/12/2026).
 */
export function LayoutHover({
  title,
  onPick,
  placement,
  children,
}: {
  title: string;
  onPick: (kind: LayoutKind, side?: LayoutSide) => void;
  placement?: "below" | "left";
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [byKeyboard, setByKeyboard] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const later = (v: boolean, ms: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(v), ms);
  };
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <span
      className="relative"
      onPointerEnter={() => {
        setByKeyboard(false);
        later(true, 350);
      }}
      onPointerLeave={() => !byKeyboard && later(false, 250)}
      onClickCapture={() => clearTimeout(timer.current)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowDown" && !open) {
          e.preventDefault();
          setByKeyboard(true);
          setOpen(true);
        }
      }}
    >
      {children}
      {open && (
        <LayoutMenu
          title={title}
          placement={placement}
          focusFirst={byKeyboard}
          onPick={(kind, side) => {
            setOpen(false);
            onPick(kind, side);
          }}
        />
      )}
    </span>
  );
}
