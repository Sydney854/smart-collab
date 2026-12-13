import { expect, test } from "@playwright/test";

/**
 * Scanner de l'écran Stock (retour du 13/12/2026) : la caméra est autorisée pour le site et s'ouvre réellement.
 * Caméra simulée par le navigateur de test ; rien n'est envoyé.
 */
test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] }, permissions: ["camera"] });

test.beforeEach(async ({ context }) => {
  await context.addCookies([{ name: "sc-layout", value: "list", url: "http://localhost:3100" }]);
});

test("la caméra est autorisée pour le site et s'ouvre ; fermer la fenêtre la referme", async ({ page, request }) => {
  const headers = (await request.get("/")).headers();
  expect(headers["permissions-policy"]).toContain("camera=(self)");
  await page.goto("/?ecran=stock");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  const screen = page.getByTestId("products-screen");
  await screen.getByRole("tab", { name: "Produits", exact: true }).click();
  await screen.getByRole("button", { name: "Scanner" }).click();
  const scanner = page.getByTestId("scanner");
  // Caméra ouverte : lecture automatique (live) ou, si le navigateur ne lit pas les codes, saisie (noReader) ; jamais refusée
  await expect(scanner).toHaveAttribute("data-camera", /^(live|noReader)$/);
  await expect.poll(() => page.getByTestId("scanner-video").evaluate((v: HTMLVideoElement) => v.videoWidth)).toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await expect(scanner).toBeHidden();
});
