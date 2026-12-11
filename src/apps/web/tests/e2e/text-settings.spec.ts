import { type Page, expect, test } from "@playwright/test";

/** Paramètres → Personnalisation → Texte (maquette « Texte et icônes » du 06/12/2026) : taille, épaisseur, police, contraste. */
test.beforeEach(async ({ context }) => {
  await context.clearCookies();
  // Ces tests partent du mode Liste (la Mosaïque est le mode par défaut depuis le 06/12/2026, testée à part)
  await context.addCookies([{ name: "sc-layout", value: "list", url: "http://localhost:3100" }]);
});

async function openText(page: Page) {
  await page.goto("/?ecran=settings&rubrique=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.getByTestId("personalization-nav").locator("[data-section=text]").click();
  await expect(page.getByTestId("setting-text-size")).toBeVisible();
}
const html = (page: Page) => page.locator("html");
const fontSize = (page: Page, sel: string) => page.locator(sel).first().evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));

test("Texte : la taille choisie s'applique à toute l'application et reste après rechargement", async ({ page }) => {
  await openText(page);
  await expect(html(page)).toHaveAttribute("data-text-size", "m");
  const before = await fontSize(page, "[data-testid=personalization-nav] [data-section=icons]");
  expect(before).toBeCloseTo(14, 0);
  await page.getByTestId("setting-text-size").locator("[data-value=xxl]").click();
  await expect(html(page)).toHaveAttribute("data-text-size", "xxl");
  // Le menu des rubriques (texte de 14 px) passe à 20 px, dans la même proportion
  expect(await fontSize(page, "[data-testid=personalization-nav] [data-section=icons]")).toBeCloseTo(20, 0);
  await expect(page.getByTestId("text-scale")).toContainText("20 px");
  // Chaque taille affichée dans l'échelle est la taille réelle (contrôle d'écran du 06/12/2026)
  for (const k of ["page", "block", "body", "label", "note"]) {
    const shown = Number(await page.getByTestId("text-scale").locator(`[data-scale=${k}]`).locator("xpath=preceding-sibling::span[1]").getAttribute("data-px"));
    expect(await fontSize(page, `[data-testid=text-scale] [data-scale=${k}]`)).toBeCloseTo(shown, 0);
  }
  await page.reload();
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(html(page)).toHaveAttribute("data-text-size", "xxl");
});

test("Texte : épaisseur plus marquée, police choisie, contraste renforcé", async ({ page, context }) => {
  // Couleur principale Or (liens à 2,8:1) : le cas où l'ajustement automatique du contraste sert vraiment
  await context.addCookies([{ name: "sc-selection", value: "gold", url: "http://localhost:3100" }]);
  await openText(page);
  const weight = () => page.locator("body").evaluate((el) => getComputedStyle(el).fontWeight);
  expect(await weight()).toBe("400");
  await page.getByTestId("setting-text-weight").locator("[data-value=strong]").click();
  expect(await weight()).toBe("500");

  await page.getByTestId("setting-font").locator("[data-value=atkinson]").click();
  await expect(html(page)).toHaveAttribute("data-font", "atkinson");
  expect(await page.locator("body").evaluate((el) => getComputedStyle(el).fontFamily)).toContain("Atkinson Hyperlegible");
  // Les 10 polices sont proposées, chacune avec sa description
  await expect(page.getByTestId("setting-font").getByRole("radio")).toHaveCount(10);

  // Contraste Renforcé : texte secondaire plus foncé ; le tableau de l'illustration atteint 7 : 1 partout
  const muted = () => page.locator("body").evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--sc-muted").trim());
  const std = await muted();
  await page.getByTestId("setting-contrast").locator("[data-value=hi]").click();
  await expect(html(page)).toHaveAttribute("data-contrast", "hi");
  expect(await muted()).toBe("#3f4a5e");
  expect(std).not.toBe("#3f4a5e");
  await expect(page.getByTestId("text-contrast-table").getByLabel("Trop pâle")).toHaveCount(0);
  // Sans ajustement automatique, la couleur des liens ne suit plus le niveau Renforcé
  await page.getByTestId("setting-contrast-auto").click();
  await expect(page.getByTestId("text-contrast-table").locator("[data-row=link]").getByLabel("Trop pâle")).toBeVisible();

  // Réglages par défaut, après confirmation
  await page.getByTestId("text-reset").click();
  await page.getByRole("button", { name: "Revenir aux réglages par défaut" }).click();
  await expect(html(page)).toHaveAttribute("data-font", "inter");
  await expect(html(page)).toHaveAttribute("data-contrast", "std");
  await expect(html(page)).toHaveAttribute("data-text-weight", "normal");
});

test("Texte : rien ne déborde sur téléphone, même en taille Maximale", async ({ page, isMobile }) => {
  test.skip(!isMobile, "téléphone seulement");
  await openText(page);
  await page.getByTestId("setting-text-size").locator("[data-value=xxl]").click();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("Texte : en anglais et en sombre, contraste Maximal sur fond noir, choix retenus après rechargement, sans erreur", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await context.addCookies([
    { name: "NEXT_LOCALE", value: "en", url: "http://localhost:3100" },
    { name: "sc-theme", value: "dark", url: "http://localhost:3100" },
  ]);
  await openText(page);
  await expect(page.getByTestId("setting-text-size")).toContainText("Text size");
  await expect(page.getByTestId("setting-contrast")).toContainText("Enhanced");
  await page.getByTestId("setting-contrast").locator("[data-value=max]").click();
  await page.getByTestId("setting-text-weight").locator("[data-value=strong]").click();
  await page.getByTestId("setting-font").locator("[data-value=lato]").click();
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await bg()).toBe("rgb(0, 0, 0)");
  await page.reload();
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(html(page)).toHaveAttribute("data-contrast", "max");
  await expect(html(page)).toHaveAttribute("data-text-weight", "strong");
  await expect(html(page)).toHaveAttribute("data-font", "lato");
  expect(await bg()).toBe("rgb(0, 0, 0)");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});
