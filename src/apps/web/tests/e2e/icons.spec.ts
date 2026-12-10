import { type Page, expect, test } from "@playwright/test";

/** Icônes des modules, Paramètres → Personnalisation, App Store, assistant (05_UI_UX/ICONES_MODULES.md). */

test.beforeEach(async ({ context }) => {
  await context.clearCookies();
  // Ces tests partent du mode Liste (la Mosaïque est le mode par défaut depuis le 06/12/2026, testée à part)
  await context.addCookies([{ name: "sc-layout", value: "list", url: "http://localhost:3100" }]);
});

async function open(page: Page, path = "/", cookies: Record<string, string> = {}) {
  await page.context().addCookies(Object.entries(cookies).map(([name, value]) => ({ name, value, url: "http://localhost:3100" })));
  await page.goto(path);
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
}

test("mosaïque : cadre autour de l'icône seule, nom dessous, sans description, Multicolore et Ivoire par défaut (décision du 10/12/2026)", async ({ page }) => {
  await open(page, "/", { "sc-layout": "mosaic" });
  const tile = page.locator("[data-tile=sales]");
  await expect(tile.locator("[data-slot=tile-frame] svg[data-module=sales]")).toHaveAttribute("data-icon-style", "multi");
  await expect(tile.locator("[data-slot=tile-frame] svg[data-module=sales]")).toHaveAttribute("data-palette", "ivoire");
  await expect(tile).toHaveText("Ventes");
  const frame = (await tile.locator("[data-slot=tile-frame]").boundingBox())!;
  const name = (await tile.getByText("Ventes").boundingBox())!;
  expect(name.y).toBeGreaterThan(frame.y + frame.height - 1);
});

test("Paramètres → Personnalisation : le style choisi s'applique aux tuiles et reste après rechargement", async ({ page }) => {
  await open(page, "/?ecran=personalization");
  // Six styles, Multicolore coché par défaut (décision du 10/12/2026)
  await expect(page.getByTestId("setting-style").getByRole("radio")).toHaveCount(6);
  await expect(page.getByTestId("setting-style").getByRole("radio", { name: /B · Multicolore/ })).toHaveAttribute("aria-checked", "true");
  await page.getByTestId("setting-style").getByRole("radio", { name: /D · Contour teinté/ }).click();
  await expect(page.getByTestId("setting-style").getByRole("radio", { name: /D · Contour teinté/ })).toHaveAttribute("aria-checked", "true");
  await page.context().addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await page.goto("/");
  await expect(page.locator("[data-tile=stock] svg[data-module=stock]")).toHaveAttribute("data-icon-style", "duo");
});

test("Paramètres → Personnalisation : la palette choisie s'applique aux tuiles et reste après rechargement", async ({ page }) => {
  await open(page, "/?ecran=personalization");
  const group = page.getByTestId("setting-palette");
  await expect(group.getByRole("radio")).toHaveCount(3);
  await expect(group.getByRole("radio", { name: /Ivoire/ })).toHaveAttribute("aria-checked", "true");
  await group.getByRole("radio", { name: /Éclat/ }).click();
  await expect(group.getByRole("radio", { name: /Éclat/ })).toHaveAttribute("aria-checked", "true");
  await page.context().addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await page.goto("/");
  await expect(page.locator("[data-tile=sales] svg[data-module=sales]")).toHaveAttribute("data-palette", "eclat");
});

test("Paramètres → Personnalisation : la taille change les tuiles ; sur téléphone elle reste Moyenne", async ({ page, isMobile }) => {
  await open(page, "/?ecran=personalization");
  await page.getByTestId("setting-size").getByRole("radio", { name: /Très grande/ }).click();
  await page.context().addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await page.goto("/");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  const icon = (await page.locator("[data-tile=dashboard] svg[data-module]").boundingBox())!;
  // Très grande = 88 px ; ramenée à Moyenne (56 px) sous 560 px de large
  expect(Math.round(icon.width)).toBe(isMobile ? 56 : 88);
});

test("un réglage hors liste est ignoré", async ({ page }) => {
  await open(page, "/", { "sc-layout": "mosaic", "sc-icon-style": "toString", "sc-icon-size": "énorme" });
  await expect(page.locator("[data-tile=sales] svg[data-module=sales]")).toHaveAttribute("data-icon-style", "multi");
});

test("Mosaïque : une tuile par module seulement (pas de tuile pour l'assistant de démonstration)", async ({ page }) => {
  await open(page, "/", { "sc-layout": "mosaic" });
  await expect(page.locator("[data-tile=settings]")).toBeVisible();
  await expect(page.locator("[data-tile=setup]")).toHaveCount(0);
  await expect(page.locator("[data-tile=components]")).toHaveCount(0);
  await expect(page.locator("[data-tile] svg[data-module]")).toHaveCount(await page.locator("[data-tile]").count());
});

test("App Store : statuts Toujours actif, Installée, À venir", async ({ page }) => {
  await open(page, "/?ecran=apps");
  await expect(page.locator("[data-app=dashboard]")).toContainText("Toujours actif");
  await expect(page.locator("[data-app=sales]")).toContainText("Installée");
  const payroll = page.locator("[data-app=hr-payroll]");
  await expect(page.locator("[data-app=settings]")).toContainText("Toujours actif");
  // Module pas encore construit : « À venir », sans bouton Installer
  await expect(payroll.locator("[data-status=upcoming]")).toHaveText("À venir");
  await expect(payroll.getByRole("button")).toHaveCount(0);
  // Dans la démonstration, tous les modules déjà construits sont installés : aucun bouton Installer
  await expect(page.locator("[data-app] button", { hasText: "Installer" })).toHaveCount(0);
});

test("assistant, proposition 1 : cocher au clic et au clavier, socle non modifiable", async ({ page }) => {
  await open(page, "/?ecran=setup");
  const count = page.getByTestId("wizard-count");
  await expect(count).toHaveText("6 modules choisis");
  // Pas de sélecteur de présentation dans l'assistant (réglé dans Paramètres → Personnalisation)
  await expect(page.getByRole("radio", { name: /Proposition/ })).toHaveCount(0);
  await expect(page.locator("div[data-module=settings]")).toContainText("Toujours actif");
  const finance = page.locator("[data-module=finance][role=checkbox]");
  await expect(finance).toHaveAttribute("aria-checked", "false");
  await finance.click();
  await expect(finance).toHaveAttribute("aria-checked", "true");
  await expect(count).toHaveText("7 modules choisis");
  await finance.focus();
  await page.keyboard.press("Space");
  await expect(finance).toHaveAttribute("aria-checked", "false");
  // Socle : pas une case à cocher, toujours actif
  await expect(page.locator("[data-module=dashboard][role=checkbox]")).toHaveCount(0);
  await expect(page.locator("div[data-module=dashboard]")).toContainText("Toujours actif");
  // Modules pas encore construits : « À venir », non cochables
  const payroll = page.locator("div[data-module=hr-payroll]");
  await expect(payroll).toContainText("À venir");
  await expect(page.locator("[data-module=hr-payroll][role=checkbox]")).toHaveCount(0);
  await payroll.click();
  await expect(count).toHaveText("6 modules choisis");
});

test("assistant, proposition 2 : cartes et récapitulatif « Votre sélection »", async ({ page }) => {
  await open(page, "/?ecran=setup", { "sc-wizard": "2" });
  const recap = page.getByRole("complementary", { name: "Votre sélection" });
  await expect(recap).toContainText("6");
  await page.locator("[data-module=purchases][role=checkbox]").click();
  await expect(recap).toContainText("Achats");
  await expect(page.getByTestId("wizard-count")).toHaveText("7 modules choisis");
  // Carte « À venir » : non cochable, sans rond de coche
  await expect(page.locator("[data-module=hr-employees][role=checkbox]")).toHaveCount(0);
  await page.locator("div[data-module=hr-employees]").click();
  await expect(page.getByTestId("wizard-count")).toHaveText("7 modules choisis");
});

test("assistant à 390 px : la page tient dans la largeur, dans les deux propositions", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const layout of ["1", "2"]) {
    await open(page, "/?ecran=setup", { "sc-wizard": layout });
    const [scroll, width] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    expect(scroll, `proposition ${layout}`).toBeLessThanOrEqual(width);
  }
});

test("écrans de l'étape à 390 px, en anglais et en sombre : sans erreur, sans débordement, sans texte français", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errors.push(m.text()));
  await page.setViewportSize({ width: 390, height: 844 });
  const base = { NEXT_LOCALE: "en", "sc-theme": "dark" };
  const pages: [string, Record<string, string>][] = [
    ["/", { ...base, "sc-layout": "mosaic" }],
    ["/?ecran=settings", base],
    ["/?ecran=personalization", base],
    ["/?ecran=apps", base],
    ["/?ecran=setup", { ...base, "sc-wizard": "1" }],
    ["/?ecran=setup", { ...base, "sc-wizard": "2" }],
  ];
  for (const [path, cookies] of pages) {
    await open(page, path, cookies);
    const [scroll, width] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    expect(scroll, path).toBeLessThanOrEqual(width);
    const text = await page.locator("main").innerText();
    for (const fr of ["Toujours actif", "Votre sélection", "Installer", "Choisissez", "Paramètres"]) expect(text, `${path} : ${fr}`).not.toContain(fr);
  }
  // Proposition 2 sur téléphone : le récapitulatif passe sous la liste
  const recap = (await page.getByRole("complementary", { name: "Your selection" }).boundingBox())!;
  const firstCard = (await page.locator("[data-module=sales]").first().boundingBox())!;
  expect(recap.y).toBeGreaterThan(firstCard.y);
  expect(errors).toEqual([]);
});

test("mode Liste : le menu reprend les icônes illustrées, au style choisi dans Paramètres (décision du 28/11)", async ({ page, isMobile }) => {
  test.skip(isMobile, "Menu latéral vérifié sur ordinateur");
  await open(page, "/", { "sc-icon-style": "duo" });
  const sales = page.getByRole("button", { name: "Ventes", exact: true }).locator("svg[data-module=sales]");
  await expect(sales).toHaveAttribute("data-icon-style", "duo");
  await open(page, "/", { "sc-icon-style": "trait" });
  await expect(page.getByRole("button", { name: "Tableau de bord", exact: true }).locator("svg[data-module=dashboard]")).toHaveAttribute("data-icon-style", "trait");
});

test("un style choisi (Multicolore) est gardé ; la Pastille douce dessine un carré arrondi de la couleur du module", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page, "/", { "sc-layout": "mosaic", "sc-icon-style": "multi" });
  await expect(page.locator("[data-tile=sales] svg[data-module=sales]")).toHaveAttribute("data-icon-style", "multi");
  await page.goto("/?ecran=personalization");
  await expect(page.getByTestId("setting-style").getByRole("radio", { name: /B · Multicolore/ })).toHaveAttribute("aria-checked", "true");
  await page.getByTestId("setting-style").getByRole("radio", { name: /E · Pastille douce/ }).click();
  const pill = page.getByTestId("setting-style").locator("svg[data-icon-style=pill]").first();
  await expect(pill.locator("rect[rx='12']").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("la palette choisie s'applique aussi dans l'App Store", async ({ page }) => {
  await open(page, "/?ecran=apps", { "sc-icon-palette": "eclat" });
  const icons = page.locator("[data-app] svg[data-module]");
  await expect(icons.first()).toBeVisible();
  for (const p of await icons.evaluateAll((els) => els.map((e) => e.getAttribute("data-palette")))) expect(p).toBe("eclat");
});

test("ancienne palette (retirée le 02/12/2026) : retour à la palette par défaut (Ivoire depuis le 10/12/2026)", async ({ page }) => {
  await open(page, "/", { "sc-layout": "mosaic", "sc-icon-palette": "lagune" });
  await expect(page.locator("[data-tile=sales] svg[data-module=sales]")).toHaveAttribute("data-palette", "ivoire");
  await page.goto("/?ecran=personalization");
  await expect(page.getByTestId("setting-palette").getByRole("radio", { name: /Ivoire/ })).toHaveAttribute("aria-checked", "true");
});

test("la palette Ivoire s'applique aux tuiles et à l'App Store", async ({ page }) => {
  await open(page, "/", { "sc-layout": "mosaic", "sc-icon-palette": "ivoire" });
  await expect(page.locator("[data-tile=sales] svg[data-module=sales]")).toHaveAttribute("data-palette", "ivoire");
  await page.goto("/?ecran=apps");
  await expect(page.locator("[data-app] svg[data-module]").first()).toHaveAttribute("data-palette", "ivoire");
});
