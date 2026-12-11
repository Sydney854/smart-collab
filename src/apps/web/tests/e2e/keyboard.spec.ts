import { type Page, expect, test } from "@playwright/test";

/** Fenêtres au clavier, proposition B4 validée le 02/12/2026 (ordinateur seulement : pas de clavier sur téléphone). */

test.beforeEach(async ({ context, isMobile }) => {
  test.skip(isMobile, "Téléphone : pas de raccourcis clavier");
  await context.clearCookies();
  // Ces tests partent du mode Liste (la Mosaïque est le mode par défaut depuis le 06/12/2026, testée à part)
  await context.addCookies([{ name: "sc-layout", value: "list", url: "http://localhost:3100" }]);
});

async function open(page: Page, cookies: Record<string, string> = {}) {
  await page.context().addCookies(Object.entries(cookies).map(([name, value]) => ({ name, value, url: "http://localhost:3100" })));
  await page.goto("/");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
}
const win = (page: Page, key: string) => page.locator(`[data-window="${key}"]:visible`); // une fenêtre réduite reste en mémoire, cachée
const reduced = (page: Page, key: string) => page.locator(`[data-minimized-window="${key}"]`);
const tab = (page: Page, key: string) => page.locator(`[data-tab="${key}"]`);

test("Mosaïque : Alt+R réduit, Alt+N passe à la suivante, Alt+A agrandit, Alt+F et Alt+X ferment", async ({ page }) => {
  await open(page, { "sc-layout": "mosaic" });
  await page.locator('[data-tile="sales"]').click();
  await page.keyboard.press("Control+Alt+s"); // la 1re fenêtre recouvre les tuiles
  await expect(reduced(page, "stock")).toHaveAttribute("data-state", "front");

  await page.keyboard.press("Alt+r");
  await expect(win(page, "stock")).toHaveCount(0);
  await expect(reduced(page, "stock")).toHaveAttribute("data-state", "minimized");

  await page.keyboard.press("Alt+n");
  await expect(win(page, "stock")).toBeVisible();
  await page.keyboard.press("Alt+n");
  await expect(reduced(page, "sales")).toHaveAttribute("data-state", "front");

  await page.keyboard.press("Alt+a");
  await expect(reduced(page, "sales")).toHaveAttribute("data-maximized", "true");
  await page.keyboard.press("Alt+a");
  await expect(reduced(page, "sales")).not.toHaveAttribute("data-maximized", "true");

  await page.keyboard.press("Alt+f");
  await expect(reduced(page, "sales")).toHaveCount(0);
  await page.keyboard.press("Alt+x");
  await expect(reduced(page, "stock")).toHaveCount(0);
});

test("Alt+Entrée montre toutes les fenêtres ; flèche puis Entrée en choisit une", async ({ page }) => {
  await open(page, { "sc-layout": "mosaic" });
  await page.locator('[data-tile="sales"]').click();
  await page.keyboard.press("Control+Alt+s"); // la 1re fenêtre recouvre les tuiles
  await page.keyboard.press("Alt+Enter");
  const ov = page.getByTestId("windows-overview");
  await expect(ov).toBeVisible();
  await expect(ov.locator("[data-preview-window]")).toHaveCount(2);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(ov).toHaveCount(0);
  await expect(reduced(page, "sales")).toHaveAttribute("data-state", "front");
});

test("Alt Gr + 1re lettre ouvre l'écran ; Alt+I affiche les raccourcis", async ({ page }) => {
  await open(page, { "sc-layout": "mosaic" });
  // Alt Gr = Ctrl + Alt sous Windows
  await page.keyboard.press("Control+Alt+v");
  await expect(win(page, "sales")).toBeVisible();
  await page.keyboard.press("Alt+i");
  await expect(page.getByTestId("shortcuts-help")).toBeVisible();
  await expect(page.getByTestId("shortcuts-help")).toContainText("Alt Gr");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("shortcuts-help")).toHaveCount(0);
});

test("Mode Liste : Alt+N passe d'un onglet à l'autre, Alt+F ferme ; rien pendant la saisie", async ({ page }) => {
  await open(page, { "sc-layout": "list" });
  await page.keyboard.press("Control+Alt+s");
  await expect(tab(page, "stock")).toHaveAttribute("data-active", "true");
  await page.keyboard.press("Alt+n");
  await expect(tab(page, "stock")).toHaveAttribute("data-active", "false");
  await page.keyboard.press("Alt+n");
  await expect(tab(page, "stock")).toHaveAttribute("data-active", "true");
  await page.keyboard.press("Alt+f");
  await expect(tab(page, "stock")).toHaveCount(0);

  // Dans un champ, Alt Gr sert à taper : aucun écran ne s'ouvre
  await page.getByTestId("search-button").click();
  await page.getByRole("combobox").fill("");
  await page.keyboard.press("Control+Alt+s");
  await expect(tab(page, "stock")).toHaveCount(0);
});

test("aide et vue des fenêtres en anglais et en sombre : aucun texte français, aucune erreur", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await open(page, { "sc-layout": "mosaic", NEXT_LOCALE: "en", "sc-theme": "dark" });
  await page.keyboard.press("Control+Alt+s");
  await page.keyboard.press("Alt+i");
  const help = page.getByTestId("shortcuts-help");
  await expect(help).toContainText("Window shortcuts");
  await expect(help).not.toContainText(/Réduire|Fermer|Entrée/);
  // Pendant l'aide, Alt+F ne ferme rien derrière
  await page.keyboard.press("Alt+f");
  await expect(page.locator("[data-window]")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Alt+Enter");
  await expect(page.getByTestId("windows-overview")).toContainText("Open windows");
  await page.keyboard.press("Escape");
  expect(errors).toEqual([]);
});
