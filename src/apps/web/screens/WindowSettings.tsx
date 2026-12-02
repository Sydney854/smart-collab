"use client";

import {
  OVERVIEW_VEILS,
  type OverviewVeil,
  SWITCHER_SIZES,
  type SwitcherSize,
  WINDOW_ARRANGES,
  type WindowArrange,
  safeBgImage,
  useAppearance,
  useStorageKey,
} from "@smart-collab/ui";
import { Button } from "@smart-collab/ui/components/ui/button";
import { ImageIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

/** Taille maximale de l'image d'arrière-plan enregistrée (réduite pour tenir sur l'appareil) */
const MAX_BG_WIDTH = 1920;
const MAX_BG_HEIGHT = 1200;

/** Réduit l'image choisie et la retourne en JPEG (data URL) ; rien n'est envoyé sur Internet */
function shrink(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, MAX_BG_WIDTH / img.width, MAX_BG_HEIGHT / img.height);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image"));
    };
    img.src = url;
  });
}

/**
 * Paramètres → Apparence → Fenêtres (décision du 02/12/2026) : disposition intelligente, taille des aperçus d'Alt + N,
 * voile et image d'arrière-plan de la vue Alt + Entrée. L'image reste sur cet appareil (par personne et entreprise).
 */
export function WindowSettings({ Choice }: { Choice: (p: { checked: boolean; onSelect: () => void; label: string; hint?: string; children?: ReactNode }) => ReactNode }) {
  const t = useTranslations("settings");
  const { windowArrange, switcherSize, overviewVeil, set } = useAppearance();
  const bgKey = useStorageKey("sc-overview-bg");
  const [bg, setBg] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture du stockage de l'appareil après l'affichage
      setBg(safeBgImage(window.localStorage.getItem(bgKey)));
    } catch {
      setBg(null);
    }
  }, [bgKey]);
  const save = (v: string | null) => {
    try {
      if (v) window.localStorage.setItem(bgKey, v);
      else window.localStorage.removeItem(bgKey);
      setBg(v);
      toast.success(t("windows.saved"));
    } catch {
      toast.error(t("windows.tooBig"));
    }
  };

  return (
    <section aria-labelledby="set-windows" data-testid="setting-windows" className="flex flex-col gap-5">
      <div>
        <h2 id="set-windows" className="font-semibold">{t("windows.title")}</h2>
        <p className="text-sm text-muted-foreground">{t("windows.hint")}</p>
      </div>

      <div>
        <h3 id="set-arrange" className="mb-2 text-sm font-semibold">{t("windows.arrange")}</h3>
        <div role="radiogroup" aria-labelledby="set-arrange" className="grid grid-cols-1 gap-3 @xl:grid-cols-2" data-testid="setting-arrange">
          {WINDOW_ARRANGES.map((v: WindowArrange) => (
            <Choice key={v} checked={windowArrange === v} onSelect={() => set("windowArrange", v)} label={t(`windows.arranges.${v}.name`)} hint={t(`windows.arranges.${v}.hint`)} />
          ))}
        </div>
      </div>

      <div>
        <h3 id="set-switcher" className="mb-2 text-sm font-semibold">{t("windows.switcher")}</h3>
        <div role="radiogroup" aria-labelledby="set-switcher" className="grid grid-cols-2 gap-3 @xl:max-w-md" data-testid="setting-switcher">
          {SWITCHER_SIZES.map((v: SwitcherSize) => (
            <Choice key={v} checked={switcherSize === v} onSelect={() => set("switcherSize", v)} label={t(`windows.sizes.${v}`)} />
          ))}
        </div>
      </div>

      <div>
        <h3 id="set-veil" className="mb-2 text-sm font-semibold">{t("windows.veil")}</h3>
        <div role="radiogroup" aria-labelledby="set-veil" className="grid grid-cols-1 gap-3 @xl:grid-cols-3" data-testid="setting-veil">
          {OVERVIEW_VEILS.map((v: OverviewVeil) => (
            <Choice key={v} checked={overviewVeil === v} onSelect={() => set("overviewVeil", v)} label={t(`windows.veils.${v}`)} />
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3" data-testid="setting-veil-image">
          <span
            aria-hidden
            className="grid h-16 w-28 place-items-center overflow-hidden rounded-lg border bg-muted bg-cover bg-center text-muted-foreground"
            style={bg ? { backgroundImage: `url("${bg.replace(/"/g, "")}")` } : undefined}
          >
            {!bg && <ImageIcon className="size-5" />}
          </span>
          <input
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            aria-label={t("windows.image")}
            data-testid="veil-image-input"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                save(await shrink(file));
              } catch {
                toast.error(t("windows.badImage"));
              }
            }}
          />
          <Button variant="outline" size="sm" onClick={() => input.current?.click()}>
            <ImageIcon /> {bg ? t("windows.changeImage") : t("windows.image")}
          </Button>
          {bg && (
            <Button variant="ghost" size="sm" onClick={() => save(null)}>
              <Trash2Icon /> {t("windows.removeImage")}
            </Button>
          )}
          <p className="w-full text-xs text-muted-foreground">{t("windows.imageHint")}</p>
        </div>
      </div>
    </section>
  );
}
