import { expect, test } from "@playwright/test";

/** Première fenêtre après la connexion (étape 6, décision A2) — démonstration sans connexion : dernier écran, sinon Tableau de bord. */

test.beforeEach(async ({ context }) => {
  await context.clearCookies();
  // Ces tests partent du mode Liste (la Mosaïque est le mode par défaut depuis le 06/12/2026, testée à part)
  await context.addCookies([{ name: "sc-layout", value: "list", url: "http://localhost:3100" }]);
});

const ready = (page: import("@playwright/test").Page) => page.locator("html[data-ready=true]").waitFor({ state: "attached" });

test("sans rien de réglé : le Tableau de bord ; puis le dernier écran ouvert sur cet appareil", async ({ page }) => {
  await page.context().addCookies([{ name: "sc-layout", value: "list", url: "http://localhost:3100" }]);
  await page.goto("/");
  await ready(page);
  await expect(page).toHaveURL(/ecran=dashboard/);

  // On ouvre le Stock : il devient le dernier écran
  await page.goto("/?ecran=stock");
  await ready(page);
  await page.goto("/");
  await ready(page);
  await expect(page).toHaveURL(/ecran=stock/);
});

test("le dernier écran d'une autre personne n'est pas repris ; l'adresse l'emporte", async ({ page }) => {
  await page.context().addCookies([
    { name: "sc-layout", value: "list", url: "http://localhost:3100" },
    { name: "sc-last-screen", value: "autre:entreprise|stock", url: "http://localhost:3100" },
  ]);
  await page.goto("/");
  await ready(page);
  await expect(page).toHaveURL(/ecran=dashboard/);
  await page.goto("/?ecran=sales");
  await ready(page);
  await expect(page).toHaveURL(/ecran=sales/);
});

test("Mosaïque : le dernier écran s'ouvre en fenêtre", async ({ page }) => {
  await page.context().addCookies([
    { name: "sc-layout", value: "mosaic", url: "http://localhost:3100" },
    { name: "sc-last-screen", value: "demo|stock", url: "http://localhost:3100" },
  ]);
  await page.goto("/");
  await ready(page);
  await expect(page.locator('[data-window="stock"]')).toBeVisible();
});

test("Mosaïque sans rien de réglé : le bureau des tuiles, sans fenêtre", async ({ page }) => {
  await page.context().addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await page.goto("/");
  await ready(page);
  await expect(page.locator("[data-window]:visible")).toHaveCount(0);
  await expect(page.locator('[data-tile="sales"]')).toBeVisible();
});
