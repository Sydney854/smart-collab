import { type Page, expect, test } from "@playwright/test";

// Assistant de première configuration (lot 1, étape 5 ; maquette validée le 01/12/2026), en démonstration sans base

async function open(page: Page, cookies: Record<string, string> = {}) {
  await page.context().addCookies(Object.entries(cookies).map(([name, value]) => ({ name, value, url: "http://localhost:3100" })));
  await page.goto("/configuration");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(page.getByTestId("setup-wizard")).toBeVisible();
}
const next = (page: Page) => page.getByTestId("setup-next").click();

test("assistant complet : entreprise et sites, métier, modules, équipe, récapitulatif, Terminer, liens d'invitation", async ({ page }) => {
  await open(page);
  // Étape 1 : raison sociale pré-remplie ; site principal obligatoire
  await expect(page.getByLabel(/Raison sociale/)).toHaveValue("Réseau Démo Plateau");
  await next(page);
  await expect(page.getByText("Indiquez le nom du site (2 caractères au moins).")).toBeVisible();
  // L'identifiant fiscal suit le pays
  await page.getByLabel(/Pays/).selectOption("SN");
  await expect(page.getByLabel(/NINEA/)).toBeVisible();
  await expect(page.getByText("Fuseau horaire : Dakar (GMT)")).toBeVisible();
  await page.getByLabel(/Pays/).selectOption("CI");
  await page.getByLabel(/Site principal/).fill("Boutique Plateau");
  await page.locator("#city0").fill("Abidjan");
  await page.getByRole("button", { name: "+ Ajouter un site" }).click();
  await page.locator("#site1").fill("Dépôt Yopougon");
  await page.locator("#city1").fill("Abidjan");
  await next(page);

  // Étape 2 : Multi-sites choisi par Smart Collab ; changer de métier est possible et signalé
  await expect(page.getByRole("radio", { name: /Multi-sites/ })).toHaveAttribute("aria-checked", "true");
  // Icônes des cartes de métier (validées le 01/12) : Multi-sites = Sites & Entrepôts, Commerce = Caisse
  await expect(page.getByRole("radio", { name: /Multi-sites/ }).locator('svg[data-module="sites"]')).toHaveCount(1);
  await expect(page.getByRole("radio", { name: /Commerce de détail/ }).locator('svg[data-module="pos"]')).toHaveCount(1);
  await page.getByRole("radio", { name: /Commerce de détail/ }).click();
  await expect(page.getByTestId("setup-wizard").getByRole("status")).toContainText("Métier changé");
  await page.getByRole("radio", { name: /Multi-sites/ }).click();
  await next(page);

  // Étape 3 : dépendances ajoutées seules ; impossible de retirer un module dont un autre a besoin
  await expect(page.locator('[data-app="inventory"]')).toHaveAttribute("data-on", "true");
  await page.locator('[data-app="inventory"]').click();
  await expect(page.getByTestId("setup-wizard").getByRole("alert")).toContainText("est nécessaire à");
  await expect(page.locator('[data-app="inventory"]')).toHaveAttribute("data-on", "true");
  await expect(page.locator('[data-app="pos"]')).toContainText("Aperçu : écran construit au lot 3");
  await page.locator('[data-app="accounting"]').click();
  await expect(page.locator('[data-app="accounting"]')).toHaveAttribute("data-on", "true");
  await next(page);

  // Étape 4 : rôles du métier Multi-sites ; erreurs sous le champ
  await expect(page.locator("#prole0 option")).toContainText(["Administrateur", "Directeur réseau", "Gérant de boutique"]);
  await page.locator("#pemail0").fill("pas-une-adresse");
  await next(page);
  await expect(page.getByText("Cette adresse e-mail n'est pas valide.")).toBeVisible();
  await page.locator("#pemail0").fill("admin@demo-multisites.test");
  await page.locator("#pname0").click();
  await expect(page.getByText("C'est votre propre adresse")).toBeVisible();
  await page.locator("#pemail0").fill("gerant.plateau@demo-multisites.test");
  await page.locator("#pname0").fill("Awa Diallo");
  await page.locator("#prole0").selectOption("store_manager");
  await page.getByRole("button", { name: "+ Ajouter une personne" }).click();
  await page.locator("#pemail1").fill("caisse.plateau@demo-multisites.test");
  await next(page);

  // Étape 5 : récapitulatif fidèle à la saisie, « Modifier » mène à l'étape
  const summary = page.getByTestId("setup-summary");
  await expect(summary).toContainText("Boutique Plateau (Abidjan) · site principal");
  await expect(summary).toContainText("Comptabilité SYSCOHADA");
  await expect(summary).toContainText("Awa Diallo (Gérant de boutique)");
  await summary.getByRole("button", { name: "Modifier" }).first().click();
  await expect(page.getByLabel(/Raison sociale/)).toBeVisible();
  for (let i = 0; i < 4; i++) await next(page);
  await expect(page.getByTestId("setup-next")).toHaveText("Terminer");
  await next(page);
  await expect(page.getByText("Préparation de votre espace…")).toBeVisible();

  // Fin : bienvenue et liens d'invitation, affichés une seule fois
  const done = page.getByTestId("setup-done");
  await expect(done).toContainText("Bienvenue, Fatou");
  await expect(done.getByRole("button", { name: /Copier/ })).toHaveCount(2);
  await expect(done).toContainText("/invitation/demo1x7Kq");
  // Jusqu'au tableau de bord (liste de contrôle du lot 1)
  await page.getByTestId("open-dashboard").click();
  await expect(page.getByRole("heading", { level: 1, name: "Tableau de bord" })).toBeVisible();
});

test("assistant : « Plus tard » à l'étape 4 passe sans inviter personne", async ({ page }) => {
  await open(page);
  await page.getByLabel(/Site principal/).fill("Boutique Plateau");
  await page.locator("#city0").fill("Abidjan");
  for (let i = 0; i < 3; i++) await next(page);
  await page.getByRole("button", { name: "Plus tard" }).click();
  await expect(page.getByTestId("setup-summary")).toContainText("Personne pour l'instant");
});

test("assistant à 390 px, en anglais et en sombre : sans débordement, sans texte français, sans erreur", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errors.push(m.text()));
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, { NEXT_LOCALE: "en", "sc-theme": "dark" });
  await expect(page.getByTestId("mobile-step")).toContainText("Step 1 of 5");
  await page.locator("#site0").fill("Plateau shop");
  // Une colonne lisible sur téléphone : champs pleine largeur, bouton × à droite (contrôle de cohérence du 01/12)
  const city = (await page.locator("#city0").boundingBox())!;
  expect(city.width).toBeGreaterThan(250);
  await page.locator("#city0").fill("Abidjan");
  for (let i = 0; i < 4; i++) {
    if (i === 3) {
      const email = (await page.locator("#pemail0").boundingBox())!;
      expect(email.width).toBeGreaterThan(250);
    }
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(390);
    const text = await page.getByTestId("setup-wizard").innerText();
    for (const fr of ["Votre entreprise", "Continuer", "Précédent", "Votre métier", "Vos modules", "Invitez"]) expect(text).not.toContain(fr);
    await next(page);
  }
  await expect(page.getByTestId("setup-summary")).toBeVisible();
  // Fin en anglais : préparation puis bienvenue
  await next(page);
  await expect(page.getByText("Preparing your workspace…")).toBeVisible();
  await expect(page.getByTestId("setup-done")).toContainText("Welcome, Fatou");
  await expect(page.getByTestId("open-dashboard")).toHaveText("Open my dashboard");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(errors).toEqual([]);
});
