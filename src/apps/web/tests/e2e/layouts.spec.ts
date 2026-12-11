import { type Page, expect, test } from "@playwright/test";

/** Dispositions des fenêtres, disposition intelligente automatique et changement de fenêtre avec aperçus (validés le 02/12/2026) — ordinateur seulement. */

test.beforeEach(async ({ context, isMobile }) => {
  test.skip(isMobile, "Téléphone : une fenêtre à la fois, en plein écran");
  await context.clearCookies();
  // Ces tests partent du mode Liste (la Mosaïque est le mode par défaut depuis le 06/12/2026, testée à part)
  await context.addCookies([{ name: "sc-layout", value: "list", url: "http://localhost:3100" }]);
});

async function twoWindows(page: Page) {
  await page.context().addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await page.goto("/");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.locator('[data-tile="sales"]').click();
  await page.keyboard.press("Control+Alt+s"); // Stock, par-dessus Ventes
  await expect(page.locator('[data-window="stock"]')).toBeVisible();
}
const win = (page: Page, key: string) => page.locator(`[data-window="${key}"]:visible`); // une fenêtre réduite reste en mémoire, cachée
const reduced = (page: Page, key: string) => page.locator(`[data-minimized-window="${key}"]`);
async function layoutMenu(page: Page, key: string) {
  await win(page, key).getByRole("button", { name: /^Agrandir/ }).hover();
  const menu = page.getByTestId("layout-menu");
  await expect(menu).toBeVisible();
  return menu;
}
const desk = async (page: Page) => (await page.getByRole("main", { name: "Bureau" }).boundingBox())!;

test("survol du bouton agrandir : les 5 dispositions ; Diviser à gauche puis choix de l'autre côté", async ({ page }) => {
  await twoWindows(page);
  const menu = await layoutMenu(page, "stock");
  for (const name of ["Diviser", "Partiel", "Plein écran", "Superposer", "Quart d'écran"]) await expect(menu).toContainText(name);
  await menu.getByRole("menuitem", { name: "Diviser · à gauche" }).click();

  const d = await desk(page);
  const s = (await win(page, "stock").boundingBox())!;
  expect(Math.abs(s.x - d.x)).toBeLessThan(4);
  expect(Math.abs(s.width - d.width / 2)).toBeLessThan(6);

  // L'autre côté : « Choisissez une fenêtre pour ce côté », avec l'aperçu de Ventes
  const assist = page.getByTestId("layout-assist");
  await expect(assist).toContainText("Choisissez une fenêtre pour ce côté");
  await assist.locator('[data-preview-window="sales"]').click();
  await expect(assist).toHaveCount(0);
  const v = (await win(page, "sales").boundingBox())!;
  expect(Math.abs(v.x - (d.x + d.width / 2))).toBeLessThan(6);
});

test("Superposer : l'autre fenêtre en plein écran, celle-ci petite en bas à droite par-dessus", async ({ page }) => {
  await twoWindows(page);
  await (await layoutMenu(page, "stock")).getByRole("menuitem", { name: "Superposer" }).click();
  await expect(reduced(page, "sales")).toHaveAttribute("data-maximized", "true");
  const d = await desk(page);
  const s = (await win(page, "stock").boundingBox())!;
  expect(s.x).toBeGreaterThan(d.x + d.width / 2);
  expect(s.y).toBeGreaterThan(d.y + d.height / 2);
  await expect(reduced(page, "stock")).toHaveAttribute("data-state", "front");
});

test("Quart d'écran : en haut à droite, la moitié de la largeur et de la hauteur", async ({ page }) => {
  await twoWindows(page);
  await (await layoutMenu(page, "stock")).getByRole("menuitem", { name: "Quart d'écran · en haut à droite" }).click();
  const d = await desk(page);
  const s = (await win(page, "stock").boundingBox())!;
  expect(Math.abs(s.width - d.width / 2)).toBeLessThan(6);
  expect(Math.abs(s.height - d.height / 2)).toBeLessThan(6);
  expect(Math.abs(s.x - (d.x + d.width / 2))).toBeLessThan(6);
});

test("Alt maintenu + N : aperçus une par une ; relâcher Alt ouvre la fenêtre choisie", async ({ page }) => {
  await twoWindows(page);
  await page.keyboard.down("Alt");
  await page.keyboard.press("n");
  const sw = page.getByTestId("window-switcher");
  await expect(sw.locator("[data-preview-window]")).toHaveCount(2);
  await expect(sw.locator('[data-preview-window="sales"]')).toHaveAttribute("aria-selected", "true");
  // Encore N : retour sur Stock ; puis encore : Ventes
  await page.keyboard.press("n");
  await expect(sw.locator('[data-preview-window="stock"]')).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("n");
  await page.keyboard.up("Alt");
  await expect(sw).toHaveCount(0);
  await expect(reduced(page, "sales")).toHaveAttribute("data-state", "front");
});

test("Alt+Entrée : aperçus en grand, ✕ ferme une fenêtre depuis la vue", async ({ page }) => {
  await twoWindows(page);
  await page.keyboard.press("Alt+Enter");
  const ov = page.getByTestId("windows-overview");
  await expect(ov.locator("[data-preview-window]")).toHaveCount(2);
  await ov.getByRole("button", { name: "Fermer Ventes" }).click();
  await expect(ov.locator("[data-preview-window]")).toHaveCount(1);
  await expect(reduced(page, "sales")).toHaveCount(0);
});

test("au clavier : flèche bas ouvre les dispositions, Entrée choisit ; l'autre côté se choisit aux flèches, Échap ignore", async ({ page }) => {
  await twoWindows(page);
  await win(page, "stock").getByRole("button", { name: /^Agrandir/ }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Diviser · à gauche" })).toBeFocused();
  await page.keyboard.press("Enter");
  const assist = page.getByTestId("layout-assist");
  await expect(assist).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(assist).toHaveCount(0);
  // De nouveau, puis Entrée sur l'aperçu sélectionné (Ventes)
  await win(page, "stock").getByRole("button", { name: /^Agrandir/ }).focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight"); // Diviser · à droite
  await page.keyboard.press("Enter");
  await expect(assist.getByRole("listbox")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(assist).toHaveCount(0);
  const d = await desk(page);
  expect(Math.abs((await win(page, "sales").boundingBox())!.x - d.x)).toBeLessThan(6);
});

test("Partiel à gauche (deux tiers) puis Plein écran depuis le menu", async ({ page }) => {
  await twoWindows(page);
  await (await layoutMenu(page, "stock")).getByRole("menuitem", { name: "Partiel · à gauche" }).click();
  const d = await desk(page);
  const s = (await win(page, "stock").boundingBox())!;
  expect(Math.abs(s.width - (d.width * 2) / 3)).toBeLessThan(6);
  await expect(page.getByTestId("layout-assist")).toBeVisible();
  await page.getByRole("button", { name: "Ignorer" }).click();
  await (await layoutMenu(page, "stock")).getByRole("menuitem", { name: "Plein écran" }).click();
  await expect(reduced(page, "stock")).toHaveAttribute("data-maximized", "true");
});

test("en anglais et en sombre : dispositions, autre côté et Alt + N sans texte français ni erreur", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.context().addCookies([
    { name: "NEXT_LOCALE", value: "en", url: "http://localhost:3100" },
    { name: "sc-theme", value: "dark", url: "http://localhost:3100" },
  ]);
  await page.context().addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await page.goto("/");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.locator('[data-tile="sales"]').click();
  await page.keyboard.press("Control+Alt+d"); // « Dashboard », par-dessus « Sales »
  await expect(page.locator("[data-window]")).toHaveCount(2);
  const front = page.locator("[data-window][data-active=true]");
  await front.getByRole("button", { name: /^Maximi[sz]e/ }).hover();
  const menu = page.getByTestId("layout-menu");
  await expect(menu).toContainText("Split");
  await expect(menu).not.toContainText(/Diviser|Plein écran/);
  await menu.getByRole("menuitem", { name: "Split · left" }).click();
  await expect(page.getByTestId("layout-assist")).toContainText("Choose a window for this side");
  await page.keyboard.press("Escape");
  await page.keyboard.down("Alt");
  await page.keyboard.press("n");
  await expect(page.getByTestId("window-switcher")).toBeVisible();
  await page.keyboard.up("Alt");
  expect(errors).toEqual([]);
});

test("disposition intelligente, toujours automatique : côte à côte, puis 1 + 2, et rangement à la fermeture", async ({ page }) => {
  await twoWindows(page);
  // Aucune bulle ni choix : les deux fenêtres se rangent seules côte à côte, la plus récente à gauche
  await expect(page.getByTestId("arrange-bubble")).toHaveCount(0);
  const d = await desk(page);
  const pct = async (key: string, side: "width" | "height") => Math.round(((await win(page, key).boundingBox())![side] / d[side]) * 100);
  await expect.poll(() => pct("stock", "width")).toBe(50);
  await expect.poll(() => pct("sales", "width")).toBe(50);
  expect(Math.abs((await win(page, "stock").boundingBox())!.x - d.x)).toBeLessThan(6);
  // Une 3e fenêtre : une grande à gauche, deux à droite (moitié de largeur, moitié de hauteur)
  await page.keyboard.press("Control+Alt+p"); // Paramètres
  await expect.poll(() => pct("settings", "height")).toBe(100);
  await expect.poll(() => pct("stock", "height")).toBe(50);
  await expect.poll(() => pct("sales", "height")).toBe(50);
  // Fermer Paramètres : les deux restantes reprennent chacune une moitié
  await win(page, "settings").getByRole("button", { name: "Fermer Paramètres" }).click();
  await expect.poll(() => pct("stock", "height")).toBe(100);
  // Il n'y a plus de réglage « Disposition intelligente » dans Paramètres
  await page.goto("/?ecran=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.getByTestId("personalization-nav").locator("[data-section=windows]").click();
  await expect(page.getByTestId("setting-windows")).toBeVisible();
  await expect(page.getByTestId("setting-arrange")).toHaveCount(0);
  await expect(page.getByTestId("setting-switcher")).toHaveCount(0);
});

test("fenêtre agrandie : « remettre en fenêtre » propose aussi les dispositions au survol", async ({ page }) => {
  await twoWindows(page);
  await (await layoutMenu(page, "stock")).getByRole("menuitem", { name: "Plein écran" }).click();
  const tools = page.getByTestId("maximized-tools");
  await tools.getByRole("button", { name: /Remettre « Stock » en fenêtre/ }).hover();
  const menu = page.getByTestId("layout-menu");
  await expect(menu).toBeVisible();
  await menu.getByRole("menuitem", { name: "Diviser · à droite" }).click();
  await expect(reduced(page, "stock")).not.toHaveAttribute("data-maximized", "true");
  await expect(page.getByTestId("layout-assist")).toBeVisible();
});

test("Paramètres → Personnalisation → Fenêtres : voile de la vue et image d'arrière-plan", async ({ page }) => {
  await page.goto("/?ecran=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.getByTestId("personalization-nav").locator("[data-section=windows]").click();
  const s = page.getByTestId("setting-windows");
  await expect(s.getByTestId("setting-veil").getByRole("radio", { name: "Presque transparent" })).toHaveAttribute("aria-checked", "true");
  await s.getByTestId("setting-veil").getByRole("radio", { name: "Voile plus marqué" }).click();
  // Une petite image PNG (1 × 1) choisie sur l'ordinateur
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64");
  await s.getByTestId("veil-image-input").setInputFiles({ name: "fond.png", mimeType: "image/png", buffer: png });
  await expect(s.getByRole("button", { name: "Retirer l'image" })).toBeVisible();
  // La vue Alt + Entrée reprend le voile et l'image
  await page.context().addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await page.goto("/");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  // Le dernier écran (Paramètres) se rouvre en fenêtre : on ouvre Ventes au clavier
  await page.keyboard.press("Control+Alt+v");
  await page.keyboard.press("Alt+Enter");
  const ov = page.getByTestId("windows-overview");
  await expect(ov).toHaveAttribute("data-veil", "strong");
  expect(await ov.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain("data:image/jpeg");
});

test("Alt + N : aperçus à la même taille que la vue Alt + Entrée", async ({ page }) => {
  await twoWindows(page);
  await page.keyboard.press("Alt+Enter");
  const ovCard = page.getByTestId("windows-overview").locator("[data-preview-window]").first();
  await expect(ovCard).toBeVisible();
  // La vue s'ouvre avec un léger zoom : on mesure une fois l'animation terminée
  await page.getByTestId("windows-overview").evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
  const big = Math.round((await ovCard.boundingBox())!.width);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("windows-overview")).toHaveCount(0);
  await page.keyboard.down("Alt");
  await page.keyboard.press("n");
  const swCard = page.getByTestId("window-switcher").locator("[data-preview-window]").first();
  await expect(swCard).toBeVisible();
  // Même taille, au pixel près (arrondis du navigateur)
  expect(Math.abs(Math.round((await swCard.boundingBox())!.width) - big)).toBeLessThanOrEqual(6);
  // Les deux aperçus côte à côte, sur une seule rangée
  const cards = page.getByTestId("window-switcher").locator("[data-preview-window]");
  expect(Math.abs((await cards.nth(0).boundingBox())!.y - (await cards.nth(1).boundingBox())!.y)).toBeLessThan(2);
  await page.keyboard.up("Alt");
});
