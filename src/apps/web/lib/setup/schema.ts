import { z } from "zod";

/** Schéma partagé par le formulaire de l'assistant et l'action serveur (le serveur refait toujours la validation). */
export const COUNTRIES = ["CI", "SN", "BF", "ML", "BJ", "TG", "NE", "GW"] as const;
export const DOMAINS = ["retail", "multisite", "consulting", "electrical", "mixed"] as const;

const email = z.string().trim().toLowerCase().email().max(254);
export const setupSchema = z.object({
  legal_name: z.string().trim().min(2).max(200),
  country: z.enum(COUNTRIES),
  locale: z.enum(["fr", "en"]),
  phone: z.string().trim().max(40).optional(),
  rccm: z.string().trim().max(60).optional(),
  fiscal_id: z.string().trim().max(60).optional(),
  business_domain: z.enum(DOMAINS),
  sites: z
    .array(z.object({ name: z.string().trim().min(2).max(80), city: z.string().trim().min(1).max(80) }))
    .min(1)
    .max(20)
    .refine((s) => new Set(s.map((x) => x.name.toLowerCase())).size === s.length, "duplicate-site"),
  apps: z.array(z.string().regex(/^[a-z_]{2,40}$/)).max(40),
  invitations: z
    .array(z.object({ email, full_name: z.string().trim().max(120).optional(), role: z.string().regex(/^[a-z_]{2,40}$/) }))
    .max(50)
    .refine((l) => new Set(l.map((x) => x.email)).size === l.length, "duplicate-email"),
});
export type SetupInput = z.input<typeof setupSchema>;
