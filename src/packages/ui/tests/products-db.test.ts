import { describe, expect, it } from "vitest";
import { type CatalogueRows, choicesFromRows, productsFromRows } from "../src/lib/products-db";
import { type Product, matchesSearch, stockHealth, stockStatus } from "../src/lib/products";

// Données fictives au format des lignes lues dans Supabase (branchement du 19/12/2026)
const rows: CatalogueRows = {
  sites: [
    { id: "s1", name: "Boutique" },
    { id: "s2", name: "Dépôt" },
  ],
  categories: [
    { id: "c1", name: "Prêt-à-porter", parent_id: null },
    { id: "c2", name: "Robes", parent_id: "c1" },
    { id: "c3", name: "Cosmétique", parent_id: null },
  ],
  suppliers: [{ id: "f1", name: "Couture Lagune" }],
  products: [
    { id: "p2", code: "PRD-0002", name: "Savon noir", category_id: "c3", main_supplier_id: null, supply_mode: "consignment", custom_fields: { supplier_label: "Savanes Bio" }, unit_code: "piece", created_at: "2026-12-19T10:00:00Z" },
    { id: "p1", code: "PRD-0001", name: "Robe en lin", category_id: "c2", main_supplier_id: "f1", supply_mode: "purchase", custom_fields: { genre: "women", vat: 18, promo: 20000 }, unit_code: "piece", created_at: "2026-12-19T09:00:00Z" },
  ],
  variants: [
    { id: "v1b", product_id: "p1", sku: "PRD-0001-2", attributes: { label: "Taille : M" }, barcode: "2000000000024", sale_price: "23000", min_stock: "4", max_stock: "20" },
    { id: "v1a", product_id: "p1", sku: "PRD-0001-1", attributes: { label: "Taille : S" }, barcode: "2000000000017", sale_price: "23000", min_stock: "4", max_stock: "20" },
    { id: "v2", product_id: "p2", sku: "PRD-0002", attributes: {}, barcode: "2000000000031", sale_price: 1500, min_stock: 3, max_stock: null },
  ],
  costs: [
    { variant_id: "v1a", cost_price: "9000" },
    { variant_id: "v1b", cost_price: "9000" },
  ],
  stock: [
    { variant_id: "v1a", site_id: "s1", qty_on_hand: "12", qty_received: "12", qty_sold: "0" },
    { variant_id: "v1b", site_id: "s1", qty_on_hand: 5, qty_received: 5, qty_sold: 0 },
    { variant_id: "v1a", site_id: "s2", qty_on_hand: 30, qty_received: 30, qty_sold: 0 },
  ],
};

describe("Produits sur les vraies données", () => {
  const list = productsFromRows(rows);
  const robe = list.find((p) => p.dbId === "p1") as Product;
  const savon = list.find((p) => p.dbId === "p2") as Product;

  it("numérote dans l'ordre de création et garde les identifiants de la base", () => {
    expect(list.map((p) => [p.id, p.code])).toEqual([
      [1, "PRD-0001"],
      [2, "PRD-0002"],
    ]);
    expect(robe.variantIds).toEqual(["v1a", "v1b"]);
  });

  it("additionne les déclinaisons par site, dans l'ordre des sites", () => {
    expect(robe.stock).toEqual([17, 30]);
    expect(robe.received).toEqual([17, 30]);
    expect(savon.stock).toEqual([0, 0]);
  });

  it("reprend famille, sous-famille, fournisseur, prix, seuils et champs personnalisés", () => {
    expect([robe.family, robe.subFamily, robe.supplier, robe.genre, robe.vat, robe.promo]).toEqual(["Prêt-à-porter", "Robes", "Couture Lagune", "women", 18, 20000]);
    expect([robe.purchase, robe.sale, robe.threshold, robe.maxStock, robe.barcode]).toEqual([9000, 23000, 4, 20, "2000000000017"]);
    expect(robe.variants).toEqual(["Taille : S", "Taille : M"]);
    // Fournisseur pas encore dans les tiers : son nom est gardé sur le produit
    expect([savon.family, savon.subFamily, savon.supplier, savon.consignment, savon.variants, savon.purchase]).toEqual(["Cosmétique", "", "Savanes Bio", true, [], 0]);
  });

  it("prix d'achat masqué : 0 partout, rien d'autre ne change", () => {
    const masked = productsFromRows({ ...rows, costs: null });
    expect(masked.map((p) => p.purchase)).toEqual([0, 0]);
    expect(masked[0].sale).toBe(23000);
  });

  it("alertes : même règle que la base (rupture, sous le seuil, surstock)", () => {
    expect(stockStatus(savon)).toBe("outOfStock");
    expect(stockStatus(robe, 0)).toBe("inStock");
    expect(stockStatus(robe, 1)).toBe("overstock");
    expect(stockStatus({ ...robe, stock: [4, 0] }, 0)).toBe("lowStock");
    expect(stockStatus({ ...robe, stock: [20, 0] }, 0)).toBe("inStock");
    expect(stockStatus({ ...robe, maxStock: undefined }, 1)).toBe("inStock");
    expect(stockHealth(list, 0)).toMatchObject({ outOfStock: 1, overstock: 1, lateCounts: 0 });
    expect(matchesSearch(robe, { type: "all", scope: "overstock", values: [] })).toBe(true);
    expect(matchesSearch(savon, { type: "all", scope: "overstock", values: [] })).toBe(false);
  });

  it("propose les familles, sous-familles et fournisseurs de l'entreprise", () => {
    expect(choicesFromRows(rows, list)).toEqual({
      families: ["Cosmétique", "Prêt-à-porter"],
      subFamilies: { "Prêt-à-porter": ["Robes"], Cosmétique: [] },
      suppliers: ["Couture Lagune", "Savanes Bio"],
    });
  });

  it("catalogue vide : aucun produit, aucune erreur", () => {
    expect(productsFromRows({ ...rows, products: [], variants: [], stock: [] })).toEqual([]);
  });
});
