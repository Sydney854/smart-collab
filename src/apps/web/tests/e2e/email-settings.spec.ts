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
