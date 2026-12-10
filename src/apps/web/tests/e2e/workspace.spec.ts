import { type Page, expect, test } from "@playwright/test";

/** Coquille à 2 modes (décision du 25/11/2026) : Liste et Mosaïque. */

test.beforeEach(async ({ context }) => {
  await context.clearCookies();
  // Ces tests partent du mode Liste (la Mosaïque est le mode par défaut depuis le 06/12/2026, testée à part)
  await context.addCookies([{ name: "sc-layout", value: "list", url: "http://localhost:3100" }]);
});

async function open(page: Page, path = "/") {
  await page.goto(path);
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
}

const win = (page: Page, key: string) => page.locator(`[data-window="${key}"]:visible`); // une fenêtre réduite reste en mémoire, cachée
const tile = (page: Page, key: string) => page.locator(`[data-tile="${key}"]`);
const tab = (page: Page, key: string) => page.locator(`[data-tab="${key}"]`);
const reduced = (page: Page, key: string) => page.locator(`[data-minimized-window="${key}"]`);
const restore = (page: Page, key: string) => reduced(page, key).getByRole("button", { name: /^Restaurer/ }).click();

test("mode Liste : ouvrir un module garde les onglets et met à jour l'adresse, sans recharger", async ({ page, isMobile }) => {
  await open(page);
  await page.evaluate(() => ((window as unknown as { marker: number }).marker = 42));
  if (isMobile) await page.getByRole("button", { name: "Afficher ou réduire le menu" }).click();
  await page.getByRole("button", { name: "Paramètres", exact: true }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Paramètres" })).toBeVisible();
  await expect(page).toHaveURL(/ecran=settings/);
  await expect(tab(page, "dashboard")).toBeVisible();
  await expect(tab(page, "settings")).toHaveAttribute("data-active", "true");
  // Même page : rien n'a été rechargé
  expect(await page.evaluate(() => (window as unknown as { marker?: number }).marker)).toBe(42);
  // Retour au tableau de bord par l'onglet
  await tab(page, "dashboard").getByRole("button", { name: "Tableau de bord", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Tableau de bord" })).toBeVisible();
});

test("mode Liste : une saisie est conservée quand on change d'onglet", async ({ page, isMobile }) => {
  await open(page, "/?ecran=components");
  await page.locator("#field-reference").fill("PRD-9999");
  if (isMobile) await page.getByRole("button", { name: "Afficher ou réduire le menu" }).click();
  await page.getByRole("button", { name: "Tableau de bord" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Tableau de bord" })).toBeVisible();
  await tab(page, "components").getByRole("button", { name: "Composants (démo)", exact: true }).click();
  await expect(page.locator("#field-reference")).toHaveValue("PRD-9999");
});

test("le bouton de l'en-tête bascule en Mosaïque, et le choix est retenu", async ({ page }) => {
  await open(page);
  await page.getByRole("radio", { name: "Mode Mosaïque" }).click();
  await expect(page.locator("[data-layout=mosaic]")).toBeVisible();
  await expect(tile(page, "sales")).toBeVisible();
  // Les écrans ouverts en Liste se replient dans la barre du bas (décision du 28/11)
  await expect(page.locator("[data-window]:visible")).toHaveCount(0);
  await expect(reduced(page, "dashboard")).toBeVisible();
  await page.reload();
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(page.locator("[data-layout=mosaic]")).toBeVisible();
  await page.getByRole("radio", { name: "Mode Liste" }).click();
  await expect(page.locator("[data-layout=list]")).toBeAttached();
});

test("Mosaïque : une tuile ouvre une fenêtre qu'on réduit, restaure, agrandit et ferme", async ({ page, isMobile }) => {
  await page.context().addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await open(page);
  await tile(page, "sales").click();
  const w = win(page, "sales");
  await expect(w).toBeVisible();
  // Numéro de lot tiré de 13_PLAN_LOTS.md (Ventes : devis, factures, avoirs = lot 5)
  await expect(w).toContainText(/Cet écran sera construit au lot \d+/);
  await expect(w).toContainText("lot 5");
  // Pas de barre d'onglets en Mosaïque ; la barre du bas montre chaque fenêtre ouverte, comme une barre des tâches
  await expect(page.locator("[data-tab]")).toHaveCount(0);
  await expect(reduced(page, "sales")).toHaveAttribute("data-state", "front");

  // Réduire : la fenêtre disparaît, son bouton reste en bas à gauche
  await w.getByRole("button", { name: "Réduire Ventes" }).click();
  await expect(w).toHaveCount(0);
  await expect(reduced(page, "sales")).toHaveAttribute("data-state", "minimized");
  await expect(reduced(page, "sales")).toContainText("Ventes");
  const bar = (await page.getByTestId("minimized-bar").boundingBox())!;
  const vp = page.viewportSize()!;
  expect(bar.y + bar.height).toBeGreaterThan(vp.height - 4);
  const btn = (await reduced(page, "sales").boundingBox())!;
  expect(btn.x).toBeLessThan(40);
  // Clic sur le bouton : la fenêtre revient ; nouveau clic (fenêtre au premier plan) : elle se replie (décision du 28/11)
  await restore(page, "sales");
  await expect(win(page, "sales")).toBeVisible();
  // Sur téléphone, la fenêtre occupe tout l'écran : on la replie par son propre bouton
  if (isMobile) await win(page, "sales").getByRole("button", { name: "Réduire Ventes" }).click();
  else await reduced(page, "sales").getByRole("button", { name: "Réduire Ventes" }).click();
  await expect(win(page, "sales")).toHaveCount(0);
  await restore(page, "sales");
  await expect(win(page, "sales")).toBeVisible();

  if (!isMobile) {
    // Agrandie : plus de barre de titre ; barre d'outils colorée sous le profil (décision du 28/11)
    await win(page, "sales").getByRole("button", { name: "Agrandir Ventes" }).click();
    await expect(win(page, "sales")).toHaveAttribute("data-maximized", "true");
    await expect(win(page, "sales").locator(".sc-window-handle")).toHaveCount(0);
    const tools = page.getByTestId("maximized-tools");
    await expect(tools).toBeVisible();
    // Repliée puis rouverte : elle revient agrandie (son dernier format)
    await tools.getByRole("button", { name: "Réduire Ventes" }).click();
    await expect(win(page, "sales")).toHaveCount(0);
    await restore(page, "sales");
    await expect(win(page, "sales")).toHaveAttribute("data-maximized", "true");
    // Retour à l'écran d'accueil : toutes les fenêtres se replient
    await page.getByTestId("maximized-tools").getByTestId("maximized-back").click();
    await expect(win(page, "sales")).toHaveCount(0);
    await expect(tile(page, "sales")).toBeVisible();
    await restore(page, "sales");
    // Fenêtre surgissante
    await page.getByTestId("maximized-tools").getByRole("button", { name: "Remettre « Ventes » en fenêtre" }).click();
    await expect(win(page, "sales")).toHaveAttribute("data-maximized", "false");
    await expect(win(page, "sales").locator(".sc-window-handle")).toHaveCount(1);
    await expect(page.getByTestId("maximized-tools")).toHaveCount(0);
  }
  await win(page, "sales").getByRole("button", { name: "Fermer Ventes" }).click();
  await expect(win(page, "sales")).toHaveCount(0);

  // Fermer une fenêtre réduite depuis la barre du bas : son bouton disparaît, puis la barre
  await tile(page, "stock").click();
  await win(page, "stock").getByRole("button", { name: "Réduire Stock" }).click();
  await expect(reduced(page, "stock")).toBeVisible();
  await reduced(page, "stock").getByRole("button", { name: "Fermer Stock" }).click();
  await expect(reduced(page, "stock")).toHaveCount(0);
  await expect(win(page, "stock")).toHaveCount(0);
  await expect(page.getByTestId("minimized-bar")).toHaveCount(0);
});

test("Mosaïque : ouverture en grande fenêtre au centre, puis côte à côte dès la 2e, au premier plan", async ({ page, isMobile }) => {
  test.skip(isMobile, "Sur téléphone, les fenêtres sont en plein écran");
  await page.context().addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await open(page);
  const desk = (await page.locator("main").boundingBox())!;
  await tile(page, "sales").click();
  const a = (await win(page, "sales").boundingBox())!;
  // Au centre du bureau (décision du 02/12/2026)
  expect(Math.abs(a.x + a.width / 2 - (desk.x + desk.width / 2))).toBeLessThan(40);
  expect(Math.abs(a.y + a.height / 2 - (desk.y + desk.height / 2))).toBeLessThan(40);
  expect(a.width / desk.width).toBeGreaterThan(0.68);
  expect(a.width / desk.width).toBeLessThan(0.72);
  expect(a.height / desk.height).toBeGreaterThan(0.78);
  expect(a.height / desk.height).toBeLessThan(0.82);
  // On revient au bureau pour ouvrir une 2e fenêtre ; dès qu'il y en a deux visibles, elles se rangent côte à côte
  // (disposition intelligente toujours automatique, décision du 02/12/2026)
  await win(page, "sales").getByRole("button", { name: "Réduire Ventes" }).click();
  await tile(page, "stock").click();
  await restore(page, "sales");
  await expect.poll(async () => Math.round(((await win(page, "stock").boundingBox())!.width / desk.width) * 100)).toBe(50);
  await expect.poll(async () => Math.round(((await win(page, "sales").boundingBox())!.width / desk.width) * 100)).toBe(50);
  // La fenêtre restaurée passe devant ; un clic sur l'autre la remet devant
  await expect(win(page, "sales")).toHaveAttribute("data-active", "true");
  await win(page, "stock").click({ position: { x: 40, y: 120 } });
  await expect(win(page, "stock")).toHaveAttribute("data-active", "true");
  await expect(win(page, "sales")).toHaveAttribute("data-active", "false");
});

test("Mosaïque : déplacement par contour, puis la fenêtre saute au relâchement ; redimensionnement", async ({ page, isMobile }) => {
  test.skip(isMobile, "Sur téléphone, les fenêtres sont en plein écran");
  await page.context().addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await open(page);
  await tile(page, "stock").click();
  const frame = win(page, "stock");
  const before = (await frame.boundingBox())!;
  const handle = frame.locator(".sc-window-handle");
  const h = (await handle.boundingBox())!;
  await page.mouse.move(h.x + 60, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x + 260, h.y + 120, { steps: 8 });
  // Pendant le geste : seul le contour bouge, la fenêtre reste en place
  const outline = page.getByTestId("window-outline");
  await expect(outline).toBeVisible();
  const o = (await outline.boundingBox())!;
  expect(o.x).toBeGreaterThan(before.x + 150);
  const still = (await frame.boundingBox())!;
  expect(Math.abs(still.x - before.x)).toBeLessThan(2);
  await page.mouse.up();
  await expect(outline).toHaveCount(0);
  const moved = (await frame.boundingBox())!;
  expect(moved.x).toBeGreaterThan(before.x + 150);
  expect(moved.y).toBeGreaterThan(before.y + 80);

  // Échap pendant le geste : on annule
  const h2 = (await handle.boundingBox())!;
  await page.mouse.move(h2.x + 60, h2.y + h2.height / 2);
  await page.mouse.down();
  await page.mouse.move(h2.x + 160, h2.y + 60, { steps: 5 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  const same = (await frame.boundingBox())!;
  expect(Math.abs(same.x - moved.x)).toBeLessThan(2);

  // Redimensionner par le coin inférieur droit (visible : la fenêtre a été glissée vers le bas, on la remonte d'abord)
  const h3 = (await handle.boundingBox())!;
  await page.mouse.move(h3.x + 60, h3.y + h3.height / 2);
  await page.mouse.down();
  await page.mouse.move(h3.x - 140, h3.y - 100, { steps: 6 });
  await page.mouse.up();
  const up = (await frame.boundingBox())!;
  await page.mouse.move(up.x + up.width - 2, up.y + up.height - 2);
  await page.mouse.down();
  await page.mouse.move(up.x + up.width - 202, up.y + up.height - 102, { steps: 8 });
  await page.mouse.up();
  const resized = (await frame.boundingBox())!;
  expect(resized.width).toBeLessThan(up.width - 150);
  expect(resized.height).toBeLessThan(up.height - 60);
  // Double-clic sur la barre de titre : agrandir
  await frame.locator(".sc-window-handle").dblclick({ position: { x: 80, y: 10 } });
  await expect(frame).toHaveAttribute("data-maximized", "true");
});

test("Mosaïque : une fenêtre peut dépasser le bord du bureau sans élargir la page", async ({ page, isMobile }) => {
  test.skip(isMobile, "Sur téléphone, les fenêtres sont en plein écran");
  await page.context().addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await open(page);
  await tile(page, "finance").click();
  const frame = win(page, "finance");
  const h = (await frame.locator(".sc-window-handle").boundingBox())!;
  await page.mouse.move(h.x + 60, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x + 3000, h.y + 40, { steps: 10 });
  await page.mouse.up();
  const desk = (await page.locator("main").boundingBox())!;
  const r = (await frame.boundingBox())!;
  // Elle dépasse à droite…
  expect(r.x + r.width).toBeGreaterThan(desk.x + desk.width);
  // …mais un bout de sa barre de titre reste visible pour la rattraper
  expect(r.x).toBeLessThanOrEqual(desk.x + desk.width - 100);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("Mosaïque : tirer le bord haut au-dessus du bureau garde la barre de titre visible", async ({ page, isMobile }) => {
  test.skip(isMobile, "Sur téléphone, les fenêtres sont en plein écran");
  await page.context().addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await open(page);
  await tile(page, "pos").click();
  const frame = win(page, "pos");
  const r = (await frame.boundingBox())!;
  await page.mouse.move(r.x + r.width / 2, r.y + 1);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width / 2, r.y - 300, { steps: 8 });
  await page.mouse.up();
  const desk = (await page.locator("main").boundingBox())!;
  const handle = (await frame.locator(".sc-window-handle").boundingBox())!;
  expect(handle.y).toBeGreaterThanOrEqual(desk.y - 1);
  // La fenêtre reste déplaçable par sa barre de titre
  await page.mouse.move(handle.x + 60, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(handle.x + 160, handle.y + 60, { steps: 6 });
  await page.mouse.up();
  const after = (await frame.boundingBox())!;
  expect(after.x).toBeGreaterThan(handle.x + 50);
});

test("Mosaïque : une fenêtre ne descend pas sous sa taille minimale, mais peut passer en plein écran", async ({ page, isMobile }) => {
  test.skip(isMobile, "Sur téléphone, les fenêtres sont en plein écran");
  await page.context().addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await open(page);
  await tile(page, "dashboard").click();
  const frame = win(page, "dashboard");
  const r = (await frame.boundingBox())!;
  await page.mouse.move(r.x + r.width - 2, r.y + r.height - 2);
  await page.mouse.down();
  await page.mouse.move(r.x + 10, r.y + 10, { steps: 10 });
  await page.mouse.up();
  const small = (await frame.boundingBox())!;
  expect(small.width).toBeGreaterThanOrEqual(639);
  expect(small.height).toBeGreaterThanOrEqual(439);
  // À cette taille, le contenu s'adapte : pas de débordement horizontal dans la fenêtre
  const overflow = await frame.locator(".\\@container").first().evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  // Plein écran : la fenêtre occupe tout le bureau
  await frame.getByRole("button", { name: "Agrandir Tableau de bord" }).click();
  const desk = (await page.locator("main").boundingBox())!;
  const full = (await frame.boundingBox())!;
  expect(Math.abs(full.width - desk.width)).toBeLessThan(2);
  expect(Math.abs(full.height - desk.height)).toBeLessThan(2);
});

test("Mosaïque : 6 fenêtres au maximum", async ({ page }) => {
  await page.context().addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await open(page);
  for (const key of ["dashboard", "sales", "stock", "purchases", "pos", "finance"]) {
    await tile(page, key).click();
    await expect(win(page, key)).toBeVisible();
    // La fenêtre recouvre les tuiles : on la réduit pour revenir au bureau
    await win(page, key).getByRole("button", { name: /^Réduire/ }).click();
  }
  // Les 6 fenêtres réduites sont rangées en bas à gauche
  await expect(page.locator("[data-minimized-window]")).toHaveCount(6);
  await tile(page, "apps").click();
  await expect(page.getByText("6 écrans ouverts au maximum")).toBeVisible();
  await expect(win(page, "apps")).toHaveCount(0);
});

test("Mosaïque sur téléphone : la fenêtre s'ouvre en plein écran", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Cas téléphone uniquement");
  await page.context().addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await open(page);
  await tile(page, "dashboard").click();
  const box = (await win(page, "dashboard").boundingBox())!;
  const vp = page.viewportSize()!;
  expect(box.width).toBeGreaterThanOrEqual(vp.width - 1);
  expect(box.height).toBeGreaterThanOrEqual(vp.height - 1);
  await expect(win(page, "dashboard").getByRole("button", { name: /^Agrandir/ })).toHaveCount(0);
});

test("le même écran s'affiche en page et en fenêtre", async ({ page, isMobile }) => {
  test.skip(isMobile, "Vérifié sur ordinateur");
  await open(page, "/?ecran=components");
  await expect(page.locator("[data-screen=components] #field-name")).toHaveValue("Riz parfumé 5 kg");
  await page.getByRole("radio", { name: "Mode Mosaïque" }).click();
  await restore(page, "components");
  await expect(win(page, "components").locator("#field-name")).toHaveValue("Riz parfumé 5 kg");
  await expect(win(page, "components").getByTestId("section-list")).toBeVisible();
});

test("Mosaïque : la page tient dans la largeur de l'écran", async ({ page }) => {
  await page.context().addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await open(page);
  const [scroll, width] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  expect(scroll).toBeLessThanOrEqual(width);
});

test("Mosaïque à 390 px, en anglais et en sombre : fenêtre plein écran, sans erreur ni débordement", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errors.push(m.text()));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.context().addCookies(
    [
      ["sc-layout", "mosaic"],
      ["sc-theme", "dark"],
      ["NEXT_LOCALE", "en"],
    ].map(([name, value]) => ({ name, value, url: "http://localhost:3100" })),
  );
  await open(page);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await tile(page, "dashboard").click();
  const w = win(page, "dashboard");
  await expect(w.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  const box = (await w.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(389);
  const [scroll, width] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  expect(scroll).toBeLessThanOrEqual(width);
  expect(errors).toEqual([]);
});

test("état du réseau : icône seule dans l'en-tête (wifi en ligne, wifi barré hors ligne), plus de bandeau", async ({ page, context }) => {
  await open(page);
  await expect(page.getByText("En ligne — tout est synchronisé")).toHaveCount(0);
  const status = page.locator("[data-network]").first();
  await expect(status).toHaveAttribute("data-network", "online");
  await expect(status).toHaveAttribute("aria-label", /En ligne/);
  await context.setOffline(true);
  await expect(status).toHaveAttribute("data-network", "offline");
  await context.setOffline(false);
  await expect(status).toHaveAttribute("data-network", "online");
});

test("mode Liste : plus de barre d'onglets en haut, les écrans ouverts sont en bas (décision du 28/11)", async ({ page, isMobile }) => {
  test.skip(isMobile, "Vérifié sur ordinateur");
  await open(page, "/?ecran=settings");
  // Un seul écran ouvert : pas de barre
  await expect(page.getByTestId("open-screens-bar")).toHaveCount(0);
  await page.getByRole("button", { name: "Ventes", exact: true }).click();
  const bar = page.getByTestId("open-screens-bar");
  await expect(bar).toBeVisible();
  // L'écran affiché vient en premier
  await expect(bar.locator("[data-tab]").first()).toHaveAttribute("data-tab", "sales");
  const box = (await bar.boundingBox())!;
  const header = (await page.locator("header").first().boundingBox())!;
  expect(box.y).toBeGreaterThan(header.y + 200);
  await expect(tab(page, "sales")).toHaveAttribute("data-active", "true");
});

test("Paramètres → Personnalisation : la barre des écrans ouverts passe en haut ou en bas (décision du 28/11)", async ({ page, isMobile }) => {
  test.skip(isMobile, "Vérifié sur ordinateur");
  await open(page, "/?ecran=personalization");
  await page.getByTestId("personalization-nav").locator("[data-section=bars]").click();
  await page.getByTestId("setting-bar").getByRole("radio", { name: "En haut" }).click();
  await page.getByRole("button", { name: "Ventes", exact: true }).click();
  const bar = page.getByTestId("open-screens-bar");
  await expect(bar).toHaveAttribute("data-position", "top");
  const header = (await page.locator("header").first().boundingBox())!;
  expect((await bar.boundingBox())!.y).toBeLessThan(header.y + header.height + 10);
  // Le choix vaut aussi pour la Mosaïque, et il est retenu
  await page.getByRole("radio", { name: "Mode Mosaïque" }).click();
  await expect(page.getByTestId("minimized-bar")).toHaveAttribute("data-position", "top");
  await page.reload();
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await tile(page, "stock").click();
  await win(page, "stock").getByRole("button", { name: /^Réduire/ }).click();
  await expect(page.getByTestId("minimized-bar")).toHaveAttribute("data-position", "top");
});

test("la palette ne propose que les couleurs ; le clair / sombre a son bouton", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Menu utilisateur" }).click();
  await page.getByRole("menuitem", { name: "Couleur principale" }).click();
  await expect(page.getByRole("radio", { name: "Sombre" })).toHaveCount(0);
  await expect(page.getByRole("radio", { name: "Clair" })).toHaveCount(0);
  await expect(page.getByRole("radio", { name: "Or", exact: true })).toBeVisible();
  // Même couleur que Personnalisation → Couleur principale (fusion du 08/12/2026) : 6 couleurs, Turquoise choisi par défaut (10/12/2026)
  await expect(page.getByRole("menu").getByRole("radio")).toHaveCount(6);
  await expect(page.getByRole("radio", { name: "Turquoise", exact: true })).toHaveAttribute("aria-checked", "true");
});

test("fenêtre agrandie : la flèche de retour revient d'abord en arrière dans Paramètres, puis réduit (demande du 08/12)", async ({ page, context, isMobile }) => {
  test.skip(isMobile, "ordinateur seulement (barre de la fenêtre agrandie)");
  // Mode Mosaïque : les écrans s'ouvrent en fenêtres, qu'on peut agrandir
  await context.addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await page.goto("/?ecran=settings");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await win(page, "settings").getByRole("button", { name: "Agrandir Paramètres" }).click();
  await page.getByTestId("settings-menu").getByRole("button", { name: /^Personnalisation/ }).click();
  const nav = page.getByTestId("personalization-nav");
  await nav.locator("[data-section=text]").click();
  await nav.locator("[data-section=selection]").click();
  const back = page.getByTestId("maximized-back");
  await back.click();
  await expect(page.getByTestId("personalization-content")).toHaveAttribute("data-section", "text");
  await back.click();
  await expect(page.getByTestId("personalization-content")).toHaveAttribute("data-section", "icons");
  await back.click();
  await expect(page.getByTestId("settings-menu")).toBeVisible();
  await expect(win(page, "settings")).toBeVisible();
  // Plus d'étape en arrière : la fenêtre se réduit
  await back.click();
  await expect(win(page, "settings")).toHaveCount(0);
});
