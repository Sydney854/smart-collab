"use server";

import { z } from "zod";
import { authConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { demoAuditData } from "./demo";
import type { AuditData, AuditAccess, AuditAction, Label } from "./types";

/**
 * Journal d'audit (Paramètres → Sécurité, décision du 03/12/2026) : lecture seule d'une période.
 * La lecture passe au nom de la personne connectée : la base n'ouvre audit_log et access_log qu'avec
 * la permission core.audit.view, dans l'entreprise de la session (RLS). Rien n'est modifiable ici.
 */

const MAX_ROWS = 1000;
const MAX_DAYS = 400;

const period = z
  .object({ from: z.string().datetime({ offset: true }), to: z.string().datetime({ offset: true }) })
  .refine((p) => new Date(p.from) <= new Date(p.to), "Période à l'envers")
  .refine((p) => new Date(p.to).getTime() - new Date(p.from).getTime() <= MAX_DAYS * 864e5, "Période trop longue");

export async function loadAuditLog(from: string, to: string): Promise<AuditData | null> {
  const p = period.safeParse({ from, to });
  if (!p.success) return null;
  // Démonstration sans connexion : données fictives, jamais celles d'une entreprise
  if (!authConfigured) return demoAuditData(new Date(p.data.from), new Date(p.data.to));
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const tenant = (claimsData?.claims as { tenant_id?: string } | undefined)?.tenant_id;
  if (!tenant) return null;
  // Droit core.audit.view vérifié par la base dans la même vague de lectures (rapidité, 08/12/2026) :
  // audit_access refuse sans le droit, et la règle RLS d'audit_log ne rend alors aucune ligne
  const [mine, audit, access, members, roles, apps, invitations, perms, company, userRoles, auditRoles, fields] = await Promise.all([
    supabase.rpc("my_permissions"),
    supabase
      .from("audit_log")
      .select("id, occurred_at, user_id, app_id, action, entity, entity_id, old_value, new_value, reason, severity, actor_roles")
      .eq("tenant_id", tenant)
      .gte("occurred_at", p.data.from)
      .lte("occurred_at", p.data.to)
      .order("occurred_at", { ascending: false })
      .limit(MAX_ROWS + 1),
    // Connexions : celles de l'entreprise, plus les échecs d'avant le choix de l'entreprise de ses membres
    supabase.rpc("audit_access", { p_from: p.data.from, p_to: p.data.to }),
    supabase.from("memberships").select("user_id, users(full_name, email)").eq("tenant_id", tenant),
    supabase.from("roles").select("id, name").eq("tenant_id", tenant),
    supabase.from("apps").select("id, name"),
    supabase.from("invitations").select("id, email, full_name").eq("tenant_id", tenant),
    supabase.from("permissions").select("code, label"),
    supabase.from("tenants").select("id, legal_name").eq("id", tenant).maybeSingle(),
    supabase.from("user_roles").select("user_id, role_id").eq("tenant_id", tenant),
    supabase.from("role_permissions").select("roles(code)").eq("tenant_id", tenant).eq("permission", "core.audit.view"),
    // Champs sensibles : nom lisible du champ masqué ou affiché (« Prix d'achat »), sur la ligne comme dans la maquette B
    supabase.from("sensitive_fields").select("entity, field, label"),
  ]);
  if (audit.error || access.error || !(mine.data as string[] | null)?.includes("core.audit.view")) return null;

  // Noms lisibles : personnes, profils, applications, invitations, droits (ce que la base laisse voir)
  const people = new Map<string, { name: string; email: string }>();
  for (const m of members.data ?? []) {
    const u = m.users as unknown as { full_name: string | null; email: string | null } | null;
    people.set(m.user_id as string, { name: u?.full_name || u?.email || "", email: (u?.email ?? "").toLowerCase() });
  }
  const byEmail = new Map([...people.entries()].map(([id, v]) => [v.email, { id, name: v.name }]));
  const names: Record<string, Label | string> = {};
  for (const r of roles.data ?? []) names[r.id as string] = r.name as Label;
  for (const a of apps.data ?? []) names[a.id as string] = a.name as Label;
  for (const i of invitations.data ?? []) names[i.id as string] = (i.full_name as string | null) ? `${i.full_name} · ${i.email}` : (i.email as string);
  for (const [id, v] of people) names[id] = v.name;
  for (const pm of perms.data ?? []) names[pm.code as string] = pm.label as Label;
  if (company.data) names[company.data.id as string] = company.data.legal_name as string;
  for (const f of fields.data ?? []) names[`${f.entity}.${f.field}`] = f.label as Label;

  const actions: AuditAction[] = (audit.data ?? []).slice(0, MAX_ROWS).map((r) => ({
    id: String(r.id),
    at: r.occurred_at as string,
    userId: (r.user_id as string | null) ?? null,
    appId: (r.app_id as string | null) ?? null,
    action: r.action as string,
    entity: r.entity as string,
    entityId: r.entity_id as string,
    oldValue: (r.old_value as unknown) ?? null,
    newValue: (r.new_value as unknown) ?? null,
    reason: (r.reason as string | null) ?? null,
    severity: r.severity as AuditAction["severity"],
    actorRoles: (r.actor_roles as Label[] | null) ?? null,
  }));
  type AccessRow = { id: number; occurred_at: string; email: string; event: string; reason: string | null; ip: string | null; user_agent: string | null; lock_max: number | null; lock_minutes: number | null };
  const accessData = (access.data ?? []) as AccessRow[];
  const accessRows: AuditAccess[] = accessData.slice(0, MAX_ROWS).map((r) => {
    const who = byEmail.get(String(r.email).toLowerCase());
    return {
      id: String(r.id),
      at: r.occurred_at as string,
      email: r.email as string,
      userId: who?.id ?? null,
      event: r.event as AuditAccess["event"],
      ip: (r.ip as string | null) ?? null,
      userAgent: (r.user_agent as string | null) ?? null,
      reason: (r.reason as AuditAccess["reason"]) ?? null,
      lock: r.lock_max && r.lock_minutes ? { max: r.lock_max, minutes: r.lock_minutes } : null,
    };
  });
  // Ne garder que les noms utiles à la période (identifiants vus dans les lignes)
  const seen = new Set<string>();
  const walk = (v: unknown) => {
    if (typeof v === "string") {
      if (v in names) seen.add(v);
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  for (const a of actions) {
    [a.userId, a.entityId, a.oldValue, a.newValue].forEach(walk);
    // Pont entre deux applications (« pos_crm ») : les deux noms
    if (a.entity === "bridge") a.entityId.split("_").forEach(walk);
    // Champ masqué : enregistré en deux parties (entity, field), nommé d'un seul tenant
    const v = a.newValue as { entity?: unknown; field?: unknown } | null;
    if (a.entity === "field_mask" && typeof v?.entity === "string" && typeof v.field === "string") walk(`${v.entity}.${v.field}`);
  }
  for (const a of accessRows) walk(a.userId);
  // Profils des personnes vues (« Par : Awa Koné (Administrateur) »)
  const rolesOf: Record<string, string[]> = {};
  for (const ur of userRoles.data ?? []) {
    const u = ur.user_id as string;
    if (!seen.has(u)) continue;
    (rolesOf[u] ??= []).push(ur.role_id as string);
    walk(ur.role_id);
  }
  const holders = (auditRoles.data ?? []).map((rp) => (rp.roles as unknown as { code: string } | null)?.code);
  return {
    demo: false,
    actions,
    access: accessRows,
    names: Object.fromEntries([...seen].map((k) => [k, names[k]])),
    truncated: (audit.data?.length ?? 0) > MAX_ROWS || accessData.length > MAX_ROWS,
    company: (company.data?.legal_name as string | undefined) ?? "",
    roles: rolesOf,
    // En cas de doute (lecture impossible), la mention prudente « accès réservé »
    adminOnly: !auditRoles.error && holders.length > 0 && holders.every((c) => c === "admin"),
  };
}
