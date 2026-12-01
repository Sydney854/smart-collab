"use client";

import { ModuleIcon, type ModuleIconKey, iconSizeVars, useAppearance, useOnline } from "@smart-collab/ui";
import { Button } from "@smart-collab/ui/components/ui/button";
import { Input } from "@smart-collab/ui/components/ui/input";
import { Label } from "@smart-collab/ui/components/ui/label";
import { AlertTriangleIcon, BlocksIcon, CheckIcon, CopyIcon, EyeIcon, InfoIcon, PackageIcon, WifiOffIcon, XIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { type KeyboardEvent, type ReactNode, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { LocaleSwitch, ThemeToggle } from "@/components/HeaderControls";
import { type SetupLink, completeSetup, rolesFor } from "@/lib/setup/actions";
import { COUNTRIES, DOMAINS, type SetupInput, setupSchema } from "@/lib/setup/schema";

/**
 * Assistant de première configuration (lot 1, étape 5 ; maquette validée le 01/12/2026 ; fiche core.setup-wizard).
 * L'entreprise est déjà créée par l'équipe Smart Collab ; son premier administrateur la complète ici :
 * 1 Entreprise et sites, 2 Métier, 3 Modules (deux présentations, Paramètres → Apparence), 4 Utilisateurs,
 * 5 Récapitulatif. « Terminer » enregistre tout en une seule fois (tout ou rien).
 */

export type WizardApp = { id: string; name: { fr: string; en: string }; category: string; lot: number | null; inPlan: boolean; isCore: boolean; dependsOn: string[] };
export type WizardRole = { code: string; name: { fr: string; en: string } };
type Domain = (typeof DOMAINS)[number];
type Country = (typeof COUNTRIES)[number];
type Person = { name: string; email: string; role: string; touched?: boolean };

const ICONS: Record<string, ModuleIconKey> = { core: "apps", inventory: "stock", purchase: "purchases", finance: "finance", pos: "pos", sales: "sales" };
const FAMILIES = ["core", "sales", "supply", "finance"] as const;
/** Modules pré-cochés par métier (ceux de la formule seulement) */
const PRESETS: Record<Domain, string[]> = {
  retail: ["pos", "sales", "crm", "inventory", "partners", "finance"],
  multisite: ["pos", "sales", "crm", "inventory", "partners", "purchase", "transfers", "finance", "control"],
  consulting: ["partners", "crm", "sales", "finance", "studio"],
  electrical: ["pos", "sales", "crm", "inventory", "partners", "purchase", "finance"],
  mixed: [],
};
const CURRENT_LOT = 1;
/** Icône illustrée de chaque métier (modèle validé le 01/12/2026) */
const DOMAIN_ICONS: Record<Domain, ModuleIconKey> = { retail: "pos", multisite: "stock", electrical: "purchases", consulting: "sales", mixed: "apps" };
const STEPS = ["company", "domain", "modules", "users", "summary"] as const;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function SetupWizard({
  mode,
  admin,
  tenant,
  apps,
  initialRoles,
}: {
  mode: "live" | "demo";
  admin: { name: string; email: string };
  tenant: { legalName: string; country: string; locale: "fr" | "en"; domain: string; planName: string };
  apps: WizardApp[];
  initialRoles: WizardRole[];
}) {
  const t = useTranslations("setup");
  const tf = useTranslations("families");
  const tstore = useTranslations("store");
  const locale = useLocale() as "fr" | "en";
  const router = useRouter();
  const online = useOnline();
  const { iconStyle, iconSize, wizardLayout } = useAppearance();
  const name = (x: { name: { fr: string; en: string } }) => x.name[locale] ?? x.name.fr;
  const appById = (id: string) => apps.find((a) => a.id === id);

  const [step, setStep] = useState(0);
  const [maxStep, setMaxStep] = useState(0);
  const [tried, setTried] = useState<Record<number, boolean>>({});
  const [co, setCo] = useState({
    legalName: tenant.legalName,
    country: ((COUNTRIES as readonly string[]).includes(tenant.country) ? tenant.country : "CI") as Country,
    locale: tenant.locale,
    phone: "",
    rccm: "",
    fiscal: "",
  });
  const [sites, setSites] = useState([{ name: "", city: "" }]);
  const startDomain = ((DOMAINS as readonly string[]).includes(tenant.domain) ? tenant.domain : "retail") as Domain;
  const [domain, setDomain] = useState<Domain | null>(startDomain);
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(PRESETS[startDomain].filter((id) => appById(id)?.inPlan)));
  const [domainMsg, setDomainMsg] = useState("");
  const [modMsg, setModMsg] = useState("");
  const [liveRoles, setLiveRoles] = useState<WizardRole[]>(initialRoles);
  const [people, setPeople] = useState<Person[]>([{ name: "", email: "", role: "" }]);
  const [phase, setPhase] = useState<"form" | "prep" | "fail" | "offline" | "done">("form");
  const [prepStep, setPrepStep] = useState(0);
  const [links, setLinks] = useState<SetupLink[]>([]);
  const [copied, setCopied] = useState<number>(-1);
  // Référence courte à transmettre à l'assistance en cas d'échec (aucune donnée personnelle)
  const [errorCode, setErrorCode] = useState("");

  // Rôles du métier choisi (étape 4)
  useEffect(() => {
    if (!domain || mode === "demo") return;
    rolesFor(domain).then((r) => r.length && setLiveRoles(r));
  }, [domain, mode]);
  const roles = mode === "demo" ? demoRoles(domain ?? "retail") : liveRoles;
  const roleCodes = roles.map((r) => r.code);
  const defaultRole = roles.find((r) => r.code !== "admin")?.code ?? "admin";

  // ----- Modules : choix et dépendances (EF-APP-02) -----
  const closure = useMemo(() => {
    const all = new Set<string>(["core", ...chosen]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const id of [...all]) for (const d of appById(id)?.dependsOn ?? []) if (!all.has(d)) {
          all.add(d);
          grew = true;
        }
    }
    return all;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen, apps]);
  const auto = (id: string) => closure.has(id) && !chosen.has(id) && id !== "core";
  const neededBy = (id: string) => [...closure].filter((x) => appById(x)?.dependsOn.includes(id)).map((x) => name(appById(x) ?? { name: { fr: x, en: x } }));
  const toggle = (a: WizardApp) => {
    if (a.isCore || !a.inPlan) return;
    setModMsg("");
    if (chosen.has(a.id)) {
      const need = [...closure].filter((x) => x !== a.id && appById(x)?.dependsOn.includes(a.id));
      if (need.length) return setModMsg(t("cannotRemove", { name: name(a), list: neededBy(a.id).join(", ") }));
      const next = new Set(chosen);
      next.delete(a.id);
      setChosen(next);
    } else if (auto(a.id)) {
      setModMsg(t("autoAdded", { name: name(a), list: neededBy(a.id).join(", ") }));
    } else setChosen(new Set([...chosen, a.id]));
  };
  const installed = apps.filter((a) => closure.has(a.id));

  // ----- Validation par étape -----
  const errors1 = () => {
    const e: Record<string, string> = {};
    if (co.legalName.trim().length < 2) e.legalName = t("errors.legalName");
    sites.forEach((s, i) => {
      if (i > 0 && !s.name.trim() && !s.city.trim()) return;
      if (s.name.trim().length < 2) e[`site${i}`] = t("errors.siteName");
      if (!s.city.trim()) e[`city${i}`] = t("errors.city");
    });
    const names = sites.map((s) => s.name.trim().toLowerCase()).filter(Boolean);
    names.forEach((n, i) => names.indexOf(n) !== i && (e[`site${i}`] = t("errors.siteDuplicate")));
    return e;
  };
  const errors4 = () => {
    const e: Record<string, string> = {};
    const seen = new Set<string>();
    people.forEach((p, i) => {
      const m = p.email.trim().toLowerCase();
      if (!m && !p.name.trim()) return;
      if (!m) e[`email${i}`] = t("errors.emailRequired");
      else if (!EMAIL.test(m)) e[`email${i}`] = t("errors.emailInvalid");
      else if (m === admin.email.toLowerCase()) e[`email${i}`] = t("errors.emailSelf");
      else if (seen.has(m)) e[`email${i}`] = t("errors.emailDuplicate");
      if (m) seen.add(m);
    });
    return e;
  };
  const filledPeople = people.filter((p) => p.email.trim());
  const canLeave = (s: number) => (s === 0 ? Object.keys(errors1()).length === 0 : s === 1 ? !!domain : s === 3 ? Object.keys(errors4()).length === 0 : true);

  const go = (s: number) => {
    setStep(s);
    setMaxStep((m) => Math.max(m, s));
    setModMsg("");
    setDomainMsg("");
    window.scrollTo({ top: 0 });
  };
  const next = () => {
    setTried((x) => ({ ...x, [step]: true }));
    if (!canLeave(step)) return;
    if (step < 4) go(step + 1);
    else void finish();
  };

  const payload = (): SetupInput => ({
    legal_name: co.legalName,
    country: co.country,
    locale: co.locale,
    phone: co.phone || undefined,
    rccm: co.rccm || undefined,
    fiscal_id: co.fiscal || undefined,
    business_domain: domain ?? "mixed",
    sites: sites.filter((s, i) => i === 0 || s.name.trim() || s.city.trim()),
    apps: [...chosen],
    invitations: filledPeople.map((p) => ({ email: p.email, full_name: p.name || undefined, role: roleCodes.includes(p.role) ? p.role : defaultRole })),
  });

  async function finish() {
    const input = payload();
    if (!setupSchema.safeParse(input).success) return toast.error(t("errors.invalid"));
    if (!online) return setPhase("offline");
    setPhase("prep");
    setPrepStep(0);
    const timer = setInterval(() => setPrepStep((n) => Math.min(n + 1, 4)), 350);
    const result =
      mode === "demo"
        ? await new Promise<Awaited<ReturnType<typeof completeSetup>>>((ok) =>
            setTimeout(() => ok({ ok: true, invitations: input.invitations.map((i, n) => ({ email: i.email, fullName: i.full_name ?? null, role: i.role, token: `demo${n + 1}x7Kq` })) }), 1600),
          )
        : await completeSetup(input).catch(() => ({ ok: false as const, error: "failed" as const }));
    clearInterval(timer);
    if (result.ok) {
      setPrepStep(5);
      setLinks(result.invitations);
      setPhase("done");
    } else if (result.error === "configured") {
      router.replace("/");
    } else {
      setErrorCode(errorRef(result.error));
      setPhase(navigator.onLine ? "fail" : "offline");
    }
  }

  // ----- Rendu -----
  const countryKey = co.country;
  const e1 = tried[0] ? errors1() : {};
  const e4 = errors4();
  const field = (id: string, label: ReactNode, control: ReactNode, error?: string, hint?: string, full = false) => (
    <div className={`flex min-w-0 flex-col gap-1.5 ${full ? "sm:col-span-2" : ""}`}>
      <Label htmlFor={id}>{label}</Label>
      {control}
      {error ? <span className="text-xs font-medium text-destructive" id={`${id}-err`}>{error}</span> : hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
    </div>
  );
  const req = <span className="text-destructive">*</span>;
  const opt = <span className="font-normal text-muted-foreground">({t("optional")})</span>;
  const selectCls = "h-9 w-full rounded-md border bg-card px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

  const stepCompany = (
    <>
      <StepTitle title={t("company.title")} sub={t("company.sub")} />
      <div className="grid gap-4 sm:grid-cols-2">
        {field("legalName", <>{t("company.legalName")} {req}</>, <Input id="legalName" value={co.legalName} aria-invalid={!!e1.legalName} onChange={(e) => setCo({ ...co, legalName: e.target.value })} />, e1.legalName, t("company.legalNameHint"), true)}
        {field("country", <>{t("company.country")} {req}</>, (
          <select id="country" className={selectCls} value={co.country} onChange={(e) => setCo({ ...co, country: e.target.value as Country, rccm: "", fiscal: "" })}>
            {COUNTRIES.map((c) => (
              <option key={c} value={c}>{t(`countries.${c}.name`)}</option>
            ))}
          </select>
        ), undefined, t("company.timezone", { zone: t(`countries.${countryKey}.zone`) }))}
        {field("currency", t("company.currency"), <Input id="currency" value={t("company.currencyValue")} readOnly className="bg-muted text-muted-foreground" />, undefined, t("company.currencyHint"))}
        {field("locale", <>{t("company.locale")} {req}</>, (
          <select id="locale" className={selectCls} value={co.locale} onChange={(e) => setCo({ ...co, locale: e.target.value as "fr" | "en" })}>
            <option value="fr">Français</option>
            <option value="en">English</option>
          </select>
        ))}
        {field("phone", <>{t("company.phone")} {opt}</>, <Input id="phone" value={co.phone} onChange={(e) => setCo({ ...co, phone: e.target.value })} autoComplete="tel" />)}
        {field("rccm", <>RCCM {opt}</>, <Input id="rccm" value={co.rccm} onChange={(e) => setCo({ ...co, rccm: e.target.value })} />, undefined, t("company.rccmHint"))}
        {field("fiscal", <>{t(`countries.${countryKey}.fiscal`)} {opt}</>, <Input id="fiscal" value={co.fiscal} onChange={(e) => setCo({ ...co, fiscal: e.target.value })} />, undefined, t(`countries.${countryKey}.fiscalHint`))}
      </div>
      <section className="flex flex-col gap-3 rounded-xl border p-4" aria-labelledby="sites-title">
        <div>
          <h3 id="sites-title" className="font-semibold">{t("sites.title")}</h3>
          <p className="text-sm text-muted-foreground">{t("sites.sub")}</p>
        </div>
        {sites.map((s, i) => (
          <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]" data-testid="site-row">
            {field(`site${i}`, i === 0 ? <>{t("sites.main")} {req}</> : t("sites.other", { n: i + 1 }), (
              <Input id={`site${i}`} value={s.name} placeholder={t("sites.namePlaceholder")} aria-invalid={!!e1[`site${i}`]} onChange={(e) => setSites(sites.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
            ), e1[`site${i}`])}
            <div className="col-start-1 sm:col-start-auto">
              {field(`city${i}`, <>{t("sites.city")} {i === 0 && req}</>, (
                <Input id={`city${i}`} value={s.city} placeholder={t(`countries.${countryKey}.city`)} aria-invalid={!!e1[`city${i}`]} onChange={(e) => setSites(sites.map((x, j) => (j === i ? { ...x, city: e.target.value } : x)))} />
              ), e1[`city${i}`])}
            </div>
            <Button type="button" variant="outline" size="icon" className="col-start-2 row-start-1 mt-6 sm:col-start-auto sm:row-start-auto" disabled={i === 0} aria-label={t("sites.remove")} onClick={() => setSites(sites.filter((_, j) => j !== i))}>
              <XIcon />
            </Button>
          </div>
        ))}
        {sites.length < 20 && (
          <button type="button" className="w-fit text-sm font-semibold text-gold-strong hover:underline" onClick={() => setSites([...sites, { name: "", city: "" }])}>
            + {t("sites.add")}
          </button>
        )}
      </section>
      <Note>{t("company.later")}</Note>
    </>
  );

  const stepDomain = (
    <>
      <StepTitle title={t("domain.title")} sub={t("domain.sub")} />
      <div role="radiogroup" aria-label={t("steps.domain")} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {DOMAINS.map((d) => {
          const count = PRESETS[d].filter((id) => appById(id)?.inPlan).length;
          return (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={domain === d}
              data-domain={d}
              onClick={() => {
                if (domain === d) return;
                setDomain(d);
                setChosen(new Set(PRESETS[d].filter((id) => appById(id)?.inPlan)));
                setPeople(people.map((p) => ({ ...p, role: "" })));
                setDomainMsg(t("domain.changed"));
              }}
              className="flex min-w-0 flex-col gap-2 rounded-2xl border-2 bg-card p-4 text-left outline-none hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring aria-checked:border-primary aria-checked:bg-primary/5"
            >
              <span className="grid size-12 place-items-center rounded-xl border bg-card shadow-card">
                <ModuleIcon module={DOMAIN_ICONS[d]} iconStyle={iconStyle} className="size-8" />
              </span>
              <span className="font-semibold">{t(`domains.${d}.name`)}</span>
              <span className="text-sm text-muted-foreground">{t(`domains.${d}.desc`)}</span>
              <span className="w-fit rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                {count ? t("domain.preset", { count }) : t("domain.none")}
              </span>
            </button>
          );
        })}
      </div>
      {domainMsg && <Notice kind="info">{domainMsg}</Notice>}
      {tried[1] && !domain && <Notice kind="error">{t("errors.domain")}</Notice>}
    </>
  );

  // Étape 3 : deux présentations validées (Paramètres → Apparence ; pas de sélecteur dans l'assistant)
  const tile = (a: WizardApp, layout: "1" | "2") => {
    const on = closure.has(a.id);
    const upcoming = (a.lot ?? 1) > CURRENT_LOT && !a.isCore;
    const disabled = a.isCore || !a.inPlan;
    const props = disabled
      ? { "aria-disabled": true as const }
      : {
          role: "checkbox" as const,
          "aria-checked": on,
          tabIndex: 0,
          onClick: () => toggle(a),
          onKeyDown: (e: KeyboardEvent) => {
            if (e.key === " " || e.key === "Enter") {
              e.preventDefault();
              toggle(a);
            }
          },
        };
    const icon = ICONS[a.id] ? <ModuleIcon module={ICONS[a.id] as ModuleIconKey} iconStyle={iconStyle} className="size-[var(--sc-icon-draw)]" /> : <BlocksIcon className="size-[var(--sc-icon-draw)] text-gold-strong" aria-hidden />;
    const tags = (
      <span className="flex flex-wrap gap-1.5">
        {a.isCore && <Tag>{t("modules.alwaysOn")}</Tag>}
        {auto(a.id) && <Tag tone="gold">{t("modules.needed")}</Tag>}
        {!a.inPlan && !a.isCore && <Tag>{tstore("notInPlan")}</Tag>}
        {upcoming && (
          <Tag tone="gold">
            <EyeIcon className="size-3" aria-hidden /> {tstore("previewLot", { lot: a.lot ?? 0 })}
          </Tag>
        )}
      </span>
    );
    if (layout === "1")
      return (
        <div key={a.id} data-app={a.id} data-on={on} {...props}
          className="group flex min-w-0 cursor-pointer items-center gap-4 rounded-2xl border border-border/60 bg-muted/40 p-3.5 outline-none transition hover:border-green focus-visible:ring-2 focus-visible:ring-ring aria-disabled:cursor-default aria-disabled:hover:border-border/60 data-[on=false]:[&_svg]:opacity-40 data-[on=false]:[&_svg]:grayscale">
          <span className="relative inline-grid shrink-0">
            <span className="grid size-[var(--sc-icon-box)] place-items-center rounded-[22%] border bg-card shadow-card">{icon}</span>
            <span aria-hidden className="absolute -top-2 -right-2 grid size-6 scale-0 place-items-center rounded-full border-2 border-card bg-green text-on-strong transition group-data-[on=true]:scale-100 motion-reduce:transition-none">
              <CheckIcon className="size-3.5 !opacity-100 !grayscale-0" strokeWidth={3} />
            </span>
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="font-semibold">{name(a)}</span>
            {tstore.has(`desc.${a.id}`) && <span className="text-sm text-muted-foreground">{tstore(`desc.${a.id}`)}</span>}
            {tags}
          </span>
        </div>
      );
    return (
      <div key={a.id} data-app={a.id} data-on={on} {...props}
        className="relative flex min-w-0 cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-border/60 bg-muted/40 px-2.5 pt-5 pb-3 text-center outline-none focus-visible:ring-2 focus-visible:ring-ring data-[on=true]:border-primary/60 data-[on=true]:bg-primary/5 aria-disabled:cursor-default">
        <span aria-hidden data-on={on} className="absolute top-2 right-2 grid size-5 place-items-center rounded-full border-2 bg-card text-primary-foreground data-[on=true]:border-primary data-[on=true]:bg-primary">
          {on && <CheckIcon className="size-3" strokeWidth={3} />}
        </span>
        <span className="grid size-[var(--sc-icon-box)] place-items-center rounded-[22%] border bg-card shadow-card">{icon}</span>
        <span className="text-sm leading-tight font-semibold">{name(a)}</span>
        {tags}
      </div>
    );
  };
  const groups = FAMILIES.map((f) => ({ f, list: apps.filter((a) => a.category === f) })).filter((g) => g.list.length);
  const stepModules = (
    <div className="sc-icon-sized flex flex-col gap-4" style={iconSizeVars(iconSize)} data-wizard={wizardLayout}>
      <StepTitle title={t("modules.title")} sub={t("modules.sub", { domain: domain ? t(`domains.${domain}.name`) : "—", plan: tenant.planName })} />
      <Notice kind="info">{t("modules.count", { count: installed.length })}</Notice>
      {modMsg && <Notice kind="error">{modMsg}</Notice>}
      <div className={wizardLayout === "2" ? "grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_240px]" : ""}>
        <div className="flex min-w-0 flex-col gap-5">
          {groups.map(({ f, list }) => (
            <section key={f} className="flex flex-col gap-2.5">
              <h3 className="font-semibold">{tf(f)}</h3>
              <div className={wizardLayout === "2" ? "grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4" : "grid gap-3 md:grid-cols-2"}>
                {list.map((a) => tile(a, wizardLayout === "2" ? "2" : "1"))}
              </div>
            </section>
          ))}
        </div>
        {wizardLayout === "2" && (
          <aside aria-label={t("modules.selection")} className="flex flex-col gap-3 rounded-2xl border bg-card p-4 lg:sticky lg:top-4">
            <p className="font-semibold">{t("modules.selection")}</p>
            <p><span className="text-3xl font-bold tabular-nums" data-testid="setup-count">{installed.length}</span> <span className="text-sm text-muted-foreground">{t("modules.word", { count: installed.length })}</span></p>
            <ul className="flex flex-col gap-1.5 text-sm">
              {installed.map((a) => (
                <li key={a.id} className="flex items-center gap-2">
                  {ICONS[a.id] ? <ModuleIcon module={ICONS[a.id] as ModuleIconKey} iconStyle={iconStyle} className="size-6 shrink-0" /> : <BlocksIcon className="size-5 shrink-0 text-gold-strong" aria-hidden />}
                  {name(a)}
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </div>
  );

  const stepUsers = (
    <>
      <StepTitle title={t("users.title")} sub={t("users.sub", { domain: domain ? t(`domains.${domain}.name`) : "—" })} />
      <div className="flex flex-col gap-3">
        {people.map((p, i) => {
          const err = (tried[3] || p.touched) && e4[`email${i}`];
          return (
            <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)_auto]" data-testid="person-row">
              {field(`pname${i}`, <>{t("users.name")} {opt}</>, <Input id={`pname${i}`} value={p.name} placeholder={t("users.namePlaceholder")} onChange={(e) => setPeople(people.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />)}
              <div className="col-start-1 sm:col-start-auto">
                {field(`pemail${i}`, <>{t("users.email")} {req}</>, (
                  <Input id={`pemail${i}`} type="email" value={p.email} placeholder={t("users.emailPlaceholder")} aria-invalid={!!err}
                    onBlur={() => setPeople(people.map((x, j) => (j === i ? { ...x, touched: true } : x)))}
                    onChange={(e) => setPeople(people.map((x, j) => (j === i ? { ...x, email: e.target.value } : x)))} />
                ), err || undefined)}
              </div>
              <div className="col-start-1 sm:col-start-auto">
                {field(`prole${i}`, t("users.role"), (
                  <select id={`prole${i}`} className={selectCls} value={roleCodes.includes(p.role) ? p.role : defaultRole} onChange={(e) => setPeople(people.map((x, j) => (j === i ? { ...x, role: e.target.value } : x)))}>
                    {roles.map((r) => <option key={r.code} value={r.code}>{name(r)}</option>)}
                  </select>
                ))}
              </div>
              <Button type="button" variant="outline" size="icon" className="col-start-2 row-start-1 mt-6 sm:col-start-auto sm:row-start-auto" aria-label={t("users.remove")} onClick={() => setPeople(people.length > 1 ? people.filter((_, j) => j !== i) : [{ name: "", email: "", role: "" }])}>
                <XIcon />
              </Button>
            </div>
          );
        })}
      </div>
      {people.length < 50 && (
        <button type="button" className="w-fit text-sm font-semibold text-gold-strong hover:underline" onClick={() => setPeople([...people, { name: "", email: "", role: "" }])}>
          + {t("users.add")}
        </button>
      )}
      <Note>{t("users.linksNote")}</Note>
    </>
  );

  const roleName = (code: string) => name(roles.find((r) => r.code === code) ?? { name: { fr: code, en: code } });
  const stepSummary = (
    <>
      <StepTitle title={t("summary.title")} sub={t("summary.sub")} />
      <div className="flex flex-col gap-3" data-testid="setup-summary">
        <SummaryBlock title={t("steps.company")} edit={() => go(0)} editLabel={t("summary.edit")}>
          {[co.legalName, t(`countries.${co.country}.name`), "F", co.locale === "fr" ? "Français" : "English", t("company.timezone", { zone: t(`countries.${co.country}.zone`) }),
            co.rccm && `RCCM ${co.rccm}`, co.fiscal && `${t(`countries.${co.country}.fiscal`)} ${co.fiscal}`].filter(Boolean).join(" · ")}
        </SummaryBlock>
        <SummaryBlock title={t("summary.sites", { count: sites.filter((s) => s.name.trim()).length })} edit={() => go(0)} editLabel={t("summary.edit")}>
          {sites.filter((s) => s.name.trim()).map((s, i) => `${s.name} (${s.city})${i === 0 ? ` · ${t("sites.mainShort")}` : ""}`).join(" · ")}
        </SummaryBlock>
        <SummaryBlock title={t("steps.domain")} edit={() => go(1)} editLabel={t("summary.edit")}>{domain ? t(`domains.${domain}.name`) : "—"}</SummaryBlock>
        <SummaryBlock title={t("summary.modules", { count: installed.length, plan: tenant.planName })} edit={() => go(2)} editLabel={t("summary.edit")}>
          <span className="flex flex-wrap gap-1.5">
            {installed.map((a) => (
              <span key={a.id} className={`rounded-lg border px-2 py-0.5 text-xs font-semibold ${auto(a.id) ? "border-primary/40 bg-primary/15 text-gold-strong" : "bg-muted"}`}>
                {name(a)}{auto(a.id) ? ` · ${t("modules.needed").toLowerCase()}` : ""}
              </span>
            ))}
          </span>
        </SummaryBlock>
        <SummaryBlock title={t("summary.team", { count: filledPeople.length })} edit={() => go(3)} editLabel={t("summary.edit")}>
          {filledPeople.length ? filledPeople.map((p) => `${p.name || p.email} (${roleName(roleCodes.includes(p.role) ? p.role : defaultRole)})`).join(" · ") : t("summary.nobody")}
        </SummaryBlock>
      </div>
    </>
  );

  const prepItems = [t("prep.company"), t("prep.modules"), t("prep.roles"), t("prep.invitations"), t("prep.audit")];
  const center = (children: ReactNode) => <div className="flex min-h-[420px] flex-col items-center justify-center gap-4 text-center">{children}</div>;
  const body =
    phase === "prep" ? center(
      <>
        <span className="size-11 rounded-full border-4 border-border border-t-primary motion-safe:animate-spin" aria-hidden />
        <h2 className="text-xl font-semibold">{t("prep.title")}</h2>
        <ul className="flex flex-col gap-2 text-left text-sm" aria-live="polite">
          {prepItems.map((x, i) => (
            <li key={x} className={`flex items-center gap-2.5 ${i < prepStep ? "text-foreground" : "text-muted-foreground"}`}>
              <span className={`grid size-5 place-items-center rounded-full border-2 ${i < prepStep ? "border-green bg-green text-on-strong" : ""}`}>{i < prepStep && <CheckIcon className="size-3" strokeWidth={3} />}</span>
              {x}
            </li>
          ))}
        </ul>
      </>,
    ) : phase === "fail" ? center(
      <>
        <span className="grid size-16 place-items-center rounded-2xl bg-red-l text-red"><AlertTriangleIcon className="size-8" aria-hidden /></span>
        <h2 className="text-xl font-semibold">{t("fail.title")}</h2>
        <p className="max-w-md text-muted-foreground">{t("fail.text")}</p>
        <p className="text-xs text-muted-foreground" data-testid="setup-error-code">{t("fail.code", { code: errorCode })}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={() => void finish()}>{t("retry")}</Button>
          <Button variant="outline" onClick={() => setPhase("form")}>{t("backToSummary")}</Button>
        </div>
      </>,
    ) : phase === "offline" ? center(
      <>
        <span className="grid size-16 place-items-center rounded-2xl bg-blue-l text-blue"><WifiOffIcon className="size-8" aria-hidden /></span>
        <h2 className="text-xl font-semibold">{t("offline.title")}</h2>
        <p className="max-w-md text-muted-foreground">{t("offline.text")}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={() => void finish()}>{t("retry")}</Button>
          <Button variant="outline" onClick={() => setPhase("form")}>{t("backToSummary")}</Button>
        </div>
      </>,
    ) : phase === "done" ? (
      <div className="flex flex-col gap-4" data-testid="setup-done">
        <div className="rounded-2xl bg-primary/15 p-4">
          <h2 className="text-xl font-semibold">{t("done.title", { name: admin.name.split(" ")[0] ?? admin.name })}</h2>
          <p className="text-muted-foreground">{t("done.text", { count: installed.length })}</p>
        </div>
        {links.length > 0 && (
          <section className="flex flex-col gap-2 rounded-xl border-2 border-primary/60 p-4" aria-labelledby="links-title">
            <h3 id="links-title" className="font-semibold">{t("done.links")}</h3>
            <p className="text-sm text-muted-foreground">{t("done.linksHint")}</p>
            {links.map((l, i) => {
              const url = `${typeof window === "undefined" ? "" : window.location.origin}/invitation/${l.token}`;
              return (
                <div key={l.token} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border p-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{l.fullName || l.email} · {roleName(l.role)}</p>
                    <code className="block truncate text-xs text-muted-foreground">{url}</code>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => {
                    navigator.clipboard?.writeText(url).then(() => setCopied(i), () => toast.error(t("copyFailed")));
                  }}>
                    <CopyIcon /> {copied === i ? t("copied") : t("copy")}
                  </Button>
                </div>
              );
            })}
          </section>
        )}
        <Button className="w-fit" onClick={() => { router.replace("/"); router.refresh(); }} data-testid="open-dashboard">{t("done.open")}</Button>
      </div>
    ) : [stepCompany, stepDomain, stepModules, stepUsers, stepSummary][step];

  const cur = phase === "form" ? step : 5;
  return (
    <div className="min-h-dvh bg-background px-3 py-4 sm:px-6 sm:py-8" data-testid="setup-wizard">
      <div className="mx-auto flex max-w-5xl flex-col overflow-hidden rounded-2xl border bg-card shadow-card">
        <header className="flex items-center gap-3 border-b px-4 py-3 sm:px-5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground"><PackageIcon className="size-5" aria-hidden /></span>
          <div className="min-w-0 flex-1">
            <h1 className="font-semibold">{t("title")}</h1>
            <p className="truncate text-xs text-muted-foreground">{t("subtitle", { plan: tenant.planName })}</p>
          </div>
          <span className="hidden text-right text-xs text-muted-foreground md:block">{admin.name}<br />{admin.email}</span>
          <LocaleSwitch />
          <ThemeToggle />
        </header>
        {phase !== "done" && (
          <>
            <nav aria-label={t("stepsLabel")} className="hidden grid-cols-5 gap-2 border-b bg-muted/50 px-5 py-3 sm:grid">
              {STEPS.map((s, i) => {
                const can = phase === "form" && i <= maxStep && i !== cur;
                return (
                  <button key={s} type="button" disabled={!can} aria-current={i === cur ? "step" : undefined} onClick={() => can && go(i)}
                    className="flex min-w-0 items-center gap-2 text-left text-sm font-semibold text-muted-foreground aria-[current=step]:text-foreground enabled:cursor-pointer">
                    <span className={`grid size-6 shrink-0 place-items-center rounded-full border-2 text-xs ${i < cur ? "border-green bg-green text-on-strong" : i === cur ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>
                      {i < cur ? <CheckIcon className="size-3" strokeWidth={3} /> : i + 1}
                    </span>
                    <span className="truncate">{t(`steps.${s}`)}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-b px-4 py-3 text-sm font-semibold sm:hidden" data-testid="mobile-step">
              {t("stepOf", { n: Math.min(cur + 1, 5), total: 5, name: t(`steps.${STEPS[Math.min(cur, 4)]}`) })}
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${(Math.min(cur + 1, 5) / 5) * 100}%` }} /></div>
            </div>
          </>
        )}
        <div className="flex flex-col gap-4 px-4 py-5 sm:px-6">{body}</div>
        {phase === "form" && (
          <footer className="flex items-center justify-between gap-2 border-t px-4 py-3 sm:px-5">
            <Button variant="outline" disabled={step === 0} onClick={() => go(step - 1)}>{t("back")}</Button>
            <div className="flex gap-2">
              {step === 3 && (
                <Button variant="ghost" onClick={() => { setPeople([{ name: "", email: "", role: "" }]); go(4); }}>{t("later")}</Button>
              )}
              <Button onClick={next} data-testid="setup-next">{step === 4 ? t("finish") : t("continue")}</Button>
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}

function StepTitle({ title, sub }: { title: string; sub: string }) {
  return (
    <div>
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <p className="text-muted-foreground">{sub}</p>
    </div>
  );
}
function Note({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed bg-muted/50 px-3 py-2.5 text-sm text-muted-foreground">{children}</p>;
}
function Notice({ kind, children }: { kind: "info" | "error"; children: ReactNode }) {
  return (
    <p role={kind === "error" ? "alert" : "status"} className={`flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm ${kind === "error" ? "bg-red-l" : "bg-blue-l"}`}>
      {kind === "error" ? <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-red" aria-hidden /> : <InfoIcon className="mt-0.5 size-4 shrink-0 text-blue" aria-hidden />}
      <span>{children}</span>
    </p>
  );
}
function Tag({ tone, children }: { tone?: "gold"; children: ReactNode }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone === "gold" ? "bg-primary/15 text-gold-strong" : "bg-muted text-muted-foreground"}`}>{children}</span>;
}
function SummaryBlock({ title, edit, editLabel, children }: { title: string; edit: () => void; editLabel: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5 rounded-xl border px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        <button type="button" className="text-sm font-semibold text-gold-strong hover:underline" onClick={edit}>{editLabel}</button>
      </div>
      <div className="text-sm text-muted-foreground">{children}</div>
    </section>
  );
}

/** Référence courte d'un échec, à transmettre à l'assistance (aucune donnée personnelle) */
function errorRef(error: string) {
  const kind = error === "forbidden" ? "403" : error === "invalid" ? "422" : "500";
  return `SC-INIT-${kind}-${Date.now().toString(36).slice(-5).toUpperCase()}`;
}

/** Rôles préréglés (démonstration sans connexion) : mêmes codes que la base (04_ROLES_DROITS.md) */
function demoRoles(domain: string): WizardRole[] {
  const r = (code: string, fr: string, en: string) => ({ code, name: { fr, en } });
  const admin = r("admin", "Administrateur", "Administrator");
  const map: Record<string, WizardRole[]> = {
    retail: [r("manager", "Gérant", "Manager"), r("cashier", "Caissier", "Cashier"), r("storekeeper", "Magasinier", "Storekeeper")],
    multisite: [r("network_director", "Directeur réseau", "Network director"), r("central_buyer", "Acheteur central", "Central buyer"), r("logistics_manager", "Responsable logistique", "Logistics manager"), r("picker", "Préparateur", "Picker"), r("store_manager", "Gérant de boutique", "Store manager"), r("cashier", "Caissier", "Cashier"), r("storekeeper", "Magasinier", "Storekeeper")],
  };
  return [admin, ...(map[domain] ?? [])];
}
