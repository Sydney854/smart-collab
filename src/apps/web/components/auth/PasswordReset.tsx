"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@smart-collab/ui/components/ui/button";
import { Checkbox } from "@smart-collab/ui/components/ui/checkbox";
import { Input } from "@smart-collab/ui/components/ui/input";
import { Label } from "@smart-collab/ui/components/ui/label";
import { CheckIcon, MailCheckIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { type AuthResult, requestPasswordReset, resetPassword } from "@/lib/auth/actions";
import { AuthLayout, FormError } from "./AuthLayout";
import { PasswordInput } from "./PasswordInput";
import { PasswordStrength } from "./PasswordStrength";

// 10 caractères (décision Q5a du 26/11) ; réglable par l'entreprise avec Paramètres → Sécurité
const MIN_PASSWORD = 10;

function BackToSignIn() {
  const t = useTranslations("auth");
  return (
    <Button asChild variant="link" className="self-center">
      <Link href="/connexion">{t("backToSignIn")}</Link>
    </Button>
  );
}

/** Mot de passe oublié (fiche core.forgot-password) : même message que l'adresse ait un compte ou non */
export function ForgotPasswordPage() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<AuthResult["error"]>();
  const [sent, setSent] = useState(false);
  const schema = z.object({ email: z.string().trim().min(1, t("errors.required")).email(t("errors.emailFormat")) });
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { email: "" } });
  const { errors } = form.formState;
  const submit = form.handleSubmit((values) => {
    setError(undefined);
    if (!navigator.onLine) return void toast.error(t("forgot.offline"));
    startTransition(async () => {
      const result = await requestPasswordReset(values, locale);
      if (result.error) setError(result.error);
      else setSent(true);
    });
  });
  return (
    <AuthLayout title={t("forgot.title")} subtitle={sent ? undefined : t("forgot.hint")}>
      {sent ? (
        <div className="flex flex-col gap-4" data-testid="forgot-sent">
          <p className="flex items-start gap-2 rounded-lg bg-green-l p-3 text-sm text-green-strong" role="status">
            <MailCheckIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
            {t("forgot.sent")}
          </p>
          <BackToSignIn />
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="flex flex-col gap-4" data-testid="forgot-form">
          <FormError message={error === "config" ? t("forgot.config") : error === "invalid" ? t("errors.emailFormat") : error ? t(`errors.${error}`) : undefined} />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="forgot-email">{t("email")}</Label>
            <Input id="forgot-email" className="max-sm:h-11" type="email" inputMode="email" autoComplete="username" autoFocus disabled={pending} aria-invalid={!!errors.email} {...form.register("email")} />
            {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
          </div>
          <Button type="submit" className="max-sm:h-11" disabled={pending}>
            {pending ? t("forgot.sending") : t("forgot.send")}
          </Button>
          <BackToSignIn />
        </form>
      )}
    </AuthLayout>
  );
}

/** Nouveau mot de passe (fiche core.reset-password) : le lien n'est vérifié qu'à l'enregistrement */
export function ResetPasswordPage({ token }: { token: string }) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<AuthResult["error"]>();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  // Déconnecter les autres appareils : proposé, coché par défaut (décision R6)
  const [signOutOthers, setSignOutOthers] = useState(true);
  const [tried, setTried] = useState(false);
  const longEnough = password.length >= MIN_PASSWORD;
  const same = password.length > 0 && password === confirm;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    setError(undefined);
    if (!longEnough || !same) return;
    if (!navigator.onLine) return void toast.error(t("reset.offline"));
    startTransition(async () => {
      const result = await resetPassword({ token, password, signOutOthers }, locale);
      if (result.error) setError(result.error);
      else if (result.redirect) {
        router.replace(result.redirect);
        router.refresh();
      }
    });
  };
  // Règles affichées en clair : grises au départ, vertes quand respectées, rouges après un essai manqué
  const rule = (ok: boolean, text: string, id: string) => (
    <li data-rule={id} data-ok={ok} className={`flex items-center gap-1.5 text-xs ${ok ? "text-green-strong" : tried ? "text-destructive" : "text-muted-foreground"}`}>
      <CheckIcon className={`size-3.5 ${ok ? "" : "opacity-30"}`} aria-hidden />
      {text}
    </li>
  );
  if (!token || error === "linkExpired")
    return (
      <AuthLayout title={t("reset.title")}>
        <div className="flex flex-col gap-4" data-testid="reset-expired">
          <FormError message={t("errors.linkExpired")} />
          <Button asChild>
            <Link href="/connexion/mot-de-passe-oublie">{t("reset.newLink")}</Link>
          </Button>
          <BackToSignIn />
        </div>
      </AuthLayout>
    );
  return (
    <AuthLayout title={t("reset.title")} subtitle={t("reset.hint")}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4" data-testid="reset-form">
        <FormError message={error === "config" ? t("reset.config") : error === "invalid" ? t("errors.passwordLength", { min: MIN_PASSWORD }) : error ? t(`errors.${error}`) : undefined} />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="reset-password">{t("reset.password")}</Label>
          <PasswordInput id="reset-password" autoComplete="new-password" autoFocus disabled={pending} value={password} onChange={(e) => setPassword(e.target.value)} />
          <PasswordStrength password={password} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="reset-confirm">{t("reset.confirm")}</Label>
          <PasswordInput id="reset-confirm" autoComplete="new-password" disabled={pending} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        <ul className="flex flex-col gap-1">
          {rule(longEnough, t("passwordRule", { min: MIN_PASSWORD }), "length")}
          {rule(same, t("reset.ruleSame"), "same")}
        </ul>
        <div className="flex items-start gap-2">
          <Checkbox id="reset-others" checked={signOutOthers} onCheckedChange={(v) => setSignOutOthers(v === true)} disabled={pending} data-testid="reset-others" />
          <div className="grid gap-0.5">
            <Label htmlFor="reset-others" className="font-normal">{t("reset.signOutOthers")}</Label>
            <p className="text-xs text-muted-foreground">{t("reset.signOutOthersHint")}</p>
          </div>
        </div>
        <Button type="submit" className="max-sm:h-11" disabled={pending}>
          {pending ? t("reset.saving") : t("reset.save")}
        </Button>
        <BackToSignIn />
      </form>
    </AuthLayout>
  );
}
