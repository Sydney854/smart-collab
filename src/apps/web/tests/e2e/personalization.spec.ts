import { expect, test } from "@playwright/test";

/** Paramètres → Personnalisation (décision du 05/12/2026) : ouverte dans la fenêtre des Paramètres, 6 rubriques dans l'ordre validé, un dessin par choix. */
const nav = (page: import("@playwright/test").Page) => page.getByTestId("personalization-nav");

test("Personnalisation : ouverte par la tuile de Paramètres, rubriques dans l'ordre, dessins à chaque choix", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/?ecran=settings");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  // L'accueil des Paramètres n'a plus la carte Apparence : seulement des tuiles
  await expect(page.getByTestId("setting-style")).toHaveCount(0);
  await page.locator("[data-open=personalization]").click();
  await expect(page.getByRole("heading", { level: 1, name: "Personnalisation" })).toBeVisible();
  await expect(nav(page).locator("[data-section]")).toHaveText(["Icônes", "Texte", "Couleur principale", "Couleurs d'événements", "Icônes d'événements", "Menu et barres", "Fenêtres", "Période", "Assistant", "E-mails", "Page de connexion", "Produits et stocks", "Segments clients"]);
  await expect(nav(page).locator("[data-section=icons]")).toHaveAttribute("aria-current", "page");
  // Barres : deux dessins, la barre en bas puis en haut
  await nav(page).locator("[data-section=bars]").click();
  await expect(page.getByTestId("setting-bar").locator("svg[data-illustration]")).toHaveCount(2);
  // Période : calendriers commençant le lundi / le dimanche
  await nav(page).locator("[data-section=period]").click();
  await expect(page.getByTestId("setting-week").locator("svg[data-illustration]")).toHaveCount(2);
  await expect(page.getByTestId("setting-week").getByRole("radio", { name: "Dimanche" }).locator("text").first()).toHaveText("D");
  // L'aperçu de la barre de période suit le raccourci par défaut
  await page.getByTestId("setting-period-default").selectOption("yesterday");
  await expect(page.getByTestId("setting-period").getByTestId("range-shortcut")).toHaveValue("yesterday");
  // Assistant : réglage de l'entreprise, deux dessins
  await nav(page).locator("[data-section=wizard]").click();
  await expect(page.getByTestId("setting-wizard")).toContainText("Entreprise");
  await expect(page.getByTestId("setting-wizard-device")).toContainText("Enregistré sur cet appareil pour l'instant");
  await expect(page.getByTestId("setting-wizard").locator("svg[data-illustration]")).toHaveCount(2);
  // Fenêtres : 3 voiles dessinés, rappels de la disposition intelligente et des raccourcis
  await nav(page).locator("[data-section=windows]").click();
  const veil = page.getByTestId("setting-veil");
  await expect(veil.locator("svg[data-illustration]")).toHaveCount(3);
  await expect(veil.locator("[data-veil-bg=scene]")).toHaveCount(3);
  await expect(page.getByTestId("setting-veil-group").locator("[data-scope=me]")).toHaveText("Pour moi");
  await expect(page.getByTestId("setting-layouts").locator("[data-scope]")).toHaveCount(0);
  await expect(page.getByTestId("setting-layouts").locator("li")).toHaveCount(6);
  await expect(page.getByTestId("setting-layouts")).toContainText("6 fenêtres");
  await expect(page.getByTestId("setting-shortcuts")).toContainText("toutes les fenêtres");
  // Une image ajoutée apparaît sous les trois voiles
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64");
  await page.getByTestId("veil-image-input").setInputFiles({ name: "fond.png", mimeType: "image/png", buffer: png });
  await expect(veil.locator("[data-veil-bg=image]")).toHaveCount(3);
  await page.getByRole("button", { name: "Retirer l'image" }).click();
  await expect(veil.locator("[data-veil-bg=scene]")).toHaveCount(3);
  // Le fil « Paramètres › Personnalisation » ramène au menu des Paramètres, dans la même fenêtre
  await page.getByTestId("settings-back").click();
  await expect(page.locator("[data-open=personalization]")).toBeVisible();
  expect(errors).toEqual([]);
});

test("Personnalisation en anglais, sombre, sur téléphone : rubriques en pastilles, pas de débordement", async ({ page, context }) => {
  await context.addCookies([
    { name: "NEXT_LOCALE", value: "en", url: "http://localhost:3100" },
    { name: "sc-theme", value: "dark", url: "http://localhost:3100" },
  ]);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?ecran=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(nav(page).locator("[data-section]")).toHaveText(["Icons", "Text", "Main colour", "Event colours", "Event icons", "Menu and bars", "Windows", "Period", "Wizard", "Emails", "Sign-in page", "Products and stock", "Customer segments"]);
  for (const s of ["icons", "selection", "bars", "windows", "period", "wizard", "email", "catalog", "loginPage"]) {
    await nav(page).locator(`[data-section=${s}]`).click();
    await expect(page.getByTestId("personalization-content")).toHaveAttribute("data-section", s);
    const [scroll, width] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    expect(scroll, s).toBeLessThanOrEqual(width);
    const text = await page.getByTestId("personalization-content").innerText();
    for (const fr of ["Pour moi", "Entreprise", "fenêtres", "Rubriques", "Raccourcis"]) expect(text, `${s} : ${fr}`).not.toContain(fr);
  }
  await expect(page.getByTestId("setting-login")).toContainText("Left panel");
  expect(errors).toEqual([]);
});

test("Menu principal : Mosaïque par défaut, Liste ou Mosaïque au choix dans Personnalisation (décision du 06/12/2026)", async ({ page, context }) => {
  // Aucun choix enregistré : la Mosaïque s'affiche
  await context.clearCookies();
  await page.goto("/");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(page.locator("[data-layout=mosaic]")).toBeVisible();
  // Choix de la Liste dans Paramètres → Personnalisation → Menu et barres
  await page.goto("/?ecran=settings&rubrique=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await nav(page).locator("[data-section=bars]").click();
  const setting = page.getByTestId("setting-layout");
  await expect(setting.locator("[data-value=mosaic]")).toHaveAttribute("aria-checked", "true");
  await setting.locator("[data-value=list]").click();
  await expect(page.locator("[data-layout=list]")).toBeVisible();
  // La personne reste sur Personnalisation → Menu et barres après son choix (07/12/2026)
  await expect(page.getByTestId("setting-layout").locator("[data-value=list]")).toHaveAttribute("aria-checked", "true");
  await page.getByTestId("setting-layout").locator("[data-value=mosaic]").click();
  await expect(page.locator("[data-layout=mosaic]")).toBeVisible();
  await expect(page.getByTestId("setting-layout")).toBeVisible();
  await page.getByTestId("setting-layout").locator("[data-value=list]").click();
  await expect(page.getByTestId("setting-layout").locator("[data-value=list]")).toHaveAttribute("aria-checked", "true");
  // Retenu pour la prochaine visite
  await page.goto("/");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(page.locator("[data-layout=list]")).toBeVisible();
});

test("clic droit sur une carte de choix : en faire le choix par défaut de l'entreprise, puis revenir à l'origine (décision du 07/12/2026)", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?ecran=settings&rubrique=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  const card = (name: string) => page.getByTestId("setting-style").getByRole("radio", { name });
  await expect(card("B · Multicolore")).toHaveAttribute("data-default", "true");
  // Clic droit sur E · Pastille douce : menu avec les trois lignes (origine : Multicolore depuis le 10/12/2026)
  await card("E · Pastille douce").click({ button: "right" });
  const menu = page.getByTestId("default-menu");
  await expect(menu).toContainText("Style des icônes · E · Pastille douce");
  await expect(page.getByTestId("default-menu-origin")).toHaveAttribute("data-disabled", "");
  await page.getByTestId("default-menu-set").click();
  await expect(page.getByText("« E · Pastille douce » est le choix par défaut de l'entreprise.")).toBeVisible();
  await expect(card("E · Pastille douce")).toHaveAttribute("data-default", "true");
  await expect(card("B · Multicolore")).not.toHaveAttribute("data-default");
  // Le choix de la personne ne change pas ; le choix par défaut est retenu
  await expect(card("B · Multicolore")).toHaveAttribute("aria-checked", "true");
  await page.reload();
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(card("E · Pastille douce")).toHaveAttribute("data-default", "true");
  // Retour au choix d'origine de Smart Collab
  await card("E · Pastille douce").click({ button: "right" });
  await expect(page.getByTestId("default-menu-set")).toHaveAttribute("data-disabled", "");
  await page.getByTestId("default-menu-origin").click();
  await expect(card("B · Multicolore")).toHaveAttribute("data-default", "true");
  // « Choisir pour moi » depuis le menu
  await card("C · Dégradé doux").click({ button: "right" });
  await page.getByTestId("default-menu-choose").click();
  await expect(card("C · Dégradé doux")).toHaveAttribute("aria-checked", "true");
  expect(errors).toEqual([]);
});

test("couleur de sélection : turquoise par défaut (10/12/2026), au choix dans Personnalisation, clic droit pour l'entreprise (décision du 08/12/2026)", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/?ecran=settings&rubrique=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  const selColor = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--sc-selection").trim());
  expect(await selColor()).toBe("#0f766e");
  await nav(page).locator("[data-section=selection]").click();
  const card = (name: string) => page.getByTestId("setting-selection").getByRole("radio", { name });
  await expect(card("Turquoise")).toHaveAttribute("aria-checked", "true");
  await expect(card("Turquoise")).toHaveAttribute("data-default", "true");
  // La carte choisie et la rubrique en cours prennent la couleur de sélection
  const border = await card("Turquoise").evaluate((el) => getComputedStyle(el).borderTopColor);
  expect(border).toBe("rgb(15, 118, 110)");
  // Choisir le bleu : appliqué tout de suite, retenu après rechargement
  await card("Bleu").click();
  expect(await selColor()).toBe("#2563eb");
  await page.reload();
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(page.locator("html")).toHaveAttribute("data-selection", "blue");
  // Clic droit : le violet devient le choix par défaut de l'entreprise
  await nav(page).locator("[data-section=selection]").click();
  await card("Violet").click({ button: "right" });
  await expect(page.getByTestId("default-menu")).toContainText("Couleur principale · Violet");
  await page.getByTestId("default-menu-set").click();
  await expect(card("Violet")).toHaveAttribute("data-default", "true");
  await card("Violet").click({ button: "right" });
  await page.getByTestId("default-menu-origin").click();
  await expect(card("Turquoise")).toHaveAttribute("data-default", "true");
  expect(errors).toEqual([]);
});

test("pleine largeur, marges proportionnelles (variante D, 08/12/2026) : plus de largeur maximale, marge selon l'écran", async ({ page, isMobile }) => {
  test.skip(isMobile, "Sur téléphone, bord à bord");
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/?ecran=settings&rubrique=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  const page_ = page.locator(".sc-page").first();
  const [w, parent] = await page_.evaluate((el) => [el.getBoundingClientRect().width, (el.parentElement as HTMLElement).clientWidth]);
  // Plus large que l'ancienne limite (1 152 px) et marges égales à un quart de l'excédent au-delà de 1 200 px (160 px au plus)
  expect(w).toBeGreaterThan(1152);
  expect(parent - w).toBeLessThanOrEqual(2 * 160 + 64);
});

test("fenêtre ouverte par défaut : centrée sur le bureau (décision du 08/12/2026)", async ({ page, context, isMobile }) => {
  test.skip(isMobile, "Fenêtres sur ordinateur seulement");
  await context.addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await page.goto("/?ecran=settings");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  const desk = await page.locator("main[aria-label]").last().boundingBox();
  const win = await page.locator("[data-window]").first().boundingBox();
  if (!desk || !win) throw new Error("bureau ou fenêtre introuvable");
  expect(Math.abs(win.x + win.width / 2 - (desk.x + desk.width / 2))).toBeLessThanOrEqual(2);
  expect(Math.abs(win.y + win.height / 2 - (desk.y + desk.height / 2))).toBeLessThanOrEqual(2);
});

test("fenêtre étroite : les aperçus des styles d'icônes restent dans leur carte ; Trait à la taille des pastilles (08/12/2026)", async ({ page, context, isMobile }) => {
  test.skip(isMobile, "Fenêtres sur ordinateur seulement");
  await context.addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1560, height: 760 });
  await page.goto("/?ecran=settings&rubrique=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  const inside = async (testId: string) => {
    for (const card of await page.getByTestId(testId).getByRole("radio").all()) {
      const [c, kids] = await card.evaluate((el) => {
        const lr = (r: DOMRect) => ({ left: r.left, right: r.right });
        return [lr(el.getBoundingClientRect()), [...el.querySelectorAll("[aria-hidden] > *, span > svg, span > span")].map((k) => k.getBoundingClientRect()).filter((r) => r.width > 0).map(lr)] as const;
      });
      for (const k of kids) {
        expect(k.left, testId).toBeGreaterThanOrEqual(c.left - 1);
        expect(k.right, testId).toBeLessThanOrEqual(c.right + 1);
      }
    }
  };
  await inside("setting-style");
  await nav(page).locator("[data-section=eventIcons]").click();
  await inside("setting-event-icon-style");
  // Trait : le dessin a la même taille que dans les pastilles (demande du 08/12/2026)
  const drawOf = (st: string) =>
    page.locator(`[data-testid=setting-event-icon-style] [data-icon-style=${st}]`).first().evaluate((el) => (el.querySelector("svg") as SVGElement).getBoundingClientRect().width);
  const [trait, douce, plein, carre] = [await drawOf("trait"), await drawOf("douce"), await drawOf("plein"), await drawOf("carre")];
  for (const other of [douce, plein, carre]) expect(Math.abs(trait - other)).toBeLessThanOrEqual(0.5);
});

test("icônes d'événements : clic droit sur un style pour en faire le défaut de l'entreprise, repris par « par défaut » (demande du 08/12/2026)", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?ecran=settings&rubrique=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.getByTestId("personalization-nav").locator("[data-section=eventIcons]").click();
  const card = (v: string) => page.getByTestId("setting-event-icon-style").locator(`[data-value=${v}]`);
  await expect(card("douce")).toHaveAttribute("data-default", "true");
  await card("carre").click({ button: "right" });
  await expect(page.getByTestId("default-menu")).toContainText("Style des icônes d'événements");
  await expect(page.getByTestId("default-menu-choose")).toContainText("Choisir (puis Enregistrer)");
  await page.getByTestId("default-menu-set").click();
  await expect(card("carre")).toHaveAttribute("data-default", "true");
  await expect(card("douce")).not.toHaveAttribute("data-default");
  await page.reload();
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.getByTestId("personalization-nav").locator("[data-section=eventIcons]").click();
  await expect(card("carre")).toHaveAttribute("data-default", "true");
  // Retour à l'origine (Pastille douce)
  await card("carre").click({ button: "right" });
  await page.getByTestId("default-menu-origin").click();
  await expect(card("douce")).toHaveAttribute("data-default", "true");
  expect(errors).toEqual([]);
});

test("largeur des écrans réglable (13/12/2026) : Stock suit le réglage, marges proportionnelles par défaut", async ({ page, isMobile }) => {
  test.skip(isMobile, "Sur téléphone, bord à bord");
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.context().addCookies([{ name: "sc-layout", value: "list", url: "http://localhost:3100" }]);
  await page.goto("/?ecran=stock");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  const stock = page.getByTestId("products-screen");
  const gap = () => stock.evaluate((el) => (el.parentElement as HTMLElement).clientWidth - el.getBoundingClientRect().width);
  // Par défaut : variante D (marges proportionnelles, 160 px au plus de chaque côté)
  expect(await gap()).toBeGreaterThan(100);
  expect(await gap()).toBeLessThanOrEqual(2 * 160 + 64);
  await page.goto("/?ecran=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.getByTestId("personalization-nav").locator("[data-section=bars]").first().click();
  const setting = page.getByTestId("setting-page-width");
  await expect(setting.locator("[data-value=proportional]")).toHaveAttribute("aria-checked", "true");
  await setting.locator("[data-value=compact]").click();
  await expect(page.locator("html")).toHaveAttribute("data-page-width", "compact");
  await page.goto("/?ecran=stock");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  expect(await stock.evaluate((el) => el.getBoundingClientRect().width)).toBeLessThanOrEqual(1200);
  await page.goto("/?ecran=personalization");
  await page.getByTestId("personalization-nav").locator("[data-section=bars]").first().click();
  await page.getByTestId("setting-page-width").locator("[data-value=full]").click();
  await page.goto("/?ecran=stock");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  expect(await gap()).toBeLessThan(8);
  // Clic droit : « Confort » devient le choix par défaut de l'entreprise (13/12/2026)
  await page.goto("/?ecran=personalization");
  await page.getByTestId("personalization-nav").locator("[data-section=bars]").first().click();
  const comfort = page.getByTestId("setting-page-width").locator("[data-value=comfort]");
  await comfort.click({ button: "right" });
  await page.getByTestId("default-menu-set").click();
  await expect(comfort).toHaveAttribute("data-default", "true");
  await comfort.click({ button: "right" });
  await page.getByTestId("default-menu-origin").click();
  await expect(page.getByTestId("setting-page-width").locator("[data-value=proportional]")).toHaveAttribute("data-default", "true");
});

/** Paramètres → Personnalisation → Segments clients (19/12/2026) : couleurs des étiquettes, partagées avec Clients → Segmentation */
test("Segments clients : couleur changée dans Paramètres, retour aux couleurs par défaut", async ({ page }) => {
  await page.goto("/?ecran=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.getByTestId("personalization-nav").locator("[data-section=segments]").click();
  const colors = page.getByTestId("segmentation-colors");
  await expect(colors.locator("[data-segment-color=prospect] span").first()).toHaveClass(/bg-orange-l/);
  await colors.locator("[data-segment-color=prospect]").getByRole("combobox").click();
  await page.getByRole("option").first().click();
  await expect(colors.locator("[data-segment-color=prospect] span").first()).not.toHaveClass(/bg-orange-l/);
  await page.getByTestId("segment-colors-reset").click();
  await expect(colors.locator("[data-segment-color=prospect] span").first()).toHaveClass(/bg-orange-l/);
});
