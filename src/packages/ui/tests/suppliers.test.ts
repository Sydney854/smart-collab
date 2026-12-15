import { describe, expect, it } from "vitest";
import {
  LOW_MARGIN_RATE,
  applyDraft,
  bestOf,
  blankSupplier,
  demoPayments,
  demoSuppliers,
  draftChanged,
  draftErrors,
  draftOf,
  marginOnCost,
  matchesFocus,
  nextSort,
  nextSupplierCode,
  periodDays,
  periodFigures,
  plannedMargin,
  sellThrough,
  sortSuppliers,
  withMode,
} from "../src/lib/suppliers";

const list = demoSuppliers();

describe("Fournisseurs : données fictives", () => {
  it("12 fournisseurs, dont 5 déposants, codes F001…F012", () => {
    expect(list).toHaveLength(12);
    expect(list.filter((s) => s.mode === "consignment")).toHaveLength(5);
    expect(list.map((s) => s.code)).toEqual(Array.from({ length: 12 }, (_, i) => `F${String(i + 1).padStart(3, "0")}`));
  });
  it("toujours identiques", () => {
    expect(demoSuppliers()).toEqual(list);
  });
  it("un déposant a les conditions par défaut (prix de cession, dernier jour du mois, échéance le 10)", () => {
    for (const s of list.filter((x) => x.mode === "consignment")) {
      expect([s.settlement, s.settlementDay, s.paymentDueDay]).toEqual(["cession_price", null, 10]);
    }
  });
});

describe("Fournisseurs : calculs", () => {
  it("marge prévue sur le prix de vente, taux sur coût", () => {
    const s = { stockCost: 1000, stockSale: 2000 };
    expect(plannedMargin(s)).toBe(50);
    expect(marginOnCost(s)).toBe(100);
    expect(marginOnCost({ stockCost: 0, stockSale: 0 })).toBe(0);
  });
  it("écoulement = vendus ÷ (vendus + en stock)", () => {
    expect(sellThrough({ units: 100, sellSpeed: 1 })).toBe(38); // 60 ÷ 160
    expect(sellThrough({ units: 0, sellSpeed: 1 })).toBe(0);
  });
  it("période : jours bornes comprises, chiffres proportionnels", () => {
    expect(periodDays("2026-12-01", "2026-12-14")).toBe(14);
    expect(periodDays("2026-12-14", "2026-12-14")).toBe(1);
    const s = list[0];
    expect(periodFigures(s, 14).revenue).toBe(s.revenue14);
    expect(periodFigures(s, 28).revenue).toBe(s.revenue14 * 2);
  });
  it("filtres « À traiter »", () => {
    expect(list.filter((s) => matchesFocus(s, "consignors"))).toHaveLength(5);
    expect(list.filter((s) => matchesFocus(s, "outOfStock")).every((s) => s.outOfStock > 3)).toBe(true);
    expect(list.filter((s) => matchesFocus(s, "lowMargin")).every((s) => s.refs > 0 && marginOnCost(s) < LOW_MARGIN_RATE)).toBe(true);
    expect(list.filter((s) => matchesFocus(s, "noProduct")).map((s) => s.name)).toEqual(["Atelier Nzi"]);
  });
  it("tri : même colonne = sens inversé ; le nom part en croissant", () => {
    expect(nextSort({ key: "refs", dir: -1 }, "refs")).toEqual({ key: "refs", dir: 1 });
    expect(nextSort({ key: "refs", dir: -1 }, "name")).toEqual({ key: "name", dir: 1 });
    const byRefs = sortSuppliers(list, { key: "refs", dir: -1 });
    expect(byRefs[0].refs).toBeGreaterThanOrEqual(byRefs[1].refs);
  });
  it("comparateur : les ruptures, la plus basse est la meilleure", () => {
    expect(bestOf(list.slice(0, 3), "outOfStock")).toBe(Math.min(...list.slice(0, 3).map((s) => s.outOfStock)));
    expect(bestOf(list.slice(0, 3), "refs")).toBe(Math.max(...list.slice(0, 3).map((s) => s.refs)));
  });
  it("code suivant, comme la base", () => {
    expect(nextSupplierCode(list)).toBe("F013");
    expect(nextSupplierCode([])).toBe("F001");
  });
});

describe("Fournisseurs : règlements (exemple)", () => {
  it("12 mois, total = somme des lignes, réglé ≤ total, échéance le 10 pour un déposant", () => {
    const dv = list.find((s) => s.mode === "consignment")!;
    const pays = demoPayments(dv, "2026-12-14");
    expect(pays).toHaveLength(12);
    expect(pays[0].month).toBe("2026-12");
    expect(pays[0].dueDate).toBe("2027-01-10");
    for (const p of pays) {
      expect(p.total).toBe(p.lines.reduce((a, l) => a + l.amount, 0));
      expect(p.paid).toBeLessThanOrEqual(p.total);
      expect(p.piece.startsWith("RV-")).toBe(true);
    }
    expect(demoPayments(list[0], "2026-12-14")[0].piece.startsWith("RG-")).toBe(true);
  });
});

describe("Fournisseurs : fiche", () => {
  it("brouillon : changement détecté, champs refusés", () => {
    const s = list[0];
    const d = draftOf(s);
    expect(draftChanged(s, d)).toBe(false);
    expect(draftChanged(s, { ...d, city: "Dakar" })).toBe(true);
    expect(draftErrors(d)).toEqual([]);
    expect(draftErrors({ ...d, name: "X", email: "pas-un-mail", leadTimeDays: 400, paymentDueDay: 31 })).toEqual(["name", "email", "leadTimeDays", "paymentDueDay"]);
  });
  it("retour en achat ferme : conditions du dépôt-vente effacées ; passage en dépôt-vente : conditions par défaut", () => {
    const dv = list.find((s) => s.mode === "consignment")!;
    const af = withMode(dv, "purchase");
    expect([af.settlement, af.settlementDay]).toEqual([null, null]);
    const back = withMode(blankSupplier(99, "F099", "purchase"), "consignment");
    expect([back.settlement, back.paymentDueDay]).toEqual(["cession_price", 10]);
  });
  it("ajuster : espaces retirés", () => {
    const s = list[0];
    expect(applyDraft(s, { ...draftOf(s), name: "  Atelier Nova  " }).name).toBe("Atelier Nova");
  });
});
