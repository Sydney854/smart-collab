import { describe, expect, it } from "vitest";
import {
  EMPTY_FILTERS,
  availableViews,
  classifyAbc,
  demoDeliveryNotes,
  demoProducts,
  expandLabels,
  filterProducts,
  labelPages,
  labelPrice,
  marginOf,
  parseCatalogPresentation,
  rotationOf,
  scopeToSite,
  stockDistribution,
  stockHealth,
  toggleSelection,
} from "../src/lib/products";

describe("présentation du catalogue (liste fermée)", () => {
  it("garde dreamserp et terrain, ignore tout le reste", () => {
    expect(parseCatalogPresentation("terrain")).toBe("terrain");
    expect(parseCatalogPresentation("dreamserp")).toBe("dreamserp");
    for (const v of ["E", "", null, undefined, 3, "TERRAIN", "<script>"]) expect(parseCatalogPresentation(v)).toBe("dreamserp");
  });
});

describe("règles de calcul", () => {
  it("rotation : Rapide ≥ 60 %, Moyenne ≥ 30 %, sinon Faible", () => {
    expect(rotationOf(100, 60).rotation).toBe("fast");
    expect(rotationOf(100, 59).rotation).toBe("medium");
    expect(rotationOf(100, 30).rotation).toBe("medium");
    expect(rotationOf(100, 29).rotation).toBe("slow");
    expect(rotationOf(0, 0)).toEqual({ rate: 0, rotation: "slow" });
  });
  it("marge HT, taux et coefficient (TVA 18 %)", () => {
    // 11 800 TTC → 10 000 HT ; achat 4 000 → marge 6 000, taux 150 %, coefficient 2,95
    expect(marginOf(4000, 11800)).toEqual({ unit: 6000, rate: 150, coefficient: 2.95 });
    expect(marginOf(4000, 4000, 0)).toEqual({ unit: 0, rate: 0, coefficient: 1 });
    expect(marginOf(5000, 4720).unit).toBe(-1000);
  });
  it("classement ABC sur le CA cumulé (80 % / 95 %)", () => {
    expect(classifyAbc([{ revenue: 80 }, { revenue: 15 }, { revenue: 5 }])).toEqual(["A", "B", "C"]);
    expect(classifyAbc([{ revenue: 5 }, { revenue: 80 }, { revenue: 15 }])).toEqual(["C", "A", "B"]);
  });
});

describe("données fictives", () => {
  const products = demoProducts();
  it("toujours les mêmes, codes uniques, 4 sites dont un sans réception", () => {
    expect(demoProducts()).toEqual(products);
    expect(products.length).toBe(26);
    expect(new Set(products.map((p) => p.code)).size).toBe(products.length);
    expect(products.every((p) => p.stock.length === 4 && p.received[3] === 0)).toBe(true);
    expect(products.every((p) => p.stock.every((s, i) => s === p.received[i] - p.sold[i]))).toBe(true);
  });
  it("les vues sont proposées selon les données et comptent leurs produits", () => {
    const views = availableViews(products);
    expect(views[0]).toEqual({ view: "all", count: products.length });
    expect(views.every((v) => v.view === "all" || v.count > 0)).toBe(true);
    // Sans aucun dépôt-vente, la vue n'est pas proposée
    expect(availableViews(products.map((p) => ({ ...p, consignment: false }))).some((v) => v.view === "consignment")).toBe(false);
  });
});

describe("filtres du catalogue (communs A et D)", () => {
  const products = demoProducts();
  it("vue, recherche, famille, sous-famille, rotation et bon de livraison se cumulent", () => {
    const family = filterProducts(products, { ...EMPTY_FILTERS, family: "Bijoux" });
    expect(family.length).toBe(4);
    expect(filterProducts(products, { ...EMPTY_FILTERS, family: "Bijoux", subFamily: "Bagues" }).map((p) => p.name)).toEqual(["Bague argent"]);
    expect(filterProducts(products, { ...EMPTY_FILTERS, query: "prd-0401" }).length).toBe(1);
    const slow = filterProducts(products, { ...EMPTY_FILTERS, rotation: "slow" });
    expect(slow.every((p) => p.rotation === "slow")).toBe(true);
    const notes = demoDeliveryNotes(products);
    expect(filterProducts(products, { ...EMPTY_FILTERS, deliveryNote: notes[0].ref }, notes).map((p) => p.id)).toEqual(notes[0].ids);
  });
  it("filtre venu de la vue d'ensemble (bandeau Retirer le filtre)", () => {
    const a = filterProducts(products, { ...EMPTY_FILTERS, drill: { abc: "A", rotation: "fast" } });
    expect(a.every((p) => p.abc === "A" && p.rotation === "fast")).toBe(true);
    expect(filterProducts(products, { ...EMPTY_FILTERS, drill: { supplier: "Perles d'Or" } }).length).toBe(4);
    expect(filterProducts(products, { ...EMPTY_FILTERS, drill: { site: 3 } }).length).toBe(0);
  });
});

describe("vue d'ensemble", () => {
  const products = demoProducts();
  it("la répartition par site et par catégorie donne la même valeur totale", () => {
    const total = (rows: { value: number }[]) => rows.reduce((a, b) => a + b.value, 0);
    expect(total(stockDistribution(products, "site"))).toBe(total(stockDistribution(products, "family")));
    expect(total(stockDistribution(products, "genre"))).toBe(total(stockDistribution(products, "family")));
  });
  it("score de santé entre 40 et 100", () => {
    const h = stockHealth(products);
    expect(h.score).toBeGreaterThanOrEqual(40);
    expect(h.score).toBeLessThanOrEqual(100);
  });
  it("un site choisi ne garde que son stock et ses ventes", () => {
    const siteA = scopeToSite(products, 0);
    expect(siteA.every((p) => p.stock.every((s, i) => i === 0 || s === 0))).toBe(true);
    expect(scopeToSite(products, -1)).toBe(products);
    // Vue d'ensemble sur un site → catalogue filtré sur le même ensemble (mêmes chiffres)
    const siteD = scopeToSite(products, 3);
    const outD = stockHealth(siteD).outOfStock;
    expect(filterProducts(siteD, { ...EMPTY_FILTERS, drill: { status: "outOfStock" } }).length).toBe(outD);
  });
});

describe("étiquettes", () => {
  it("une étiquette par unité, cases de marquage laissées en blanc, 40 par planche A4", () => {
    const lines = [
      { uid: 1, productId: 1, code: "X", name: "x", price: 100, qty: 30, lot: "", expiry: "" },
      { uid: 2, productId: 2, code: "Y", name: "y", price: 100, qty: 15, lot: "", expiry: "" },
    ];
    const labels = expandLabels(lines);
    expect(labels.length).toBe(45);
    const pages = labelPages(labels, "a4", 5);
    expect(pages.length).toBe(2);
    expect(pages[0].slice(0, 5)).toEqual([null, null, null, null, null]);
    expect(pages[0].length).toBe(40);
    expect(pages[1].length).toBe(10);
    expect(labelPages(labels, "roll", 5).length).toBe(45);
    expect(labelPages([], "a4")).toEqual([[]]);
  });
  it("prix imprimé : le prix saisi passe avant la promotion, puis promotion, puis prix boutique", () => {
    const line = { uid: 1, productId: 1, code: "X", name: "x", price: 10000, qty: 1, lot: "", expiry: "" };
    expect(labelPrice({ ...line, customPrice: true, price: 9000 }, 8500, "promo")).toEqual({ price: 9000, struck: 0 });
    expect(labelPrice(line, 8500, "promo")).toEqual({ price: 8500, struck: 10000 });
    expect(labelPrice(line, 0, "promo")).toEqual({ price: 10000, struck: 0 });
    expect(labelPrice(line, 8500, "shop")).toEqual({ price: 10000, struck: 0 });
  });
  it("sélection au clic, Ctrl + clic pour plusieurs", () => {
    expect(toggleSelection([], 1, false)).toEqual([1]);
    expect(toggleSelection([1], 2, false)).toEqual([2]);
    expect(toggleSelection([1], 1, false)).toEqual([]);
    expect(toggleSelection([1], 2, true)).toEqual([1, 2]);
    expect(toggleSelection([1, 2], 1, true)).toEqual([2]);
  });
});
