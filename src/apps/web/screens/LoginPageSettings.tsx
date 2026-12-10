"use client";

import { ModuleIcon, useCompanyDefaults, useUnsavedChanges } from "@smart-collab/ui";
import { Button } from "@smart-collab/ui/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@smart-collab/ui/components/ui/toggle-group";
import { ImagePlusIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { LoginPanel } from "@/components/auth/AuthLayout";
import { loadLoginPageSettings, saveLoginPage } from "@/lib/login-page/actions";
import {
  ADVISED_IMAGES,
  DEFAULT_LOGIN_PAGE,
  IMAGE_TYPES,
  imageUrl,
  LOGIN_BUCKET,
  LOGIN_MODES,
  loginIcons,
  type LoginMode,
  type LoginPageConfig,
  LoginPageSchema,
  MAX_GROUPS,
  MAX_IMAGE_BYTES,
  MAX_IMAGES,
  MAX_PER_GROUP,
  prepareShowcase,
  SHOWCASE_MODULES,
  type ShowcaseModule,
  SUGGESTED_GROUPS,
} from "@/lib/login-page/config";
import { browserClient } from "@/lib/supabase/browser";
import { Choice } from "./settings/Choice";
import { LoginPanelIllustration } from "./settings/illustrations";

/**
 * Paramètres → Personnalisation → Page de connexion (décision du 10/12/2026) : l'écran de connexion reste le même, seul le
 * panneau de gauche change (Actuel, Images qui défilent au hasard, Groupes de modules). Réservé à core.settings.manage
 * (rubrique masquée sinon ; la base et le stockage revérifient). Aperçu en direct ; rien ne change avant « Enregistrer ».
 */
const DELAYS = [4, 6, 8, 12, 20];
const VEILS = [15, 30, 45, 60];
const same = (a?: LoginPageConfig, b?: LoginPageConfig) => JSON.stringify(a) === JSON.stringify(b);

export function LoginPageSettings() {
  const t = useTranslations("settings.loginPage");
  const ts = useTranslations("loginShowcase");
  const [saved, setSaved] = useState<LoginPageConfig>();
  const [page, setPage] = useState<LoginPageConfig>(DEFAULT_LOGIN_PAGE);
  const [demo, setDemo] = useState(false);
  const [tenant, setTenant] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(0);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let live = true;
    loadLoginPageSettings().then((r) => {
      if (!live) return;
      setSaved(r.page);
      setPage(r.page);
      setDemo(r.demo);
      setTenant(r.tenant);
    });
    return () => {
      live = false;
    };
  }, []);

  const dirty = !!saved && !same(saved, page);
  useUnsavedChanges(dirty);
  const valid = LoginPageSchema.safeParse(page).success;
  const update = (patch: Partial<LoginPageConfig>) => setPage((p) => ({ ...p, ...patch }));
  const pickMode = (mode: LoginMode) => update(mode === "modules" && page.groups.length === 0 ? { mode, groups: SUGGESTED_GROUPS.map((g) => [...g]) } : { mode });

  // Aperçu : dans l'ordre des miniatures et des groupes, pour voir tout de suite l'effet de chaque réglage
  // Icônes : choix par défaut de l'entreprise, sinon Multicolore et Ivoire (10/12/2026)
  const { defaults } = useCompanyDefaults();
  const icons = useMemo(() => loginIcons(defaults), [defaults]);
  const preview = useMemo(() => {
    const s = prepareShowcase(page);
    return s && { ...s, order: s.order.map((_, i) => i), icons };
  }, [page, icons]);

  const addImages = async (files: FileList | null) => {
    if (!files?.length || !tenant) return;
    const room = MAX_IMAGES - page.images.length;
    const list = Array.from(files);
    if (list.length > room) toast.error(t("tooMany", { max: MAX_IMAGES }));
    const added: string[] = [];
    setUploading(Math.min(list.length, room));
    for (const f of list.slice(0, room)) {
      const ext = IMAGE_TYPES[f.type as keyof typeof IMAGE_TYPES];
      if (!ext) {
        toast.error(t("badType", { name: f.name }));
        continue;
      }
      if (f.size > MAX_IMAGE_BYTES) {
        toast.error(t("tooBig", { name: f.name }));
        continue;
      }
      const path = `${tenant}/${crypto.randomUUID()}.${ext}`;
      const { error } = await browserClient().storage.from(LOGIN_BUCKET).upload(path, f, { contentType: f.type, upsert: false });
      if (error) toast.error(t("uploadError", { name: f.name }));
      else added.push(path);
    }
    setUploading(0);
    if (file.current) file.current.value = "";
    if (added.length) setPage((p) => ({ ...p, images: [...p.images, ...added].slice(0, MAX_IMAGES) }));
  };

  const toggleModule = (g: number, m: ShowcaseModule) =>
    update({
      groups: page.groups.map((list, i) => (i !== g ? list : list.includes(m) ? list.filter((x) => x !== m) : list.length < MAX_PER_GROUP ? [...list, m] : list)),
    });

  const save = async () => {
    setBusy(true);
    const r = await saveLoginPage(page);
    setBusy(false);
    if (!r.ok || !r.page) {
      toast.error(t("error"));
      return;
    }
    setSaved(r.page);
    setPage(r.page);
    toast.success(r.demo ? t("savedDemo") : t("saved"));
  };

  // Chargement : squelette plutôt qu'un choix « Actuel » affiché à tort
  if (!saved)
    return (
      <div className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-3 @2xl:max-w-3xl" data-testid="setting-login-page-loading">
        {LOGIN_MODES.map((m) => (
          <span key={m} className="h-36 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    );

  return (
    <div data-testid="setting-login-page" className="flex flex-col gap-6">
      <div role="radiogroup" aria-label={t("mode")} className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-3 @2xl:max-w-3xl">
        {LOGIN_MODES.map((m) => (
          <Choice key={m} checked={page.mode === m} onSelect={() => pickMode(m)} label={t(`modes.${m}`)} hint={t(`modesHint.${m}`)} data={{ "data-mode": m }}>
            <LoginPanelIllustration mode={m} />
          </Choice>
        ))}
      </div>

      {page.mode === "images" && (
        <div className="flex flex-col gap-3" data-testid="login-images">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="font-semibold">{t("images", { count: page.images.length, max: MAX_IMAGES })}</h4>
            <p className="text-xs text-muted-foreground">{t("imagesHint", { advised: ADVISED_IMAGES })}</p>
          </div>
          {demo && <p className="rounded-lg bg-amber-l p-2 text-sm text-amber-strong">{t("imagesDemo")}</p>}
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3">
            {page.images.map((path, i) => (
              <li key={path} className="group relative overflow-hidden rounded-xl border bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element -- miniature d'une image du stockage de l'entreprise */}
                <img src={imageUrl(path)} alt={t("imageAlt", { n: i + 1 })} className="aspect-video w-full object-cover" />
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  className="absolute top-1.5 right-1.5 size-7 shadow"
                  aria-label={t("removeImage", { n: i + 1 })}
                  onClick={() => update({ images: page.images.filter((p) => p !== path) })}
                >
                  <XIcon />
                </Button>
              </li>
            ))}
            {page.images.length < MAX_IMAGES && !demo && (
              <li>
                <button
                  type="button"
                  disabled={uploading > 0 || !tenant}
                  onClick={() => file.current?.click()}
                  data-testid="login-images-add"
                  className="flex aspect-video w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed text-sm text-muted-foreground outline-none transition hover:border-selection/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                >
                  <ImagePlusIcon className="size-5" />
                  {uploading ? t("uploading", { count: uploading }) : t("addImages")}
                </button>
              </li>
            )}
          </ul>
          {page.images.length === 0 && !demo && <p className="text-xs text-destructive">{t("noImage")}</p>}
          <input ref={file} type="file" accept={Object.keys(IMAGE_TYPES).join(",")} multiple hidden onChange={(e) => addImages(e.target.files)} data-testid="login-images-input" />
          <Option label={t("veil")} value={page.veil} values={VEILS} format={(v) => t("percent", { n: v })} onChange={(veil) => update({ veil })} testId="login-veil" />
        </div>
      )}

      {page.mode === "modules" && (
        <div className="flex flex-col gap-3" data-testid="login-groups">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="font-semibold">{t("groups", { count: page.groups.length })}</h4>
            <p className="text-xs text-muted-foreground">{t("groupsHint", { max: MAX_PER_GROUP })}</p>
          </div>
          {page.groups.map((list, g) => (
            <fieldset key={g} className="rounded-xl border p-3" data-testid="login-group" data-group={g}>
              <legend className="flex w-full items-center justify-between gap-2 px-1 text-sm font-semibold">
                {t("group", { n: g + 1, count: list.length })}
              </legend>
              <div className="flex flex-wrap gap-1.5">
                {SHOWCASE_MODULES.map((m) => {
                  const on = list.includes(m);
                  return (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={on}
                      data-module={m}
                      disabled={!on && list.length >= MAX_PER_GROUP}
                      onClick={() => toggleModule(g, m)}
                      className="flex items-center gap-1.5 rounded-full border py-1 pr-2.5 pl-1 text-xs font-medium outline-none transition hover:border-selection/60 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40 aria-pressed:border-selection aria-pressed:bg-selection/10"
                    >
                      <ModuleIcon module={m} iconStyle={icons.style} palette={icons.palette} className="size-5" />
                      {ts(`modules.${m}.name`)}
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 flex justify-end">
                <Button type="button" variant="ghost" size="sm" onClick={() => update({ groups: page.groups.filter((_, i) => i !== g) })} disabled={page.groups.length <= 1}>
                  <Trash2Icon />
                  {t("removeGroup")}
                </Button>
              </div>
              {list.length === 0 && <p className="text-xs text-destructive">{t("emptyGroup")}</p>}
            </fieldset>
          ))}
          {page.groups.length < MAX_GROUPS && (
            <Button type="button" variant="outline" className="self-start" onClick={() => update({ groups: [...page.groups, []] })} data-testid="login-group-add">
              <PlusIcon />
              {t("addGroup")}
            </Button>
          )}
        </div>
      )}

      {page.mode !== "current" && (
        <Option label={t("delay")} value={page.delay} values={DELAYS} format={(v) => t("seconds", { n: v })} onChange={(delay) => update({ delay })} testId="login-delay" />
      )}

      <div className="flex flex-col gap-2">
        <h4 className="font-semibold">{t("preview")}</h4>
        <ScaledPreview>
          <div className="grid size-full grid-cols-[5fr_7fr] bg-background">
            <LoginPanel showcase={preview} />
            <div className="flex flex-col justify-center gap-5 px-20">
              <span className="h-9 w-52 rounded-lg bg-border" />
              <span className="h-12 rounded-lg border bg-card" />
              <span className="h-12 rounded-lg border bg-card" />
              <span className="h-12 rounded-lg bg-primary" />
            </div>
          </div>
        </ScaledPreview>
        <p className="text-xs text-muted-foreground">{t("previewHint")}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button onClick={save} disabled={busy || !dirty || !valid || uploading > 0} data-testid="login-page-save">
          {t("save")}
        </Button>
        <Button variant="outline" onClick={() => saved && setPage(saved)} disabled={busy || !dirty}>
          {t("cancel")}
        </Button>
      </div>
    </div>
  );
}

/** Choix parmi quelques valeurs (secondes, voile) */
function Option({ label, value, values, format, onChange, testId }: { label: string; value: number; values: number[]; format: (v: number) => string; onChange: (v: number) => void; testId: string }) {
  const list = values.includes(value) ? values : [...values, value].sort((a, b) => a - b);
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <span className="font-medium">{label}</span>
      <ToggleGroup type="single" value={String(value)} onValueChange={(v) => v && onChange(Number(v))} aria-label={label} variant="outline" size="sm" className="flex-wrap" data-testid={testId}>
        {list.map((v) => (
          <ToggleGroupItem key={v} value={String(v)}>
            {format(v)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

/** Aperçu de l'écran de connexion à taille réelle (1 200 × 750), réduit pour tenir dans la largeur disponible */
function ScaledPreview({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const obs = new ResizeObserver(() => setScale(el.clientWidth / 1200));
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <div ref={box} className="relative aspect-[8/5] w-full max-w-2xl overflow-hidden rounded-xl border shadow-card" data-testid="login-page-preview" aria-hidden>
      <div className="absolute top-0 left-0 h-[750px] w-[1200px] origin-top-left" style={{ transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  );
}
