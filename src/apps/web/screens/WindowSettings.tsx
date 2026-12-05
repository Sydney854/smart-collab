"use client";

import {
  OVERVIEW_VEILS,
  type OverviewVeil,
  safeBgImage,
  useAppearance,
  useStorageKey,
} from "@smart-collab/ui";
import { Button } from "@smart-collab/ui/components/ui/button";
import { ImageIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Choice } from "./settings/Choice";
import { LayoutIllustration, VeilIllustration } from "./settings/illustrations";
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
 * Paramètres → Personnalisation → Fenêtres (décision du 02/12/2026) : disposition intelligente, taille des aperçus d'Alt + N,
 * voile et image d'arrière-plan de la vue Alt + Entrée. L'image reste sur cet appareil (par personne et entreprise).
 */
export function WindowSettings() {
  const t = useTranslations("settings");
  const { overviewVeil, set } = useAppearance();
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
    // Titre et aide de la rubrique : affichés par l'écran Personnalisation
    <section aria-label={t("windows.title")} data-testid="setting-windows" className="flex flex-col gap-6">

      <div>
        <h3 id="set-veil" className="font-semibold">{t("windows.veil")}</h3>
        <p className="mb-3 text-sm text-muted-foreground">{t("windows.veilHint")}</p>
        <div role="radiogroup" aria-labelledby="set-veil" className="grid grid-cols-2 gap-3 @2xl:grid-cols-3" data-testid="setting-veil">
          {OVERVIEW_VEILS.map((v: OverviewVeil) => (
            // Le dessin montre l'image d'arrière-plan choisie sous le voile, dès qu'il y en a une (décision du 05/12/2026)
            <Choice key={v} checked={overviewVeil === v} onSelect={() => set("overviewVeil", v)} label={t(`windows.veils.${v}`)}>
              <VeilIllustration veil={v} image={bg} />
            </Choice>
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

      {/* Rappels illustrés, non réglables (décision du 05/12/2026) */}
      <div data-testid="setting-layouts">
        <h3 className="font-semibold">{t("windows.layoutsTitle")}</h3>
        <p className="mb-2 text-sm text-muted-foreground">{t("windows.layoutsHint")}</p>
        <ul className="grid grid-cols-3 gap-2 rounded-xl bg-muted p-2.5 @xl:grid-cols-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <li key={n} className="flex flex-col gap-1 text-center text-xs text-muted-foreground">
              <LayoutIllustration count={n} />
              {t("windows.layoutCount", { count: n })}
            </li>
          ))}
        </ul>
      </div>
      <div data-testid="setting-shortcuts">
        <h3 className="font-semibold">{t("windows.shortcutsTitle")}</h3>
        <p className="mb-2 text-sm text-muted-foreground">{t("windows.shortcutsHint")}</p>
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
          {(
            [
              ["Enter", "overview"],
              ["N", "switch"],
              ["R", "minimize"],
              ["A", "maximize"],
              ["F", "close"],
            ] as const
          ).map(([k, what]) => (
            <li key={what} className="flex items-center gap-1">
              <Kbd>Alt</Kbd>+<Kbd>{k === "Enter" ? t("windows.enterKey") : k}</Kbd>
              <span className="ml-1">{t(`windows.keys.${what}`)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const Kbd = ({ children }: { children: React.ReactNode }) => (
  <kbd className="rounded-md border border-b-[3px] bg-card px-1.5 py-0.5 font-sans text-xs font-semibold text-foreground">{children}</kbd>
);
