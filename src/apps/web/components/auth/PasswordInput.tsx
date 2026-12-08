"use client";

import { Button } from "@smart-collab/ui/components/ui/button";
import { Input } from "@smart-collab/ui/components/ui/input";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ComponentProps, forwardRef, useState } from "react";

/** Mot de passe avec bouton œil et signal « majuscules activées » (fiche core.login) */
export const PasswordInput = forwardRef<HTMLInputElement, ComponentProps<typeof Input>>(function PasswordInput(props, ref) {
  const t = useTranslations("auth");
  const [shown, setShown] = useState(false);
  const [caps, setCaps] = useState(false);
  return (
    <div>
      <div className="relative">
        <Input
          ref={ref}
          {...props}
          type={shown ? "text" : "password"}
          className="pr-10 max-sm:h-11"
          onKeyUp={(e) => setCaps(e.getModifierState?.("CapsLock") ?? false)}
        />
        {/* L'œil est centré par la case qui l'entoure, pas par un décalage : l'effet « enfoncé » des boutons au clic
            remplaçait ce décalage et faisait sauter l'œil vers le bas (08/12/2026) */}
        <span className="absolute inset-y-0 right-1 flex items-center">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label={shown ? t("hidePassword") : t("showPassword")}
            onClick={() => setShown((s) => !s)}
            data-testid="password-eye"
          >
            {shown ? <EyeOffIcon /> : <EyeIcon />}
          </Button>
        </span>
      </div>
      {caps && <p className="mt-1 text-xs text-muted-foreground">{t("capsLock")}</p>}
    </div>
  );
});
