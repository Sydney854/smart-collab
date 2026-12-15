/**
 * Module Fournisseurs : données fictives et calculs de l'écran (maquette validée le 14/12/2026,
 * 05_UI_UX/maquettes/suppliers.overview.md). Rien n'est lu ni écrit dans la base ici : l'écran sera
 * branché aux vraies données (table partners + supplier_types) à l'étape « Brancher les écrans ».
 * Les chiffres de ventes, d'achats et de règlements sont des valeurs d'exemple jusqu'aux lots 3 et 4.
 */

import { z } from "zod";

/** Fonctionnement d'un type de fournisseur (table supplier_types.mode) */
export type SupplierMode = "purchase" | "consignment";
export const SUPPLIER_MODES: SupplierMode[] = ["purchase", "consignment"];
export type ModeFilter = "all" | SupplierMode;

/** Mode de reversement au déposant (partners.consignment_settlement) */
export type Settlement = "cession_price" | "sale_percent";

export type Supplier = {
  id: number;
  code: string;
  name: string;
  mode: SupplierMode;
  city: string;
  phone: string;
  email: string;
  family: string;
  active: boolean;
  archiveReason?: string;
  /** Conditions (fiche, onglet Conditions) */
  leadTimeDays: number | null;
  minOrder: number | null;
  paymentTermsDays: number | null;
  settlement: Settlement | null;
  settlementDay: number | null;
  paymentDueDay: number | null;
  contactName: string;
  address: string;
  taxId: string;
  /** Stock rattaché (références, unités, valeurs au coût et au prix de vente) */
  refs: number;
  units: number;
  stockCost: number;
  stockSale: number;
  outOfStock: number;
  /** Valeurs d'exemple pour une période de 14 jours (ventes, marge, bons de livraison) */
  revenue14: number;
  margin14: number;
  deliveryNotes: number;
  /** Part vendue des lots reçus, pour l'écoulement (0 à 1) */
  sellSpeed: number;
};

/* ------------------------------------------------------------------ */
/* Règles (seront configurables : 07_MOTEUR_CONFIGURATION.md)           */
/* ------------------------------------------------------------------ */

/** Seuil « Marge faible » : taux de marge sur coût (réglable par l'entreprise plus tard, décision du 14/12/2026) */
export const LOW_MARGIN_RATE = 90;
/** « Fournisseurs en rupture » : plus de 3 références épuisées */
export const OUT_OF_STOCK_LIMIT = 3;
/** Écoulement faible (ambre dans le répertoire) */
export const LOW_SELL_THROUGH = 30;
/** Échéance par défaut du reversement au déposant : le 10 du mois suivant */
export const DEFAULT_DUE_DAY = 10;
/** Période de référence des valeurs d'exemple (jours) */
const BASE_DAYS = 14;

const round = (v: number, step = 1000) => Math.round(v / step) * step;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Marge prévue sur le prix de vente (en %) */
export const plannedMargin = (s: Pick<Supplier, "stockCost" | "stockSale">) => (s.stockSale ? Math.round(((s.stockSale - s.stockCost) / s.stockSale) * 100) : 0);
/** Taux de marge sur coût : (prix de vente − coût) ÷ coût, en % */
export const marginOnCost = (s: Pick<Supplier, "stockCost" | "stockSale">) => (s.stockCost ? Math.round(((s.stockSale - s.stockCost) / s.stockCost) * 100) : 0);
/** Écoulement : vendus ÷ (vendus + en stock), en % */
export function sellThrough(s: Pick<Supplier, "units" | "sellSpeed">): number {
  const sold = s.units * 0.6 * s.sellSpeed;
  return s.units ? Math.round((100 * sold) / (sold + s.units)) : 0;
}
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

/** Nombre de jours d'une période (bornes comprises) */
export function periodDays(from: string, to: string): number {
  return Math.max(1, Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 864e5) + 1);
}
/** CA et marge d'exemple ramenés à la période */
export function periodFigures(s: Supplier, days: number) {
  const k = days / BASE_DAYS;
  const revenue = Math.round(s.revenue14 * k);
  const margin = Math.round(s.margin14 * k);
  const cost = revenue - margin;
  return { revenue, margin, cost, rate: cost > 0 ? Math.round((margin / cost) * 100) : 0 };
}

/* ------------------------------------------------------------------ */
/* Filtres de la Vue d'ensemble (ligne « À traiter »)                  */
/* ------------------------------------------------------------------ */

export const FOCUSES = ["consignors", "outOfStock", "lowMargin", "noProduct"] as const;
export type Focus = (typeof FOCUSES)[number];
export function matchesFocus(s: Supplier, f: Focus): boolean {
  switch (f) {
    case "consignors":
      return s.mode === "consignment";
    case "outOfStock":
      return s.outOfStock > OUT_OF_STOCK_LIMIT;
    case "lowMargin":
      return s.refs > 0 && marginOnCost(s) < LOW_MARGIN_RATE;
    case "noProduct":
      return s.refs === 0;
  }
}

export const byMode = (list: Supplier[], mode: ModeFilter) => list.filter((s) => mode === "all" || s.mode === mode);
export const matchesQuery = (s: Supplier, q: string) => !q.trim() || `${s.name} ${s.code}`.toLowerCase().includes(q.trim().toLowerCase());

/** Critères de tri du tableau de performance (et du classement en barres) */
export const METRICS = ["stockSale", "stockCost", "refs", "units", "plannedMargin", "rateOnCost", "outOfStock"] as const;
export type Metric = (typeof METRICS)[number];
export type PerfSort = { key: Metric | "name"; dir: 1 | -1 };
export function metricOf(s: Supplier, m: Metric): number {
  return m === "plannedMargin" ? plannedMargin(s) : m === "rateOnCost" ? marginOnCost(s) : s[m];
}
export function sortSuppliers(list: Supplier[], sort: PerfSort): Supplier[] {
  return [...list].sort((a, b) => (sort.key === "name" ? a.name.localeCompare(b.name, "fr") * sort.dir : (metricOf(a, sort.key) - metricOf(b, sort.key)) * sort.dir));
}
/** Clic sur un titre de colonne : même colonne = sens inversé ; nouvelle colonne = décroissant (nom : croissant) */
export function nextSort(cur: PerfSort, key: PerfSort["key"]): PerfSort {
  if (cur.key === key) return { key, dir: cur.dir === 1 ? -1 : 1 };
  return { key, dir: key === "name" ? 1 : -1 };
}
/** Meilleure valeur d'une ligne du comparateur (les ruptures : la plus basse) */
export function bestOf(list: Supplier[], m: Metric): number {
  const v = list.map((s) => metricOf(s, m));
  return m === "outOfStock" ? Math.min(...v) : Math.max(...v);
}

/** Code suivant (F001, F002…), comme app.next_supplier_code côté base */
export function nextSupplierCode(list: Pick<Supplier, "code">[]): string {
  const n = Math.max(0, ...list.map((s) => Number(/^F(\d+)$/.exec(s.code)?.[1] ?? 0)));
  return `F${String(n + 1).padStart(3, "0")}`;
}

/* ------------------------------------------------------------------ */
/* Données fictives (toujours identiques)                               */
/* ------------------------------------------------------------------ */

const NAMES = ["Atelier Nova", "Maison Akwaba", "Comptoir Sahel", "Collectif Lagune", "Coopérative Baobab", "Création Kora", "Studio Ébène", "Atelier Savane", "Maison Tanoé", "Fibres d'Assinie", "Perles du Bandama", "Atelier Nzi"];
const CONSIGNORS = [1, 3, 5, 7, 10];
const REFS = [142, 96, 74, 61, 55, 48, 40, 33, 27, 21, 14, 0];
const COEF = [2.1, 1.8, 2.3, 1.85, 2.2, 2.0, 1.75, 2.4, 1.85, 2.5, 1.7, 2];
const OUT = [6, 3, 9, 2, 4, 1, 5, 0, 2, 1, 0, 0];
const FAMILIES = ["Vêtements", "Bijoux", "Sacs et maroquinerie", "Vêtements", "Décoration", "Bijoux", "Chaussures", "Cosmétique", "Textile maison", "Sacs et maroquinerie", "Bijoux", ""];
const CITIES = ["Abidjan", "Bouaflé", "Dakar", "Abidjan", "Korhogo", "Accra", "Lomé", "Abidjan", "Grand-Bassam", "Assinie", "Tiassalé", "Dimbokro"];
const BL = [4, 1, 7, 2, 3, 1, 4, 2, 1, 3, 1, 0];
const SPEED = [0.9, 0.55, 0.7, 0.35, 0.8, 0.45, 0.6, 0.75, 0.3, 0.65, 0.5, 0];
const TERMS = [30, 0, 45];

export function demoSuppliers(): Supplier[] {
  return NAMES.map((name, i) => {
    const consignment = CONSIGNORS.includes(i);
    const refs = REFS[i];
    const units = Math.round(refs * (4.2 - i * 0.15));
    const stockCost = round(units * (9800 - i * 310));
    const stockSale = round(stockCost * COEF[i]);
    const revenue14 = round(stockSale * 0.26);
    const margin14 = round((revenue14 * plannedMargin({ stockCost, stockSale })) / 100);
    const tel = String(412830 + i * 37511);
    return {
      id: i + 1,
      code: `F${String(i + 1).padStart(3, "0")}`,
      name,
      mode: consignment ? "consignment" : "purchase",
      city: CITIES[i],
      phone: `+225 07 ${tel.slice(0, 3)} ${tel.slice(3)}`,
      email: `contact${i + 1}@fournisseur-demo.test`,
      family: FAMILIES[i],
      active: true,
      leadTimeDays: consignment ? null : 7,
      minOrder: consignment ? null : i % 2 ? 100000 : null,
      paymentTermsDays: consignment ? null : TERMS[i % 3],
      settlement: consignment ? "cession_price" : null,
      settlementDay: null,
      paymentDueDay: consignment ? DEFAULT_DUE_DAY : null,
      contactName: "",
      address: "",
      taxId: "",
      refs,
      units,
      stockCost,
      stockSale,
      outOfStock: OUT[i],
      revenue14,
      margin14,
      deliveryNotes: refs ? BL[i] : 0,
      sellSpeed: SPEED[i],
    };
  });
}

/** Fournisseur vide pour « Nouveau fournisseur » (le code est attribué à l'enregistrement) */
export function blankSupplier(id: number, code: string, mode: SupplierMode): Supplier {
  return {
    id,
    code,
    name: "",
    mode,
    city: "",
    phone: "",
    email: "",
    family: "",
    active: true,
    leadTimeDays: null,
    minOrder: null,
    paymentTermsDays: null,
    settlement: mode === "consignment" ? "cession_price" : null,
    settlementDay: null,
    paymentDueDay: mode === "consignment" ? DEFAULT_DUE_DAY : null,
    contactName: "",
    address: "",
    taxId: "",
    refs: 0,
    units: 0,
    stockCost: 0,
    stockSale: 0,
    outOfStock: 0,
    revenue14: 0,
    margin14: 0,
    deliveryNotes: 0,
    sellSpeed: 0,
  };
}

/** Changement de type, comme le déclencheur de la base : retour en achat ferme = conditions du dépôt-vente effacées */
export function withMode(s: Supplier, mode: SupplierMode): Supplier {
  if (mode === "consignment") return { ...s, mode, settlement: s.settlement ?? "cession_price", paymentDueDay: s.paymentDueDay ?? DEFAULT_DUE_DAY };
  return { ...s, mode, settlement: null, settlementDay: null };
}

/* ------------------------------------------------------------------ */
/* Performance du fournisseur (valeurs d'exemple)                      */
/* ------------------------------------------------------------------ */

function seeded(seed: number) {
  let t = seed * 9301 + 49297;
  return () => {
    t = (t * 9301 + 49297) % 233280;
    return t / 233280;
  };
}

export type PaymentStatus = "paid" | "partial" | "due" | "late";
export type PaymentLine = { product: string; code: string; qty: number; unitPrice: number; amount: number };
export type Payment = { month: string; piece: string; method: "transfer" | "mobile" | "cash" | "cheque" | null; status: PaymentStatus; dueDate: string; total: number; paid: number; lines: PaymentLine[] };

const DEMO_PRODUCTS: [string, string][] = [
  ["Robe Kente", "P00012"],
  ["Sac Raphia", "P00049"],
  ["Collier Cauris", "P00086"],
  ["Chemise Wax", "P00123"],
  ["Pagne tissé", "P00160"],
  ["Bracelet perles", "P00197"],
  ["Pochette bogolan", "P00234"],
  ["Foulard indigo", "P00271"],
];
const METHODS = ["transfer", "mobile", "cash", "cheque"] as const;
const iso = (y: number, m: number, d: number) => {
  const t = new Date(Date.UTC(y, m, d));
  return t.toISOString().slice(0, 10);
};

/**
 * Règlements (ou reversements) des 12 derniers mois, du plus récent au plus ancien.
 * Total = somme des lignes ; échéance : le 10 du mois suivant (dépôt-vente) ou fin de mois + délai.
 */
export function demoPayments(s: Supplier, to: string): Payment[] {
  const r = seeded(s.id + 100);
  const [y, m] = to.split("-").map(Number);
  const out: Payment[] = [];
  for (let k = 0; k < 12; k++) {
    const month = new Date(Date.UTC(y, m - 1 - k, 1));
    const my = month.getUTCFullYear();
    const mm = month.getUTCMonth();
    let picked = DEMO_PRODUCTS.filter(() => r() < 0.6).slice(0, 6);
    if (!picked.length) picked = [DEMO_PRODUCTS[0]];
    const lines = picked.map(([product, code]) => {
      const qty = 1 + Math.floor(r() * 9);
      const unitPrice = round(3500 + r() * 14000, 500);
      return { product, code, qty, unitPrice, amount: qty * unitPrice };
    });
    const total = sum(lines.map((l) => l.amount));
    const consignment = s.mode === "consignment";
    const dueDate = consignment ? iso(my, mm + 1, s.paymentDueDay ?? DEFAULT_DUE_DAY) : iso(my, mm + 1, s.paymentTermsDays ? Math.min(28, s.paymentTermsDays) : 1);
    const status: PaymentStatus = k === 0 ? "due" : k === 1 ? (s.id % 3 === 2 ? "late" : "partial") : k === 4 && s.id % 4 === 1 ? "partial" : "paid";
    const paid = status === "paid" ? total : status === "due" || status === "late" ? 0 : round(total * 0.5, 500);
    out.push({
      month: `${my}-${String(mm + 1).padStart(2, "0")}`,
      piece: `${consignment ? "RV" : "RG"}-${my}${String(mm + 1).padStart(2, "0")}-${String(s.id).padStart(2, "0")}`,
      method: status === "due" || status === "late" ? null : METHODS[(k + s.id) % 4],
      status,
      dueDate,
      total,
      paid,
      lines,
    });
  }
  return out;
}

export type Insight = {
  revenue: number;
  margin: number;
  cost: number;
  rateOnCost: number;
  rateOnRevenue: number;
  received: number;
  deliveryNotes: number;
  unitsSold: number;
  references: number;
  transferred: number;
  byClass: { A: number; B: number; C: number };
  sellThrough: number;
  dormant: number;
  neverSold: number;
  basket: number;
  /** 12 mois de l'année : CA vendu et valeur reçue */
  months: { revenue: number; received: number }[];
};
export type BestProduct = { name: string; code: string; revenue: number; sold: number; stock: number; rotation: number; abc: "A" | "B" | "C" };

export function demoBestProducts(s: Supplier, revenue: number): BestProduct[] {
  const r = seeded(s.id + 2);
  const list = DEMO_PRODUCTS.map(([name], i) => {
    const rev = round((revenue * 0.32) / (i + 1), 500);
    return { name, code: `P${String(12 + i * 37).padStart(5, "0")}`, revenue: rev, sold: Math.max(1, Math.round(rev / (9000 + r() * 9000))), stock: Math.round(r() * 14), rotation: Math.round((2.8 / (i * 0.45 + 1) + r() * 0.4) * 10) / 10, abc: "C" as const };
  });
  const total = sum(list.map((p) => p.revenue)) || 1;
  let acc = 0;
  return list.map((p) => {
    acc += p.revenue;
    return { ...p, abc: acc / total <= 0.8 ? "A" : acc / total <= 0.95 ? "B" : "C" };
  });
}

export function demoInsight(s: Supplier, from: string, to: string): Insight {
  const days = periodDays(from, to);
  const { revenue, margin, cost, rate } = periodFigures(s, days);
  const r = seeded(s.id + 3);
  const best = demoBestProducts(s, revenue);
  const unitsSold = sum(best.map((p) => p.sold)) * 3;
  const cls = (c: "A" | "B" | "C") => sum(best.filter((p) => p.abc === c).map((p) => p.sold)) * 3;
  const season = [0.7, 0.65, 0.8, 0.85, 0.9, 0.8, 0.75, 0.85, 0.95, 1.05, 1.25, 1.6];
  const base = s.revenue14 * 2.1;
  const months = season.map((f) => {
    const v = round(base * f * (0.85 + r() * 0.3));
    return { revenue: v, received: round(v * (0.5 + r() * 0.3)) };
  });
  return {
    revenue,
    margin,
    cost,
    rateOnCost: rate,
    rateOnRevenue: revenue ? Math.round((margin / revenue) * 100) : 0,
    received: round(cost * 1.1),
    deliveryNotes: Math.max(1, Math.round(days / BASE_DAYS)),
    unitsSold,
    references: s.refs,
    transferred: Math.round(unitsSold * 1.35),
    byClass: { A: cls("A"), B: cls("B"), C: cls("C") },
    sellThrough: sellThrough(s),
    dormant: Math.round(s.refs * 0.18),
    neverSold: Math.round(s.refs * 0.03),
    basket: 10995,
    months,
  };
}

/** Règlements cumulés sur la période (graphique en aire) : points, montant dû, réglé, reste */
export function demoSettlement(s: Supplier, from: string, to: string) {
  const days = periodDays(from, to);
  const { cost } = periodFigures(s, days);
  const r = seeded(s.id + 7);
  const n = days <= 10 ? Math.max(2, days) : Math.min(10, Math.max(5, Math.ceil(days / 7)));
  const due = round(cost * 1.15);
  const goal = due * (0.68 + r() * 0.2);
  let cum = 0;
  const start = Date.parse(`${from}T12:00:00Z`);
  const points = Array.from({ length: n }, (_, i) => {
    cum += (goal / n) * (0.6 + r() * 0.8);
    const date = new Date(start + Math.round(((days - 1) * i) / (n - 1)) * 864e5).toISOString().slice(0, 10);
    return { date, value: Math.min(round(cum), round(goal)) };
  });
  const paid = points.at(-1)?.value ?? 0;
  return { points, due, paid, rest: Math.max(0, due - paid), averageDelay: 18 + Math.round(r() * 20) };
}

/** Stock transféré par site, au prix de vente */
export function demoSiteStock(s: Supplier, sites: string[]): number[] {
  const r = seeded(s.id + 11);
  const share = [0.34, 0.2, 0.14, 0.13, 0.1, 0.09];
  return sites.map((_, i) => round(s.stockSale * (share[i] ?? 0.08) * (0.8 + r() * 0.4)));
}

/** Historique de la fiche (démonstration) : entrées fixes, puis celles ajoutées pendant la session */
export type HistoryEntry = { date: string; who: string; what: "phone" | "created" | "archived" | "restored" | "updated"; reason?: string };
export const DEMO_HISTORY: HistoryEntry[] = [
  { date: "2026-12-13T10:42", who: "Awa Koné", what: "phone" },
  { date: "2026-12-01T08:00", who: "system", what: "created" },
];

/* ------------------------------------------------------------------ */
/* Saisie de la fiche (mêmes bornes que la base : supplier_save)       */
/* ------------------------------------------------------------------ */

export type SupplierDraft = Pick<
  Supplier,
  "name" | "mode" | "taxId" | "phone" | "email" | "city" | "contactName" | "address" | "leadTimeDays" | "minOrder" | "paymentTermsDays" | "settlement" | "settlementDay" | "paymentDueDay"
>;
export const draftOf = (s: Supplier): SupplierDraft => ({
  name: s.name,
  mode: s.mode,
  taxId: s.taxId,
  phone: s.phone,
  email: s.email,
  city: s.city,
  contactName: s.contactName,
  address: s.address,
  leadTimeDays: s.leadTimeDays,
  minOrder: s.minOrder,
  paymentTermsDays: s.paymentTermsDays,
  settlement: s.settlement,
  settlementDay: s.settlementDay,
  paymentDueDay: s.paymentDueDay,
});
export const draftChanged = (s: Supplier, d: SupplierDraft) => (Object.keys(d) as (keyof SupplierDraft)[]).some((k) => d[k] !== draftOf(s)[k]);

const optInt = (min: number, max: number) => z.number().int().min(min).max(max).nullable();
const optText = (max: number) => z.string().trim().max(max);
export const supplierDraftSchema = z.object({
  name: z.string().trim().min(2).max(120),
  mode: z.enum(["purchase", "consignment"]),
  taxId: optText(40),
  phone: optText(40),
  email: z.union([z.literal(""), z.email().max(120)]),
  city: optText(80),
  contactName: z.union([z.literal(""), z.string().trim().min(2).max(80)]),
  address: optText(200),
  leadTimeDays: optInt(0, 365),
  minOrder: z.number().int().min(0).max(999999999999).nullable(),
  paymentTermsDays: optInt(0, 180),
  settlement: z.enum(["cession_price", "sale_percent"]).nullable(),
  settlementDay: optInt(1, 28),
  paymentDueDay: optInt(1, 28),
});
/** Champs refusés (vide = tout est correct) */
export function draftErrors(d: SupplierDraft): (keyof SupplierDraft)[] {
  const r = supplierDraftSchema.safeParse(d);
  return r.success ? [] : [...new Set(r.error.issues.map((i) => i.path[0] as keyof SupplierDraft))];
}
/** Nettoie la saisie (espaces) et applique les règles du type */
export function applyDraft(s: Supplier, d: SupplierDraft): Supplier {
  const clean = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, typeof v === "string" ? v.trim() : v])) as SupplierDraft;
  return withMode({ ...s, ...clean }, clean.mode);
}
