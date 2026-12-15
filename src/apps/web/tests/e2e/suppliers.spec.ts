import { type Page, expect, test } from "@playwright/test";

/**
 * Module Fournisseurs en démonstration (maquette validée le 14/12/2026, 05_UI_UX/maquettes/suppliers.overview.md) :
 * Vue d'ensemble, Répertoire, fiche et performance. Données fictives, rien n'est enregistré.
 */

// Aucune erreur dans la console pendant les parcours
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  (page as Page & { _scErrors?: string[] })._scErrors = errors;
});
test.afterEach(async ({ page }) => {
  expect((page as Page & { _scErrors?: string[] })._scErrors ?? []).toEqual([]);
});

async function openSuppliers(page: Page) {
  await page.goto("/?ecran=suppliers");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(page.getByTestId("suppliers-screen")).toBeVisible();
}
const screen = (page: Page) => page.getByTestId("suppliers-screen");
const tab = (page: Page, name: string) => screen(page).getByRole("tab", { name, exact: true });

test("vue d'ensemble : cartes, classement, comparateur, « À traiter » filtre le tableau", async ({ page }) => {
  await openSuppliers(page);
  await expect(page.getByTestId("suppliers-demo-banner")).toHaveCount(0);
  const ov = page.getByTestId("suppliers-overview");
  await expect(ov.locator("[data-kpi]")).toHaveCount(4);
  await expect(page.getByTestId("range-shortcut")).toBeVisible();
  await expect(page.getByTestId("suppliers-ranking").locator("li")).toHaveCount(8);
  const table = page.getByTestId("suppliers-performance-table");
  await expect(table.locator("tr[data-supplier]")).toHaveCount(12);
  // Filtre Dépôt-vente : 5 déposants
  await ov.getByRole("button", { name: "Dépôt-vente", exact: true }).click();
  await expect(table.locator("tr[data-supplier]")).toHaveCount(5);
  await ov.getByRole("button", { name: "Tous", exact: true }).click();
  // « Sans produit » : un seul fournisseur, puis on retire le filtre
  await page.locator("[data-focus=noProduct]").getByRole("button").click();
  await expect(page.getByTestId("focus-chip")).toBeVisible();
  await expect(table.locator("tr[data-supplier]")).toHaveCount(1);
  await page.getByTestId("focus-chip").getByRole("button").click();
  await expect(table.locator("tr[data-supplier]")).toHaveCount(12);
  // Tri par nom (croissant)
  await table.locator("[data-sort=name]").click();
  await expect(table.locator("tr[data-supplier]").first()).toContainText("Atelier Nova");
  // Comparateur : la liste est au-dessus de chaque cadre ; une étoile par ligne au moins
  await expect(page.getByTestId("suppliers-compare").locator("[data-best]").first()).toBeVisible();
  // Clic sur un nom = fiche
  await table.getByRole("button", { name: "Comptoir Sahel" }).click();
  await expect(page.getByTestId("supplier-sheet")).toHaveAttribute("data-supplier", "F003");
});

test("répertoire : liste et mosaïque, fiche, Ajuster, archivage avec motif, nouveau fournisseur", async ({ page }) => {
  await openSuppliers(page);
  await tab(page, "Répertoire fournisseurs").click();
  const dir = page.getByTestId("suppliers-directory");
  await expect(dir.locator("[data-kpi]")).toHaveCount(5);
  await expect(dir.locator("tr[data-supplier]")).toHaveCount(12);
  await page.getByTestId("supplier-search").fill("savane");
  await expect(dir.locator("tr[data-supplier]")).toHaveCount(1);
  await page.getByTestId("supplier-search").fill("");
  await dir.getByRole("button", { name: "Mosaïque" }).click();
  await expect(page.getByTestId("supplier-mosaic").locator("li")).toHaveCount(12);
  await dir.getByRole("button", { name: "Liste" }).click();

  // Fiche d'un déposant (Maison Akwaba, F002) : conditions du dépôt-vente
  await dir.locator("tr[data-supplier=F002]").click();
  const sheet = page.getByTestId("supplier-sheet");
  await expect(sheet).toBeVisible();
  await expect(page.getByTestId("supplier-adjust")).toBeDisabled();
  await sheet.getByRole("tab", { name: "Conditions" }).click();
  await expect(sheet).toContainText("Prix de cession par article");
  await expect(sheet.getByRole("tab", { name: "Documents" })).toBeDisabled();
  // Changer la ville puis Ajuster
  await sheet.getByRole("tab", { name: "Coordonnées" }).click();
  await sheet.locator("[data-field=city] input").fill("Yamoussoukro");
  await expect(page.getByTestId("supplier-adjust")).toBeEnabled();
  await page.getByTestId("supplier-adjust").click();
  await expect(page.getByText("Fiche de « Maison Akwaba » ajustée")).toBeVisible();
  await expect(sheet).toContainText("F002 · Yamoussoukro");
  // E-mail incorrect : refusé, message sous la case
  await sheet.locator("[data-field=email] input").fill("pas-un-mail");
  await page.getByTestId("supplier-adjust").click();
  await expect(sheet.locator("[data-field=email]")).toContainText("Adresse e-mail incorrecte.");

  // Quitter sans valider : confirmation
  await page.getByTestId("supplier-back").click();
  await page.getByRole("button", { name: "Quitter sans valider" }).click();
  await expect(dir).toBeVisible();

  // Archiver : motif obligatoire
  await dir.locator("tr[data-supplier=F012]").click();
  await page.getByTestId("supplier-archive").click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm.getByRole("button", { name: "Archiver" })).toBeDisabled();
  await confirm.getByRole("textbox").fill("Ne livre plus");
  await confirm.getByRole("button", { name: "Archiver" }).click();
  await expect(sheet).toContainText("Motif : Ne livre plus");
  await sheet.getByRole("tab", { name: "Historique" }).click();
  await expect(page.getByTestId("supplier-history")).toContainText("Archivage · Ne livre plus");
  await page.getByTestId("supplier-back").click();
  await expect(dir.locator("tr[data-supplier]")).toHaveCount(11);
  await expect(page.getByTestId("supplier-archived")).toContainText("1 fournisseur archivé");

  // Nouveau fournisseur : code F013 attribué
  await page.getByTestId("supplier-new").click();
  const dlg = page.getByTestId("supplier-new-dialog");
  await expect(dlg).toContainText("F013");
  await page.getByTestId("new-submit").click();
  await expect(dlg).toContainText("Le nom doit compter de 2 à 120 caractères.");
  await page.getByTestId("new-name").fill("Atelier Test");
  await page.getByTestId("new-submit").click();
  await expect(sheet).toHaveAttribute("data-supplier", "F013");
});

test("performance : 4 pastilles, détail d'un règlement (total = somme des lignes)", async ({ page }) => {
  await openSuppliers(page);
  await tab(page, "Répertoire fournisseurs").click();
  await page.getByTestId("suppliers-directory").locator("tr[data-supplier=F004]").click();
  const perf = page.getByTestId("supplier-performance");
  await expect(perf.getByRole("tab")).toHaveText(["Insight", "Règlement", "Stock et classement", "Best seller"]);
  await expect(page.getByTestId("perf-insight").locator("[data-kpi]")).toHaveCount(6);
  await perf.getByRole("tab", { name: "Règlement" }).click();
  await expect(page.getByTestId("perf-conditions")).toContainText("le 10 du mois suivant");
  const rows = page.getByTestId("payments-table").locator("tr[data-piece]");
  await expect(rows).toHaveCount(12);
  await rows.first().click();
  const dlg = page.getByTestId("payment-dialog");
  await expect(dlg).toBeVisible();
  const amounts = await page.getByTestId("payment-lines").locator("tbody td:last-child").allInnerTexts();
  const num = (s: string) => Number(s.replace(/\D/g, ""));
  expect(amounts.reduce((a, s) => a + num(s), 0)).toBe(num(await page.getByTestId("payment-total").innerText()));
  await page.keyboard.press("Escape");
  await perf.getByRole("tab", { name: "Stock et classement" }).click();
  await expect(page.getByTestId("perf-stock")).toBeVisible();
  await perf.getByRole("tab", { name: "Best seller" }).click();
  await expect(page.getByTestId("perf-best").locator("tbody tr")).toHaveCount(8);
});
