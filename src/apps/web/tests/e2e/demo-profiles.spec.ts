import { type BrowserContext, type Page, expect, test } from "@playwright/test";

/**
 * Lot 2, étape 0 (tests reportés du lot 1 ; décision du 11/12/2026, option A).
 * Profils de démonstration de la boutique fictive, sans connexion ni clé secrète : un cookie choisit le profil,
 * l'App Store fonctionne sur une copie du registre (mêmes dépendances et mêmes refus que la base).
 * Les mêmes règles sont vérifiées dans la base par les tests SQL (70_roles_droits, 95_registre_applications).
 */

const URL = "http://localhost:3100";

async function asProfile(context: BrowserContext, profile: "admin" | "caissier", apps?: string) {
  await context.clearCookies();
  await context.addCookies([
    { name: "sc-layout", value: "list", url: URL },
    { name: "sc-demo-profil", value: profile, url: URL },
    ...(apps === undefined ? [] : [{ name: "sc-demo-apps", value: apps, url: URL }]),
  ]);
}

async function open(page: Page, path = "/") {
  await page.goto(path);
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
}

/** Entrée du menu latéral (ouvert d'abord sur téléphone) */
async function menuEntry(page: Page, isMobile: boolean, name: string) {
  if (isMobile) await page.getByRole("button", { name: "Afficher ou réduire le menu" }).click();
  return page.getByRole("button", { name, exact: true }).first();
}

test("caissier : Paramètres reste fermé, même en tapant son adresse", async ({ page, context, isMobile }) => {
  await asProfile(context, "caissier");
  await open(page, "/?ecran=settings");
  // La page s'est bien affichée (Tableau de bord), sans Paramètres
  await expect(page.getByRole("heading", { level: 1, name: "Tableau de bord" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Paramètres" })).toHaveCount(0);
  await expect(page.locator('[data-window="settings"]')).toHaveCount(0);
  // Ni dans le menu, ni en Mosaïque
  if (isMobile) await page.getByRole("button", { name: "Afficher ou réduire le menu" }).click();
  await expect(page.getByRole("button", { name: "Paramètres", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Applications", exact: true })).toHaveCount(0);
  // L'App Store ne s'ouvre pas non plus (le refus des actions serveur est vérifié par tests/unit/demo-store.test.ts)
  await open(page, "/?ecran=apps");
  await expect(page.getByTestId("store-live")).toHaveCount(0);
});

test("administrateur : une application désinstallée quitte le menu et la Mosaïque", async ({ page, context, isMobile }) => {
  await asProfile(context, "admin");
  await open(page, "/?ecran=apps");
  await expect(page.getByTestId("store-live")).toBeVisible();
  // Point de vente est installé : présent dans le menu (sous le nom « Caisse »)
  await expect(await menuEntry(page, isMobile, "Caisse")).toBeVisible();
  if (isMobile) await page.keyboard.press("Escape");

  const card = page.locator('[data-app="pos"]');
  await expect(card).toHaveAttribute("data-status", "installed");
  await card.getByRole("button", { name: "Autres actions pour Point de vente" }).click();
  await page.getByRole("menuitem", { name: "Désinstaller" }).click();
  await page.getByRole("alertdialog").getByRole("textbox").fill("Essai de démonstration");
  await page.getByRole("alertdialog").getByRole("button", { name: "Désinstaller" }).click();
  await expect(card).toHaveAttribute("data-status", "archived");

  // Menu (mode Liste) : l'entrée a disparu
  if (isMobile) await page.getByRole("button", { name: "Afficher ou réduire le menu" }).click();
  await expect(page.getByRole("button", { name: "Caisse", exact: true })).toHaveCount(0);
  if (isMobile) await page.keyboard.press("Escape");

  // Mosaïque : plus de tuile, et l'adresse directe ne l'ouvre pas
  await context.addCookies([{ name: "sc-layout", value: "mosaic", url: URL }]);
  await open(page, "/?ecran=pos");
  await expect(page.locator('[data-tile="dashboard"]')).toBeVisible();
  await expect(page.locator('[data-tile="pos"]')).toHaveCount(0);
  await expect(page.locator('[data-window="pos"]')).toHaveCount(0);
});

test("App Store : applications ajoutées annoncées, désinstallation de Finance refusée", async ({ page, context }) => {
  // Entreprise avec le seul socle : installer Point de vente demande trois autres applications
  await asProfile(context, "admin", "core");
  await open(page, "/?ecran=apps");
  const pos = page.locator('[data-app="pos"]');
  await pos.getByRole("button", { name: "Installer" }).click();
  const preview = page.getByTestId("install-preview");
  await expect(preview).toBeVisible();
  for (const name of ["Tiers", "Produits & Inventaire", "Finance", "Point de vente"]) await expect(preview.getByText(name, { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText("Installer Point de vente ajoutera aussi : Tiers, Produits & Inventaire, Finance.");
  await page.getByRole("dialog").getByRole("button", { name: "Installer" }).click();
  await expect(pos).toHaveAttribute("data-status", "installed");
  for (const id of ["partners", "inventory", "finance"]) await expect(page.locator(`[data-app="${id}"]`)).toHaveAttribute("data-status", "installed");

  // Finance est nécessaire à Point de vente : refus avant toute confirmation
  await page.locator('[data-app="finance"]').getByRole("button", { name: "Autres actions pour Finance" }).click();
  await page.getByRole("menuitem", { name: "Désinstaller" }).click();
  const blocked = page.getByTestId("uninstall-blocked");
  await expect(blocked).toContainText("Impossible de désinstaller Finance");
  await expect(blocked).toContainText("Point de vente");
  await blocked.getByRole("button", { name: "J'ai compris" }).click();
  await expect(page.locator('[data-app="finance"]')).toHaveAttribute("data-status", "installed");
});
