"use client";

import { ModuleIcon } from "@smart-collab/ui";
import { PackageIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { imageUrl, LOGIN_ICONS_FALLBACK, type LoginShowcase as Showcase } from "@/lib/login-page/config";

/**
 * Panneau de gauche personnalisé de la page de connexion (décision du 10/12/2026) :
 * - Images : elles défilent dans un ordre tiré au hasard, avec un voile bleu marine réglable pour garder le texte lisible ;
 * - Modules : un groupe de modules tiré au hasard, puis les suivants.
 * L'ordre est tiré côté serveur (pas de saut à l'affichage). `preview` : aperçu réduit dans Paramètres (pas de défilement
 * automatique si `still`).
 */
export function LoginShowcase({ showcase, company, still = false }: { showcase: Showcase; company?: string; still?: boolean }) {
  const t = useTranslations("auth");
  const ts = useTranslations("loginShowcase");
  const [step, setStep] = useState(0);
  const count = showcase.order.length;
  const delay = showcase.delay;

  useEffect(() => {
    // Appareil réglé sur « moins d'animations » : pas de défilement automatique (premier élément tiré au hasard seulement)
    if (still || count < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setStep((s) => (s + 1) % count), delay * 1000);
    return () => window.clearInterval(id);
  }, [still, count, delay]);

  const current = showcase.order[step % count] ?? 0;
  const icons = showcase.icons ?? LOGIN_ICONS_FALLBACK;
  const brand = (
    <div className="relative flex items-center gap-3">
      <span className="grid size-10 place-items-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
        <PackageIcon className="size-5" />
      </span>
      <span className="text-lg font-semibold">Smart Collab</span>
    </div>
  );
  const footer = (
    <div className="relative">
      {company && <p className="mb-2 text-2xl font-semibold">{company}</p>}
      <p className="max-w-sm text-sidebar-foreground/80">{t("brandTagline")}</p>
      {count > 1 && (
        <div className="mt-4 flex gap-1.5" data-testid="showcase-dots">
          {showcase.order.map((n, i) => (
            <span key={n} className={`h-1.5 rounded-full transition-all ${i === step % count ? "w-5 bg-sidebar-primary" : "w-1.5 bg-sidebar-foreground/40"}`} />
          ))}
        </div>
      )}
    </div>
  );

  if (showcase.mode === "images") {
    // Image affichée + la suivante (déjà chargée) : jamais les 10 à la fois
    const next = showcase.order[(step + 1) % count];

    return (
      <div
        className="relative flex h-full flex-col justify-between overflow-hidden bg-sidebar p-10 text-sidebar-foreground [&>div]:[text-shadow:0_1px_3px_rgb(0_0_0/0.5)]"
        data-testid="login-showcase"
        data-mode="images" data-current={showcase.images[current]}>
        {showcase.order.map((n) =>
          n === current || n === next ? (
            // eslint-disable-next-line @next/next/no-img-element -- image du stockage de l'entreprise, déjà à la bonne taille
            <img
              key={n}
              src={imageUrl(showcase.images[n])}
              alt=""
              loading="eager"
              className={`absolute inset-0 size-full object-cover motion-safe:transition-opacity motion-safe:duration-1000 ${n === current ? "opacity-100" : "opacity-0"}`}
            />
          ) : null,
        )}
        <div className="absolute inset-0 bg-linear-to-b from-sidebar to-nav-2" style={{ opacity: showcase.veil / 100 }} />
        {/* Ombre fixe derrière le logo et la phrase : texte lisible quelle que soit l'image */}
        <div className="absolute inset-x-0 top-0 h-40 bg-linear-to-b from-sidebar/70 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-56 bg-linear-to-t from-sidebar/80 to-transparent" />
        {brand}
        <span />
        {footer}
      </div>
    );
  }

  const group = showcase.groups[current] ?? [];
  return (
    <div className="flex h-full flex-col justify-between gap-8 bg-linear-to-b from-sidebar to-nav-2 p-10 text-sidebar-foreground" data-testid="login-showcase" data-mode="modules" data-group={current}>
      {brand}
      <ul key={current} className="grid max-w-md gap-3 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-700 sm:grid-cols-2" data-testid="showcase-group">
        {group.map((m) => (
          <li key={m} data-module={m} className="flex items-center gap-3 rounded-2xl bg-sidebar-foreground/8 p-3 ring-1 ring-sidebar-foreground/10">
            {/* Tuile claire comme dans le menu : les parties bleu marine des icônes restent visibles sur le panneau */}
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-on-strong shadow-sm">
              <ModuleIcon module={m} iconStyle={icons.style} palette={icons.palette} mode="light" className="size-9" />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-semibold">{ts(`modules.${m}.name`)}</span>
              <span className="block text-xs leading-snug text-sidebar-foreground/70">{ts(`modules.${m}.desc`)}</span>
            </span>
          </li>
        ))}
      </ul>
      {footer}
    </div>
  );
}
