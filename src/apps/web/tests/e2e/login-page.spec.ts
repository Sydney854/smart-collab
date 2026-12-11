import { expect, test } from "@playwright/test";

/**
 * Page de connexion personnalisable (décision du 10/12/2026) : panneau de gauche Actuel, Images ou Modules.
 * Démonstration sans connexion : le réglage est gardé dans un cookie (les images ne peuvent pas être déposées).
 */
test.use({ viewport: { width: 1280, height: 800 } });

async function openSection(page: import("@playwright/test").Page) {
  await page.goto("/?ecran=settings");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.locator("[data-open=personalization]").click();
  await page.getByTestId("personalization-nav").locator("[data-section=loginPage]").click();
  await expect(page.getByTestId("setting-login")).toContainText("Entreprise");
}

test("page de connexion : panneau actuel par défaut", async ({ page }) => {
  await page.goto("/connexion");
  await expect(page.getByTestId("login-panel-current")).toBeVisible();
  await expect(page.getByTestId("login-showcase")).toHaveCount(0);
});

test("page de connexion : groupes de modules, enregistrés puis tirés au hasard", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await openSection(page);
  const setting = page.getByTestId("setting-login");
  await expect(setting.getByRole("radio")).toHaveText([/Actuel/, /Images/, /Modules/]);
  await expect(setting.getByRole("radio", { name: /Actuel/ })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByTestId("login-page-save")).toBeDisabled();

  // Modules : 4 groupes proposés, modifiables ; l'aperçu suit
  await setting.getByRole("radio", { name: /Modules/ }).click();
  await expect(page.getByTestId("login-group")).toHaveCount(4);
  const first = page.getByTestId("login-group").first();
  await expect(first.locator("[aria-pressed=true]")).toHaveCount(4);
  await first.locator("button[data-module=dashboard]").click();
  await expect(first.locator("[aria-pressed=true]")).toHaveCount(5);
  await expect(page.getByTestId("login-page-preview").getByTestId("showcase-group").locator("li")).toHaveCount(5);
  await expect(page.getByTestId("login-page-preview")).toContainText("Tableau de bord");
  // Un groupe vide empêche d'enregistrer
  await page.getByTestId("login-group-add").click();
  await expect(page.getByTestId("login-group")).toHaveCount(5);
  await expect(page.getByTestId("login-page-save")).toBeDisabled();
  await page.getByTestId("login-group").nth(4).getByRole("button", { name: "Retirer le groupe" }).click();
  await page.getByTestId("login-delay").getByRole("radio", { name: "4 s" }).click();
  await page.getByTestId("login-page-save").click();
  await expect(page.getByText("Page de connexion enregistrée")).toBeVisible();
  await expect(page.getByTestId("login-page-save")).toBeDisabled();

  // La page de connexion montre un groupe tiré au hasard
  const seen = new Set<string>();
  for (let i = 0; i < 14 && seen.size < 2; i++) {
    await page.goto("/connexion");
    const panel = page.getByTestId("login-showcase");
    await expect(panel).toHaveAttribute("data-mode", "modules");
    seen.add((await panel.getAttribute("data-group")) ?? "");
  }
  expect(seen.size).toBeGreaterThan(1);
  // Icônes : choix par défaut de l'entreprise ; rien de choisi en démonstration → Multicolore et Ivoire
  const icon = page.getByTestId("showcase-group").locator("svg[data-module]").first();
  await expect(icon).toHaveAttribute("data-icon-style", "multi");
  await expect(icon).toHaveAttribute("data-palette", "ivoire");
  await expect(page.getByTestId("showcase-dots").locator("span")).toHaveCount(4);
  // Puis le groupe suivant après le délai choisi
  const before = await page.getByTestId("login-showcase").getAttribute("data-group");
  await expect(page.getByTestId("login-showcase")).not.toHaveAttribute("data-group", before ?? "", { timeout: 7000 });

  // Retour au panneau actuel
  await openSection(page);
  await page.getByTestId("setting-login").getByRole("radio", { name: /Actuel/ }).click();
  await page.getByTestId("login-page-save").click();
  await expect(page.getByText("Page de connexion enregistrée")).toBeVisible();
  await page.goto("/connexion");
  await expect(page.getByTestId("login-panel-current")).toBeVisible();
  expect(errors).toEqual([]);
});

test("page de connexion : images impossibles en démonstration (aucun stockage)", async ({ page }) => {
  await openSection(page);
  await page.getByTestId("setting-login").getByRole("radio", { name: /Images/ }).click();
  await expect(page.getByTestId("login-images")).toContainText("Images (0 / 10)");
  await expect(page.getByTestId("login-images")).toContainText("Au moins 5 images conseillées");
  await expect(page.getByTestId("login-images")).toContainText("Démonstration");
  await expect(page.getByTestId("login-images-add")).toHaveCount(0);
  await expect(page.getByTestId("login-veil").getByRole("radio")).toHaveCount(4);
  await expect(page.getByTestId("login-page-save")).toBeDisabled();
});

test("page de connexion : les images défilent dans un ordre tiré au hasard, sous un voile", async ({ page, context }) => {
  // Réglage posé directement (la démonstration n'a pas de stockage) ; images fictives servies par le test
  const T = "11111111-1111-4111-8111-111111111111";
  const images = [1, 2, 3, 4, 5].map((n) => `${T}/0000000${n}-2222-4222-8222-222222222222.png`);
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64");
  await page.route("**/storage/v1/object/public/login-images/**", (r) => r.fulfill({ body: png, contentType: "image/png" }));
  const value = encodeURIComponent(JSON.stringify({ mode: "images", images, groups: [], delay: 4, veil: 45 }));
  await context.addCookies([{ name: "sc-demo-login-page", value, domain: "localhost", path: "/" }]);
  const firsts = new Set<string>();
  for (let i = 0; i < 12 && firsts.size < 2; i++) {
    await page.goto("/connexion");
    const panel = page.getByTestId("login-showcase");
    await expect(panel).toHaveAttribute("data-mode", "images");
    firsts.add((await panel.getAttribute("data-current")) ?? "");
  }
  expect(firsts.size).toBeGreaterThan(1);
  // Jamais plus de deux images chargées à la fois (celle affichée et la suivante)
  await expect(page.getByTestId("login-showcase").locator("img")).toHaveCount(2);
  await expect(page.getByTestId("showcase-dots").locator("span")).toHaveCount(5);
  const before = await page.getByTestId("login-showcase").getAttribute("data-current");
  await expect(page.getByTestId("login-showcase")).not.toHaveAttribute("data-current", before ?? "", { timeout: 6000 });
});

test("page de connexion : réglage en anglais, sombre, à 390 px, sans débordement ni erreur", async ({ page, context }) => {
  await context.addCookies([
    { name: "NEXT_LOCALE", value: "en", domain: "localhost", path: "/" },
    { name: "sc-theme", value: "dark", domain: "localhost", path: "/" },
  ]);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?ecran=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.getByTestId("personalization-nav").locator("[data-section=loginPage]").click();
  for (const mode of ["Modules", "Images"]) {
    await page.getByTestId("setting-login").getByRole("radio", { name: new RegExp(mode) }).click();
    const [scroll, width] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    expect(scroll, mode).toBeLessThanOrEqual(width);
    const text = await page.getByTestId("setting-login").innerText();
    for (const fr of ["Groupe", "Aperçu", "Enregistrer", "conseillées"]) expect(text, `${mode} : ${fr}`).not.toContain(fr);
  }
  await expect(page.getByTestId("setting-login")).toContainText("At least 5 images advised");
  expect(errors).toEqual([]);
});
