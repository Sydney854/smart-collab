/**
 * Produits et stocks sur les vraies données (branchement du 19/12/2026) : passage des lignes lues dans Supabase
 * au modèle de l'écran (Product), et de la saisie de l'écran aux données envoyées aux fonctions serveur
 * (product_save). Aucun accès réseau ici : fonctions pures, testées seules.
 *
 * Le stock est tenu par déclinaison et par site dans la base ; l'écran montre le produit : ses quantités par site
 * sont la somme de ses déclinaisons. Prix, seuil et stock maximum sont ceux de la première déclinaison (la base les
 * applique à toutes les déclinaisons du produit).
 */
import { type Genre, GENRES, type Product, classifyAbc, priceExclVat, rotationOf } from "./products";

export type DbSite = { id: string; name: string };
export type DbCategory = { id: string; name: string; parent_id: string | null };
export type DbProduct = {
  id: string;
  code: string;
  name: string;
  category_id: string | null;
  main_supplier_id: string | null;
  supply_mode: "purchase" | "consignment";
  custom_fields: Record<string, unknown> | null;
  unit_code: string | null;
  created_at: string;
};
export type DbVariant = {
  id: string;
  product_id: string;
  sku: string;
  attributes: Record<string, unknown> | null;
  barcode: string | null;
  sale_price: number | string;
  min_stock: number | string;
  max_stock: number | string | null;
};
export type DbStock = { variant_id: string; site_id: string; qty_on_hand: number | string; qty_received: number | string; qty_sold: number | string };
export type CatalogueRows = {
  sites: DbSite[];
  categories: DbCategory[];
  suppliers: { id: string; name: string }[];
  products: DbProduct[];
  variants: DbVariant[];
  /** null : le profil ne voit pas le prix d'achat (champ masqué) */
  costs: { variant_id: string; cost_price: number | string }[] | null;
  stock: DbStock[];
};

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

/** Lignes de la base → produits de l'écran (identifiants numériques dans l'ordre de création) */
export function productsFromRows(rows: CatalogueRows): Product[] {
  const siteIndex = new Map(rows.sites.map((s, i) => [s.id, i]));
  const cats = new Map(rows.categories.map((c) => [c.id, c]));
  const suppliers = new Map(rows.suppliers.map((s) => [s.id, s.name]));
  const costs = new Map((rows.costs ?? []).map((c) => [c.variant_id, num(c.cost_price)]));
  const variantsOf = new Map<string, DbVariant[]>();
  for (const v of [...rows.variants].sort((a, b) => a.sku.localeCompare(b.sku, "fr", { numeric: true }))) {
    variantsOf.set(v.product_id, [...(variantsOf.get(v.product_id) ?? []), v]);
  }
  const stockOf = new Map<string, DbStock[]>();
  for (const s of rows.stock) stockOf.set(s.variant_id, [...(stockOf.get(s.variant_id) ?? []), s]);

  const ordered = [...rows.products].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.code.localeCompare(b.code));
  const list = ordered.map((p, n): Product => {
    const variants = variantsOf.get(p.id) ?? [];
    const first = variants[0];
    const perSite = (key: "qty_on_hand" | "qty_received" | "qty_sold") =>
      rows.sites.map((_, i) => sum(variants.flatMap((v) => (stockOf.get(v.id) ?? []).filter((s) => siteIndex.get(s.site_id) === i).map((s) => num(s[key])))));
    const received = perSite("qty_received");
    const sold = perSite("qty_sold");
    const stock = perSite("qty_on_hand");
    const cat = p.category_id ? cats.get(p.category_id) : undefined;
    const parent = cat?.parent_id ? cats.get(cat.parent_id) : undefined;
    const custom = p.custom_fields ?? {};
    const genre = GENRES.includes(custom.genre as Genre) ? (custom.genre as Genre) : "none";
    const sale = num(first?.sale_price);
    const purchase = first ? (costs.get(first.id) ?? 0) : 0;
    const vat = custom.vat == null ? undefined : num(custom.vat);
    const { rate, rotation } = rotationOf(sum(received), sum(sold));
    const id = n + 1;
    return {
      id,
      dbId: p.id,
      variantIds: variants.map((v) => v.id),
      code: p.code,
      barcode: first?.barcode ?? "",
      name: p.name,
      family: parent ? parent.name : (cat?.name ?? ""),
      subFamily: parent ? (cat?.name ?? "") : "",
      genre,
      supplier: (p.main_supplier_id && suppliers.get(p.main_supplier_id)) || (typeof custom.supplier_label === "string" ? custom.supplier_label : ""),
      purchase,
      sale,
      promo: num(custom.promo),
      received,
      sold,
      stock,
      threshold: num(first?.min_stock),
      maxStock: first?.max_stock == null ? undefined : num(first.max_stock),
      consignment: p.supply_mode === "consignment",
      variants: variants.length > 1 || typeof first?.attributes?.label === "string" ? variants.map((v) => String(v.attributes?.label ?? v.sku)) : [],
      unit: p.unit_code ?? "piece",
      vat,
      leadTime: custom.lead_time == null ? undefined : num(custom.lead_time),
      // Ventes de la semaine : viendront de la caisse (lot 3)
      week: [0, 0, 0, 0, 0, 0, 0],
      hue: id % 7,
      revenue: sum(sold) * sale,
      margin: Math.round(sum(sold) * (priceExclVat(sale, vat) - purchase)),
      rotationRate: rate,
      rotation,
      abc: "C",
    };
  });
  classifyAbc(list).forEach((c, i) => (list[i].abc = c));
  return list;
}

/** Listes proposées à la création (familles, sous-familles par famille, fournisseurs) */
export function choicesFromRows(rows: Pick<CatalogueRows, "categories" | "suppliers">, products: Product[] = []) {
  const roots = rows.categories.filter((c) => !c.parent_id);
  const subFamilies: Record<string, string[]> = {};
  for (const r of roots) subFamilies[r.name] = rows.categories.filter((c) => c.parent_id === r.id).map((c) => c.name).sort((a, b) => a.localeCompare(b, "fr"));
  const suppliers = [...new Set([...rows.suppliers.map((s) => s.name), ...products.map((p) => p.supplier).filter(Boolean)])];
  return {
    families: roots.map((r) => r.name).sort((a, b) => a.localeCompare(b, "fr")),
    subFamilies,
    suppliers: suppliers.sort((a, b) => a.localeCompare(b, "fr")),
  };
}

/** Saisie de la création → données de product_save (le fournisseur est retrouvé par son nom côté serveur) */
export type CreateInput = {
  name: string;
  reference: string;
  category: string;
  subCategory: string;
  genre: Genre;
  supplier: string;
  consignment: boolean;
  description: string;
  unit: string;
  purchase: number | null;
  sale: number;
  vat: number;
  promo: number;
  threshold: number;
  maxStock: number | null;
  variants: string[];
  opening: { site: number; qty: number } | null;
};
