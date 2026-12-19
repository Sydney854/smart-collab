/**
 * Module Clients : données fictives et calculs de l'écran (maquette validée le 15/12/2026, sans le sous-onglet
 * Affaires ; 05_UI_UX/maquettes/crm.module.md). Rien n'est lu ni écrit dans la base ici : l'écran sera branché
 * aux vrais clients (table partners, fonctions customer_save / customer_set_active) à l'étape « Brancher les écrans ».
 * Visites, CA, paniers, tickets, portefeuille et score sont des valeurs d'exemple jusqu'aux ventes (lot 3) et au CRM (lot 5).
 */

import { z } from "zod";

/* ------------------------------------------------------------------ */
/* Segments (règles du moteur de configuration, réglables plus tard)   */
/* ------------------------------------------------------------------ */

/** 8 segments ; « Occasionnel » (1 à 3 visites, achat récent) est un segment visible (décision du 19/12/2026) */
export const SEGMENTS = ["vip", "loyal", "regular", "occasional", "new", "atRisk", "dormant", "prospect"] as const;
export type Segment = (typeof SEGMENTS)[number];

/** Couleurs proposées pour les étiquettes de segment (personnalisables, décision du 19/12/2026) */
export const SEGMENT_COLORS = ["purple", "teal", "blue", "pink", "green", "amber", "orange", "red", "grey"] as const;
export type SegmentColor = (typeof SEGMENT_COLORS)[number];
/** Couleurs par défaut : celles de la maquette validée (VIP violet, Prospect orange) */
export const DEFAULT_SEGMENT_COLORS: Record<Segment, SegmentColor> = {
  vip: "purple",
  loyal: "teal",
  regular: "blue",
  occasional: "pink",
  new: "green",
  atRisk: "amber",
  dormant: "grey",
  prospect: "orange",
};
/** Lecture prudente d'un choix enregistré : toute valeur inconnue reprend la couleur par défaut */
export function parseSegmentColors(raw: string | null): Record<Segment, SegmentColor> {
  const out = { ...DEFAULT_SEGMENT_COLORS };
  if (!raw) return out;
  try {
    const v: unknown = JSON.parse(raw);
    if (v && typeof v === "object") {
      for (const s of SEGMENTS) {
        const c = (v as Record<string, unknown>)[s];
        if (typeof c === "string" && (SEGMENT_COLORS as readonly string[]).includes(c)) out[s] = c as SegmentColor;
      }
    }
  } catch {
    /* valeur illisible : couleurs par défaut */
  }
  return out;
}

/** Valeurs proposées (fiche validée) ; elles deviendront réglables par l'entreprise (07_MOTEUR_CONFIGURATION.md) */
export const SEGMENT_RULES = { vipVisits: 30, loyalVisits: 12, regularVisits: 4, newDays: 90, atRiskDays: 60, dormantDays: 180 } as const;
/** Dernier achat affiché en ambre au-delà de ce nombre de jours */
export const OLD_PURCHASE_DAYS = 60;
/** Portefeuille non utilisé : avoir ou carte cadeau sans achat depuis ce nombre de jours */
export const WALLET_IDLE_DAYS = 45;
/** Dormants à fort potentiel : plus que ce montant dépensé */
export const HIGH_VALUE = 100000;

type SegmentInput = { visits: number; lastDays: number | null; firstDays: number | null };
/** Segment calculé (il ne se saisit pas) ; l'ordre des règles compte */
export function segmentOf(c: SegmentInput): Segment {
  const r = SEGMENT_RULES;
  if (!c.visits || c.lastDays === null) return "prospect";
  if (c.lastDays >= r.dormantDays) return "dormant";
  if (c.lastDays >= r.atRiskDays && c.visits >= r.regularVisits) return "atRisk";
  if (c.firstDays !== null && c.firstDays < r.newDays) return "new";
  if (c.visits >= r.vipVisits) return "vip";
  if (c.visits >= r.loyalVisits) return "loyal";
  if (c.visits >= r.regularVisits) return "regular";
  return "occasional";
}

export type Level = "bronze" | "silver" | "gold";
export const levelOf = (s: Segment): Level => (s === "vip" ? "gold" : s === "loyal" ? "silver" : "bronze");

/* ------------------------------------------------------------------ */
/* Client                                                               */
/* ------------------------------------------------------------------ */

export type Customer = {
  id: number;
  code: string;
  firstName: string;
  lastName: string;
  name: string;
  phone: string;
  whatsapp: string;
  email: string;
  city: string;
  district: string;
  address: string;
  birthDay: number | null;
  birthMonth: number | null;
  site: string;
  manager: string;
  usualSize: string;
  locale: "fr" | "en";
  consentSms: boolean;
  consentWhatsapp: boolean;
  consentEmail: boolean;
  active: boolean;
  archiveReason?: string;
  /** Valeurs d'exemple (12 derniers mois) jusqu'aux ventes */
  visits: number;
  basket: number;
  revenue: number;
  margin: number;
  lastDays: number | null;
  firstDays: number | null;
  score: number;
  family: string;
  points: number;
  wallet: number;
  since: number;
};

export const fullName = (first: string, last: string) => `${first.trim()} ${last.trim()}`.trim();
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
const round = (v: number, step = 1000) => Math.round(v / step) * step;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Actif sur la période : un achat dans la période (au moins 30 jours pris en compte) */
export const activeIn = (c: Customer, days: number) => c.lastDays !== null && c.lastDays <= Math.max(days, 30);

/* ------------------------------------------------------------------ */
/* Vue d'ensemble : chiffres de la période, « À traiter », tri         */
/* ------------------------------------------------------------------ */

export function overviewFigures(list: Customer[], days: number) {
  const k = days / 365;
  const revenue = round(sum(list.map((c) => c.revenue)) * k);
  const visits = Math.max(1, Math.round(sum(list.map((c) => c.visits)) * k));
  const buyers = list.filter((c) => c.visits >= 1).length;
  return {
    revenue,
    active: list.filter((c) => activeIn(c, days)).length,
    basket: round(revenue / visits, 500),
    repeatRate: buyers ? Math.round((list.filter((c) => c.visits >= 2).length / buyers) * 100) : 0,
  };
}

export const FOCUSES = ["reactivate", "newToConfirm", "unusedWallet", "birthdays"] as const;
export type Focus = (typeof FOCUSES)[number];
export function matchesFocus(c: Customer, f: Focus, month: number): boolean {
  const s = segmentOf(c);
  switch (f) {
    case "reactivate":
      return s === "atRisk" || s === "dormant";
    case "newToConfirm":
      return s === "new";
    case "unusedWallet":
      return c.wallet > 0 && (c.lastDays === null || c.lastDays > WALLET_IDLE_DAYS);
    case "birthdays":
      return c.birthMonth === month;
  }
}

/** Cibles des relances (6 cartes) */
export const TARGETS = ["atRisk", "dormantHigh", "newToConfirm", "unusedWallet", "prospects", "birthdays"] as const;
export type Target = (typeof TARGETS)[number];
export function inTarget(c: Customer, t: Target, month: number): boolean {
  const s = segmentOf(c);
  switch (t) {
    case "atRisk":
      return s === "atRisk";
    case "dormantHigh":
      return s === "dormant" && c.revenue > HIGH_VALUE;
    case "newToConfirm":
      return s === "new";
    case "unusedWallet":
      return matchesFocus(c, "unusedWallet", month);
    case "prospects":
      return s === "prospect";
    case "birthdays":
      return c.birthMonth === month;
  }
}

export const matchesQuery = (c: Customer, q: string) => {
  const n = q.trim().toLowerCase();
  if (!n) return true;
  return `${c.name} ${c.code} ${c.phone}`.toLowerCase().includes(n) || c.phone.replace(/\s/g, "").includes(n.replace(/\s/g, ""));
};

export const SORT_KEYS = ["name", "score", "visits", "revenue", "basket", "margin", "lastDays"] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export type CustomerSort = { key: SortKey; dir: 1 | -1 };
export function sortCustomers(list: Customer[], sort: CustomerSort): Customer[] {
  return [...list].sort((a, b) => {
    if (sort.key === "name") return a.name.localeCompare(b.name, "fr") * sort.dir;
    // « jamais acheté » passe après tous les autres en ordre croissant
    if (sort.key === "lastDays") return ((a.lastDays ?? 99999) - (b.lastDays ?? 99999)) * sort.dir;
    return (a[sort.key] - b[sort.key]) * sort.dir;
  });
}
/** Clic sur un titre : même colonne = sens inversé ; nouvelle colonne = décroissant (nom et dernier achat : croissant) */
export function nextSort(cur: CustomerSort, key: SortKey): CustomerSort {
  if (cur.key === key) return { key, dir: cur.dir === 1 ? -1 : 1 };
  return { key, dir: key === "name" || key === "lastDays" ? 1 : -1 };
}

/** Comparateur : lignes et meilleure valeur (dernier achat : le plus récent) */
export const COMPARE_ROWS = ["visits", "revenue", "basket", "margin", "score", "lastDays", "points"] as const;
export type CompareRow = (typeof COMPARE_ROWS)[number];
export function bestOf(list: Customer[], row: CompareRow): number | null {
  const v = list.map((c) => c[row]).filter((x): x is number => x !== null);
  if (!v.length) return null;
  return row === "lastDays" ? Math.min(...v) : Math.max(...v);
}

/** Évolution du portefeuille : clients actifs par mois (fidélisés + nouveaux), 12 mois */
export function demoPortfolio(count: number) {
  const r = seeded(11);
  const season = [0.78, 0.7, 0.82, 0.8, 0.86, 0.84, 0.8, 0.88, 0.92, 1, 1.12, 1.35];
  return season.map((f) => {
    const total = Math.round(count * 2.6 * f * (0.9 + r() * 0.2));
    const added = Math.max(1, Math.round(total * (0.08 + r() * 0.08)));
    return { returning: total - added, added };
  });
}

/** Segments : nombre de clients, CA, panier, récence moyenne */
export function segmentStats(list: Customer[]) {
  return SEGMENTS.map((s) => {
    const xs = list.filter((c) => segmentOf(c) === s);
    const revenue = sum(xs.map((c) => c.revenue));
    const visits = sum(xs.map((c) => c.visits));
    const seen = xs.filter((c) => c.lastDays !== null);
    return {
      segment: s,
      count: xs.length,
      revenue,
      basket: visits ? round(revenue / visits, 500) : 0,
      recency: seen.length ? Math.round(sum(seen.map((c) => c.lastDays ?? 0)) / seen.length) : null,
    };
  });
}

/** Code suivant (C0001, C0002…), comme app.next_customer_code côté base */
export function nextCustomerCode(list: Pick<Customer, "code">[]): string {
  const n = Math.max(0, ...list.map((c) => Number(/^C(\d+)$/.exec(c.code)?.[1] ?? 0)));
  return `C${String(n + 1).padStart(4, "0")}`;
}

/* ------------------------------------------------------------------ */
/* Données fictives (toujours identiques)                               */
/* ------------------------------------------------------------------ */

function seeded(seed: number) {
  let t = seed * 9301 + 49297;
  return () => {
    t = (t * 9301 + 49297) % 233280;
    return t / 233280;
  };
}

const FIRST = ["Aïcha", "Bintou", "Clarisse", "Delphine", "Estelle", "Fanta", "Grâce", "Hortense", "Inès", "Joëlle", "Kadi", "Laure", "Mireille", "Nadia", "Océane", "Pélagie", "Raïssa", "Sandrine", "Tatiana", "Ursule", "Victoire", "Yvette", "Zénab", "Arnaud", "Brice", "Cédric", "Didier", "Emmanuel", "Franck", "Hervé", "Josiane", "Lætitia", "Murielle", "Nathalie", "Patricia", "Rachelle", "Solange", "Théa", "Valérie", "Wendy", "Albane", "Bérénice", "Carine", "Daphné", "Edwige", "Flore", "Gisèle", "Henriette"];
const LAST = ["Assi", "Brou", "Kouamé", "N'Guessan", "Tano", "Gnagne", "Ahoua", "Kacou", "Loba", "Djè", "Amani", "Ehui"];
export const DEMO_FAMILIES = ["Vêtements", "Bijoux", "Sacs et maroquinerie", "Chaussures", "Cosmétique", "Décoration"];
export const DEMO_STAFF = ["Estelle N.", "Hervé T.", "Linda O.", "Kevin A."];
const CITIES = ["Abidjan", "Abidjan", "Grand-Bassam", "Yamoussoukro", "Abidjan"];
/** Segment visé, nombre de clients ; paramètres : visites, panier, jours depuis le dernier achat, score */
const PLAN: [Exclude<Segment, "occasional">, number, [number, number, number, number, number, number, number, number]][] = [
  ["vip", 5, [30, 45, 30000, 42000, 1, 18, 90, 99]],
  ["loyal", 7, [12, 26, 22000, 32000, 2, 30, 75, 89]],
  ["regular", 10, [4, 11, 16000, 26000, 4, 45, 55, 74]],
  ["new", 6, [1, 2, 14000, 26000, 2, 70, 40, 60]],
  ["atRisk", 8, [6, 18, 18000, 30000, 61, 150, 30, 55]],
  ["dormant", 7, [2, 9, 12000, 22000, 181, 420, 10, 30]],
  ["prospect", 5, [0, 0, 0, 0, 0, 0, 0, 9]],
];

/**
 * 48 clients fictifs. `month` (1 à 12) : mois en cours, pour que quelques anniversaires y tombent.
 * Le segment n'est pas stocké : il se recalcule avec segmentOf à partir des visites et des dates.
 */
export function demoCustomers(sites: string[], month: number): Customer[] {
  const r = seeded(7);
  const ri = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const seq = PLAN.flatMap(([s, n, p]) => Array.from({ length: n }, () => [s, p] as const));
  return seq.map(([segment, p], i) => {
    const visits = ri(p[0], p[1]);
    const basket = visits ? round(ri(p[2], p[3]), 500) : 0;
    const revenue = visits * basket;
    const lastDays = visits ? ri(p[4], p[5]) : null;
    const firstDays = lastDays === null ? null : segment === "new" ? Math.min(89, lastDays + ri(0, 15)) : ri(400, 2400);
    const wallet = r() < 0.3 ? ri(5, 40) * 1000 : 0;
    const score = ri(p[6], p[7]);
    const margin = round(revenue * (0.38 + r() * 0.1), 500);
    const firstName = FIRST[i % FIRST.length];
    const lastName = LAST[(i * 5 + 3) % LAST.length];
    const pad = (n: number) => String(n).padStart(2, "0");
    // Numéros manifestement fictifs (« 00 00 » n'est attribué à personne) : un clic sur « Appeler » ne joint pas un inconnu
    const phone = `+225 00 00 ${pad(10 + ((i * 29) % 89))} ${pad(11 + ((i * 17) % 88))} ${pad(i + 1)}`;
    const birthMonth = i % 11 === 2 ? month : ((i * 5) % 12) + 1;
    const since = 2019 + ri(0, 7);
    return {
      id: i + 1,
      code: `C${String(i + 1).padStart(4, "0")}`,
      firstName,
      lastName,
      name: fullName(firstName, lastName),
      phone,
      whatsapp: i % 3 ? phone : "",
      email: `${initials(fullName(firstName, lastName)).toLowerCase()}${i + 1}@client-demo.test`,
      city: CITIES[(i * 3 + 1) % CITIES.length],
      district: "",
      address: "",
      birthDay: (i % 27) + 1,
      birthMonth,
      site: sites[(i * 3 + 1) % sites.length],
      manager: i % 4 === 0 ? DEMO_STAFF[i % DEMO_STAFF.length] : "",
      usualSize: "",
      locale: "fr",
      consentSms: i % 4 === 0 || i % 4 === 2,
      consentWhatsapp: i % 4 <= 1,
      consentEmail: i % 5 === 0,
      active: true,
      visits,
      basket,
      revenue,
      margin,
      lastDays,
      firstDays,
      score,
      family: DEMO_FAMILIES[(i * 7) % DEMO_FAMILIES.length],
      points: Math.round(revenue / 1000),
      wallet,
      since: segment === "new" ? 2026 : Math.min(2025, since),
    };
  });
}

/** Client vide pour « Nouveau client » : prospect tant qu'il n'a rien acheté */
export function blankCustomer(id: number, code: string): Customer {
  return {
    id,
    code,
    firstName: "",
    lastName: "",
    name: "",
    phone: "",
    whatsapp: "",
    email: "",
    city: "",
    district: "",
    address: "",
    birthDay: null,
    birthMonth: null,
    site: "",
    manager: "",
    usualSize: "",
    locale: "fr",
    consentSms: false,
    consentWhatsapp: false,
    consentEmail: false,
    active: true,
    visits: 0,
    basket: 0,
    revenue: 0,
    margin: 0,
    lastDays: null,
    firstDays: null,
    score: 0,
    family: "",
    points: 0,
    wallet: 0,
    since: new Date().getFullYear(),
  };
}

/* ------------------------------------------------------------------ */
/* Performance du client (valeurs d'exemple)                           */
/* ------------------------------------------------------------------ */

const DEMO_PRODUCTS: [string, string, string, number][] = [
  ["Robe Kente", "P00012", "Vêtements", 19000],
  ["Sac Raphia", "P00049", "Sacs et maroquinerie", 24500],
  ["Collier Cauris", "P00086", "Bijoux", 8000],
  ["Chemise Wax", "P00123", "Vêtements", 15500],
  ["Pagne tissé", "P00160", "Vêtements", 12000],
  ["Bracelet perles", "P00197", "Bijoux", 6500],
  ["Sandales cuir", "P00234", "Chaussures", 17500],
  ["Beurre de karité", "P00271", "Cosmétique", 4500],
];
export const PAYMENTS = ["cash", "mobile", "card", "credit"] as const;
export type PaymentMethod = (typeof PAYMENTS)[number];
const DAYS = ["saturday", "friday", "sunday", "wednesday"] as const;

/** Date ISO, n jours avant `today` */
export function daysBefore(today: string, n: number): string {
  return new Date(Date.parse(`${today}T12:00:00Z`) - n * 864e5).toISOString().slice(0, 10);
}

export function demoInsight(c: Customer, from: string, to: string, all: Customer[]) {
  const k = Math.max(periodDays(from, to) / 365, 0.08);
  const r = seeded(c.id + 3);
  const revenue = round(c.revenue * k, 500);
  const visits = Math.max(c.visits ? 1 : 0, Math.round(c.visits * k));
  const margin = round((revenue * c.margin) / Math.max(1, c.revenue), 500);
  const season = [0.7, 0.65, 0.8, 0.85, 0.9, 0.8, 0.75, 0.85, 0.95, 1.05, 1.25, 1.6];
  const rank = [...all].sort((a, b) => b.revenue - a.revenue).findIndex((x) => x.id === c.id) + 1;
  return {
    revenue,
    margin,
    marginRate: revenue ? Math.round((margin / revenue) * 100) : 0,
    visits,
    basket: c.basket,
    items: Math.round(visits * 2.3),
    frequency: c.visits ? Math.max(1, Math.round(365 / c.visits)) : 0,
    months: season.map((f) => (c.visits ? round((c.revenue / 12) * f * (0.6 + r() * 0.8)) : 0)),
    day: DAYS[c.id % 4],
    payment: PAYMENTS[c.id % 3],
    rank,
    of: all.length,
  };
}

export type TicketLine = { product: string; code: string; qty: number; unitPrice: number; discount: number; amount: number };
export type Ticket = { date: string; number: string; site: string; seller: string; payment: PaymentMethod; lines: TicketLine[]; total: number; items: number };

/** 12 derniers tickets du client, du plus récent au plus ancien (total = somme des lignes, remises comprises) */
export function demoTickets(c: Customer, today: string, sites: string[]): Ticket[] {
  const r = seeded(c.id + 51);
  const out: Ticket[] = [];
  const n = Math.min(12, c.visits);
  const gap = Math.max(3, Math.round(365 / Math.max(1, c.visits)));
  let d = c.lastDays ?? 0;
  for (let k = 0; k < n; k++) {
    let picked = DEMO_PRODUCTS.filter(() => r() < 0.35).slice(0, 4);
    if (!picked.length) picked = [DEMO_PRODUCTS[k % DEMO_PRODUCTS.length]];
    const lines = picked.map(([product, code, , unitPrice]) => {
      const qty = 1 + Math.floor(r() * 2);
      const discount = r() < 0.2 ? round(unitPrice * qty * 0.1, 500) : 0;
      return { product, code, qty, unitPrice, discount, amount: unitPrice * qty - discount };
    });
    out.push({
      date: daysBefore(today, d),
      number: `T-${String(2612 - k).padStart(4, "0")}-${String(c.id * 37 + k * 11).padStart(4, "0")}`,
      site: r() < 0.8 ? c.site : sites[(c.id + k) % sites.length],
      seller: DEMO_STAFF[(c.id + k) % DEMO_STAFF.length],
      payment: PAYMENTS[(c.id + k * 3) % PAYMENTS.length],
      lines,
      total: sum(lines.map((l) => l.amount)),
      items: sum(lines.map((l) => l.qty)),
    });
    d += Math.round(gap * (0.6 + r() * 0.8));
  }
  return out;
}

/** Règles du portefeuille (seront réglées par l'entreprise dans Paramètres → Clients) */
export const WALLET_RULES = { pointPer: 1000, pointValue: 10, creditLimit: 100000, creditValidityMonths: 12 } as const;

export type WalletMove = { date: string; kind: "points" | "credit_note" | "gift_card" | "store_credit"; ref: string; amount: number; unit: "points" | "money" };
export function demoWallet(c: Customer, today: string) {
  const r = seeded(c.id + 3);
  const creditNotes = c.wallet && c.id % 2 === 0 ? c.wallet : 0;
  const giftCards = c.wallet && c.id % 2 === 1 ? c.wallet : 0;
  const s = segmentOf(c);
  const credit = s === "vip" || s === "loyal" ? Math.round(r() * 60) * 1000 : 0;
  const moves: WalletMove[] = [
    { date: daysBefore(today, 3), kind: "points", ref: "ticket", amount: Math.max(1, Math.round(c.basket / 1000)), unit: "points" },
    { date: daysBefore(today, 12), kind: "credit_note", ref: `AV-2611-${String(c.id + 10).padStart(3, "0")}`, amount: creditNotes, unit: "money" },
    { date: daysBefore(today, 30), kind: "gift_card", ref: `CC-${String(c.id + 300).padStart(4, "0")}`, amount: giftCards, unit: "money" },
    { date: daysBefore(today, 41), kind: "points", ref: "usedAtTill", amount: -150, unit: "points" },
    { date: daysBefore(today, 60), kind: "store_credit", ref: "creditInvoice", amount: credit, unit: "money" },
    { date: daysBefore(today, 75), kind: "points", ref: "birthdayBonus", amount: 200, unit: "points" },
  ];
  return { creditNotes, giftCards, credit, points: c.points, pointsValue: c.points * WALLET_RULES.pointValue, moves };
}

export type Favourite = { name: string; code: string; family: string; qty: number; amount: number; last: string };
export function demoFavourites(c: Customer, today: string): Favourite[] {
  const r = seeded(c.id + 3);
  return DEMO_PRODUCTS.map(([name, code, family, price], i) => {
    const qty = Math.max(1, Math.round(((c.visits * 2.3) / (i + 1.5)) * (0.6 + r() * 0.6)));
    return { name, code, family, qty, amount: qty * price, last: daysBefore(today, (c.lastDays ?? 0) + i * 9) };
  }).sort((a, b) => b.amount - a.amount);
}

/* ------------------------------------------------------------------ */
/* Tâches et relances (démonstration ; enregistrées au lot 5)          */
/* ------------------------------------------------------------------ */

export type Priority = "high" | "medium" | "low";
export type TaskStatus = "todo" | "doing" | "done";
/** `custom` : intitulé saisi (sinon, clé de traduction des tâches de démonstration) */
export type FollowUpTask = { id: number; title: string; custom?: boolean; target: Target; owner: string; dueInDays: number; priority: Priority; status: TaskStatus };
export const demoTasks = (): FollowUpTask[] => [
  { id: 1, title: "callAtRisk", target: "atRisk", owner: DEMO_STAFF[0], dueInDays: 3, priority: "high", status: "todo" },
  { id: 2, title: "birthdayWishes", target: "birthdays", owner: DEMO_STAFF[1], dueInDays: 5, priority: "medium", status: "doing" },
  { id: 3, title: "inviteNew", target: "newToConfirm", owner: DEMO_STAFF[2], dueInDays: 7, priority: "medium", status: "todo" },
  { id: 4, title: "remindWallet", target: "unusedWallet", owner: DEMO_STAFF[3], dueInDays: 10, priority: "low", status: "todo" },
];

/** Historique de la fiche (démonstration) */
export type HistoryEntry = { date: string; who: string; what: "phone" | "created" | "archived" | "restored" | "updated" | "segment"; reason?: string };

/* ------------------------------------------------------------------ */
/* Saisie de la fiche (mêmes bornes que la base : customer_save)       */
/* ------------------------------------------------------------------ */

export type CustomerDraft = Pick<
  Customer,
  | "firstName"
  | "lastName"
  | "birthDay"
  | "birthMonth"
  | "manager"
  | "phone"
  | "whatsapp"
  | "email"
  | "city"
  | "district"
  | "address"
  | "site"
  | "usualSize"
  | "locale"
  | "consentSms"
  | "consentWhatsapp"
  | "consentEmail"
>;
const DRAFT_KEYS: (keyof CustomerDraft)[] = [
  "firstName",
  "lastName",
  "birthDay",
  "birthMonth",
  "manager",
  "phone",
  "whatsapp",
  "email",
  "city",
  "district",
  "address",
  "site",
  "usualSize",
  "locale",
  "consentSms",
  "consentWhatsapp",
  "consentEmail",
];
export const draftOf = (c: Customer): CustomerDraft => Object.fromEntries(DRAFT_KEYS.map((k) => [k, c[k]])) as CustomerDraft;
export const draftChanged = (c: Customer, d: CustomerDraft) => DRAFT_KEYS.some((k) => d[k] !== c[k]);

const optText = (max: number) => z.string().trim().max(max);
const phone = z.union([z.literal(""), z.string().trim().min(6).max(40)]);
/** Jours possibles d'un mois (29 février accepté, l'année n'est pas demandée) */
export const daysInMonth = (m: number) => (m === 2 ? 29 : [4, 6, 9, 11].includes(m) ? 30 : 31);
export const customerDraftSchema = z
  .object({
    firstName: optText(60),
    lastName: optText(60),
    birthDay: z.number().int().min(1).max(31).nullable(),
    birthMonth: z.number().int().min(1).max(12).nullable(),
    manager: optText(80),
    phone,
    whatsapp: phone,
    email: z.union([z.literal(""), z.email().max(120)]),
    city: optText(80),
    district: optText(80),
    address: optText(200),
    site: optText(80),
    usualSize: optText(20),
    locale: z.enum(["fr", "en"]),
    consentSms: z.boolean(),
    consentWhatsapp: z.boolean(),
    consentEmail: z.boolean(),
  })
  .superRefine((d, ctx) => {
    if (fullName(d.firstName, d.lastName).length < 2) ctx.addIssue({ code: "custom", path: ["lastName"], message: "name" });
    if ((d.birthDay === null) !== (d.birthMonth === null) || (d.birthDay !== null && d.birthMonth !== null && d.birthDay > daysInMonth(d.birthMonth)))
      ctx.addIssue({ code: "custom", path: ["birthDay"], message: "birthday" });
  });
/** Champs refusés (vide = tout est correct) */
export function draftErrors(d: CustomerDraft): (keyof CustomerDraft)[] {
  const r = customerDraftSchema.safeParse(d);
  return r.success ? [] : [...new Set(r.error.issues.map((i) => i.path[0] as keyof CustomerDraft))];
}
/** Nettoie la saisie (espaces) et recompose le nom */
export function applyDraft(c: Customer, d: CustomerDraft): Customer {
  const clean = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, typeof v === "string" ? v.trim() : v])) as CustomerDraft;
  return { ...c, ...clean, email: clean.email.toLowerCase(), name: fullName(clean.firstName, clean.lastName) };
}
