/**
 * Produits et stocks — logique partagée par les 2 présentations (A · DreamsERP et D · Visuel et terrain)
 * et données FICTIVES de démonstration (maquette validée le 12/12/2026, 05_UI_UX/maquettes/produits.*.md).
 *
 * Règle : la présentation ne change que l'affichage. Filtres, calculs et indicateurs sont écrits ici une
 * seule fois. Au branchement (lot 2), les produits viendront de Supabase et les ventes du lot 3 ; les
 * seuils (rotation, ABC, TVA) passeront par le moteur de règles `packages/rules`.
 */

/* ------------------------------------------------------------------ */
/* Présentation choisie par l'entreprise                               */
/* ------------------------------------------------------------------ */

export const CATALOG_PRESENTATIONS = ["dreamserp", "terrain"] as const;
export type CatalogPresentation = (typeof CATALOG_PRESENTATIONS)[number];
/** Présentation par défaut de Smart Collab : A · DreamsERP */
export const DEFAULT_CATALOG_PRESENTATION: CatalogPresentation = "dreamserp";
export const CATALOG_PRESENTATION_KEY = "sc-catalog-presentation";

/** Liste fermée : toute autre valeur est ignorée et remplacée par la présentation par défaut. */
export function parseCatalogPresentation(value: unknown): CatalogPresentation {
  return typeof value === "string" && (CATALOG_PRESENTATIONS as readonly string[]).includes(value)
    ? (value as CatalogPresentation)
    : DEFAULT_CATALOG_PRESENTATION;
}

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
  consignment: boolean;
  variants: string[];
  /** Ventes des 7 derniers jours (tous sites) */
  week: number[];
  /** Teinte de la vignette (0 à 6, jetons de couleur) */
  hue: number;
  /** Calculés */
  revenue: number;
  margin: number;
  rotationRate: number;
  rotation: Rotation;
  abc: AbcClass;
};

export type Movement = { date: string; nature: MovementNature; ref: string; qty: number; site: number };
export const MOVEMENT_NATURES = ["purchase", "sale", "correction", "transfer"] as const;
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

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
export const totalStock = (p: Product) => sum(p.stock);
/** Stock d'un site (-1 = tous les sites) */
export const siteStock = (p: Product, site: number) => (site < 0 ? totalStock(p) : (p.stock[site] ?? 0));
export type StockStatus = "inStock" | "lowStock" | "outOfStock";
export function stockStatus(p: Product, site = -1): StockStatus {
  const s = siteStock(p, site);
  if (s <= 0) return "outOfStock";
  return s <= p.threshold ? "lowStock" : "inStock";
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
        barcode: `61${String(20000 + id * 7).padStart(5, "0")}${String(id).padStart(4, "0")}`.slice(0, 13),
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
        consignment,
        variants: ["Robes", "T-shirts", "Sandales"].includes(subFamily) ? ["S", "M", "L"] : [],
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
export function demoDeliveryNotes(products: Product[]): { ref: string; date: string; ids: number[] }[] {
  return [
    { ref: "BL-1144", date: "2026-11-28", ids: products.filter((_, i) => i % 3 === 0).map((p) => p.id) },
    { ref: "BL-1139", date: "2026-11-12", ids: products.filter((_, i) => i % 4 === 1).map((p) => p.id) },
    { ref: "BL-1127", date: "2026-10-30", ids: products.filter((_, i) => i % 5 === 2).map((p) => p.id) },
  ];
}

/* ------------------------------------------------------------------ */
/* Vues enregistrées et filtres (communs A et D)                        */
/* ------------------------------------------------------------------ */

export const SAVED_VIEWS = ["all", "A", "B", "C", "dormant", "consignment", "outOfStock", "negativeMargin"] as const;
export type SavedView = (typeof SAVED_VIEWS)[number];

const VIEW_TEST: Record<SavedView, (p: Product) => boolean> = {
  all: () => true,
  A: (p) => p.abc === "A",
  B: (p) => p.abc === "B",
  C: (p) => p.abc === "C",
  dormant: (p) => p.rotation === "slow",
  consignment: (p) => p.consignment,
  outOfStock: (p) => totalStock(p) <= 0,
  negativeMargin: (p) => priceExclVat(p.sale) < p.purchase,
};

/** Vues proposées selon les données de l'entreprise : une vue sans aucun produit n'est pas montrée (sauf « Tous »). */
export function availableViews(products: Product[]): { view: SavedView; count: number }[] {
  return SAVED_VIEWS.map((view) => ({ view, count: products.filter(VIEW_TEST[view]).length })).filter((v) => v.view === "all" || v.count > 0);
}

/** Filtre venu de la vue d'ensemble (bandeau « Retirer le filtre ») */
export type DrillFilter = {
  family?: string;
  supplier?: string;
  abc?: AbcClass;
  rotation?: Rotation;
  genre?: Genre;
  site?: number;
  status?: "outOfStock" | "lowStock" | "dormant";
  ids?: number[];
};

export type CatalogFilters = {
  view: SavedView;
  query: string;
  family: string;
  subFamily: string;
  rotation: Rotation | "";
  deliveryNote: string;
  drill: DrillFilter | null;
};
export const EMPTY_FILTERS: CatalogFilters = { view: "all", query: "", family: "", subFamily: "", rotation: "", deliveryNote: "", drill: null };

export function matchesDrill(p: Product, d: DrillFilter): boolean {
  if (d.family && p.family !== d.family) return false;
  if (d.supplier && p.supplier !== d.supplier) return false;
  if (d.abc && p.abc !== d.abc) return false;
  if (d.rotation && p.rotation !== d.rotation) return false;
  if (d.genre && p.genre !== d.genre) return false;
  if (d.site !== undefined && d.site >= 0 && (p.stock[d.site] ?? 0) <= 0) return false;
  if (d.status === "outOfStock" && totalStock(p) > 0) return false;
  if (d.status === "lowStock" && stockStatus(p) !== "lowStock") return false;
  if (d.status === "dormant" && p.rotation !== "slow") return false;
  if (d.ids && !d.ids.includes(p.id)) return false;
  return true;
}

export function filterProducts(products: Product[], f: CatalogFilters, notes: { ref: string; ids: number[] }[] = []): Product[] {
  const q = f.query.trim().toLowerCase();
  const note = f.deliveryNote ? notes.find((n) => n.ref === f.deliveryNote) : undefined;
  return products.filter(
    (p) =>
      VIEW_TEST[f.view](p) &&
      (!f.family || p.family === f.family) &&
      (!f.subFamily || p.subFamily === f.subFamily) &&
      (!f.rotation || p.rotation === f.rotation) &&
      (!q || `${p.code} ${p.name} ${p.barcode}`.toLowerCase().includes(q)) &&
      (!note || note.ids.includes(p.id)) &&
      (!f.drill || matchesDrill(p, f.drill)),
  );
}

export const SORTS = ["name", "code", "stockDesc", "priceDesc", "priceAsc", "revenueDesc"] as const;
export type ProductSort = (typeof SORTS)[number];
export function sortProducts(list: Product[], sort: ProductSort, site = -1): Product[] {
  const copy = [...list];
  const by: Record<ProductSort, (a: Product, b: Product) => number> = {
    name: (a, b) => a.name.localeCompare(b.name, "fr"),
    code: (a, b) => a.code.localeCompare(b.code),
    stockDesc: (a, b) => siteStock(b, site) - siteStock(a, site),
    priceDesc: (a, b) => b.sale - a.sale,
    priceAsc: (a, b) => a.sale - b.sale,
    revenueDesc: (a, b) => b.revenue - a.revenue,
  };
  return copy.sort(by[sort]);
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

export function stockHealth(products: Product[]) {
  const outOfStock = products.filter((p) => totalStock(p) <= 0).length;
  const low = products.filter((p) => stockStatus(p) === "lowStock").length;
  const dormant = products.filter((p) => p.rotation === "slow").length;
  return { score: Math.max(40, 100 - outOfStock * 4 - low - dormant), outOfStock, low, dormant, lateCounts: 2 };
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
export function stockDistribution(products: Product[], axis: DistributionAxis): { key: string; value: number }[] {
  const value = (p: Product) => Math.max(0, totalStock(p)) * p.purchase;
  if (axis === "site") return DEMO_SITES.map((key, i) => ({ key, value: sum(products.map((p) => Math.max(0, p.stock[i] ?? 0) * p.purchase)) }));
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
export type LabelLine = { uid: number; productId: number; code: string; name: string; price: number; customPrice?: boolean; qty: number; lot: string; expiry: string };

/** Prix imprimé : le prix saisi sur la ligne, sinon le prix promotionnel (si choisi et existant), sinon le prix boutique */
export function labelPrice(line: LabelLine, promo: number, kind: "shop" | "promo"): { price: number; struck: number } {
  if (line.customPrice) return { price: line.price, struck: 0 };
  if (kind === "promo" && promo > 0) return { price: promo, struck: line.price };
  return { price: line.price, struck: 0 };
}
export const LABEL_FORMATS = { a4: { perPage: 40, columns: 4 }, roll: { perPage: 1, columns: 1 } } as const;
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
