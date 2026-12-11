import { type Page, expect, test } from "@playwright/test";

/** Couleurs et icônes des événements (maquette « Texte et icônes » du 06/12/2026, onglets 4 et 5) : réglage de l'entreprise. */
test.beforeEach(async ({ context }) => {
  await context.clearCookies();
  // Ces tests partent du mode Liste (la Mosaïque est le mode par défaut depuis le 06/12/2026, testée à part)
  await context.addCookies([{ name: "sc-layout", value: "list", url: "http://localhost:3100" }]);
});

async function openSection(page: Page, section: "eventColors" | "eventIcons") {
  await page.goto("/?ecran=settings&rubrique=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.getByTestId("personalization-nav").locator(`[data-section=${section}]`).click();
}
const cssVar = (page: Page, name: string) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);

test("Couleurs d'événements : 7 types, contraste affiché, alerte Succès / Échec trop proches, enregistrement appliqué partout", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await openSection(page, "eventColors");
  const box = page.getByTestId("setting-event-colors");
  await expect(box.locator("[data-role]")).toHaveCount(7);
  await expect(box.locator("[data-scope=company]")).toHaveText("Entreprise");
  await expect(page.getByTestId("event-contrast-succes")).toContainText("Clair");
  // Couleurs d'origine, ajustement automatique actif : lisibles en clair comme en sombre (aucune fausse alerte)
  await expect(box.getByLabel("Trop pâle")).toHaveCount(0);
  await expect(box.getByLabel("Lisible")).toHaveCount(14);
  expect(await cssVar(page, "--sc-ev-succes")).toBe("#15803d");
  // Échec en vert : trop proche de Succès
  await page.getByTestId("event-color-echec").fill("#1f9d55");
  await expect(page.getByTestId("event-close-warning")).toBeVisible();
  await box.locator("[data-role=echec]").locator("[role=radio][data-color='#be123c']").click();
  await expect(page.getByTestId("event-close-warning")).toHaveCount(0);
  // Succès : autre vert proposé ; rien ne change dans l'application avant l'enregistrement
  await box.locator("[data-role=succes]").locator("[role=radio][data-color='#047857']").click();
  expect(await cssVar(page, "--sc-ev-succes")).toBe("#15803d");
  await page.getByTestId("events-save").click();
  await expect(page.getByText("Appliqué pour cette démonstration")).toBeVisible();
  expect(await cssVar(page, "--sc-ev-succes")).toBe("#047857");
  expect(await cssVar(page, "--sc-ev-echec")).toBe("#be123c");
  await expect(page.getByTestId("events-save")).toBeDisabled();
  expect(errors).toEqual([]);
});

test("Icônes d'événements : style, icône changée par la bibliothèque et la recherche, icône d'origine", async ({ page, isMobile }) => {
  await openSection(page, "eventIcons");
  const list = page.getByTestId("event-list");
  await expect(list.getByRole("radio")).toHaveCount(38);
  // Groupe « Stock et achats » puis Rupture de stock
  await page.getByTestId("setting-event-icons").getByRole("button", { name: "Stock et achats" }).click();
  await expect(list.getByRole("radio")).toHaveCount(6);
  await list.locator("[data-event=rupture]").click();
  // Téléphone : la bibliothèque s'ouvre en plein écran (décision E-5)
  if (isMobile) {
    const full = page.getByTestId("icon-library-full");
    await expect(full).toBeVisible();
    // Mesure après la fin de l'animation d'ouverture (le panneau grandit pendant quelques images)
    await expect.poll(async () => (await full.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual((page.viewportSize()?.width ?? 0) * 0.98);
    await expect.poll(async () => (await full.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual((page.viewportSize()?.height ?? 0) * 0.98);
    // La grille d'icônes descend jusqu'en bas de l'écran (pas de grand vide, 07/12/2026)
    const grid = await full.getByRole("radiogroup").boundingBox();
    expect((grid?.y ?? 0) + (grid?.height ?? 0)).toBeGreaterThan((page.viewportSize()?.height ?? 0) * 0.9);
  } else await expect(page.getByTestId("icon-library-full")).toHaveCount(0);
  await expect(list.locator("[data-event=rupture] [data-event-icon]")).toHaveAttribute("data-event-icon", "package-x");
  await page.getByTestId("icon-search").fill("camion");
  await expect(page.getByTestId("icon-library").locator("[data-icon]")).toHaveCount(1);
  await page.getByTestId("icon-library").locator("[data-icon=truck]").click();
  await expect(list.locator("[data-event=rupture] [data-event-icon]")).toHaveAttribute("data-event-icon", "truck");
  await page.getByTestId("icon-restore").click();
  await expect(list.locator("[data-event=rupture] [data-event-icon]")).toHaveAttribute("data-event-icon", "package-x");
  if (isMobile) {
    await page.getByTestId("icon-library-done").click();
    await expect(page.getByTestId("icon-library-full")).toHaveCount(0);
  }
  // Style Carré plein : l'illustration suit
  await page.getByTestId("setting-event-icon-style").locator("[data-value=carre]").click();
  await expect(page.getByTestId("event-icons-preview").locator("[data-icon-style=carre]").first()).toBeVisible();
  // Couleurs propres aux icônes
  await page.getByTestId("event-icons-linked").click();
  await expect(page.getByTestId("event-icon-color-succes")).toBeVisible();
  await page.getByTestId("events-save").click();
  await expect(page.getByText("Appliqué pour cette démonstration")).toBeVisible();
});

test("Journal d'audit : les étiquettes prennent l'icône et la couleur des événements", async ({ page }) => {
  await page.goto("/?ecran=settings&rubrique=audit");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  const badge = page.getByTestId("audit-event").locator("[data-event]").first();
  await expect(badge).toBeVisible();
  await expect(badge.locator("[data-event-icon]")).toHaveAttribute("data-icon-style", "douce");
  // Couleurs de la maquette B (démonstration du 11/12/2026) : Installation verte, Modification bleue, Création orangée, Désinstallation rouge
  const events = page.getByTestId("audit-event");
  await expect(events.filter({ hasText: "Installation" }).first().locator("[data-event]")).toHaveAttribute("data-event", "succes");
  await expect(events.filter({ hasText: "Modification" }).first().locator("[data-event]")).toHaveAttribute("data-event", "action");
  await expect(events.filter({ hasText: "Création" }).first().locator("[data-event]")).toHaveAttribute("data-event", "alerte");
  await expect(events.filter({ hasText: "Désinstallation" }).first().locator("[data-event]")).toHaveAttribute("data-event", "echec");
  await expect(events.filter({ hasText: "Création" }).first().locator("[data-event-icon]")).toHaveAttribute("data-event-icon", "circle-plus");
  // Chiffres des cartes en gras ; les échecs de connexion dans la couleur Échec
  await expect(page.locator("[data-kpi=fail] [data-warn]")).toHaveCSS("font-weight", "700");
});

test("Événements : rien ne déborde sur téléphone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "téléphone seulement");
  for (const s of ["eventColors", "eventIcons"] as const) {
    await openSection(page, s);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, s).toBeLessThanOrEqual(0);
  }
});

test("« Annuler les modifications » revient aux valeurs enregistrées (décision E-2)", async ({ page }) => {
  await openSection(page, "eventColors");
  const discard = page.getByTestId("events-discard");
  await expect(discard).toBeDisabled();
  await page.getByTestId("setting-event-colors").locator("[data-role=succes]").locator("[role=radio][data-color='#047857']").click();
  await expect(page.getByTestId("events-save")).toBeEnabled();
  await discard.click();
  await expect(page.getByTestId("events-save")).toBeDisabled();
  await expect(page.getByTestId("setting-event-colors").locator("[data-role=succes] [role=radio][data-color='#15803d']")).toHaveAttribute("aria-checked", "true");
});
