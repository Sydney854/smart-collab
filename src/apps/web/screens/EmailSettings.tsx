"use client";

import { EMAIL_INKS, EMAIL_PALETTES, type EmailPalette } from "@smart-collab/ui";
import { Button } from "@smart-collab/ui/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@smart-collab/ui/components/ui/toggle-group";
import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { loadEmailTheme, saveEmailTheme } from "@/lib/email/actions";
import { buttonContrast, DEFAULT_EMAIL_THEME, type EmailKind, type EmailTheme, renderEmail } from "@/lib/email/render";

/**
 * Paramètres → Apparence → E-mails (décision du 05/12/2026) : couleurs des e-mails de l'entreprise, modèle C · Liseré
 * latéral, avec aperçu du rendu. Réservé à core.settings.manage (le bloc est masqué sinon ; la base revérifie).
 */
const PALETTES = [...(Object.keys(EMAIL_PALETTES) as (keyof typeof EMAIL_PALETTES)[]), "custom"] as EmailPalette[];
const KINDS: EmailKind[] = ["code", "reset", "invite"];
// Valeurs fictives de l'aperçu (aucune donnée réelle)
const SAMPLE = { fr: { role: "Caissier" }, en: { role: "Cashier" } };

export function EmailSettings() {
  const t = useTranslations("settings");
  const [saved, setSaved] = useState<EmailTheme>();
  const [theme, setTheme] = useState<EmailTheme>(DEFAULT_EMAIL_THEME);
  const [kind, setKind] = useState<EmailKind>("code");
  const [lang, setLang] = useState<"fr" | "en">("fr");
  const [device, setDevice] = useState<"desk" | "phone">("desk");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    loadEmailTheme().then((r) => {
      if (!live) return;
      setSaved(r.theme);
      setTheme(r.theme);
    });
    return () => {
      live = false;
    };
  }, []);

  const pick = (p: EmailPalette) =>
    setTheme(p === "custom" ? { ...theme, palette: "custom" } : { palette: p, primary: EMAIL_PALETTES[p][0], accent: EMAIL_PALETTES[p][1] });
  const setColor = (key: "primary" | "accent", value: string) => setTheme({ ...theme, palette: "custom", [key]: value.toLowerCase() });
  const contrast = buttonContrast(theme.accent);
  const mail = useMemo(
    () =>
      renderEmail(kind, lang, theme, {
        name: "Moussa",
        code: "482 913",
        link: "https://smart-collab.app/…/k7Qe2",
        inviter: "Aïcha Koné",
        company: "Boutique Démo Cocody",
        role: SAMPLE[lang].role,
      }),
    [kind, lang, theme],
  );
  const dirty = !!saved && (saved.palette !== theme.palette || saved.primary !== theme.primary || saved.accent !== theme.accent);

  const save = async () => {
    setBusy(true);
    const r = await saveEmailTheme(theme);
    setBusy(false);
    if (!r.ok) {
      toast.error(t("emailError"));
      if (saved) setTheme(saved);
      return;
    }
    setSaved(r.theme);
    toast.success(r.demo ? t("emailDemo") : t("emailSaved"));
  };

  return (
    <section aria-labelledby="set-email" data-testid="setting-email" className="flex flex-col gap-4">
      <div>
        <h2 id="set-email" className="font-semibold">
          {t("emailTitle")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("emailHint")}</p>
      </div>

      <div role="radiogroup" aria-label={t("emailPalette")} className="flex flex-wrap gap-2">
        {PALETTES.map((p) => {
          const on = theme.palette === p;
          const [c1, c2] = p === "custom" ? [theme.primary, theme.accent] : EMAIL_PALETTES[p];
          return (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={on}
              data-palette={p}
              onClick={() => pick(p)}
              className="flex items-center gap-2 rounded-lg border-2 bg-card px-3 py-1.5 text-sm font-medium outline-none hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring aria-checked:border-primary aria-checked:bg-primary/5"
            >
              <span aria-hidden className="flex">
                <span className="size-3.5 rounded-full border border-border" style={{ background: c1 }} />
                <span className="-ml-1 size-3.5 rounded-full border border-border" style={{ background: c2 }} />
              </span>
              {t(`emailPalettes.${p}`)}
              {on && <CheckIcon className="size-3.5 text-primary" aria-hidden />}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-4">
        {(["primary", "accent"] as const).map((k) => (
          <label key={k} className="flex items-center gap-2 text-sm font-medium">
            {t(k === "primary" ? "emailPrimary" : "emailAccent")}
            <input
              type="color"
              value={theme[k]}
              onChange={(e) => setColor(k, e.target.value)}
              data-testid={`email-${k}`}
              className="h-9 w-12 cursor-pointer rounded-md border bg-card p-1"
            />
            <span className="font-mono text-xs text-muted-foreground uppercase tabular-nums">{theme[k]}</span>
          </label>
        ))}
      </div>
      <p className={`text-sm ${contrast.low ? "rounded-lg bg-amber-l p-2 text-amber-strong" : "text-muted-foreground"}`} data-testid="email-contrast" role={contrast.low ? "alert" : undefined}>
        {contrast.low
          ? t("emailLow", { ratio: contrast.ratio.toFixed(1).replace(".", lang === "fr" ? "," : ".") })
          : t("emailAdjusted", { ink: contrast.ink === EMAIL_INKS.paper ? t("emailInkWhite") : t("emailInkDark") })}
      </p>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <ToggleGroup type="single" value={kind} onValueChange={(v) => v && setKind(v as EmailKind)} aria-label={t("emailKind")} variant="outline" size="sm" className="flex-wrap">
          {KINDS.map((k) => (
            <ToggleGroupItem key={k} value={k}>
              {t(`emailKinds.${k}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <ToggleGroup type="single" value={lang} onValueChange={(v) => v && setLang(v as "fr" | "en")} aria-label={t("emailLang")} variant="outline" size="sm">
          <ToggleGroupItem value="fr">FR</ToggleGroupItem>
          <ToggleGroupItem value="en">EN</ToggleGroupItem>
        </ToggleGroup>
        <ToggleGroup type="single" value={device} onValueChange={(v) => v && setDevice(v as "desk" | "phone")} aria-label={t("emailDevice")} variant="outline" size="sm">
          <ToggleGroupItem value="desk">{t("emailDevices.desk")}</ToggleGroupItem>
          <ToggleGroupItem value="phone">{t("emailDevices.phone")}</ToggleGroupItem>
        </ToggleGroup>
      </div>

      <div className="rounded-xl border bg-muted p-3">
        <p className="mb-2 truncate text-xs text-muted-foreground" data-testid="email-subject">
          {t("emailSubject", { subject: mail.subject })}
        </p>
        <iframe
          title={t("emailPreview")}
          srcDoc={mail.html}
          sandbox=""
          data-testid="email-preview"
          className={`mx-auto block h-[560px] rounded-lg border bg-card ${device === "phone" ? "w-[390px] max-w-full" : "w-full"}`}
        />
      </div>
      <p className="text-xs text-muted-foreground">{t("emailNotYet")}</p>

      <div className="flex flex-wrap gap-2">
        <Button onClick={save} disabled={busy || !dirty} data-testid="email-save">
          {t("emailSave")}
        </Button>
        <Button variant="outline" onClick={() => setTheme(DEFAULT_EMAIL_THEME)} disabled={busy}>
          {t("emailReset")}
        </Button>
      </div>
    </section>
  );
}
