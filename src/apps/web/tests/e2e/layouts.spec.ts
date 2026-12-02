import { type Page, expect, test } from "@playwright/test";

/** Dispositions des fenêtres et changement de fenêtre avec aperçus (validés le 02/12/2026) — ordinateur seulement. */

test.beforeEach(async ({ context, isMobile }) => {
  test.skip(isMobile, "Téléphone : une fenêtre à la fois, en plein écran");
  await context.clearCookies();
});

async function twoWindows(page: Page) {
  await page.context().addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await page.goto("/");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.locator('[data-tile="sales"]').click();
  await page.keyboard.press("Control+Alt+s"); // Stock, par-dessus Ventes
  await expect(page.locator('[data-window="stock"]')).toBeVisible();
}
const win = (page: Page, key: string) => page.locator(`[data-window="${key}"]`);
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

test("disposition proposée (par défaut) : une bulle à l'ouverture, « Côte à côte » range les deux fenêtres", async ({ page }) => {
  await twoWindows(page);
  const bubble = page.getByTestId("arrange-bubble");
  await expect(bubble).toContainText("Côte à côte avec « Ventes »");
  await bubble.getByRole("button", { name: /Côte à côte/ }).click();
  await expect(bubble).toHaveCount(0);
  const d = await desk(page);
  expect(Math.abs((await win(page, "sales").boundingBox())!.x - d.x)).toBeLessThan(6);
  expect(Math.abs((await win(page, "stock").boundingBox())!.x - (d.x + d.width / 2))).toBeLessThan(6);
});

test("la bulle se ferme si l'autre fenêtre est fermée, et ne passe pas par-dessus Alt + Entrée", async ({ page }) => {
  await twoWindows(page);
  const bubble = page.getByTestId("arrange-bubble");
  await expect(bubble).toBeVisible();
  // Fermer « Ventes », proposée comme voisine : la bulle disparaît
  // (Ventes est sous Stock : on déclenche directement son bouton de fermeture)
  await win(page, "sales").getByRole("button", { name: "Fermer Ventes" }).dispatchEvent("click");
  await expect(bubble).toHaveCount(0);
  // Rouvrir Ventes : nouvelle bulle, fermée dès l'ouverture de la vue Alt + Entrée
  await page.keyboard.press("Control+Alt+v");
  await expect(bubble).toBeVisible();
  await page.keyboard.press("Alt+Enter");
  await expect(page.getByTestId("windows-overview")).toBeVisible();
  await expect(bubble).toHaveCount(0);
});

test("disposition automatique (Paramètres) : les fenêtres se rangent seules, sans bulle", async ({ page }) => {
  await page.context().addCookies([{ name: "sc-window-arrange", value: "auto", url: "http://localhost:3100" }]);
  await twoWindows(page);
  await expect(page.getByTestId("arrange-bubble")).toHaveCount(0);
  const d = await desk(page);
  await expect.poll(async () => Math.round(((await win(page, "stock").boundingBox())!.width / d.width) * 100)).toBe(50);
  // Une 3e fenêtre : une grande à gauche, deux à droite
  await page.keyboard.press("Control+Alt+p"); // Paramètres
  await expect.poll(async () => Math.round(((await win(page, "settings").boundingBox())!.height / d.height) * 100)).toBe(100);
});

test("fenêtre agrandie : « remettre en fenêtre » propose aussi les dispositions au survol", async ({ page }) => {
  await twoWindows(page);
  await page.getByTestId("arrange-bubble").getByRole("button", { name: "Laisser au centre" }).click();
  await (await layoutMenu(page, "stock")).getByRole("menuitem", { name: "Plein écran" }).click();
  const tools = page.getByTestId("maximized-tools");
  await tools.getByRole("button", { name: /Remettre « Stock » en fenêtre/ }).hover();
  const menu = page.getByTestId("layout-menu");
  await expect(menu).toBeVisible();
  await menu.getByRole("menuitem", { name: "Diviser · à droite" }).click();
  await expect(reduced(page, "stock")).not.toHaveAttribute("data-maximized", "true");
  await expect(page.getByTestId("layout-assist")).toBeVisible();
});

test("Paramètres → Apparence → Fenêtres : voile de la vue et image d'arrière-plan", async ({ page }) => {
  await page.goto("/?ecran=settings");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  const s = page.getByTestId("setting-windows");
  await expect(s.getByTestId("setting-veil").getByRole("radio", { name: "Presque transparent" })).toHaveAttribute("aria-checked", "true");
  await s.getByTestId("setting-veil").getByRole("radio", { name: "Voile plus marqué" }).click();
  await s.getByTestId("setting-switcher").getByRole("radio", { name: "Très grands" }).click();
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
  // Alt + N reprend la taille « Très grands » (320 px)
  await page.keyboard.press("Escape");
  await page.keyboard.down("Alt");
  await page.keyboard.press("n");
  const first = page.locator("[data-preview-window]").first();
  await expect(first).toBeVisible();
  expect(Math.round((await first.boundingBox())!.width)).toBe(320);
  await page.keyboard.up("Alt");
});
