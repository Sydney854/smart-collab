import { expect, test } from "@playwright/test";

/** Paramètres → Apparence → E-mails (05/12/2026) : couleurs par défaut de la capture, palettes, couleurs libres, aperçu. */
test("E-mails : couleurs par défaut, changement de palette et aperçu du rendu", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/?ecran=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.getByTestId("personalization-nav").locator("[data-section=email]").click();
  const box = page.getByTestId("setting-email");
  await box.scrollIntoViewIfNeeded();
  await expect(box.locator("[data-palette=default]")).toHaveAttribute("aria-checked", "true");
  await expect(box.getByTestId("email-primary")).toHaveValue("#0b296f");
  await expect(box.getByTestId("email-accent")).toHaveValue("#0b009e");
  const preview = box.frameLocator("[data-testid=email-preview]");
  await expect(preview.getByText("Votre code de vérification")).toBeVisible();
  await expect(box.getByTestId("email-from")).toContainText("De : Smart Collab");
  // L'aperçu prend la hauteur de l'e-mail : le pied de page est visible sans défiler dans le cadre
  const overflow = () =>
    box.getByTestId("email-preview").evaluate((f: HTMLIFrameElement) => (f.contentDocument?.documentElement.scrollHeight ?? 9999) - f.clientHeight);
  await expect.poll(overflow).toBeLessThanOrEqual(0);
  // Invitation en anglais, palette Smart Collab
  await box.getByRole("radio", { name: /Invitation/ }).click();
  await box.getByRole("radio", { name: "English" }).click();
  await box.locator("[data-palette=smart]").click();
  await expect(box.getByTestId("email-accent")).toHaveValue("#d19a2e");
  await expect(preview.getByRole("link", { name: "Accept the invitation" })).toBeVisible();
  await expect.poll(overflow).toBeLessThanOrEqual(0);
  await expect(box.getByTestId("email-subject")).toContainText("Aïcha Koné invited you to Smart Collab");
  // Couleur libre : passe en « Personnalisée » ; enregistrement (démonstration : rien n'est gardé)
  await box.getByTestId("email-accent").fill("#7a7a7a");
  await expect(box.locator("[data-palette=custom]")).toHaveAttribute("aria-checked", "true");
  await expect(box.getByTestId("email-contrast")).toContainText("Contraste faible");
  // Couleur principale trop claire : avertissement (le nom « Smart Collab » serait illisible)
  await expect(box.getByTestId("email-contrast-primary")).toHaveCount(0);
  await box.getByTestId("email-primary").fill("#f5f5f5");
  await expect(box.getByTestId("email-contrast-primary")).toContainText("Couleur principale trop claire");
  await box.getByTestId("email-save").click();
  await expect(page.getByText("Démonstration : rien n'est enregistré.")).toBeVisible();
  // Rétablir par défaut
  await box.getByRole("button", { name: "Rétablir par défaut" }).click();
  await expect(box.getByTestId("email-primary")).toHaveValue("#0b296f");
  expect(errors).toEqual([]);
});

/** Décision du 05/12/2026 (E3) : prévenir avant de changer de rubrique ou de fermer avec des couleurs non enregistrées */
test("E-mails : alerte avant de quitter la rubrique ou de fermer sans enregistrer", async ({ page, isMobile }) => {
  await page.goto("/?ecran=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  const nav = page.getByTestId("personalization-nav");
  await nav.locator("[data-section=email]").click();
  const box = page.getByTestId("setting-email");
  // Sans changement : on change de rubrique librement
  await nav.locator("[data-section=icons]").click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await nav.locator("[data-section=email]").click();
  await box.locator("[data-palette=smart]").click();
  // Changer de rubrique : confirmation ; « Retour » garde la saisie
  await nav.locator("[data-section=icons]").click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("Modifications non enregistrées");
  await dialog.getByRole("button", { name: "Retour" }).click();
  await expect(page.getByTestId("personalization-content")).toHaveAttribute("data-section", "email");
  await expect(box.locator("[data-palette=smart]")).toHaveAttribute("aria-checked", "true");
  // Fermer l'écran (Alt + F) : confirmation aussi
  if (!isMobile) {
    await page.keyboard.press("Alt+f");
    await expect(dialog).toContainText("Fermer quand même");
    await dialog.getByRole("button", { name: "Retour" }).click();
    await expect(page.getByTestId("setting-email")).toBeVisible();
  }
  // Après « Changer sans enregistrer », plus d'alerte
  await nav.locator("[data-section=icons]").click();
  await dialog.getByRole("button", { name: "Changer sans enregistrer" }).click();
  await expect(page.getByTestId("personalization-content")).toHaveAttribute("data-section", "icons");
  await nav.locator("[data-section=bars]").click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
});

test("E-mails : le fil d'Ariane « Paramètres » demande confirmation si la saisie n'est pas enregistrée", async ({ page }) => {
  await page.goto("/?ecran=settings");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.locator("[data-open=personalization]").click();
  await page.getByTestId("personalization-nav").locator("[data-section=email]").click();
  await page.getByTestId("setting-email").locator("[data-palette=smart]").click();
  await page.getByTestId("settings-back").click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("Modifications non enregistrées");
  await dialog.getByRole("button", { name: "Retour" }).click();
  await expect(page.getByTestId("settings-page")).toHaveAttribute("data-page", "personalization");
  await expect(page.getByTestId("setting-email").locator("[data-palette=smart]")).toHaveAttribute("aria-checked", "true");
  await page.getByTestId("settings-back").click();
  await dialog.getByRole("button", { name: "Changer sans enregistrer" }).click();
  await expect(page.getByTestId("settings-menu")).toBeVisible();
});

test("E-mails en Mosaïque : la saisie survit à la réduction, fermer ou changer d'affichage demande confirmation", async ({ page, context, isMobile }) => {
  test.skip(isMobile, "La Mosaïque est réservée à l'ordinateur");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await context.addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await page.goto("/?ecran=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.getByTestId("personalization-nav").locator("[data-section=email]").click();
  const box = page.getByTestId("setting-email");
  await box.locator("[data-palette=smart]").click();
  // Réduire depuis la barre : la fenêtre est cachée mais pas effacée
  const bar = page.getByTestId("minimized-bar");
  await bar.getByRole("button", { name: /^Réduire Personnalisation/ }).click();
  await expect(box).toBeHidden();
  // La croix de la barre demande confirmation
  await bar.getByRole("button", { name: /^Fermer Personnalisation/ }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("Fermer quand même");
  await dialog.getByRole("button", { name: "Retour" }).click();
  // Restaurée : la palette choisie est toujours là
  await bar.getByRole("button", { name: /^Restaurer Personnalisation/ }).click();
  await expect(box.locator("[data-palette=smart]")).toHaveAttribute("aria-checked", "true");
  // Passer en mode Liste : confirmation, « Retour » reste en Mosaïque
  await page.getByRole("radio", { name: "Mode Liste" }).first().click();
  await expect(dialog).toContainText("Changer d'affichage quand même");
  await dialog.getByRole("button", { name: "Retour" }).click();
  await expect(bar).toBeVisible();
  await expect(box.locator("[data-palette=smart]")).toHaveAttribute("aria-checked", "true");
  // « Changer sans enregistrer » : passe en Liste ; revenir en Mosaïque ne redemande rien
  await page.getByRole("radio", { name: "Mode Liste" }).first().click();
  await dialog.getByRole("button", { name: "Changer sans enregistrer" }).click();
  await expect(page.getByTestId("open-screens-bar")).toBeVisible();
  await page.getByRole("radio", { name: "Mode Mosaïque" }).first().click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(bar).toBeVisible();
  expect(errors).toEqual([]);
});

test("Personnalisation se rouvre toujours sur Icônes (P2)", async ({ page, isMobile }) => {
  test.skip(isMobile, "Alt + F : clavier d'ordinateur");
  await page.goto("/?ecran=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.getByTestId("personalization-nav").locator("[data-section=bars]").click();
  await page.keyboard.press("Alt+f");
  await expect(page.getByTestId("personalization-content")).toHaveCount(0);
  await page.goto("/?ecran=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(page.getByTestId("personalization-content")).toHaveAttribute("data-section", "icons");
});
