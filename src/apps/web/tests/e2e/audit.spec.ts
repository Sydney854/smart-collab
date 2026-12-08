import { expect, test } from "@playwright/test";

/**
 * Journal d'audit (lot 1, étape 7.2) en démonstration sans connexion (journal fictif) :
 * Paramètres → Sécurité, fil du temps, compteurs cliquables, choix des dates, échecs surlignés, détail avant / après.
 */
async function openAudit(page: import("@playwright/test").Page) {
  await page.goto("/?ecran=settings");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.getByRole("heading", { name: "Sécurité" }).waitFor();
  await page.locator("[data-open=audit]").click();
  await expect(page.getByRole("heading", { level: 1, name: "Journal d'audit" })).toBeVisible();
  await expect(page.getByTestId("audit-timeline")).toBeVisible();
}

test("Paramètres → Sécurité ouvre le Journal d'audit, ni menu ni tuile", async ({ page, context, isMobile }) => {
  if (!isMobile) {
    await page.goto("/");
    await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
    await expect(page.getByRole("button", { name: "Journal d'audit", exact: true })).toHaveCount(0);
    await context.addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
    await page.reload();
    await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
    await expect(page.locator("[data-tile=audit]")).toHaveCount(0);
    await context.clearCookies();
    // Ces tests partent du mode Liste (la Mosaïque est le mode par défaut depuis le 06/12/2026, testée à part)
    await context.addCookies([{ name: "sc-layout", value: "list", url: "http://localhost:3100" }]);
  }
  await openAudit(page);
  await expect(page.getByText("Démonstration : journal fictif.")).toBeVisible();
  // Sous-titre validé le 04/12/2026 : entreprise · réservé aux administrateurs
  await expect(page.getByTestId("audit-subtitle")).toHaveText("Boutique Démo Cocody · réservé aux administrateurs");
});

test("Fil du temps : actions du jour, détail avant / après, recherche", async ({ page }) => {
  await openAudit(page);
  await expect(page.getByRole("region", { name: "Aujourd'hui" })).toBeVisible();
  const events = page.getByTestId("audit-event");
  // 7 derniers jours : les actions fictives de plus de 7 jours ne sont pas là
  await expect(events).toHaveCount(8);
  await expect(page.getByText("Application installée · CRM & Clients")).toBeVisible();
  await expect(page.getByText("Pont activé · Point de vente ↔ CRM & Clients")).toBeVisible();
  // Détail avant → après
  await events.filter({ hasText: "Profils d'une personne modifiés" }).getByRole("button").click();
  // « Par » : la personne avec son profil
  await expect(page.getByText("Awa Koné (Administrateur)")).toBeVisible();
  const diff = page.getByTestId("audit-diff");
  await expect(diff).toContainText("Magasinier");
  await expect(diff).toContainText("Caissier");
  // Profil gardé au moment de l'action (Koffi était Gérant, il est Administrateur aujourd'hui)
  await events.filter({ hasText: "Masque de champ modifié" }).getByRole("button").click();
  await expect(page.getByText("Koffi Yao (Gérant)")).toBeVisible();
  // Recherche
  await page.getByRole("textbox", { name: /Rechercher/ }).fill("transferts");
  await expect(events).toHaveCount(1);
  await expect(events.first()).toContainText("Application désinstallée");
});

test("Compteurs : « échecs de connexion » passe aux Connexions, échecs surlignés", async ({ page }) => {
  await openAudit(page);
  const fail = page.locator("[data-kpi=fail]");
  await expect(fail).toContainText("3");
  await fail.click();
  await expect(fail).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("tab", { name: /Connexions/ })).toHaveAttribute("aria-selected", "true");
  const events = page.getByTestId("audit-event");
  await expect(events).toHaveCount(3);
  await expect(page.locator("[data-testid=audit-event][data-fail=true]")).toHaveCount(3);
  // Motif des échecs sous la ligne (ajustement validé le 04/12/2026)
  await expect(page.getByTestId("audit-reason").filter({ hasText: "Mot de passe incorrect" })).toHaveCount(2);
  await expect(page.getByTestId("audit-reason").filter({ hasText: "5 échecs : compte bloqué 15 min" })).toHaveCount(1);
  // Second clic : le filtre est retiré, les connexions réussies réapparaissent
  await fail.click();
  await expect(events).toHaveCount(7);
  // « personnes actives » ouvre la liste des personnes
  await page.locator("[data-kpi=people]").click();
  await expect(page.getByRole("option", { name: "Mariam Diallo" })).toBeVisible();
});

test("Choix des dates « du … au » : Aujourd'hui seulement", async ({ page }) => {
  await openAudit(page);
  await page.getByTestId("audit-screen").getByTestId("range-shortcut").selectOption("today");
  await expect(page.getByTestId("audit-timeline")).toBeVisible();
  await expect(page.getByRole("region", { name: "Hier" })).toHaveCount(0);
  // Le compteur suit la période : il compte exactement les actions affichées
  const shown = await page.getByTestId("audit-event").count();
  await expect(page.locator("[data-kpi=actions] span").first()).toHaveText(String(shown));
});

test("Journal à 390 px, en anglais et en sombre : sans erreur, sans débordement, sans texte français", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errors.push(m.text()));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.context().addCookies(
    [
      ["sc-theme", "dark"],
      ["NEXT_LOCALE", "en"],
    ].map(([name, value]) => ({ name, value, url: "http://localhost:3100" })),
  );
  await page.goto("/?ecran=audit");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const screen = page.getByTestId("audit-screen");
  await expect(screen.getByRole("heading", { level: 1, name: "Audit log" })).toBeVisible();
  await expect(screen.getByTestId("audit-timeline")).toBeVisible();
  await expect(screen.getByText("Demo: sample log.")).toBeVisible();
  for (const fr of ["Journal d'audit", "Connexions", "échecs de connexion", "Aujourd'hui", "Rechercher"]) await expect(screen.getByText(fr, { exact: false })).toHaveCount(0);
  await expect(screen.getByTestId("audit-subtitle")).toHaveText("Boutique Démo Cocody · administrators only");
  // Onglet Connexions, échecs : motifs en anglais
  await screen.locator("[data-kpi=fail]").click();
  await expect(screen.getByTestId("audit-reason").filter({ hasText: "Wrong password" })).toHaveCount(2);
  await expect(screen.getByTestId("audit-reason").filter({ hasText: "5 failures: account locked 15 min" })).toHaveCount(1);
  const [scroll, width] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  expect(scroll).toBeLessThanOrEqual(width);
  // Dates « Du » et « Au » entières sur téléphone : elles passent à la ligne au lieu d'être coupées (06/12/2026)
  const picker = await screen.getByTestId("range-picker").boundingBox();
  for (const id of ["range-from", "range-to"]) {
    const b = await screen.getByTestId(id).boundingBox();
    expect(b!.x + b!.width).toBeLessThanOrEqual(picker!.x + picker!.width + 1);
  }
  expect(errors).toEqual([]);
});

test("la ligne nomme le droit ou le champ changé, comme la maquette B (décision du 08/12/2026)", async ({ page }) => {
  await openAudit(page);
  await expect(page.getByTestId("audit-timeline")).toContainText("Droit modifié · Profil Caissier · Voir les applications");
  await expect(page.getByTestId("audit-timeline")).toContainText("Masque de champ modifié · Prix d'achat · Caissier");
});
