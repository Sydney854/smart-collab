"use server";

import { z } from "zod";
import { authConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { normalizeTheme, renderEmail } from "@/lib/email/render";
import { sendEmail } from "@/lib/email/send";
import { siteUrl } from "@/lib/site-url";

/**
 * Actions serveur des écrans Collaborateurs (core.users), Profils et droits (core.roles, core.field-masks).
 * Toutes passent au nom de la personne connectée : la base applique l'isolation par entreprise et revérifie
 * chaque permission (SEC-MO-03). L'écran ne fait que masquer ce qui n'est pas permis.
 */

export type Label = { fr: string; en: string };
export type Role = { id: string; code: string; name: Label; isActive: boolean; permissions: string[]; masks: string[]; firstScreen: string | null };
export type Member = { userId: string; name: string; email: string; isActive: boolean; roleIds: string[]; isMe: boolean; firstScreen: string | null };
export type Invitation = { id: string; email: string; fullName: string; roleId: string; expiresAt: string };
export type Permission = { code: string; appId: string; action: string; label: Label };
export type SensitiveField = { key: string; label: Label };
export type AdminData = {
  members: Member[];
  roles: Role[];
  invitations: Invitation[];
  permissions: Permission[];
  sensitiveFields: SensitiveField[];
};
export type ActionResult = {
  ok: boolean;
  error?: "forbidden" | "invalid" | "exists" | "self" | "reason" | "failed" | "onlyRole" | "pendingInvites" | "nameTaken" | "lastAdmin";
  token?: string;
  done?: number;
  /** Invitation : l'e-mail est parti (sinon, le lien reste à copier) */
  emailed?: boolean;
};

async function context() {
  if (!authConfigured) throw new Error("Connexion non configurée");
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as { sub?: string; tenant_id?: string } | undefined;
  return { supabase, me: claims?.sub, tenant: claims?.tenant_id };
}

/** Traduit le refus de la base en message précis (le texte de la base n'est jamais montré tel quel) */
function fail(error: { code?: string; message?: string } | null): ActionResult {
  if (!error) return { ok: true };
  const m = error.message ?? "";
  if (error.code === "42501") return { ok: false, error: m.includes("vous-même") || m.includes("propre rôle") ? "self" : "forbidden" };
  if (error.code === "23505") return { ok: false, error: m.includes("nom de profil") ? "nameTaken" : "exists" };
  if (error.code === "23514") {
    if (m.includes("n'ont que ce rôle")) return { ok: false, error: "onlyRole" };
    if (m.includes("invitations en attente")) return { ok: false, error: "pendingInvites" };
    if (m.includes("administrateur actif")) return { ok: false, error: "lastAdmin" };
    if (m.includes("Nom obligatoire")) return { ok: false, error: "invalid" };
    if (m.includes("Écran inconnu")) return { ok: false, error: "invalid" };
    return { ok: false, error: "reason" };
  }
  if (error.code === "P0002") return { ok: false, error: "invalid" };
  return { ok: false, error: "failed" };
}

/** Données des écrans d'administration (ce que la base laisse voir à la personne connectée) */
export async function loadAdminData(): Promise<AdminData | null> {
  // Démonstration sans connexion : aucune donnée réelle à montrer
  if (!authConfigured) return null;
  const { supabase, me, tenant } = await context();
  if (!tenant) return null;
  // Lecture réservée (la base filtre aussi) : il faut au moins voir les collaborateurs ou les profils
  const { data: mine } = await supabase.rpc("my_permissions");
  const myPerms = (mine as string[] | null) ?? [];
  if (!myPerms.includes("core.users.view") && !myPerms.includes("core.roles.view")) return null;
  const [members, userRoles, roles, perms, masks, invitations, catalog, fields] = await Promise.all([
    supabase.from("memberships").select("user_id, is_active, first_screen, users(full_name, email)").eq("tenant_id", tenant),
    supabase.from("user_roles").select("user_id, role_id").eq("tenant_id", tenant),
    supabase.from("roles").select("id, code, name, is_active, first_screen").eq("tenant_id", tenant).order("code"),
    supabase.from("role_permissions").select("role_id, permission").eq("tenant_id", tenant),
    supabase.from("field_masks").select("role_id, entity, field").eq("tenant_id", tenant),
    supabase.from("invitations").select("id, email, full_name, role_id, expires_at").eq("tenant_id", tenant).eq("status", "pending"),
    supabase.from("permissions").select("code, app_id, action, label").order("code"),
    supabase.from("sensitive_fields").select("entity, field, label").order("entity"),
  ]);
  const rolesOf = (uid: string) => (userRoles.data ?? []).filter((r) => r.user_id === uid).map((r) => r.role_id as string);
  return {
    members: (members.data ?? [])
      .map((m) => {
        const u = m.users as unknown as { full_name: string; email: string } | null;
        return { userId: m.user_id as string, name: u?.full_name ?? "", email: u?.email ?? "", isActive: m.is_active as boolean, roleIds: rolesOf(m.user_id as string), isMe: m.user_id === me, firstScreen: (m.first_screen as string | null) ?? null };
      })
      .sort((a, b) => a.name.localeCompare(b.name)),
    roles: (roles.data ?? []).map((r) => ({
      id: r.id as string,
      code: r.code as string,
      name: r.name as Label,
      isActive: r.is_active as boolean,
      firstScreen: (r.first_screen as string | null) ?? null,
      permissions: (perms.data ?? []).filter((p) => p.role_id === r.id).map((p) => p.permission as string),
      masks: (masks.data ?? []).filter((m) => m.role_id === r.id).map((m) => `${m.entity}.${m.field}`),
    })),
    invitations: (invitations.data ?? []).map((i) => ({ id: i.id as string, email: i.email as string, fullName: (i.full_name as string | null) ?? "", roleId: i.role_id as string, expiresAt: i.expires_at as string })),
    permissions: (catalog.data ?? []).map((p) => ({ code: p.code as string, appId: p.app_id as string, action: p.action as string, label: p.label as Label })),
    sensitiveFields: (fields.data ?? []).map((f) => ({ key: `${f.entity}.${f.field}`, label: f.label as Label })),
  };
}

const uuid = z.string().uuid();

const flag = z.boolean();

export async function setRolePermission(roleId: string, permission: string, granted: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(roleId).success || !/^[a-z0-9_.]{3,80}$/.test(permission) || !flag.safeParse(granted).success) return { ok: false, error: "invalid" };
  const { supabase } = await context();
  const { error } = await supabase.rpc("set_role_permission", { p_role: roleId, p_permission: permission, p_granted: granted });
  return fail(error);
}

export async function setFieldMask(roleId: string, key: string, masked: boolean): Promise<ActionResult> {
  const [entity, field] = key.split(".");
  if (!uuid.safeParse(roleId).success || !entity || !field || !flag.safeParse(masked).success) return { ok: false, error: "invalid" };
  const { supabase } = await context();
  const { error } = await supabase.rpc("set_field_mask", { p_role: roleId, p_entity: entity, p_field: field, p_masked: masked });
  return fail(error);
}

export async function setMemberRoles(userId: string, roleIds: string[]): Promise<ActionResult> {
  if (!uuid.safeParse(userId).success || !z.array(uuid).max(20).safeParse(roleIds).success) return { ok: false, error: "invalid" };
  const { supabase } = await context();
  const { error } = await supabase.rpc("set_member_roles", { p_user: userId, p_roles: roleIds });
  return fail(error);
}

export async function setMemberActive(userId: string, active: boolean, reason: string): Promise<ActionResult> {
  if (!uuid.safeParse(userId).success || !flag.safeParse(active).success || (!active && !z.string().trim().min(3).max(500).safeParse(reason).success))
    return { ok: false, error: active ? "invalid" : "reason" };
  const { supabase } = await context();
  const { error } = await supabase.rpc("set_member_active", { p_user: userId, p_active: active, p_reason: reason });
  return fail(error);
}

const invitation = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  fullName: z.string().trim().min(2).max(120),
  roleId: uuid,
  locale: z.enum(["fr", "en"]),
});

/**
 * Crée l'invitation, puis l'envoie par e-mail aux couleurs de l'entreprise (décision Q1 du 05/12/2026). Le lien à usage
 * unique est toujours renvoyé : l'administrateur peut le copier si l'e-mail n'a pas pu partir.
 */
export async function inviteMember(input: z.infer<typeof invitation>): Promise<ActionResult> {
  const parsed = invitation.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { supabase } = await context();
  const { data, error } = await supabase.rpc("create_invitation", {
    p_email: parsed.data.email,
    p_full_name: parsed.data.fullName,
    p_role: parsed.data.roleId,
    p_locale: parsed.data.locale,
  });
  if (error) return fail(error);
  const token = data as string;
  return { ok: true, token, emailed: await mailInvitation(supabase, token) };
}

export async function cancelInvitation(invitationId: string): Promise<ActionResult> {
  if (!uuid.safeParse(invitationId).success) return { ok: false, error: "invalid" };
  const { supabase } = await context();
  const { error } = await supabase.rpc("cancel_invitation", { p_invitation: invitationId });
  return fail(error);
}

const roleName = z.object({ fr: z.string().trim().min(2).max(60), en: z.string().trim().min(2).max(60) });

export async function createRole(name: { fr: string; en: string }, copyFrom: string | null): Promise<ActionResult> {
  if (!roleName.safeParse(name).success || (copyFrom !== null && !uuid.safeParse(copyFrom).success)) return { ok: false, error: "invalid" };
  const { supabase } = await context();
  const { error } = await supabase.rpc("create_role", { p_name_fr: name.fr, p_name_en: name.en, p_copy_from: copyFrom });
  return fail(error);
}

export async function renameRole(roleId: string, name: { fr: string; en: string }): Promise<ActionResult> {
  if (!uuid.safeParse(roleId).success || !roleName.safeParse(name).success) return { ok: false, error: "invalid" };
  const { supabase } = await context();
  const { error } = await supabase.rpc("rename_role", { p_role: roleId, p_name_fr: name.fr, p_name_en: name.en });
  return fail(error);
}

export async function setRoleActive(roleId: string, active: boolean, reason: string): Promise<ActionResult> {
  if (!uuid.safeParse(roleId).success || !flag.safeParse(active).success || (!active && !z.string().trim().min(3).max(500).safeParse(reason).success))
    return { ok: false, error: active ? "invalid" : "reason" };
  const { supabase } = await context();
  const { error } = await supabase.rpc("set_role_active", { p_role: roleId, p_active: active, p_reason: reason });
  return fail(error);
}

/** Enregistre en une fois les changements de droits et de masques en attente (décision G4) */
export async function saveRoleChanges(changes: { roleId: string; kind: "permission" | "mask"; key: string; on: boolean }[]): Promise<ActionResult> {
  const schema = z.array(z.object({ roleId: uuid, kind: z.enum(["permission", "mask"]), key: z.string().regex(/^[a-z0-9_.]{3,80}$/), on: z.boolean() })).max(500);
  if (!schema.safeParse(changes).success) return { ok: false, error: "invalid" };
  // Chaque changement est revérifié et tracé ; en cas de refus, on dit combien sont passés
  let done = 0;
  for (const c of changes) {
    const result = c.kind === "permission" ? await setRolePermission(c.roleId, c.key, c.on) : await setFieldMask(c.roleId, c.key, !c.on);
    if (!result.ok) return { ...result, done };
    done += 1;
  }
  return { ok: true, done };
}

/** Première fenêtre après la connexion (étape 6, décision A2) : clé d'écran, ou rien (on passe à l'étape suivante) */
const screenKey = z.union([z.literal(""), z.string().regex(/^[a-z][a-z0-9-]{0,39}$/)]);

export async function setRoleFirstScreen(roleId: string, screen: string): Promise<ActionResult> {
  if (!uuid.safeParse(roleId).success || !screenKey.safeParse(screen).success) return { ok: false, error: "invalid" };
  const { supabase } = await context();
  const { error } = await supabase.rpc("set_role_first_screen", { p_role: roleId, p_screen: screen });
  return fail(error);
}

export async function setMemberFirstScreen(userId: string, screen: string): Promise<ActionResult> {
  if (!uuid.safeParse(userId).success || !screenKey.safeParse(screen).success) return { ok: false, error: "invalid" };
  const { supabase } = await context();
  const { error } = await supabase.rpc("set_member_first_screen", { p_user: userId, p_screen: screen });
  return fail(error);
}

/** E-mail d'invitation : invité, entreprise, profil et nom de l'invitant lus par la base (invitation_mail) */
async function mailInvitation(supabase: Awaited<ReturnType<typeof createClient>>, token: string) {
  const [{ data: rows }, { data: theme }] = await Promise.all([supabase.rpc("invitation_mail", { p_token: token }), supabase.rpc("email_theme")]);
  const inv = (rows as { email: string; full_name: string; locale: "fr" | "en"; company: string; role_name: Record<string, string>; inviter: string }[] | null)?.[0];
  if (!inv) return false;
  const mail = renderEmail("invite", inv.locale, normalizeTheme(theme), {
    name: inv.full_name,
    inviter: inv.inviter,
    company: inv.company,
    role: inv.role_name?.[inv.locale] ?? inv.role_name?.fr ?? "",
    link: `${siteUrl()}/invitation/${token}`,
  });
  return (await sendEmail({ to: inv.email, subject: mail.subject, html: mail.html })).ok;
}
