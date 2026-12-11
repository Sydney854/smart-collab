import { expect, test } from "@playwright/test";

/** Écrans d'administration (lot 1, étape 3) en démonstration sans connexion : présents, et honnêtes sur l'absence de données. */
test("Paramètres mène à Collaborateurs et à Profils et droits", async ({ page, isMobile }) => {
  test.skip(isMobile, "Parcours vérifié sur ordinateur");
  await page.goto("/?ecran=settings");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.locator("[data-open=people]").click();
  await expect(page.getByRole("heading", { level: 1, name: "Collaborateurs" })).toBeVisible();
  await expect(page.getByText("Disponible une fois connecté à une entreprise.")).toBeVisible();
  await page.goto("/?ecran=settings");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.locator("[data-open=roles]").click();
  await expect(page.getByRole("heading", { level: 1, name: "Profils et droits" })).toBeVisible();
});

test("Une tuile de Paramètres s'ouvre dans la même fenêtre, le fil d'Ariane ramène au menu (décision du 05/12/2026)", async ({ page, isMobile }) => {
  test.skip(isMobile, "Fenêtres vérifiées sur ordinateur");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?ecran=settings");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  const windows = page.locator("[data-window]:visible");
  const before = await windows.count();
  for (const key of ["people", "roles", "audit", "personalization"]) {
    await page.locator(`[data-open=${key}]`).click();
    await expect(page.getByTestId("settings-page")).toHaveAttribute("data-page", key);
    await expect(windows).toHaveCount(before);
    await expect(page.getByTestId("settings-menu")).toHaveCount(0);
    await page.getByTestId("settings-back").click();
    await expect(page.getByTestId("settings-menu")).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("Adresse directe d'une rubrique : la fenêtre Paramètres s'ouvre sur la rubrique, jamais une fenêtre à son nom", async ({ page, context, isMobile }) => {
  test.skip(isMobile, "Fenêtres vérifiées sur ordinateur");
  // Mode Liste : l'adresse devient celle de Paramètres
  await page.goto("/?ecran=audit");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(page.getByTestId("settings-page")).toHaveAttribute("data-page", "audit");
  await expect(page).toHaveURL(/ecran=settings/);
  // Mosaïque : une seule fenêtre, nommée Paramètres ; la rouvrir depuis la mosaïque n'en crée pas une deuxième
  await context.addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await page.goto("/?ecran=audit");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(page.locator('[data-window="settings"]:visible')).toHaveCount(1);
  await expect(page.locator('[data-window="audit"]')).toHaveCount(0);
  await expect(page.getByTestId("settings-page")).toHaveAttribute("data-page", "audit");
  await page.getByTestId("settings-back").click();
  // Réduire puis rouvrir Paramètres depuis la mosaïque : toujours la même fenêtre, revenue aux tuiles
  await page.getByTestId("minimized-bar").getByRole("button", { name: /^Réduire Paramètres/ }).click();
  await page.locator("[data-tile=settings]").click();
  await expect(page.locator("[data-window]:visible")).toHaveCount(1);
  await expect(page.getByTestId("settings-menu")).toBeVisible();
});

test("Action rapide « Inviter une personne » : Paramètres déjà ouvert passe à Collaborateurs, après confirmation si une saisie n'est pas enregistrée", async ({ page, context, isMobile }) => {
  test.skip(isMobile, "Fenêtres vérifiées sur ordinateur");
  await context.addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await page.goto("/?ecran=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.getByTestId("personalization-nav").locator("[data-section=email]").click();
  await page.getByTestId("setting-email").locator("[data-palette=smart]").click();
  const invite = async () => {
    await page.keyboard.press("Control+k");
    await page.getByTestId("search-dialog").getByRole("option", { name: "Inviter une personne" }).click();
  };
  // Saisie non enregistrée : confirmation ; « Retour » garde la rubrique et la saisie
  await invite();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("Modifications non enregistrées");
  await dialog.getByRole("button", { name: "Retour" }).click();
  await expect(page.getByTestId("settings-page")).toHaveAttribute("data-page", "personalization");
  await expect(page.getByTestId("setting-email").locator("[data-palette=smart]")).toHaveAttribute("aria-checked", "true");
  // Une demande refusée ne revient pas quand la fenêtre est recréée (passage en Liste)
  await page.getByRole("radio", { name: "Mode Liste" }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Changer/ }).click();
  await expect(page.getByTestId("settings-page")).toHaveAttribute("data-page", "personalization");
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  // Sans saisie en cours : passage direct à Collaborateurs, dans la même fenêtre
  await invite();
  await expect(page.getByTestId("settings-page")).toHaveAttribute("data-page", "people");
  await expect(page.locator("[data-window]")).toHaveCount(0);
});

test("L'adresse suit la rubrique : recharger garde la rubrique, revenir aux tuiles la retire (décision A3 du 06/12/2026)", async ({ page, isMobile }) => {
  await page.goto("/?ecran=settings");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.locator("[data-open=audit]").click();
  await expect(page).toHaveURL(/ecran=settings&rubrique=audit/);
  await page.reload();
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(page.getByTestId("settings-page")).toHaveAttribute("data-page", "audit");
  // Flèche de retour sur téléphone seulement (décision A1)
  if (isMobile) await expect(page.getByTestId("settings-back-arrow")).toBeVisible();
  else await expect(page.getByTestId("settings-back-arrow")).toBeHidden();
  await page.getByTestId("settings-back").click();
  await expect(page.getByTestId("settings-menu")).toBeVisible();
  await expect(page).not.toHaveURL(/rubrique=/);
  // Une rubrique inconnue dans l'adresse : les tuiles, sans erreur
  await page.goto("/?ecran=settings&rubrique=inconnue");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(page.getByTestId("settings-menu")).toBeVisible();
});

test("Collaborateurs et Profils et droits s'ouvrent depuis Paramètres, pareil dans les deux modes : ni menu, ni tuile (décision G5)", async ({ page, context, isMobile }) => {
  test.skip(isMobile, "Menu latéral vérifié sur ordinateur");
  await page.goto("/");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(page.getByRole("button", { name: "Collaborateurs", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Profils et droits", exact: true })).toHaveCount(0);
  await context.addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await page.reload();
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(page.locator("[data-tile=people]")).toHaveCount(0);
  await expect(page.locator("[data-tile=roles]")).toHaveCount(0);
});
