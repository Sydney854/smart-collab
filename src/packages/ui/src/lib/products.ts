/**
 * Produits et stocks — logique partagée par les écrans (présentation DreamsERP, fiche en page ou visuelle)
 * et données FICTIVES de démonstration (maquette validée le 12/12/2026, 05_UI_UX/maquettes/produits.*.md).
 *
 * Règle : la présentation ne change que l'affichage. Filtres, calculs et indicateurs sont écrits ici une
 * seule fois. Au branchement (lot 2), les produits viendront de Supabase et les ventes du lot 3 ; les
 * seuils (rotation, ABC, TVA) passeront par le moteur de règles `packages/rules`.
 */

/* ------------------------------------------------------------------ */
/* Réglages d'affichage choisis par l'administrateur (décision 8e tour) */
/* ------------------------------------------------------------------ */

/** Fiche produit : option 1 page DreamsERP (7 rubriques), option 2 fiche visuelle (par défaut) */
export const PRODUCT_SHEETS = ["page", "visual"] as const;
export type ProductSheetKind = (typeof PRODUCT_SHEETS)[number];
export const DEFAULT_PRODUCT_SHEET: ProductSheetKind = "visual";
export const PRODUCT_SHEET_KEY = "sc-product-sheet";

/** Création : option 1 assistant en 4 étapes, option 2 écran court, option 3 page complète (par défaut) */
export const PRODUCT_CREATIONS = ["wizard", "short", "page"] as const;
export type ProductCreationKind = (typeof PRODUCT_CREATIONS)[number];
export const DEFAULT_PRODUCT_CREATION: ProductCreationKind = "page";
export const PRODUCT_CREATION_KEY = "sc-product-create";

/** Liste fermée : toute autre valeur est ignorée et remplacée par la valeur par défaut. */
export function parseChoice<T extends string>(list: readonly T[], fallback: T, value: unknown): T {
  return typeof value === "string" && (list as readonly string[]).includes(value) ? (value as T) : fallback;
}
export const parseProductSheet = (v: unknown) => parseChoice(PRODUCT_SHEETS, DEFAULT_PRODUCT_SHEET, v);
export const parseProductCreation = (v: unknown) => parseChoice(PRODUCT_CREATIONS, DEFAULT_PRODUCT_CREATION, v);

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type Rotation = "fast" | "medium" | "slow";
export type AbcClass = "A" | "B" | "C";
export type Genre = "women" | "men" | "unisex" | "none";
export const ROTATIONS: Rotation[] = ["fast", "medium", "slow"];
export const ABC_CLASSES: AbcClass[] = ["A", "B", "C"];
export const GENRES: Genre[] = ["women", "men", "unisex", "none"];

export type Product = {
  id: number;
  code: string;
  barcode: string;
  name: string;
  family: string;
  subFamily: string;
  genre: Genre;
  supplier: string;
  /** Prix d'achat HT et prix de vente TTC, en francs entiers */
  purchase: number;
  sale: number;
  /** Prix promotionnel TTC (0 = pas de promotion) */
  promo: number;
  received: number[];
  sold: number[];
  stock: number[];
  threshold: number;
  /** Stock maximum (facultatif) : au-dessus, surstock */
  maxStock?: number;
  consignment: boolean;
  variants: string[];
  /** Unité de vente choisie à la création (pièce par défaut) */
  unit?: string;
  /** Taux de TVA du produit (DEFAULT_VAT si absent) */
  vat?: number;
  /** Délai de livraison du fournisseur, en jours */
  leadTime?: number;
  /** Documents rattachés (factures, photos, fiches techniques) */
  documents?: ProductDocument[];
  /** Ventes des 7 derniers jours (tous sites) */
  week: number[];
  /** Teinte de la vignette (0 à 6, jetons de couleur) */
  hue: number;
  /** Vraies données : identifiant du produit et de ses déclinaisons dans la base */
  dbId?: string;
  variantIds?: string[];
  /** Calculés */
  revenue: number;
  margin: number;
  rotationRate: number;
  rotation: Rotation;
  abc: AbcClass;
};

export type ProductDocument = { id: string; name: string; kind: "pdf" | "image"; size: number; date: string; url?: string };

/** Documents acceptés dans la fiche : PDF, JPG, PNG ; 10 Mo au plus par fichier */
export const DOCUMENT_TYPES = ["application/pdf", "image/jpeg", "image/png"] as const;
export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
export const DEFAULT_LEAD_TIME = 10;
/** Type imposé d'après l'extension : un fichier n'est accepté que si son extension ET son type (quand il est connu) concordent */
export function documentMime(name: string): (typeof DOCUMENT_TYPES)[number] | null {
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase();
  return ext === "pdf" ? "application/pdf" : ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "png" ? "image/png" : null;
}
export function checkDocument(f: { name: string; type: string; size: number }): "type" | "size" | null {
  const mime = documentMime(f.name);
  if (!mime || (f.type && f.type !== mime)) return "type";
  if (f.size > DOCUMENT_MAX_BYTES) return "size";
  return null;
}

export type Movement = { date: string; nature: MovementNature; ref: string; qty: number; site: number; id?: string };
export const MOVEMENT_NATURES = ["opening", "purchase", "sale", "correction", "transfer"] as const;
export type MovementNature = (typeof MOVEMENT_NATURES)[number];

/* ------------------------------------------------------------------ */
/* Règles (seront configurables : 07_MOTEUR_CONFIGURATION.md)           */
/* ------------------------------------------------------------------ */

export const VAT_RATES = [0, 9, 18] as const;
export const DEFAULT_VAT = 18;
export const ROTATION_FAST = 0.6;
export const ROTATION_MEDIUM = 0.3;
export const ABC_A = 0.8;
export const ABC_B = 0.95;

export function rotationOf(received: number, sold: number): { rate: number; rotation: Rotation } {
  const r = received ? sold / received : 0;
  return { rate: Math.round(r * 100), rotation: r >= ROTATION_FAST ? "fast" : r >= ROTATION_MEDIUM ? "medium" : "slow" };
}

/** Prix HT à partir du TTC */
export function priceExclVat(ttc: number, vat: number = DEFAULT_VAT): number {
  return ttc / (1 + vat / 100);
}

/** Marge HT unitaire, taux de marge (sur l'achat) et coefficient (vente TTC / achat) */
export function marginOf(purchase: number, saleTtc: number, vat: number = DEFAULT_VAT) {
  const ht = priceExclVat(saleTtc, vat);
  const unit = Math.round(ht - purchase);
  return {
    unit,
    rate: purchase > 0 ? Math.round(((ht - purchase) / purchase) * 100) : 0,
    coefficient: purchase > 0 ? Math.round((saleTtc / purchase) * 100) / 100 : 0,
  };
}

/** Prix de vente TTC recalculé quand on change le coefficient, la marge unitaire HT ou le taux de marge */
export function saleFromCoefficient(purchase: number, coefficient: number): number {
  return Math.round(purchase * coefficient);
}
export function saleFromMargin(purchase: number, unitMargin: number, vat: number = DEFAULT_VAT): number {
  return Math.round((purchase + unitMargin) * (1 + vat / 100));
}
export function saleFromRate(purchase: number, rate: number, vat: number = DEFAULT_VAT): number {
  return Math.round(purchase * (1 + rate / 100) * (1 + vat / 100));
}

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
export const totalStock = (p: Product) => sum(p.stock);
/** Stock d'un site (-1 = tous les sites) */
export const siteStock = (p: Product, site: number) => (site < 0 ? totalStock(p) : (p.stock[site] ?? 0));
export type StockStatus = "inStock" | "lowStock" | "outOfStock" | "overstock";
/** Même règle que la base (v_stock_alerts) : rupture ≤ 0, sous le seuil ≤ seuil, surstock au-dessus du maximum */
export function stockStatus(p: Product, site = -1): StockStatus {
  const s = siteStock(p, site);
  if (s <= 0) return "outOfStock";
  if (s <= p.threshold) return "lowStock";
  return p.maxStock != null && s > p.maxStock ? "overstock" : "inStock";
}

/** Classement ABC sur le chiffre d'affaires cumulé (80 % / 95 %) */
export function classifyAbc(products: Pick<Product, "revenue">[]): AbcClass[] {
  const total = sum(products.map((p) => p.revenue));
  const order = products.map((p, i) => [p.revenue, i] as const).sort((a, b) => b[0] - a[0]);
  const result: AbcClass[] = new Array(products.length).fill("C");
  let cumul = 0;
  for (const [revenue, i] of order) {
    cumul += revenue;
    result[i] = cumul <= total * ABC_A ? "A" : cumul <= total * ABC_B ? "B" : "C";
  }
  return result;
}

/* ------------------------------------------------------------------ */
/* Données fictives de démonstration                                   */
/* ------------------------------------------------------------------ */

export const DEMO_SITES = ["Site A", "Site B", "Site C", "Site D"];
export const DEMO_COMPANY = "BOUTIQUE DÉMO";

type DemoFamily = [family: string, items: [name: string, sub: string, genre: Genre][], suppliers: string[], range: [number, number], coef: number];
const DEMO_FAMILIES: DemoFamily[] = [
  ["Prêt-à-porter", [["Robe en lin", "Robes", "women"], ["Chemise manches longues", "Chemises", "men"], ["Pagne wax 6 yards", "Pagnes", "women"], ["Jupe plissée", "Jupes", "women"], ["Boubou brodé", "Boubous", "men"], ["T-shirt coton", "T-shirts", "unisex"]], ["Couture Lagune", "Wax du Plateau"], [7000, 15000], 2.6],
  ["Maroquinerie", [["Sac cabas en toile", "Sacs à main", "women"], ["Pochette en cuir", "Pochettes", "women"], ["Portefeuille cuir", "Portefeuilles", "men"], ["Sac à dos", "Sacs", "unisex"]], ["Atelier Kadi", "Cuirs du Nord"], [4000, 12000], 2.7],
  ["Bijoux", [["Bracelet perles bleues", "Bracelets", "women"], ["Collier doré", "Colliers", "women"], ["Boucles d'oreilles", "Boucles", "women"], ["Bague argent", "Bagues", "unisex"]], ["Perles d'Or"], [1200, 5000], 4.2],
  ["Chaussures", [["Sandales cuir", "Sandales", "unisex"], ["Mocassins", "Mocassins", "men"], ["Baskets toile", "Baskets", "unisex"]], ["Cuirs du Nord"], [6000, 14000], 2.4],
  ["Cosmétique", [["Huile de karité 250 ml", "Soins du corps", "none"], ["Beurre de cacao", "Soins du corps", "none"], ["Savon noir", "Hygiène", "none"], ["Parfum 50 ml", "Parfums", "women"]], ["Savanes Bio"], [1500, 9000], 2.5],
  ["Décoration", [["Bougie parfumée vanille", "Bougies", "none"], ["Panier tressé", "Paniers", "none"], ["Coussin wax", "Coussins", "none"]], ["Maison Akwaba"], [2000, 7000], 2.4],
  ["Papeterie", [["Carnet ligné A5", "Carnets", "none"], ["Stylos bille (lot de 3)", "Écriture", "none"]], ["Papiers d'Ici"], [600, 1500], 2.6],
];

/** Produits fictifs, toujours identiques (générateur pseudo-aléatoire à graine fixe). */
export function demoProducts(): Product[] {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const list: Product[] = [];
  let code = 401;
  for (const [family, items, suppliers, [a, b], coef] of DEMO_FAMILIES) {
    items.forEach(([name, subFamily, genre], j) => {
      const purchase = Math.round((a + rnd() * (b - a)) / 100) * 100;
      const sale = Math.round((purchase * coef * (0.85 + rnd() * 0.3)) / 100) * 100;
      const received = DEMO_SITES.map((_, i) => (i === 3 ? 0 : Math.round(5 + rnd() * 40)));
      const speed = rnd();
      const sold = received.map((r) => Math.round(r * (speed < 0.2 ? 0.1 + rnd() * 0.15 : speed < 0.55 ? 0.35 + rnd() * 0.2 : 0.62 + rnd() * 0.3)));
      if (name.startsWith("Huile")) received.forEach((r, i) => (sold[i] = r));
      const stock = received.map((r, i) => r - sold[i]);
      const promo = rnd() < 0.3 ? Math.round((sale * 0.85) / 100) * 100 : 0;
      const consignment = rnd() < 0.2;
      const id = code++;
      const week = Array.from({ length: 7 }, () => Math.round(rnd() * 8));
      const { rate, rotation } = rotationOf(sum(received), sum(sold));
      list.push({
        id,
        code: `PRD-0${id}`,
        // EAN-13 complet (décision A4 du 13/12/2026)
        barcode: ean13(`61${String(20000 + id * 7).padStart(6, "0")}${String(id).padStart(4, "0")}`),
        name,
        family,
        subFamily,
        genre,
        supplier: suppliers[j % suppliers.length],
        purchase,
        sale,
        promo,
        received,
        sold,
        stock,
        threshold: Math.max(3, sale < 5000 ? 10 : 4),
        // Stock maximum sur quelques produits, pour montrer l'alerte de surstock (19/12/2026)
        ...(id % 5 === 0 ? { maxStock: 40 } : {}),
        consignment,
        variants: ["Robes", "T-shirts", "Sandales"].includes(subFamily) ? ["Taille : S", "Taille : M", "Taille : L"] : [],
        week,
        hue: (id + j) % 7,
        revenue: sum(sold) * sale,
        margin: Math.round(sum(sold) * (priceExclVat(sale) - purchase)),
        rotationRate: rate,
        rotation,
        abc: "C",
      });
    });
  }
  classifyAbc(list).forEach((c, i) => (list[i].abc = c));
  return list;
}

/** Code-barres EAN-13 attribué à l'enregistrement (démonstration : préfixe interne 2, puis l'identifiant) */
const ean13 = (body: string) => body + String((10 - (body.split("").reduce((a, d, i) => a + Number(d) * (i % 2 ? 3 : 1), 0) % 10)) % 10);
export function demoBarcode(id: number): string {
  return ean13(`2000${String(id).padStart(8, "0")}`);
}
/** Code-barres d'une déclinaison (EAN-13 interne, préfixe 21) : un par ligne, attribué à l'enregistrement */
export function variantBarcode(id: number, index: number): string {
  return ean13(`21${String(id).padStart(6, "0")}${String(index + 1).padStart(4, "0")}`);
}

/** Mouvements fictifs d'un produit (onglet Historique) */
export function demoMovements(p: Product): Movement[] {
  return [
    { date: "2026-12-09", nature: "sale", ref: "TK-20931", qty: -2, site: 0 },
    { date: "2026-12-05", nature: "correction", ref: "COR-0081", qty: -1, site: 1 },
    { date: "2026-11-28", nature: "purchase", ref: `BL-1${String(p.id).slice(-3)}`, qty: 24, site: 0 },
    { date: "2026-11-20", nature: "transfer", ref: "TR-0412", qty: 6, site: 2 },
    { date: "2026-11-14", nature: "sale", ref: "TK-20412", qty: -3, site: 2 },
  ];
}

/** Bons de livraison fictifs (filtre « par bon de livraison ») */
export function demoDeliveryNotes(products: Product[]): DeliveryNote[] {
  return [
    { ref: "BL-1144", date: "2026-11-28", ids: products.filter((_, i) => i % 3 === 0).map((p) => p.id) },
    { ref: "BL-1139", date: "2026-11-12", ids: products.filter((_, i) => i % 4 === 1).map((p) => p.id) },
    { ref: "BL-1127", date: "2026-10-30", ids: products.filter((_, i) => i % 5 === 2).map((p) => p.id) },
  ];
}

/* ------------------------------------------------------------------ */
/* Recherche avancée (8e tour) : type de recherche + champ d'application */
/* ------------------------------------------------------------------ */

/**
 * Types de recherche (« nos filtres »), un seul à la fois. La liste est paramétrable selon les données :
 * un type sans aucun produit n'est pas proposé (sauf « Liste des produits »).
 */
export const SEARCH_TYPES = ["all", "negativeMargin", "dormant", "restock", "A", "B", "C", "singleSite", "consignment", "promo", "deliveryNote"] as const;
export type SearchType = (typeof SEARCH_TYPES)[number];

/** Champ d'application des critères ; ceux qui ont des valeurs les montrent en cases à cocher */
export const SEARCH_SCOPES = ["all", "family", "subFamily", "supplier", "abc", "rotation", "genre", "site", "deliveryNote", "outOfStock", "lowStock", "overstock"] as const;
export type SearchScope = (typeof SEARCH_SCOPES)[number];
export type AdvancedSearch = { type: SearchType; scope: SearchScope; values: string[] };
export const EMPTY_SEARCH: AdvancedSearch = { type: "all", scope: "all", values: [] };

export type DeliveryNote = { ref: string; date: string; ids: number[] };

function typeTest(type: SearchType, notes: DeliveryNote[]): (p: Product) => boolean {
  switch (type) {
    case "all":
      return () => true;
    case "negativeMargin":
      return (p) => priceExclVat(p.sale) < p.purchase;
    case "dormant":
      return (p) => p.rotation === "slow";
    case "restock":
      return (p) => totalStock(p) <= p.threshold;
    case "A":
    case "B":
    case "C":
      return (p) => p.abc === type;
    case "singleSite":
      return (p) => p.sold.filter((n) => n > 0).length === 1;
    case "consignment":
      return (p) => p.consignment;
    case "promo":
      return (p) => p.promo > 0;
    case "deliveryNote":
      return (p) => notes.some((n) => n.ids.includes(p.id));
  }
}

/** Types proposés selon les données de l'entreprise, avec leur nombre de produits */
export function availableSearchTypes(products: Product[], notes: DeliveryNote[] = []): { type: SearchType; count: number }[] {
  return SEARCH_TYPES.map((type) => ({ type, count: products.filter(typeTest(type, notes)).length })).filter((v) => v.type === "all" || v.count > 0);
}

/** Valeur d'un produit pour un champ d'application à cases à cocher (plusieurs valeurs possibles : sites, bons) */
function scopeValues(p: Product, scope: SearchScope, notes: DeliveryNote[]): string[] {
  switch (scope) {
    case "family":
      return [p.family];
    case "subFamily":
      return [p.subFamily];
    case "supplier":
      return [p.supplier];
    case "abc":
      return [p.abc];
    case "rotation":
      return [p.rotation];
    case "genre":
      return [p.genre];
    case "site":
      return p.stock.flatMap((n, i) => (n > 0 ? [String(i)] : []));
    case "deliveryNote":
      return notes.filter((n) => n.ids.includes(p.id)).map((n) => n.ref);
    default:
      return [];
  }
}
/** Champs d'application sans case à cocher (une condition fixe) */
export const scopeHasValues = (scope: SearchScope) => !["all", "outOfStock", "lowStock", "overstock"].includes(scope);

/** Valeurs à cocher d'un champ d'application, avec leur nombre de produits (selon le type choisi) */
export function scopeOptions(products: Product[], search: AdvancedSearch, notes: DeliveryNote[] = []): { value: string; count: number }[] {
  if (!scopeHasValues(search.scope)) return [];
  const list = products.filter(typeTest(search.type, notes));
  const order: Record<string, readonly string[]> = { abc: ABC_CLASSES, rotation: ROTATIONS, genre: GENRES };
  const values = search.scope === "deliveryNote" ? notes.map((n) => n.ref) : unique(products.flatMap((p) => scopeValues(p, search.scope, notes)));
  const sorted = order[search.scope] ? order[search.scope].filter((v) => values.includes(v)) : search.scope === "site" ? values.sort() : values;
  return sorted.map((value) => ({ value, count: list.filter((p) => scopeValues(p, search.scope, notes).includes(value)).length }));
}

export function matchesSearch(p: Product, s: AdvancedSearch, notes: DeliveryNote[] = []): boolean {
  if (!typeTest(s.type, notes)(p)) return false;
  if (s.scope === "outOfStock") return totalStock(p) <= 0;
  if (s.scope === "lowStock") return stockStatus(p) === "lowStock";
  if (s.scope === "overstock") return stockStatus(p) === "overstock";
  if (!scopeHasValues(s.scope) || !s.values.length) return true;
  const own = scopeValues(p, s.scope, notes);
  return s.values.some((v) => own.includes(v));
}

/** La recherche n'est pas celle par défaut (pastille « recherche active ») */
export const isSearchActive = (s: AdvancedSearch) => s.type !== "all" || s.scope !== "all";

/** Filtre venu de la vue d'ensemble, ramené à une recherche avancée */
export type DrillFilter = {
  family?: string;
  supplier?: string;
  abc?: AbcClass;
  rotation?: Rotation;
  genre?: Genre;
  site?: number;
  status?: "outOfStock" | "lowStock" | "overstock" | "dormant";
};
export function drillToSearch(d: DrillFilter): AdvancedSearch {
  const type: SearchType = d.abc ?? (d.status === "dormant" ? "dormant" : "all");
  if (d.status === "outOfStock" || d.status === "lowStock" || d.status === "overstock") return { type, scope: d.status, values: [] };
  if (d.rotation) return { type, scope: "rotation", values: [d.rotation] };
  if (d.family) return { type, scope: "family", values: [d.family] };
  if (d.supplier) return { type, scope: "supplier", values: [d.supplier] };
  if (d.genre) return { type, scope: "genre", values: [d.genre] };
  // Un site n'est plus une recherche (C2 du 13/12/2026) : l'écran règle son filtre Site
  return { type, scope: "all", values: [] };
}

export type CatalogFilters = { query: string; search: AdvancedSearch };
export const EMPTY_FILTERS: CatalogFilters = { query: "", search: EMPTY_SEARCH };

export function filterProducts(products: Product[], f: CatalogFilters, notes: DeliveryNote[] = []): Product[] {
  const q = f.query.trim().toLowerCase();
  return products.filter((p) => (!q || `${p.code} ${p.name} ${p.barcode}`.toLowerCase().includes(q)) && matchesSearch(p, f.search, notes));
}

/** Tri du bouton « Trier » (nouveautés d'abord par défaut) */
export const SORTS = ["newest", "oldest"] as const;
export type ProductSort = (typeof SORTS)[number];
/** Tri par en-tête de colonne : un clic = croissant, deux = décroissant, trois = sans tri */
export const SORT_COLUMNS = ["code", "name", "family", "qty", "status", "sale"] as const;
export type SortColumn = (typeof SORT_COLUMNS)[number];
export type ColumnSort = { column: SortColumn; dir: "asc" | "desc" } | null;
export function nextColumnSort(current: ColumnSort, column: SortColumn): ColumnSort {
  if (!current || current.column !== column) return { column, dir: "asc" };
  return current.dir === "asc" ? { column, dir: "desc" } : null;
}
const STATUS_ORDER = { outOfStock: 0, lowStock: 1, overstock: 2, inStock: 3 } as Record<string, number>;
export function sortProducts(list: Product[], sort: ProductSort, site = -1, column: ColumnSort = null): Product[] {
  const copy = [...list];
  if (column) {
    const by: Record<SortColumn, (a: Product, b: Product) => number> = {
      code: (a, b) => a.code.localeCompare(b.code),
      name: (a, b) => a.name.localeCompare(b.name, "fr"),
      family: (a, b) => a.family.localeCompare(b.family, "fr"),
      qty: (a, b) => siteStock(a, site) - siteStock(b, site),
      status: (a, b) => (STATUS_ORDER[stockStatus(a, site)] ?? 9) - (STATUS_ORDER[stockStatus(b, site)] ?? 9),
      sale: (a, b) => a.sale - b.sale,
    };
    const sign = column.dir === "asc" ? 1 : -1;
    return copy.sort((a, b) => sign * by[column.column](a, b) || a.id - b.id);
  }
  // L'identifiant suit l'ordre de création : plus grand = plus récent
  return copy.sort((a, b) => (sort === "newest" ? b.id - a.id : a.id - b.id));
}

export const unique = <T,>(list: T[]) => [...new Set(list)];

/* ------------------------------------------------------------------ */
/* Vue d'ensemble : indicateurs et analyses                             */
/* ------------------------------------------------------------------ */

export function overviewKpis(products: Product[]) {
  const revenue = sum(products.map((p) => p.revenue));
  const margin = sum(products.map((p) => p.margin));
  return {
    revenue,
    margin,
    marginRate: revenue ? Math.round((margin / priceExclVat(revenue)) * 100) : 0,
    soldProducts: products.filter((p) => sum(p.sold) > 0).length,
    total: products.length,
    classifiedRate: products.length ? Math.round((products.filter((p) => p.family).length / products.length) * 100) : 0,
    classA: products.filter((p) => p.abc === "A").length,
    units: sum(products.map((p) => sum(p.sold))),
  };
}

/** lateCounts : inventaires en retard (exemple fixe de la démonstration ; 0 sur les vraies données en attendant le lot 4) */
export function stockHealth(products: Product[], lateCounts = 2) {
  const outOfStock = products.filter((p) => totalStock(p) <= 0).length;
  const low = products.filter((p) => stockStatus(p) === "lowStock").length;
  const overstock = products.filter((p) => stockStatus(p) === "overstock").length;
  const dormant = products.filter((p) => p.rotation === "slow").length;
  return { score: Math.max(40, 100 - outOfStock * 4 - low - dormant), outOfStock, low, overstock, dormant, lateCounts };
}

/** Plus vendus : semaine (7 derniers jours) ou mois (ventes cumulées) */
export function bestSellers(products: Product[], period: "week" | "month", n = 4): { product: Product; units: number }[] {
  return products
    .map((product) => ({ product, units: period === "week" ? sum(product.week) : Math.round(sum(product.sold) / 3) }))
    .sort((a, b) => b.units - a.units)
    .slice(0, n);
}

export type DistributionAxis = "genre" | "family" | "site";
/** Valeur du stock au prix d'achat, par genre, catégorie ou site */
export function stockDistribution(products: Product[], axis: DistributionAxis, sites: string[] = DEMO_SITES): { key: string; value: number }[] {
  const value = (p: Product) => Math.max(0, totalStock(p)) * p.purchase;
  if (axis === "site") return sites.map((key, i) => ({ key, value: sum(products.map((p) => Math.max(0, p.stock[i] ?? 0) * p.purchase)) }));
  const keys: string[] = axis === "genre" ? GENRES : unique(products.map((p) => p.family));
  const rows = keys.map((key) => ({ key, value: sum(products.filter((p) => (axis === "genre" ? p.genre : p.family) === key).map(value)) }));
  return axis === "family" ? rows.sort((a, b) => b.value - a.value) : rows;
}

/** Genre présent dans les données ? (sinon la répartition s'ouvre sur la catégorie) */
export const hasGenres = (products: Product[]) => products.some((p) => p.genre !== "none");

export function rotationSplit(products: Product[]) {
  return ROTATIONS.map((rotation) => ({ rotation, count: products.filter((p) => p.rotation === rotation).length }));
}

export function profitability(products: Product[], key: "family" | "supplier") {
  return unique(products.map((p) => p[key]))
    .map((name) => {
      const list = products.filter((p) => p[key] === name);
      const revenue = sum(list.map((p) => p.revenue));
      const margin = sum(list.map((p) => p.margin));
      return { name, revenue, margin, rate: revenue ? Math.round((margin / priceExclVat(revenue)) * 100) : 0, count: list.length };
    })
    .sort((a, b) => b.revenue - a.revenue);
}

/** Croisement classe ABC × rotation : nombre de produits par case */
export function abcRotationMatrix(products: Product[]): Record<AbcClass, Record<Rotation, Product[]>> {
  const m = {} as Record<AbcClass, Record<Rotation, Product[]>>;
  for (const a of ABC_CLASSES) {
    m[a] = { fast: [], medium: [], slow: [] };
    for (const r of ROTATIONS) m[a][r] = products.filter((p) => p.abc === a && p.rotation === r);
  }
  return m;
}

/* ------------------------------------------------------------------ */
/* Étiquettes                                                          */
/* ------------------------------------------------------------------ */

/** `customPrice` : prix saisi sur la ligne, qui passe avant le prix du catalogue (boutique ou promotion) */
export type LabelLine = { uid: number; productId: number; code: string; name: string; price: number; customPrice?: boolean; qty: number; lot: string; expiry: string; /** Déclinaison imprimée (son code-barres propre) */ variant?: number };

/** Prix imprimé : le prix saisi sur la ligne, sinon le prix promotionnel (si choisi et existant), sinon le prix boutique */
export function labelPrice(line: LabelLine, promo: number, kind: "shop" | "promo"): { price: number; struck: number } {
  if (line.customPrice) return { price: line.price, struck: 0 };
  if (kind === "promo" && promo > 0) return { price: promo, struck: line.price };
  return { price: line.price, struck: 0 };
}
export const LABEL_FORMATS = { a4: { perPage: 40, columns: 5 }, roll: { perPage: 1, columns: 1 } } as const;
export type LabelFormat = keyof typeof LABEL_FORMATS;

/** Planches : cases déjà utilisées (marquage) en blanc, puis les étiquettes, découpées en pages */
export function labelPages<T>(items: T[], format: LabelFormat, startCell = 0): (T | null)[][] {
  const { perPage } = LABEL_FORMATS[format];
  const offset = format === "a4" ? Math.max(0, Math.min(perPage - 1, startCell)) : 0;
  const cells: (T | null)[] = [...new Array<null>(offset).fill(null), ...items];
  const pages: (T | null)[][] = [];
  for (let i = 0; i < cells.length; i += perPage) pages.push(cells.slice(i, i + perPage));
  return pages.length ? pages : [[]];
}

/** Une étiquette par unité demandée */
export const expandLabels = (lines: LabelLine[]) => lines.flatMap((l) => Array.from({ length: Math.max(0, l.qty) }, () => l));

/** Nouvelle sélection après un clic (Ctrl/Cmd + clic = ajout ou retrait) */
export function toggleSelection(selected: number[], uid: number, additive: boolean): number[] {
  if (!additive) return selected.length === 1 && selected[0] === uid ? [] : [uid];
  return selected.includes(uid) ? selected.filter((x) => x !== uid) : [...selected, uid];
}

/** Produits ramenés à un seul site (-1 = tous) : stock, ventes, rotation et ABC recalculés */
export function scopeToSite(products: Product[], site: number): Product[] {
  if (site < 0) return products;
  const keep = (list: number[]) => list.map((x, i) => (i === site ? x : 0));
  const scoped = products.map((p) => {
    const received = keep(p.received);
    const sold = keep(p.sold);
    const { rate, rotation } = rotationOf(sum(received), sum(sold));
    return { ...p, received, sold, stock: keep(p.stock), revenue: sum(sold) * p.sale, margin: Math.round(sum(sold) * (priceExclVat(p.sale) - p.purchase)), rotationRate: rate, rotation };
  });
  classifyAbc(scoped).forEach((c, i) => (scoped[i].abc = c));
  return scoped;
}
