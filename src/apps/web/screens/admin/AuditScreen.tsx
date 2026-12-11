"use client";

import { DateRangePicker, EmptyState, EventBadge, EVENTS, type EventIconKey, type EventKey, type RangeValue, presetRange, useFormatDate } from "@smart-collab/ui";
import { Input } from "@smart-collab/ui/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@smart-collab/ui/components/ui/select";
import { Skeleton } from "@smart-collab/ui/components/ui/skeleton";
import { SearchIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useContext, useEffect, useMemo, useState } from "react";
import { loadAuditLog } from "@/lib/audit/actions";
import { auditMemory } from "@/lib/audit/memory";
import { PermissionsContext } from "@/lib/permissions";
import type { AuditAccess, AuditAction, AuditData, Label } from "@/lib/audit/types";

/**
 * Journal d'audit (Paramètres → Sécurité ; maquette B « fil du temps » validée le 02/12/2026,
 * avec les 4 compteurs de la maquette C et le choix de dates « du … au »).
 * Lecture seule : la base n'ouvre les journaux qu'avec core.audit.view (administrateur par défaut).
 */

type Tab = "actions" | "access";
type Kpi = "" | "actions" | "fail" | "login" | "people";
type Row = { kind: "action"; at: Date; who: string; r: AuditAction } | { kind: "access"; at: Date; who: string; r: AuditAccess };

const KIND_OF: Record<string, string> = {
  app: "apps", bridge: "apps", event: "apps",
  role: "roles", role_permission: "roles", field_mask: "roles",
  invitation: "people", membership: "people", member_roles: "people",
  tenant: "company",
};
/**
 * Type d'événement de chaque action ou accès : couleur réglée dans Paramètres → Personnalisation (06/12/2026).
 * Couleurs de la maquette B (démonstration du 11/12/2026) : Installation verte, Désinstallation rouge,
 * Modification bleue, Création orangée ; l'icône des actions est propre au journal.
 */
const EVENT_OF: Record<string, EventKey> = {
  install: "succes", accept: "succes", uninstall: "echec", cancel: "echec", update: "action", configure: "action",
  create: "alerte", replay: "alerte", login: "archive", logout: "archive", role_changed: "droits",
  login_failed: "echecco", locked: "bloque", password_reset_requested: "evenement", password_changed: "evenement",
};
const ICON_OF: Partial<Record<string, EventIconKey>> = {
  uninstall: "circle-minus", cancel: "ban", update: "file-pen", configure: "sliders", create: "circle-plus", replay: "refresh",
  // Connexion et déconnexion en gris (type « Neutre »), comme la maquette B
  login: "log-in", logout: "log-out",
};
const isFail = (e: AuditAccess["event"]) => e === "login_failed" || e === "locked";
const isPassword = (e: AuditAccess["event"]) => e === "password_reset_requested" || e === "password_changed";

export function AuditScreen() {
  const t = useTranslations("audit");
  const locale = useLocale() as "fr" | "en";
  const fmt = useFormatDate();
  const [range, setRange] = useState<RangeValue>(() => ({ preset: "last7", ...presetRange("last7") }));
  const owner = useContext(PermissionsContext);
  const rangeKey = (r: RangeValue) => `${r.from.toISOString()}|${r.to.toISOString()}`;
  const [data, setData] = useState<AuditData | null | undefined>(() => (auditMemory.last && auditMemory.last.owner === owner && auditMemory.last.key === rangeKey(range) ? auditMemory.last.data : undefined));
  const [tab, setTab] = useState<Tab>("actions");
  const [kpi, setKpi] = useState<Kpi>("");
  const [who, setWho] = useState("");
  const [kind, setKind] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string>();
  // Compteur « personnes actives » : ouvre la liste des personnes
  const [peopleOpen, setPeopleOpen] = useState(false);

  useEffect(() => {
    let live = true;
    const key = rangeKey(range);
    loadAuditLog(range.from.toISOString(), range.to.toISOString()).then((d) => {
      auditMemory.last = d ? { key, owner, data: d } : null;
      if (live) setData(d);
    });
    return () => {
      live = false;
    };
  }, [range, owner]);

  const name = (id: string | null | undefined): string => {
    if (!id || !data) return "";
    const v = data.names[id];
    return typeof v === "string" ? v : v ? ((v as Label)[locale] ?? (v as Label).fr) : "";
  };
  const objectOf = (r: AuditAction) => {
    if (r.entity === "bridge") return r.entityId.split("_").map((p) => name(p) || p).join(" ↔ ");
    const role = name(r.entityId) || r.entityId;
    // Comme la maquette B : le droit ou le champ changé sur la ligne (« Caissier · Voir les applications », « Prix d'achat · Caissier »)
    const v = (r.newValue ?? r.oldValue) as { permission?: unknown; entity?: unknown; field?: unknown } | null;
    if (r.entity === "role_permission" && typeof v?.permission === "string") return `${t("roleNamed", { role })} · ${name(v.permission) || v.permission}`;
    if (r.entity === "field_mask" && typeof v?.field === "string") {
      const key = typeof v.entity === "string" ? `${v.entity}.${v.field}` : v.field;
      return `${name(key) || v.field} · ${role}`;
    }
    return role;
  };
  const whatOf = (r: AuditAction) => (t.has(`what.${r.entity}.${r.action}`) ? t(`what.${r.entity}.${r.action}`) : t("what.other", { action: r.action, entity: r.entity }));
  const actorOf = (r: AuditAction) => (r.userId ? name(r.userId) || t("unknownPerson") : t("system"));
  // Détail : la personne avec son profil au moment de l'action (décision du 05/12/2026) ;
  // pour les lignes plus anciennes, son profil actuel
  const actorWithRole = (r: AuditAction) => {
    const roles = r.actorRoles
      ? r.actorRoles.map((l) => l[locale] ?? l.fr)
      : (r.userId && data?.roles[r.userId]?.map(name).filter(Boolean)) || [];
    return roles.length ? t("withRole", { who: actorOf(r), role: roles.join(", ") }) : actorOf(r);
  };
  // Motif d'un échec ou d'un blocage ; pour un blocage, le seuil et la durée appliqués ce jour-là
  const reasonOf = (r: AuditAccess) =>
    !r.reason ? "" : r.reason === "lockout" ? (r.lock ? t("reasons.lockout", r.lock) : t("reasons.lockoutPlain")) : t(`reasons.${r.reason}`);

  const rows = useMemo<Row[]>(() => {
    if (!data) return [];
    const list: Row[] =
      tab === "actions"
        ? data.actions.map((r) => ({ kind: "action" as const, at: new Date(r.at), who: r.userId ?? "system", r }))
        : data.access.map((r) => ({ kind: "access" as const, at: new Date(r.at), who: r.userId ?? r.email, r }));
    // Le plus récent en haut
    return list.sort((a, b) => b.at.getTime() - a.at.getTime());
  }, [data, tab]);

  if (data === null)
    return (
      <div className="sc-page flex flex-col gap-5">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <EmptyState description={t("unavailable")} />
      </div>
    );

  const people = data ? [...new Map([...data.actions.map((r) => [r.userId ?? "system", r.userId ? name(r.userId) || t("unknownPerson") : t("system")] as const), ...data.access.map((r) => [r.userId ?? r.email, name(r.userId) || r.email] as const)]).entries()].sort((a, b) => a[1].localeCompare(b[1])) : [];
  const search = q.trim().toLowerCase();
  const textOf = (row: Row) =>
    (row.kind === "action"
      ? [actorOf(row.r), whatOf(row.r), objectOf(row.r), row.r.reason ?? "", JSON.stringify(row.r.newValue ?? ""), JSON.stringify(row.r.oldValue ?? "")]
      : [name(row.r.userId), row.r.email, row.r.ip ?? "", row.r.userAgent ?? "", t(`event.${row.r.event}`), reasonOf(row.r)]
    ).join(" ").toLowerCase();
  const list = rows.filter((row) => {
    if (who && row.who !== who) return false;
    if (kind) {
      if (row.kind === "action" && (KIND_OF[row.r.entity] ?? "other") !== kind) return false;
      if (row.kind === "access" && (kind === "fail" ? !isFail(row.r.event) : kind === "password" ? !isPassword(row.r.event) : row.r.event !== "login")) return false;
    }
    if (row.kind === "access" && kpi === "fail" && !isFail(row.r.event)) return false;
    if (row.kind === "access" && kpi === "login" && row.r.event !== "login") return false;
    return !search || textOf(row).includes(search);
  });

  const counts = data && {
    actions: data.actions.length,
    fail: data.access.filter((r) => isFail(r.event)).length,
    login: data.access.filter((r) => r.event === "login").length,
    people: new Set([...data.actions.filter((r) => r.userId).map((r) => r.userId), ...data.access.map((r) => r.userId ?? r.email)]).size,
  };
  const pickKpi = (k: Exclude<Kpi, "">) => {
    const next = kpi === k ? "" : k;
    setKpi(next);
    setOpen(undefined);
    setKind("");
    if (next === "actions") setTab("actions");
    if (next === "fail" || next === "login") setTab("access");
  };
  const switchTab = (next: Tab) => {
    setTab(next);
    setKpi("");
    setKind("");
    setOpen(undefined);
  };

  const today = new Date();
  const dayKey = (d: Date) => d.toDateString();
  const dayLabel = (d: Date) => {
    const y = new Date(today);
    y.setDate(today.getDate() - 1);
    if (dayKey(d) === dayKey(today)) return t("today");
    if (dayKey(d) === dayKey(y)) return t("yesterday");
    return fmt(d, d.getFullYear() === today.getFullYear() ? "EEEE d MMMM" : "EEEE d MMMM yyyy");
  };
  const groups: { label: string; items: Row[] }[] = [];
  for (const row of list) {
    const label = dayLabel(row.at);
    const last = groups.at(-1);
    if (last && last.label === label) last.items.push(row);
    else groups.push({ label, items: [row] });
  }

  const value = (v: unknown): string => {
    if (v === null || v === undefined || v === "") return "—";
    if (typeof v === "boolean") return v ? t("yes") : t("no");
    if (typeof v === "string") return name(v) || v;
    if (typeof v === "number") return String(v);
    if (Array.isArray(v)) return v.length ? v.map(value).join(", ") : "—";
    if (typeof v === "object") {
      const o = v as Record<string, unknown>;
      if ("fr" in o && "en" in o && Object.keys(o).length === 2) return String(o[locale] ?? o.fr);
      return Object.entries(o)
        .map(([k, x]) => t("kv", { key: t.has(`keys.${k}`) ? t(`keys.${k}`) : k, value: value(x) }))
        .join(" · ");
    }
    return String(v);
  };

  const detail = (row: Row) => (
    <dl className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
      <dt className="text-muted-foreground">{t("when")}</dt>
      <dd>{fmt(row.at, "EEEE d MMMM yyyy, HH:mm:ss")}</dd>
      {row.kind === "action" ? (
        <>
          <dt className="text-muted-foreground">{t("by")}</dt>
          <dd>{actorWithRole(row.r)}</dd>
          <dt className="text-muted-foreground">{t("on")}</dt>
          <dd className="break-words">{objectOf(row.r)}</dd>
          {row.r.reason && (
            <>
              <dt className="text-muted-foreground">{t("reason")}</dt>
              <dd>{row.r.reason}</dd>
            </>
          )}
          {row.r.oldValue !== null && row.r.newValue !== null ? (
            <dd className="col-span-2 mt-1 grid gap-2 sm:grid-cols-2" data-testid="audit-diff">
              <div className="rounded-lg border border-transparent bg-red-l p-2">
                <span className="block text-xs font-semibold text-red-strong">{t("before")}</span>
                <span className="break-words">{value(row.r.oldValue)}</span>
              </div>
              <div className="rounded-lg border border-transparent bg-green-l p-2">
                <span className="block text-xs font-semibold text-green-strong">{t("after")}</span>
                <span className="break-words">{value(row.r.newValue)}</span>
              </div>
            </dd>
          ) : (
            (row.r.newValue ?? row.r.oldValue) !== null && (
              <>
                <dt className="text-muted-foreground">{t("details")}</dt>
                <dd className="break-words">{value(row.r.newValue ?? row.r.oldValue)}</dd>
              </>
            )
          )}
        </>
      ) : (
        <>
          <dt className="text-muted-foreground">{t("person")}</dt>
          <dd className="break-words">{name(row.r.userId) ? `${name(row.r.userId)} · ${row.r.email}` : row.r.email}</dd>
          {row.r.reason && (
            <>
              <dt className="text-muted-foreground">{t("reason")}</dt>
              <dd>{reasonOf(row.r)}</dd>
            </>
          )}
          <dt className="text-muted-foreground">{t("ip")}</dt>
          <dd>{row.r.ip ?? "—"}</dd>
          <dt className="text-muted-foreground">{t("device")}</dt>
          <dd className="break-words">{row.r.userAgent ?? "—"}</dd>
        </>
      )}
    </dl>
  );

  const KPIS: { key: Exclude<Kpi, "">; label: string; warn?: boolean }[] = [
    { key: "actions", label: t("kpi.actions") },
    { key: "fail", label: t("kpi.fail"), warn: true },
    { key: "login", label: t("kpi.login") },
    { key: "people", label: t("kpi.people") },
  ];

  return (
    <div className="sc-page flex flex-col gap-4" data-testid="audit-screen">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground" data-testid="audit-subtitle">
          {data ? [data.company, data.adminOnly ? t("adminOnly") : t("restricted")].filter(Boolean).join(" · ") : "\u00a0"}
        </p>
      </header>

      <div role="tablist" aria-label={t("title")} className="flex gap-1 border-b">
        {(["actions", "access"] as Tab[]).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            data-tab={k}
            onClick={() => switchTab(k)}
            className="-mb-px flex items-center gap-2 border-b-2 border-transparent px-3 py-2 text-sm font-semibold text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring aria-selected:border-selection aria-selected:text-foreground"
          >
            {t(`tabs.${k}`)}
            <span className="rounded-full bg-border px-2 text-xs tabular-nums">{data ? (k === "actions" ? data.actions.length : data.access.length) : "…"}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <DateRangePicker
          value={range}
          onChange={(r) => {
            setData(undefined);
            setRange(r);
          }}
        />
        {/* Listes shadcn, comme Collaborateurs ; « all » = aucun filtre (Radix refuse la valeur vide) */}
        <Select open={peopleOpen} onOpenChange={setPeopleOpen} value={who || "all"} onValueChange={(v) => setWho(v === "all" ? "" : v)}>
          <SelectTrigger aria-label={t("filters.person")} className="h-9 min-w-44 bg-card" data-testid="audit-person">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("filters.allPeople")}</SelectItem>
            {people.map(([k, n]) => (
              <SelectItem key={k} value={k}>
                {n}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={kind || "all"} onValueChange={(v) => setKind(v === "all" ? "" : v)}>
          <SelectTrigger aria-label={t("filters.type")} className="h-9 min-w-44 bg-card" data-testid="audit-kind">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{tab === "actions" ? t("filters.allTypes") : t("filters.allEvents")}</SelectItem>
            {(tab === "actions" ? ["apps", "roles", "people", "company", "other"] : ["fail", "login", "password"]).map((k) => (
              <SelectItem key={k} value={k}>
                {tab === "actions" ? t(`kinds.${k}`) : t(k === "fail" ? "filters.failures" : k === "password" ? "filters.passwords" : "filters.logins")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <label className="flex h-9 min-w-48 flex-1 items-center gap-2 rounded-md border bg-card px-2.5 focus-within:ring-2 focus-within:ring-ring">
          <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("filters.search")} aria-label={t("filters.search")} className="h-8 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0" />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-4" data-testid="audit-kpis">
        {KPIS.map((k) => {
          const n = counts ? counts[k.key] : null;
          const warn = k.warn && (n ?? 0) > 0;
          return (
            <button
              key={k.key}
              type="button"
              aria-pressed={k.key === "people" ? undefined : kpi === k.key}
              data-kpi={k.key}
              onClick={() => (k.key === "people" ? setPeopleOpen(true) : pickKpi(k.key))}
              className="flex flex-col items-start rounded-xl border bg-card p-3 text-left shadow-card outline-none transition hover:border-primary focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-selection aria-pressed:bg-selection/10 aria-pressed:ring-2 aria-pressed:ring-selection/60"
            >
              <span className="text-[26px] leading-tight font-bold tabular-nums" style={warn ? { color: "var(--sc-ev-echec)" } : undefined} data-warn={warn || undefined}>
                {n ?? "…"}
              </span>
              <span className="text-sm text-muted-foreground">{k.label}</span>
            </button>
          );
        })}
      </div>

      {data?.demo && <p className="text-sm text-muted-foreground">{t("demo")}</p>}
      {data?.truncated && <p className="rounded-lg bg-amber-l p-2 text-sm text-amber-strong">{t("truncated")}</p>}

      {data === undefined ? (
        <div className="flex flex-col gap-2" aria-busy>
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : list.length === 0 ? (
        <EmptyState description={t("empty")} />
      ) : (
        <div className="flex flex-col gap-4" data-testid="audit-timeline">
          {groups.map((g) => (
            <section key={g.label} aria-label={g.label}>
              <h2 className="mb-2 text-sm font-bold text-muted-foreground">{g.label}</h2>
              <ol className="flex flex-col gap-2 border-l-2 border-border pl-4">
                {g.items.map((row) => {
                  const id = `${row.kind}-${row.r.id}`;
                  const expanded = open === id;
                  const fail = row.kind === "access" && isFail(row.r.event);
                  const code = row.kind === "action" ? row.r.action : row.r.event;
                  const badge = row.kind === "action" ? (t.has(`actions.${code}`) ? t(`actions.${code}`) : code) : t(`event.${row.r.event}`);
                  return (
                    <li key={id} className="relative">
                      <span aria-hidden className="absolute top-4 -left-[24px] size-3 rounded-full ring-[3px] ring-background" style={{ background: `var(--sc-ev-${EVENTS[EVENT_OF[code] ?? "evenement"][1]})` }} />
                      <div
                        className="rounded-xl border bg-card"
                        // Échec surligné dans la couleur de son type de message (orangé par défaut), comme la maquette B
                        style={fail ? { background: `color-mix(in srgb, var(--sc-ev-${EVENTS[EVENT_OF[code] ?? "echecco"][1]}) 9%, var(--color-card))` } : undefined}
                        data-fail={fail || undefined}
                        data-testid="audit-event"
                      >
                        <button
                          type="button"
                          aria-expanded={expanded}
                          onClick={() => setOpen(expanded ? undefined : id)}
                          className="flex w-full flex-wrap items-center gap-x-2.5 gap-y-1 rounded-xl px-3 py-2.5 text-left text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span className="w-11 shrink-0 text-[13px] text-muted-foreground tabular-nums">{fmt(row.at, "HH:mm")}</span>
                          <span className="font-bold">{row.kind === "action" ? actorOf(row.r) : name(row.r.userId) || row.r.email}</span>
                          <EventBadge event={EVENT_OF[code] ?? "evenement"} icon={ICON_OF[code]}>
                            {badge}
                          </EventBadge>
                          <span className="min-w-0 flex-1 basis-48 break-words">
                            {row.kind === "action" ? (
                              <>
                                {whatOf(row.r)} · <b className="font-bold">{objectOf(row.r)}</b>
                              </>
                            ) : (
                              // Comme la maquette B : le motif (« Mot de passe incorrect ») ou l'événement ; adresse et appareil dans le détail
                              <span data-testid={row.r.reason ? "audit-reason" : undefined}>{reasonOf(row.r) || t(`event.${row.r.event}`)}</span>
                            )}
                          </span>
                        </button>
                        {expanded && <div className="border-t px-3 py-3">{detail(row)}</div>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}
      <p className="text-xs text-muted-foreground">{t("hint")}</p>
    </div>
  );
}
