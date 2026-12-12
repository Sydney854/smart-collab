import { type Page, expect, test } from "@playwright/test";

/**
 * Produits et stocks en démonstration (maquette validée le 12/12/2026, fiches 05_UI_UX/maquettes/produits.*.md) :
 * 2 présentations au choix de l'entreprise, 3 écrans universels. Données fictives, rien n'est enregistré.
 */

const URL = "http://localhost:3100";

test.beforeEach(async ({ context }) => {
  await context.addCookies([{ name: "sc-layout", value: "list", url: URL }]);
});

async function openStock(page: Page) {
  await page.goto("/?ecran=stock");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(page.getByTestId("products-screen")).toBeVisible();
}
const screen = (page: Page) => page.getByTestId("products-screen");
const tab = (page: Page, name: string) => screen(page).getByRole("tab", { name, exact: true });

test("présentation A par défaut : tableau ou mosaïque, fiche en page avec historique filtrable", async ({ page }) => {
  await openStock(page);
  await expect(screen(page)).toHaveAttribute("data-presentation", "dreamserp");
  // Vue d'ensemble : ni Imprimer, ni Exporter, ni Ajouter
  await expect(page.getByTestId("products-overview")).toBeVisible();
  await expect(screen(page).getByRole("button", { name: /^(Imprimer|Exporter|Ajouter)/ })).toHaveCount(0);

  await tab(page, "Produits").click();
  await expect(screen(page).getByRole("heading", { name: "Produits" })).toBeVisible();
  await expect(screen(page).locator("tr[data-product]")).toHaveCount(10);
  await screen(page).getByRole("radio", { name: "Mosaïque" }).click();
  await expect(screen(page).locator("button[data-product]")).toHaveCount(26);
  await screen(page).getByRole("radio", { name: "Tableau" }).click();

  await screen(page).locator("tr[data-product]").first().click();
  await expect(page.getByTestId("product-sheet-a")).toBeVisible();
  await expect(page.getByTestId("product-sheet-a").getByRole("tab")).toHaveCount(7);
  await page.getByTestId("product-sheet-a").getByRole("tab", { name: "Historique" }).click();
  const history = page.getByTestId("product-history");
  await history.getByRole("button", { name: "Ventes (2)" }).click();
  await expect(history.locator("tbody tr")).toHaveCount(2);
  await history.getByRole("button", { name: "Corrections (1)" }).click();
  await expect(history.locator("tbody tr")).toHaveCount(1);
});

test("vue d'ensemble : une case du croisement ouvre le catalogue filtré, puis Retirer le filtre", async ({ page }) => {
  await openStock(page);
  await page.getByRole("gridcell", { name: /Classe A, rotation Rapide/ }).click();
  await expect(page.getByTestId("matrix-drill").locator("li")).toHaveCount(10);
  await page.getByRole("button", { name: "Ouvrir dans le catalogue" }).click();
  const banner = page.getByTestId("drill-banner");
  await expect(banner).toContainText("Classe A · Rapide");
  await expect(page.getByTestId("catalog-count")).toHaveText("10 références");
  await banner.getByRole("button", { name: "Retirer le filtre" }).click();
  await expect(banner).toHaveCount(0);
  await expect(page.getByTestId("catalog-count")).toHaveText("26 références");
});

test("présentation D : mosaïque seule, fiche à boutons rapides ; le choix reste après rechargement et se réinitialise", async ({ page }) => {
  await openStock(page);
  await page.getByTestId("presentation-picker").getByRole("radio", { name: /D ·/ }).click();
  await page.reload();
  await expect(screen(page)).toHaveAttribute("data-presentation", "terrain");
  await tab(page, "Produits").click();
  await expect(screen(page).getByRole("heading", { name: "Catalogue" })).toBeVisible();
  await expect(screen(page).getByRole("button", { name: "Scanner" })).toBeVisible();
  await expect(screen(page).getByRole("radio", { name: "Tableau" })).toHaveCount(0);
  await screen(page).locator("button[data-product]").first().click();
  const sheet = page.getByTestId("product-sheet-d");
  for (const name of ["Ajuster", "Transférer", "Commander", "Étiquette"]) await expect(sheet.getByRole("button", { name })).toBeVisible();
  await expect(sheet.locator("details[data-section]")).toHaveCount(7);
  // Étiquette : ouvre les étiquettes avec le produit dans la file
  await sheet.getByRole("button", { name: "Étiquette" }).click();
  await expect(page.getByTestId("label-queue").locator("[data-label-line]")).toHaveCount(1);
  // Une valeur inconnue est ignorée : retour à la présentation par défaut
  await page.evaluate(() => localStorage.setItem("sc-catalog-presentation:demo", "E"));
  await page.reload();
  await expect(screen(page)).toHaveAttribute("data-presentation", "dreamserp");
});

test("étiquettes : saisie au clavier, suppression par Suppr, fenêtre d'impression à 3 onglets", async ({ page, isMobile }) => {
  await openStock(page);
  await tab(page, "Étiquettes").click();
  const entry = page.getByTestId("label-entry");
  const product = entry.getByRole("combobox");
  for (const [q, n] of [["Robe", "3"], ["Bracelet", "12"], ["PRD-0420", "30"]]) {
    await product.fill(q);
    await product.press("Enter");
    await expect(entry.getByLabel("Quantité")).toBeFocused();
    await page.keyboard.type(n);
    await page.keyboard.press("Enter");
  }
  const queue = page.getByTestId("label-queue");
  await expect(queue.locator("[data-label-line]")).toHaveCount(3);
  await expect(screen(page).getByRole("button", { name: "Imprimer (45)" })).toBeVisible();
  // Pas de bouton corbeille
  await expect(screen(page).getByRole("button", { name: /Supprimer/ })).toHaveCount(0);
  await queue.locator("[data-label-line]").nth(0).click();
  // Ctrl + clic : plusieurs lignes (ordinateur) ; sur téléphone, une ligne à la fois
  if (isMobile) {
    await page.keyboard.press("Delete");
    await queue.locator("[data-label-line]").nth(0).click();
  } else await queue.locator("[data-label-line]").nth(1).click({ modifiers: ["ControlOrMeta"] });
  await page.keyboard.press("Delete");
  await expect(queue.locator("[data-label-line]")).toHaveCount(1);
  // Clic droit → Supprimer (ordinateur ; le téléphone n'a pas de clic droit)
  if (isMobile) {
    await queue.locator("[data-label-line]").first().click();
    await page.keyboard.press("Delete");
  } else {
    await queue.locator("[data-label-line]").first().click({ button: "right" });
    await page.getByRole("menuitem", { name: "Supprimer" }).click();
  }
  await expect(queue.locator("[data-label-line]")).toHaveCount(0);

  // Dates au bouton date Smart Collab, en jj/mm/aaaa (décision A2 du 12/12/2026) ; plus de champ de date du navigateur
  await expect(screen(page).locator('input[type="date"]')).toHaveCount(0);
  await expect(screen(page).getByRole("button", { name: "Date d'étiquetage : 12/12/2026" })).toBeVisible();
  await product.fill("Robe");
  await product.press("Enter");
  await page.keyboard.type("2");
  await entry.getByRole("button", { name: "Péremption : jj/mm/aaaa" }).click();
  await page.getByRole("button", { name: /20 décembre 2026/ }).click();
  await expect(entry.getByRole("button", { name: /^Péremption : 20\/12\/2026$/ })).toBeVisible();
  await entry.getByLabel("Quantité").press("Enter");
  await expect(queue.locator("[data-label-line]").first()).toContainText("20/12/2026");
  // « 1re étiquette » n'est plus sur l'écran : dans la fenêtre d'impression, format A4 seulement (décision A3)
  await expect(screen(page).getByRole("combobox", { name: /1ʳᵉ étiquette/ })).toHaveCount(0);
  await screen(page).getByRole("button", { name: /^Imprimer \(/ }).click();
  const win = page.getByTestId("print-window");
  await expect(win.locator("[data-label-tag]")).toHaveCount(2);
  await expect(win.getByRole("tab")).toHaveText(["Aperçu", "Imprimer", "Exporter"]);
  await expect(win.getByRole("combobox", { name: /1ʳᵉ étiquette/ })).toBeVisible();
  await win.getByRole("tab", { name: "Imprimer" }).click();
  await win.getByRole("button", { name: "Lancer l'impression" }).click();
  await expect(page.getByText(/Envoyé à .* \(démonstration\)/)).toBeVisible();
  await win.getByRole("tab", { name: "Exporter" }).click();
  for (const name of ["Duplicata", "Word", "Excel", "PDF", "HTML", "XML"]) await expect(win.getByRole("button", { name })).toBeVisible();
});

test("création : 4 étapes cliquables, champs obligatoires, marge calculée", async ({ page }) => {
  await openStock(page);
  await tab(page, "Produits").click();
  await screen(page).getByRole("button", { name: "Nouveau produit" }).click();
  await screen(page).getByRole("button", { name: "Saisir à la main" }).click();
  await screen(page).getByRole("button", { name: "Continuer" }).click();
  await expect(screen(page).getByText("Choisissez un fournisseur.")).toBeVisible();
  await screen(page).getByRole("button", { name: /Prix et marge/ }).click();
  await screen(page).locator("input[name=purchase]").fill("4000");
  await screen(page).locator("input[name=sale]").fill("11800");
  await expect(page.getByTestId("margin-box")).toContainText("Taux 150 %");
  await screen(page).getByRole("button", { name: /Stock et déclinaisons/ }).click();
  await expect(screen(page).getByRole("button", { name: "Créer et imprimer les étiquettes" })).toBeVisible();
  // Créer sans les champs obligatoires : retour à l'étape Informations
  await screen(page).getByRole("button", { name: "Créer le produit" }).click();
  await expect(screen(page).getByText("Saisissez la désignation.")).toBeVisible();
});

test("Personnalisation : choix de la présentation et retour au défaut", async ({ page }) => {
  await page.goto("/?ecran=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.getByTestId("personalization-nav").locator("[data-section=catalog]").click();
  const setting = page.getByTestId("setting-catalog");
  await setting.locator("[data-presentation=terrain]").click();
  await expect(setting.locator("[data-presentation=terrain]")).toHaveAttribute("aria-checked", "true");
  await setting.getByRole("button", { name: "Revenir à la présentation par défaut de Smart Collab" }).click();
  await expect(setting.locator("[data-presentation=dreamserp]")).toHaveAttribute("aria-checked", "true");
});

test("anglais, thème sombre : aucun débordement, aucun texte français, aucune erreur dans la console (contrôle qualité du 12/12/2026)", async ({ page, context }) => {
  await context.addCookies(
    [["NEXT_LOCALE", "en"], ["sc-theme", "dark"]].map(([name, value]) => ({ name, value, url: URL })),
  );
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await openStock(page);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const check = async () => {
    const [scroll, width] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    expect(scroll).toBeLessThanOrEqual(width);
    await expect(screen(page)).not.toContainText(/Vue d'ensemble|Étiquettes|Produits|tous les sites/);
  };
  await check();
  await tab(page, "Products").click();
  await check();
  await page.locator("[data-product]").first().click();
  await check();
  await tab(page, "Labels").click();
  await check();
  expect(errors).toEqual([]);
});
