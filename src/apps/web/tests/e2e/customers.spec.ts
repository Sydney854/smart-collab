import { type Page, expect, test } from "@playwright/test";

/**
 * Module Clients en démonstration (maquette validée le 15/12/2026, sans le sous-onglet Affaires) :
 * Vue d'ensemble, Répertoire avec fiche et performance, Segmentation, Relances et tâches. Données fictives.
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

async function openCustomers(page: Page) {
  await page.goto("/?ecran=customers");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(page.getByTestId("customers-screen")).toBeVisible();
}
const screen = (page: Page) => page.getByTestId("customers-screen");
const tab = (page: Page, name: string) => screen(page).getByRole("tab", { name, exact: true });
const num = (s: string) => Number(s.replace(/\D/g, ""));

test("4 onglets, vue d'ensemble : cartes, comparateur, « À traiter » filtre le tableau", async ({ page }) => {
  await openCustomers(page);
  await expect(page.getByTestId("customers-demo-banner")).toHaveCount(0);
  await expect(screen(page).getByRole("tablist").first().getByRole("tab")).toHaveText(["Vue d'ensemble", "Répertoire clients", "Segmentation", "Relances et tâches"]);
  const ov = page.getByTestId("customers-overview");
  await expect(ov.locator("[data-kpi]")).toHaveCount(4);
  await expect(page.getByTestId("customers-todo").locator("[data-focus]")).toHaveCount(4);
  const rows = ov.locator("tbody tr[data-customer]");
  await expect(rows).toHaveCount(15);
  // Comparateur : au moins une étoile
  await expect(ov.locator("[data-best]").first()).toBeVisible();
  // Un focus filtre le tableau ; la pastille le retire
  await page.getByTestId("customers-todo").locator("[data-focus]").first().getByRole("button").click();
  await expect(page.getByTestId("focus-chip")).toBeVisible();
  await page.getByTestId("focus-chip").getByRole("button").click();
  await expect(page.getByTestId("focus-chip")).toHaveCount(0);
  await expect(rows).toHaveCount(15);
  // « Voir les clients » : répertoire complet
  await page.getByTestId("see-directory").click();
  await expect(page.getByTestId("customers-directory").locator("tr[data-customer]")).toHaveCount(48);
});

test("répertoire : recherche, mosaïque, fiche, Ajuster, archivage avec motif, nouveau client", async ({ page }) => {
  await openCustomers(page);
  await tab(page, "Répertoire clients").click();
  const dir = page.getByTestId("customers-directory");
  await expect(dir.locator("[data-kpi]")).toHaveCount(5);
  await expect(dir.locator("tr[data-customer]")).toHaveCount(48);
  await page.getByTestId("customer-search").fill("C0007");
  await expect(dir.locator("tr[data-customer]")).toHaveCount(1);
  await page.getByTestId("customer-search").fill("");
  // Tri par en-tête : nom croissant, puis décroissant ; retour au CA décroissant
  const names = () => dir.locator("tr[data-customer] td:nth-child(2) b").allInnerTexts();
  await dir.locator("[data-sort=name]").click();
  const asc = await names();
  expect(asc).toEqual([...asc].sort((a, b) => a.localeCompare(b, "fr")));
  await expect(dir.locator("th[aria-sort=ascending] [data-sort=name]")).toBeVisible();
  await dir.locator("[data-sort=name]").click();
  expect(await names()).toEqual([...asc].reverse());
  await dir.locator("[data-sort=revenue]").click();
  await expect(dir.locator("tr[data-customer]")).toHaveCount(48);
  await dir.getByRole("button", { name: "Mosaïque" }).click();
  await expect(page.getByTestId("customer-mosaic").locator("li")).toHaveCount(48);
  await dir.getByRole("button", { name: "Liste" }).click();

  // Fiche : 5 onglets, Documents grisé, Ajuster grisé tant que rien ne change
  await dir.locator("tr[data-customer=C0003]").click();
  const sheet = page.getByTestId("customer-sheet");
  await expect(sheet).toHaveAttribute("data-customer", "C0003");
  await expect(page.getByTestId("customer-adjust")).toBeDisabled();
  await expect(sheet.getByRole("tab", { name: "Documents" })).toBeDisabled();
  await sheet.getByRole("tab", { name: "Coordonnées" }).click();
  await sheet.locator("[data-field=district] input").fill("Plateau");
  await page.getByTestId("customer-adjust").click();
  await expect(page.getByText(/^Fiche de « .+ » ajustée$/)).toBeVisible();
  // E-mail incorrect : refusé
  await sheet.locator("[data-field=email] input").fill("pas-un-mail");
  await page.getByTestId("customer-adjust").click();
  await expect(sheet.locator("[data-field=email]")).toContainText("Adresse e-mail incorrecte.");
  await page.getByTestId("customer-back").click();
  await page.getByRole("button", { name: "Quitter sans valider" }).click();
  await expect(dir).toBeVisible();

  // Archiver : motif obligatoire, puis le client rejoint « archivés »
  await dir.locator("tr[data-customer=C0048]").click();
  await page.getByTestId("customer-archive").click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm.getByRole("button", { name: "Archiver" })).toBeDisabled();
  await confirm.getByRole("textbox").fill("Doublon de fiche");
  await confirm.getByRole("button", { name: "Archiver" }).click();
  await expect(page.getByTestId("customer-restore")).toBeVisible();
  await sheet.getByRole("tab", { name: "Historique" }).click();
  await expect(page.getByTestId("customer-history")).toContainText("Doublon de fiche");
  await page.getByTestId("customer-back").click();
  await expect(dir.locator("tr[data-customer]")).toHaveCount(47);
  await expect(page.getByTestId("customer-archived")).toContainText("1 client archivé");

  // Nouveau client : code C0049, nom obligatoire
  await page.getByTestId("customer-new").click();
  const dlg = page.getByTestId("customer-new-dialog");
  await expect(dlg).toContainText("C0049");
  await page.getByTestId("new-submit").click();
  await expect(dlg.locator("[aria-invalid=true]")).toHaveCount(1);
  await page.getByTestId("new-first-name").fill("Awa");
  await page.getByTestId("new-last-name").fill("Test");
  await page.getByTestId("new-submit").click();
  await expect(sheet).toHaveAttribute("data-customer", "C0049");
});

test("performance : 4 pastilles, détail d'un ticket (total = somme des lignes), portefeuille", async ({ page }) => {
  await openCustomers(page);
  await tab(page, "Répertoire clients").click();
  await page.getByTestId("customers-directory").locator("tr[data-customer]").first().click();
  const perf = page.getByTestId("customer-performance");
  await expect(perf.getByRole("tab")).toHaveText(["Insight", "Achats", "Portefeuille", "Best seller"]);
  await expect(page.getByTestId("perf-insight")).toBeVisible();
  await perf.getByRole("tab", { name: "Achats" }).click();
  const tickets = page.getByTestId("tickets-table").locator("tr[data-ticket]");
  expect(await tickets.count()).toBeGreaterThan(0);
  await tickets.first().click();
  await expect(page.getByTestId("ticket-dialog")).toBeVisible();
  const amounts = await page.getByTestId("ticket-lines").locator("tbody td:last-child").allInnerTexts();
  expect(amounts.reduce((a, s) => a + num(s), 0)).toBe(num(await page.getByTestId("ticket-total").innerText()));
  await page.keyboard.press("Escape");
  await perf.getByRole("tab", { name: "Portefeuille" }).click();
  await expect(page.getByTestId("wallet-moves")).toBeVisible();
  await perf.getByRole("tab", { name: "Best seller" }).click();
});

test("segmentation et relances : une ligne ouvre le répertoire filtré, tâche créée puis terminée", async ({ page }) => {
  await openCustomers(page);
  await tab(page, "Segmentation").click();
  const seg = page.getByTestId("customers-segmentation");
  const vip = seg.locator("tr[data-segment=vip]");
  const count = num(await vip.locator("td").nth(2).innerText());
  expect(count).toBe(5);
  // « Occasionnel » est un segment visible, même vide ; valeurs de démonstration signalées
  await expect(seg.locator("tr[data-segment]")).toHaveCount(8);
  await expect(seg.locator("tr[data-segment=occasional] td").nth(2)).toHaveText("0");
  await expect(page.getByTestId("segmentation-demo-values")).toBeVisible();
  // Couleurs des étiquettes : Prospect orange par défaut, VIP passe en rouge puis retour aux couleurs par défaut
  const colors = page.getByTestId("segmentation-colors");
  await expect(colors.locator("[data-segment-color=prospect] span").first()).toHaveClass(/bg-orange-l/);
  await colors.getByRole("combobox", { name: "Couleur de l'étiquette « VIP »" }).click();
  await page.getByRole("option", { name: "Rouge" }).click();
  await expect(vip.locator("td").first().locator("span")).toHaveClass(/bg-red-l/);
  await expect(page.getByTestId("segment-colors-duplicate")).toHaveCount(0);
  await colors.getByRole("combobox", { name: "Couleur de l'étiquette « Fidèle »" }).click();
  await page.getByRole("option", { name: "Rouge" }).click();
  await expect(page.getByTestId("segment-colors-duplicate")).toContainText("VIP, Fidèle");
  // Le choix est gardé après rechargement de la page
  await page.reload();
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await tab(page, "Segmentation").click();
  await expect(vip.locator("td").first().locator("span")).toHaveClass(/bg-red-l/);
  await page.getByTestId("segment-colors-reset").click();
  await expect(vip.locator("td").first().locator("span")).toHaveClass(/bg-purple-l/);
  await expect(page.getByTestId("segment-colors-reset")).toBeDisabled();
  await vip.click();
  await expect(page.getByTestId("customers-directory").locator("tr[data-customer]")).toHaveCount(5);

  await tab(page, "Relances et tâches").click();
  const fu = page.getByTestId("customers-followups");
  await expect(page.getByTestId("followup-targets").locator("[data-target]")).toHaveCount(6);
  const tasks = fu.locator("tr[data-task]");
  const before = await tasks.count();
  await page.getByTestId("task-new").click();
  await page.getByTestId("task-submit").click();
  await expect(page.getByTestId("task-new-dialog")).toContainText("3");
  await page.getByTestId("task-title").fill("Appeler les clients à risque");
  await page.getByTestId("task-submit").click();
  await expect(tasks).toHaveCount(before + 1);
  const last = tasks.last();
  await expect(last).toContainText("Appeler les clients à risque");
  await last.getByRole("button").click();
  await expect(last).toHaveClass(/text-muted-foreground/);
});

test("anglais et sombre, puis téléphone : aucun débordement horizontal sur les 4 onglets et la fiche", async ({ page, context }) => {
  await context.addCookies([["NEXT_LOCALE", "en"], ["sc-theme", "dark"]].map(([name, value]) => ({ name, value, url: "http://localhost:3100" })));
  await page.goto("/?ecran=customers");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(screen(page).getByRole("tablist").first().getByRole("tab")).toHaveText(["Overview", "Customer directory", "Segmentation", "Follow-ups and tasks"]);
  const fits = async () => {
    const [scroll, width] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    expect(scroll).toBeLessThanOrEqual(width);
  };
  await fits();
  for (const name of ["Customer directory", "Segmentation", "Follow-ups and tasks"]) {
    await tab(page, name).click();
    await fits();
  }
  await tab(page, "Customer directory").click();
  await page.getByTestId("customers-directory").locator("tr[data-customer]").first().click();
  await expect(page.getByTestId("customer-sheet")).toBeVisible();
  await expect(page.getByTestId("customer-sheet")).not.toContainText(/Répertoire|Coordonnées|Préférences|Historique/);
  await fits();
});
