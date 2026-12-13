import { describe, expect, it } from "vitest";
import { variantLabel } from "../src/components/products/wizard";
import {
  EMPTY_FILTERS,
  EMPTY_SEARCH,
  availableSearchTypes,
  classifyAbc,
  demoBarcode,
  variantBarcode,
  checkDocument,
  saleFromCoefficient,
  saleFromMargin,
  saleFromRate,
  demoDeliveryNotes,
  demoProducts,
  expandLabels,
  filterProducts,
  labelPages,
  labelPrice,
  marginOf,
  drillToSearch,
  nextColumnSort,
  parseProductCreation,
  parseProductSheet,
  rotationOf,
  scopeOptions,
  sortProducts,
  scopeToSite,
  stockDistribution,
  stockHealth,
  toggleSelection,
} from "../src/lib/products";

describe("réglages fiche produit et création (listes fermées)", () => {
  it("fiche : page ou visuelle, visuelle par défaut ; création : page complète par défaut", () => {
    expect(parseProductSheet("page")).toBe("page");
    expect(parseProductSheet("visual")).toBe("visual");
    expect(parseProductCreation("wizard")).toBe("wizard");
    expect(parseProductCreation("short")).toBe("short");
    for (const v of ["E", "", null, undefined, 3, "PAGE", "<script>", "terrain"]) {
      expect(parseProductSheet(v)).toBe("visual");
      expect(parseProductCreation(v)).toBe("page");
    }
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
  it("les types de recherche sont proposés selon les données et comptent leurs produits", () => {
    const types = availableSearchTypes(products);
    expect(types[0]).toEqual({ type: "all", count: products.length });
    expect(types.every((v) => v.type === "all" || v.count > 0)).toBe(true);
    // Sans aucun dépôt-vente, le type n'est pas proposé
    expect(availableSearchTypes(products.map((p) => ({ ...p, consignment: false }))).some((v) => v.type === "consignment")).toBe(false);
  });
  it("code-barres EAN-13 attribué à l'enregistrement (clé de contrôle juste)", () => {
    const code = demoBarcode(549);
    expect(code).toMatch(/^2000\d{9}$/);
    const sum = code.slice(0, 12).split("").reduce((a, d, i) => a + Number(d) * (i % 2 ? 3 : 1), 0);
    expect((sum + Number(code[12])) % 10).toBe(0);
  });
});

describe("recherche avancée du catalogue", () => {
  const products = demoProducts();
  const notes = demoDeliveryNotes(products);
  const run = (search: typeof EMPTY_SEARCH, query = "") => filterProducts(products, { query, search }, notes);
  it("type de recherche + champ d'application + valeurs cochées se cumulent", () => {
    expect(run({ type: "all", scope: "family", values: ["Bijoux"] }).length).toBe(4);
    expect(run({ type: "all", scope: "subFamily", values: ["Bagues"] }).map((p) => p.name)).toEqual(["Bague argent"]);
    expect(run(EMPTY_SEARCH, "prd-0401").length).toBe(1);
    expect(run({ type: "dormant", scope: "all", values: [] }).every((p) => p.rotation === "slow")).toBe(true);
    expect(run({ type: "all", scope: "deliveryNote", values: [notes[0].ref] }).map((p) => p.id)).toEqual(notes[0].ids);
    // Plusieurs valeurs cochées = l'une ou l'autre
    const two = run({ type: "all", scope: "family", values: ["Bijoux", "Chaussures"] });
    expect(two.every((p) => ["Bijoux", "Chaussures"].includes(p.family))).toBe(true);
    // Aucune valeur cochée = tout le champ
    expect(run({ type: "all", scope: "family", values: [] }).length).toBe(products.length);
  });
  it("les valeurs à cocher comptent les produits du type choisi", () => {
    const opts = scopeOptions(products, { type: "A", scope: "rotation", values: [] });
    expect(opts.map((o) => o.value)).toEqual(["fast", "medium", "slow"].filter((r) => products.some((p) => p.rotation === r)));
    expect(opts.reduce((a, o) => a + o.count, 0)).toBe(products.filter((p) => p.abc === "A").length);
    expect(scopeOptions(products, { type: "all", scope: "outOfStock", values: [] })).toEqual([]);
  });
  it("les clics de la vue d'ensemble deviennent une recherche avancée", () => {
    expect(drillToSearch({ abc: "A", rotation: "fast" })).toEqual({ type: "A", scope: "rotation", values: ["fast"] });
    const a = run(drillToSearch({ abc: "A", rotation: "fast" }));
    expect(a.every((p) => p.abc === "A" && p.rotation === "fast")).toBe(true);
    expect(run(drillToSearch({ supplier: "Perles d'Or" })).length).toBe(4);
    // Un site n'est plus une recherche (C2) : l'écran règle son filtre Site
    expect(drillToSearch({ site: 3 })).toEqual({ type: "all", scope: "all", values: [] });
    expect(drillToSearch({ status: "dormant" })).toEqual({ type: "dormant", scope: "all", values: [] });
  });
  it("tri : nouveautés / plus anciens, puis en-têtes croissant → décroissant → sans tri", () => {
    expect(sortProducts(products, "newest")[0].id).toBe(Math.max(...products.map((p) => p.id)));
    expect(sortProducts(products, "oldest")[0].id).toBe(Math.min(...products.map((p) => p.id)));
    let c = nextColumnSort(null, "sale");
    expect(c).toEqual({ column: "sale", dir: "asc" });
    const asc = sortProducts(products, "newest", -1, c);
    expect(asc[0].sale).toBe(Math.min(...products.map((p) => p.sale)));
    c = nextColumnSort(c, "sale");
    expect(c).toEqual({ column: "sale", dir: "desc" });
    expect(sortProducts(products, "newest", -1, c)[0].sale).toBe(Math.max(...products.map((p) => p.sale)));
    expect(nextColumnSort(c, "sale")).toBeNull();
    expect(nextColumnSort(c, "code")).toEqual({ column: "code", dir: "asc" });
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
    expect(filterProducts(siteD, { ...EMPTY_FILTERS, search: drillToSearch({ status: "outOfStock" }) }).length).toBe(outD);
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

describe("variantLabel (déclinaison saisie librement)", () => {
  const name = (u: string) => ({ piece: "Pièce", pair: "Paire", liter: "Litre" })[u] ?? u;
  it("affiche « Attribut : Valeur » quand aucune quantité n'est saisie", () => {
    expect(variantLabel({ name: "Couleur", value: "Bleu", qty: "" }, "piece", name)).toBe("Couleur : Bleu");
  });
  it("ajoute la quantité dans l'unité du produit", () => {
    expect(variantLabel({ name: "Parfum", value: "Mangue", qty: "1,5" }, "liter", name)).toBe("Parfum : Mangue · 1,5 litre");
  });
  it("sans attribut, garde la valeur seule", () => {
    expect(variantLabel({ name: " ", value: "Lot de 3", qty: " " }, "piece", name)).toBe("Lot de 3");
  });
});

describe("variantBarcode (un code-barres par déclinaison)", () => {
  it("donne un EAN-13 valide et différent pour chaque ligne", () => {
    const codes = [0, 1, 2].map((i) => variantBarcode(427, i));
    expect(new Set(codes).size).toBe(3);
    for (const c of codes) {
      expect(c).toMatch(/^21\d{11}$/);
      const sum = c.slice(0, 12).split("").reduce((a, d, k) => a + Number(d) * (k % 2 ? 3 : 1), 0);
      expect(Number(c[12])).toBe((10 - (sum % 10)) % 10);
    }
  });
});

describe("fiche modifiable : prix recalculé et documents", () => {
  it("le coefficient, la marge et le taux recalculent le prix de vente, cohérent avec marginOf", () => {
    expect(saleFromCoefficient(9500, 3)).toBe(28500);
    const sale = saleFromMargin(10000, 5000, 18);
    expect(sale).toBe(17700);
    expect(marginOf(10000, sale, 18).unit).toBe(5000);
    expect(saleFromRate(10000, 50, 18)).toBe(17700);
    expect(marginOf(10000, saleFromRate(10000, 50, 18), 18).rate).toBe(50);
  });
  it("documents : PDF, JPG, PNG de 10 Mo au plus", () => {
    expect(checkDocument({ name: "facture.pdf", type: "application/pdf", size: 1000 })).toBeNull();
    expect(checkDocument({ name: "photo.JPG", type: "", size: 1000 })).toBeNull();
    expect(checkDocument({ name: "virus.exe", type: "application/octet-stream", size: 10 })).toBe("type");
    expect(checkDocument({ name: "gros.png", type: "image/png", size: 10 * 1024 * 1024 + 1 })).toBe("size");
    // Extension et type doivent concorder
    expect(checkDocument({ name: "piege.pdf", type: "text/html", size: 10 })).toBe("type");
    expect(checkDocument({ name: "facture.pdf.html", type: "application/pdf", size: 10 })).toBe("type");
  });
});
