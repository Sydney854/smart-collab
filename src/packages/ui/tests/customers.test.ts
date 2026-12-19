import { describe, expect, it } from "vitest";
import {
  DEFAULT_SEGMENT_COLORS,
  SEGMENTS,
  SEGMENT_RULES,
  applyDraft,
  bestOf,
  blankCustomer,
  daysInMonth,
  demoCustomers,
  demoTickets,
  demoWallet,
  draftChanged,
  draftErrors,
  draftOf,
  inTarget,
  matchesFocus,
  matchesQuery,
  nextCustomerCode,
  nextSort,
  overviewFigures,
  parseSegmentColors,
  segmentOf,
  segmentStats,
  sortCustomers,
} from "../src/lib/customers";

const SITES = ["Site A", "Site B", "Site C", "Site D"];
const DEC = 12;
const list = demoCustomers(SITES, DEC);

describe("Clients — segments", () => {
  it("applique les règles dans l'ordre", () => {
    const r = SEGMENT_RULES;
    expect(segmentOf({ visits: 0, lastDays: null, firstDays: null })).toBe("prospect");
    expect(segmentOf({ visits: 40, lastDays: r.dormantDays, firstDays: 900 })).toBe("dormant");
    expect(segmentOf({ visits: r.regularVisits, lastDays: r.atRiskDays, firstDays: 900 })).toBe("atRisk");
    // un client peu venu qui ne revient pas n'est pas « à risque » (il n'était pas régulier)
    expect(segmentOf({ visits: 2, lastDays: r.atRiskDays, firstDays: 900 })).toBe("occasional");
    expect(segmentOf({ visits: 1, lastDays: 10, firstDays: r.newDays - 1 })).toBe("new");
    expect(segmentOf({ visits: r.vipVisits, lastDays: 3, firstDays: 900 })).toBe("vip");
    expect(segmentOf({ visits: r.loyalVisits, lastDays: 3, firstDays: 900 })).toBe("loyal");
    expect(segmentOf({ visits: r.regularVisits, lastDays: 3, firstDays: 900 })).toBe("regular");
  });

  it("les 48 clients fictifs se répartissent dans les 8 segments (5, 7, 10, 0 occasionnel, 6, 8, 7, 5)", () => {
    expect(list).toHaveLength(48);
    const stats = segmentStats(list);
    expect(stats.map((s) => [s.segment, s.count])).toEqual([
      ["vip", 5],
      ["loyal", 7],
      ["regular", 10],
      ["occasional", 0],
      ["new", 6],
      ["atRisk", 8],
      ["dormant", 7],
      ["prospect", 5],
    ]);
    expect(stats.find((s) => s.segment === "prospect")).toMatchObject({ revenue: 0, basket: 0, recency: null });
    expect(new Set(list.map((c) => c.code)).size).toBe(48);
  });

  it("données identiques d'un appel à l'autre", () => {
    expect(demoCustomers(SITES, DEC)).toEqual(list);
  });
});

describe("Clients — vue d'ensemble, cibles et tri", () => {
  it("chiffres de la période cohérents", () => {
    const f = overviewFigures(list, 365);
    expect(f.revenue).toBe(Math.round(list.reduce((a, c) => a + c.revenue, 0) / 1000) * 1000);
    expect(f.active).toBe(list.filter((c) => c.lastDays !== null && c.lastDays <= 365).length);
    expect(f.repeatRate).toBeGreaterThan(0);
    expect(f.repeatRate).toBeLessThanOrEqual(100);
  });

  it("« À traiter » et cibles des relances", () => {
    const reactivate = list.filter((c) => matchesFocus(c, "reactivate", DEC));
    expect(reactivate.every((c) => ["atRisk", "dormant"].includes(segmentOf(c)))).toBe(true);
    expect(reactivate).toHaveLength(15);
    const birthdays = list.filter((c) => matchesFocus(c, "birthdays", DEC));
    expect(birthdays.length).toBeGreaterThan(0);
    expect(birthdays.every((c) => c.birthMonth === DEC)).toBe(true);
    expect(list.filter((c) => inTarget(c, "dormantHigh", DEC)).every((c) => segmentOf(c) === "dormant" && c.revenue > 100000)).toBe(true);
    expect(list.filter((c) => inTarget(c, "prospects", DEC))).toHaveLength(5);
  });

  it("recherche par nom, code ou téléphone (espaces ignorés)", () => {
    const c = list[0];
    expect(matchesQuery(c, c.code.toLowerCase())).toBe(true);
    expect(matchesQuery(c, c.phone.replace(/\s/g, "").slice(-6))).toBe(true);
    expect(matchesQuery(c, "introuvable")).toBe(false);
  });

  it("tri : dernier achat croissant, « jamais » en dernier ; nouvelle colonne décroissante", () => {
    const byLast = sortCustomers(list, { key: "lastDays", dir: 1 });
    expect(byLast.at(-1)?.lastDays).toBeNull();
    expect(byLast[0].lastDays).toBe(Math.min(...list.filter((c) => c.lastDays !== null).map((c) => c.lastDays as number)));
    expect(nextSort({ key: "revenue", dir: -1 }, "revenue")).toEqual({ key: "revenue", dir: 1 });
    expect(nextSort({ key: "revenue", dir: -1 }, "visits")).toEqual({ key: "visits", dir: -1 });
    expect(nextSort({ key: "revenue", dir: -1 }, "lastDays")).toEqual({ key: "lastDays", dir: 1 });
  });

  it("comparateur : dernier achat le plus récent = meilleur ; prospect ignoré", () => {
    const three = [list[0], list[30], list[47]];
    expect(bestOf(three, "lastDays")).toBe(Math.min(list[0].lastDays as number, list[30].lastDays as number));
    expect(bestOf(three, "revenue")).toBe(Math.max(...three.map((c) => c.revenue)));
  });

  it("code suivant", () => {
    expect(nextCustomerCode(list)).toBe("C0049");
    expect(nextCustomerCode([])).toBe("C0001");
  });
});

describe("Clients — performance (exemples)", () => {
  it("ticket : total = somme des lignes, remises déduites", () => {
    const tickets = demoTickets(list[0], "2026-12-15", SITES);
    expect(tickets).toHaveLength(12);
    for (const t of tickets) {
      expect(t.total).toBe(t.lines.reduce((a, l) => a + l.amount, 0));
      for (const l of t.lines) expect(l.amount).toBe(l.unitPrice * l.qty - l.discount);
    }
    expect(demoTickets(list[47], "2026-12-15", SITES)).toHaveLength(0);
  });

  it("portefeuille : valeur des points = points × 10", () => {
    const w = demoWallet(list[3], "2026-12-15");
    expect(w.pointsValue).toBe(list[3].points * 10);
    expect(w.moves).toHaveLength(6);
  });
});

describe("Clients — saisie de la fiche", () => {
  it("brouillon : changement détecté, nom recomposé, e-mail en minuscules", () => {
    const c = list[0];
    const d = { ...draftOf(c), firstName: " Awa ", email: "AWA@Client-Demo.test" };
    expect(draftChanged(c, d)).toBe(true);
    expect(draftChanged(c, draftOf(c))).toBe(false);
    const next = applyDraft(c, d);
    expect(next.name).toBe(`Awa ${c.lastName}`);
    expect(next.email).toBe("awa@client-demo.test");
  });

  it("contrôles : nom, anniversaire possible, téléphone, e-mail", () => {
    const c = blankCustomer(99, "C0099");
    expect(draftErrors(draftOf(c))).toContain("lastName");
    const ok = { ...draftOf(c), firstName: "Awa", lastName: "Koné" };
    expect(draftErrors(ok)).toEqual([]);
    expect(draftErrors({ ...ok, birthDay: 31, birthMonth: 4 })).toContain("birthDay");
    expect(draftErrors({ ...ok, birthDay: 29, birthMonth: 2 })).toEqual([]);
    expect(draftErrors({ ...ok, birthDay: 5, birthMonth: null })).toContain("birthDay");
    expect(draftErrors({ ...ok, phone: "123" })).toContain("phone");
    expect(draftErrors({ ...ok, email: "pas-un-email" })).toContain("email");
    expect(daysInMonth(2)).toBe(29);
    expect(SEGMENTS).toHaveLength(8);
  });

  it("couleurs des étiquettes : défaut de la maquette, choix lu prudemment (19/12/2026)", () => {
    expect(DEFAULT_SEGMENT_COLORS).toMatchObject({ vip: "purple", prospect: "orange", occasional: "pink" });
    expect(new Set(Object.values(DEFAULT_SEGMENT_COLORS)).size).toBe(8);
    expect(parseSegmentColors(null)).toEqual(DEFAULT_SEGMENT_COLORS);
    expect(parseSegmentColors("pas du json")).toEqual(DEFAULT_SEGMENT_COLORS);
    expect(parseSegmentColors('{"vip":"red","loyal":"#ff0000","inconnu":"blue"}')).toEqual({ ...DEFAULT_SEGMENT_COLORS, vip: "red" });
  });
});
