import { describe, expect, it } from "vitest";
import { DEFAULT_LOGIN_PAGE, LoginPageSchema, normalizeLoginPage, prepareShowcase, shuffle } from "../../lib/login-page/config";

const T = "11111111-1111-4111-8111-111111111111";
const img = (n: number) => `${T}/${String(n).padStart(8, "0")}-2222-4222-8222-222222222222.jpg`;

describe("page de connexion (10/12/2026)", () => {
  it("lecture tolérante : tout réglage invalide revient au panneau actuel", () => {
    expect(normalizeLoginPage(null)).toEqual(DEFAULT_LOGIN_PAGE);
    expect(normalizeLoginPage({ mode: "images", images: [], groups: [], delay: 6, veil: 30 })).toEqual(DEFAULT_LOGIN_PAGE);
    expect(normalizeLoginPage({ mode: "modules", images: [], groups: [["inconnu"]], delay: 6, veil: 30 })).toEqual(DEFAULT_LOGIN_PAGE);
    expect(normalizeLoginPage({ mode: "images", images: ["../autre/x.jpg"], groups: [], delay: 6, veil: 30 })).toEqual(DEFAULT_LOGIN_PAGE);
  });

  it("limites : 10 images, 8 groupes de 8 modules, 4 à 20 s, voile 0 à 70 %", () => {
    const base = { mode: "images", images: [img(1)], groups: [], delay: 6, veil: 30 };
    expect(LoginPageSchema.safeParse(base).success).toBe(true);
    expect(LoginPageSchema.safeParse({ ...base, images: Array.from({ length: 11 }, (_, i) => img(i)) }).success).toBe(false);
    expect(LoginPageSchema.safeParse({ ...base, delay: 3 }).success).toBe(false);
    expect(LoginPageSchema.safeParse({ ...base, delay: 21 }).success).toBe(false);
    expect(LoginPageSchema.safeParse({ ...base, delay: 4 }).success).toBe(true);
    expect(LoginPageSchema.safeParse({ ...base, delay: 20 }).success).toBe(true);
    expect(LoginPageSchema.safeParse({ ...base, veil: 80 }).success).toBe(false);
    expect(LoginPageSchema.safeParse({ ...base, mode: "modules", groups: [Array(9).fill("sales")] }).success).toBe(false);
  });

  it("images : toutes présentes une fois, dans un ordre tiré au hasard", () => {
    const page = normalizeLoginPage({ mode: "images", images: [1, 2, 3, 4, 5, 6].map(img), groups: [], delay: 6, veil: 30 });
    const orders = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const s = prepareShowcase(page);
      expect([...(s?.order ?? [])].sort()).toEqual([0, 1, 2, 3, 4, 5]);
      orders.add(String(s?.order));
    }
    expect(orders.size).toBeGreaterThan(1);
    expect(shuffle([1, 2, 3], () => 0)).toEqual([2, 3, 1]);
  });

  it("modules : un groupe tiré au hasard, puis les suivants dans l'ordre", () => {
    const page = normalizeLoginPage({ mode: "modules", images: [], groups: [["sales"], ["pos"], ["stock"]], delay: 6, veil: 30 });
    expect(prepareShowcase(page, () => 0.5)?.order).toEqual([1, 2, 0]);
    expect(prepareShowcase(page, () => 0.99)?.order).toEqual([2, 0, 1]);
    expect(prepareShowcase(DEFAULT_LOGIN_PAGE)).toBeNull();
  });
});

describe("icônes de la page de connexion (10/12/2026)", () => {
  it("choix par défaut de l'entreprise, sinon Multicolore et Ivoire", async () => {
    const { loginIcons } = await import("../../lib/login-page/config");
    expect(loginIcons(null)).toEqual({ style: "multi", palette: "ivoire" });
    expect(loginIcons({ iconStyle: "grad" })).toEqual({ style: "grad", palette: "ivoire" });
    expect(loginIcons({ iconStyle: "inconnu", iconPalette: "eclat" })).toEqual({ style: "multi", palette: "eclat" });
  });
});
