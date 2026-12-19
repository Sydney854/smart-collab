"use server";

import { z } from "zod";
import type { CatalogueRows, CreateInput } from "@smart-collab/ui/lib/products-db";
import type { Movement, MovementNature } from "@smart-collab/ui/lib/products";
import { authConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

/**
 * Actions serveur de l'écran Produits et stocks (branchement du 19/12/2026).
 * Toutes passent au nom de la personne connectée : la base applique l'isolation par entreprise, revérifie chaque
 * droit (inventory.create, inventory.update, inventory.stock.update) et le masque du prix d'achat (SEC-MO-03).
 * Les écritures passent uniquement par les fonctions product_save, product_set_active et stock_opening, qui
 * tracent tout dans le journal (EF-GEN-03). L'écran ne fait que masquer ce qui n'est pas permis.
 */

export type InventoryRights = { create: boolean; update: boolean; stock: boolean; cost: boolean; suppliers: boolean };
export type Catalogue = { rows: CatalogueRows; rights: InventoryRights; company: string };
export type InventoryResult = {
  ok: boolean;
  error?: "forbidden" | "invalid" | "exists" | "reason" | "archived" | "maxStock" | "variantsLocked" | "failed";
  id?: string;
  code?: string;
  barcode?: string;
};

async function context() {
  if (!authConfigured) throw new Error("Connexion non configurée");
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as { sub?: string; tenant_id?: string } | undefined;
  return { supabase, tenant: claims?.tenant_id };
}

/** Traduit le refus de la base en message précis (le texte de la base n'est jamais montré tel quel) */
function fail(error: { code?: string; message?: string } | null): InventoryResult {
  if (!error) return { ok: true };
  const m = error.message ?? "";
  if (error.code === "42501") return { ok: false, error: "forbidden" };
  if (error.code === "23505") return { ok: false, error: "exists" };
  if (error.code === "23514") {
    if (m.includes("Motif")) return { ok: false, error: "reason" };
    if (m.includes("archivé")) return { ok: false, error: "archived" };
    if (m.includes("maximum")) return { ok: false, error: "maxStock" };
    if (m.includes("création")) return { ok: false, error: "variantsLocked" };
    return { ok: false, error: "invalid" };
  }
  if (error.code === "P0002") return { ok: false, error: "invalid" };
  return { ok: false, error: "failed" };
}

type Page<T> = { data: T[] | null; error: { message: string } | null };
/** Lecture par pages de 1 000 lignes (limite de l'interface de Supabase) : un catalogue de plusieurs milliers passe */
async function all<T>(page: (from: number, to: number) => PromiseLike<Page<T>>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

/** Catalogue de l'entreprise (ce que la base laisse voir à la personne connectée) ; null = démonstration */
export async function loadCatalogue(): Promise<Catalogue | null> {
  if (!authConfigured) return null;
  const { supabase, tenant } = await context();
  if (!tenant) return null;
  const { data: mine } = await supabase.rpc("my_permissions");
  const perms = (mine as string[] | null) ?? [];
  if (!perms.includes("inventory.view")) return null;
  const { data: costVisible } = await supabase.rpc("my_cost_visible");
  const canSuppliers = perms.includes("partners.view");
  const [sites, categories, units, products, variants, stock, suppliers, costs, company] = await Promise.all([
    supabase.from("sites").select("id, name, kind, is_main, created_at").eq("tenant_id", tenant).eq("is_active", true).neq("kind", "transit").order("is_main", { ascending: false }).order("created_at"),
    all((a, b) => supabase.from("categories").select("id, name, parent_id").eq("tenant_id", tenant).eq("is_active", true).order("name").order("id").range(a, b)),
    supabase.from("units").select("id, code").eq("tenant_id", tenant),
    all((a, b) => supabase.from("products").select("id, code, name, category_id, unit_id, main_supplier_id, supply_mode, custom_fields, created_at").eq("tenant_id", tenant).eq("is_active", true).order("created_at").order("id").range(a, b)),
    all((a, b) => supabase.from("product_variants").select("id, product_id, sku, attributes, barcode, sale_price, min_stock, max_stock").eq("tenant_id", tenant).eq("is_active", true).order("sku").range(a, b)),
    all((a, b) => supabase.rpc("product_stock_summary").order("variant_id").order("site_id").range(a, b)),
    canSuppliers
      ? all((a, b) => supabase.from("partners").select("id, name").eq("tenant_id", tenant).eq("is_active", true).or("is_supplier.eq.true,is_consignor.eq.true").order("name").order("id").range(a, b))
      : Promise.resolve([] as { id: string; name: string }[]),
    costVisible ? all((a, b) => supabase.rpc("variant_costs").order("variant_id").range(a, b)) : Promise.resolve(null),
    supabase.from("tenants").select("name").eq("id", tenant).maybeSingle(),
  ]);
  const unitCode = new Map((units.data ?? []).map((u) => [u.id as string, u.code as string]));
  return {
    rows: {
      sites: (sites.data ?? []).map((s) => ({ id: s.id as string, name: s.name as string })),
      categories: categories as CatalogueRows["categories"],
      suppliers: suppliers as CatalogueRows["suppliers"],
      products: (products as (CatalogueRows["products"][number] & { unit_id: string | null })[]).map(({ unit_id, ...p }) => ({ ...p, unit_code: unit_id ? (unitCode.get(unit_id) ?? null) : null })),
      variants: variants as CatalogueRows["variants"],
      costs: costs as CatalogueRows["costs"],
      stock: stock as CatalogueRows["stock"],
    },
    rights: {
      create: perms.includes("inventory.create"),
      update: perms.includes("inventory.update"),
      stock: perms.includes("inventory.stock.update"),
      cost: Boolean(costVisible),
      suppliers: canSuppliers,
    },
    company: ((company.data?.name as string | undefined) ?? "").toUpperCase(),
  };
}

/* ------------------------------------------------------------------ */
/* Contrôles côté serveur (la base revérifie tout)                      */
/* ------------------------------------------------------------------ */

const uuid = z.string().uuid();
const text = (max: number) => z.string().trim().max(max);
// Montants en francs entiers (le franc CFA n'a pas de centimes ; la devise sera réglable au branchement commun)
const amount = z.number().int().min(0).max(1e12);
const qty = z.number().int().min(0).max(1e9);
const genre = z.enum(["women", "men", "unisex", "none"]);
const unit = z.string().trim().regex(/^[a-z0-9_]{1,12}$/);

const createSchema = z.object({
  name: z.string().trim().min(2).max(160),
  reference: text(40),
  category: z.string().trim().min(1).max(80),
  subCategory: text(80),
  genre,
  supplier: z.string().trim().min(1).max(80),
  consignment: z.boolean(),
  description: text(2000),
  unit,
  purchase: amount.nullable(),
  sale: amount,
  vat: z.number().min(0).max(100),
  promo: amount,
  threshold: qty,
  maxStock: qty.nullable(),
  variants: z.array(z.string().trim().min(1).max(80)).max(50),
  opening: z.object({ siteId: uuid, qty: qty.min(1) }).nullable(),
});

const patchSchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    code: z.string().trim().min(1).max(40),
    family: z.string().trim().min(1).max(80),
    subFamily: text(80),
    genre,
    consignment: z.boolean(),
    supplier: text(80),
    purchase: amount,
    sale: amount,
    promo: amount,
    threshold: qty,
    maxStock: qty.nullable(),
    vat: z.number().min(0).max(100),
    leadTime: z.number().int().min(0).max(365),
  })
  .partial();
export type ProductChanges = z.input<typeof patchSchema>;

/** Fournisseur saisi par son nom : lien vers la fiche s'il existe, sinon le nom reste sur le produit */
async function supplierKeys(supabase: Awaited<ReturnType<typeof createClient>>, tenant: string, name: string) {
  const n = name.trim();
  if (!n) return { supplier_id: null, supplier_label: null };
  // Nom exact (sans tenir compte des majuscules), comparé ici : aucun motif de recherche n'est envoyé à la base
  const { data } = await supabase.from("partners").select("id, name").eq("tenant_id", tenant).eq("is_active", true).or("is_supplier.eq.true,is_consignor.eq.true");
  const id = ((data ?? []).find((x) => String(x.name).trim().toLocaleLowerCase("fr") === n.toLocaleLowerCase("fr"))?.id as string | undefined) ?? null;
  return id ? { supplier_id: id, supplier_label: null } : { supplier_id: null, supplier_label: n };
}

export async function createProduct(input: Omit<CreateInput, "opening"> & { opening: { siteId: string; qty: number } | null }): Promise<InventoryResult> {
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const v = parsed.data;
  if (v.maxStock != null && v.maxStock < v.threshold) return { ok: false, error: "maxStock" };
  const { supabase, tenant } = await context();
  if (!tenant) return { ok: false, error: "forbidden" };
  const data: Record<string, unknown> = {
    name: v.name,
    code: v.reference || null,
    category: v.category,
    sub_category: v.subCategory || null,
    ...(await supplierKeys(supabase, tenant, v.supplier)),
    unit: v.unit,
    supply_mode: v.consignment ? "consignment" : "purchase",
    description: v.description || null,
    genre: v.genre,
    vat: v.vat,
    promo: v.promo,
    sale: v.sale,
    min_stock: v.threshold,
    max_stock: v.maxStock,
    variants: v.variants,
  };
  // Prix d'achat envoyé seulement s'il est saisi (un profil qui ne le voit pas ne l'envoie pas)
  if (v.purchase != null) data.purchase = v.purchase;
  if (v.opening) data.opening = { site_id: v.opening.siteId, qty: v.opening.qty };
  const { data: id, error } = await supabase.rpc("product_save", { p_id: null, p_data: data });
  if (error) return fail(error);
  const { data: row } = await supabase.from("products").select("code").eq("id", id as string).maybeSingle();
  const { data: first } = await supabase.from("product_variants").select("barcode").eq("product_id", id as string).order("sku").limit(1);
  return { ok: true, id: id as string, code: (row?.code as string | undefined) ?? "", barcode: (first?.[0]?.barcode as string | undefined) ?? "" };
}

export async function updateProduct(productId: string, changes: ProductChanges): Promise<InventoryResult> {
  const parsed = patchSchema.safeParse(changes);
  if (!uuid.safeParse(productId).success || !parsed.success) return { ok: false, error: "invalid" };
  const c = parsed.data;
  const { supabase, tenant } = await context();
  if (!tenant) return { ok: false, error: "forbidden" };
  const data: Record<string, unknown> = {};
  if (c.name !== undefined) data.name = c.name;
  if (c.code !== undefined) data.code = c.code;
  if (c.family !== undefined || c.subFamily !== undefined) {
    // La sous-famille appartient à une famille : les deux sont envoyées ensemble
    const { data: cur } = await supabase.from("products").select("category_id").eq("id", productId).maybeSingle();
    const { data: cats } = await supabase.from("categories").select("id, name, parent_id").eq("tenant_id", tenant);
    const cat = (cats ?? []).find((x) => x.id === cur?.category_id);
    const parent = cat?.parent_id ? (cats ?? []).find((x) => x.id === cat.parent_id) : undefined;
    data.category = c.family ?? (parent ? parent.name : cat?.name) ?? "";
    data.sub_category = (c.subFamily ?? (parent ? cat?.name : "")) || null;
  }
  if (c.genre !== undefined) data.genre = c.genre;
  if (c.consignment !== undefined) data.supply_mode = c.consignment ? "consignment" : "purchase";
  if (c.supplier !== undefined) Object.assign(data, await supplierKeys(supabase, tenant, c.supplier));
  if (c.purchase !== undefined) data.purchase = c.purchase;
  if (c.sale !== undefined) data.sale = c.sale;
  if (c.promo !== undefined) data.promo = c.promo;
  if (c.threshold !== undefined) data.min_stock = c.threshold;
  if (c.maxStock !== undefined) data.max_stock = c.maxStock;
  if (c.vat !== undefined) data.vat = c.vat;
  if (c.leadTime !== undefined) data.lead_time = c.leadTime;
  if (!Object.keys(data).length) return { ok: true };
  const { error } = await supabase.rpc("product_save", { p_id: productId, p_data: data });
  return fail(error);
}

export async function archiveProduct(productId: string, reason: string): Promise<InventoryResult> {
  if (!uuid.safeParse(productId).success) return { ok: false, error: "invalid" };
  if (!z.string().trim().min(3).max(500).safeParse(reason).success) return { ok: false, error: "reason" };
  const { supabase } = await context();
  const { error } = await supabase.rpc("product_set_active", { p_id: productId, p_active: false, p_reason: reason.trim() });
  return fail(error);
}

const NATURE: Record<string, MovementNature> = {
  opening: "opening",
  purchase_receipt: "purchase",
  purchase_return: "purchase",
  sale: "sale",
  sale_return: "sale",
  transfer_out: "transfer",
  transfer_in: "transfer",
  transfer_variance: "transfer",
};

/** Mouvements d'un produit (onglet Historique) : les 500 plus récents, sites donnés dans l'ordre de l'écran */
export async function loadMovements(variantIds: string[], siteIds: string[]): Promise<Movement[]> {
  if (!z.array(uuid).min(1).max(50).safeParse(variantIds).success || !z.array(uuid).max(200).safeParse(siteIds).success) return [];
  const { supabase, tenant } = await context();
  if (!tenant) return [];
  const { data } = await supabase
    .from("stock_moves")
    .select("id, site_id, qty, reason, reason_note, occurred_at")
    .eq("tenant_id", tenant)
    .in("variant_id", variantIds)
    .order("occurred_at", { ascending: false })
    .limit(500);
  return (data ?? []).map((m) => ({
    id: m.id as string,
    date: (m.occurred_at as string).slice(0, 10),
    nature: NATURE[m.reason as string] ?? "correction",
    ref: (m.reason_note as string | null) || (m.id as string).slice(0, 8).toUpperCase(),
    qty: Number(m.qty),
    site: siteIds.indexOf(m.site_id as string),
  }));
}
