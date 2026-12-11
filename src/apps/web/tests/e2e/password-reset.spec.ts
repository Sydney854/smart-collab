import { expect, test } from "@playwright/test";

/** Mot de passe oublié et nouveau mot de passe (fiches core.forgot-password, core.reset-password ; sans Supabase ici). */
const ready = (page: import("@playwright/test").Page) => page.locator("html[data-ready=true]").waitFor({ state: "attached" });

test("lien « Mot de passe oublié ? » de la connexion, validation, refus clair sans serveur configuré", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/connexion");
  await ready(page);
  await page.getByTestId("forgot-link").click();
  await expect(page).toHaveURL(/\/connexion\/mot-de-passe-oublie$/);
  await expect(page.getByRole("heading", { level: 1, name: "Mot de passe oublié" })).toBeVisible();
  await page.getByLabel("E-mail").fill("pas-un-email");
  await page.getByRole("button", { name: "Recevoir le lien" }).click();
  await expect(page.getByText("Saisissez une adresse e-mail valide.")).toBeVisible();
  await page.getByLabel("E-mail").fill("alice@demo.test");
  await page.getByRole("button", { name: "Recevoir le lien" }).click();
  await expect(page.getByTestId("form-error")).toHaveText("Envoi indisponible : configuration du serveur incomplète.");
  await page.getByRole("link", { name: "Retour à la connexion" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Connexion" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("nouveau mot de passe : règles en clair, lien absent ou faux refusé avec « Demander un nouveau lien »", async ({ page }) => {
  await page.goto("/connexion/nouveau-mot-de-passe");
  await ready(page);
  await expect(page.getByTestId("reset-expired")).toContainText("Ce lien a expiré ou a déjà servi.");
  await page.getByRole("link", { name: "Demander un nouveau lien" }).click();
  await expect(page).toHaveURL(/mot-de-passe-oublie$/);

  await page.goto(`/connexion/nouveau-mot-de-passe?jeton=${"b".repeat(56)}`);
  await ready(page);
  const form = page.getByTestId("reset-form");
  await expect(form.locator("[data-rule=length]")).toHaveAttribute("data-ok", "false");
  await form.getByLabel("Nouveau mot de passe").fill("court");
  await form.getByRole("button", { name: "Enregistrer" }).click();
  await expect(form.locator("[data-rule=length]")).toHaveClass(/text-destructive/);
  await form.getByLabel("Nouveau mot de passe").fill("un-long-mot-de-passe");
  await form.getByLabel("Confirmez le mot de passe").fill("un-long-mot-de-passe");
  await expect(form.locator("[data-rule=length]")).toHaveAttribute("data-ok", "true");
  await expect(form.locator("[data-rule=same]")).toHaveAttribute("data-ok", "true");
  // Jauge de solidité (R2) et choix de déconnecter les autres appareils, coché par défaut (R6)
  await expect(form.getByTestId("password-strength")).toContainText(/^Solidité : /);
  await form.getByLabel("Nouveau mot de passe").fill("Mangue-Rouge-Plateau-7");
  await form.getByLabel("Confirmez le mot de passe").fill("Mangue-Rouge-Plateau-7");
  await expect(form.getByTestId("password-strength")).toHaveAttribute("data-score", "4");
  await expect(form.getByTestId("reset-others")).toHaveAttribute("data-state", "checked");
  await form.getByText("Déconnecter mes autres appareils").click();
  await expect(form.getByTestId("reset-others")).toHaveAttribute("data-state", "unchecked");
  await form.getByRole("button", { name: "Enregistrer" }).click();
  // Sans serveur configuré : refus clair, jamais de changement silencieux
  await expect(page.getByTestId("form-error")).toHaveText("Enregistrement indisponible : configuration du serveur incomplète.");
});

test("message « Mot de passe modifié » sur la connexion, et pages en anglais, sombre, sur téléphone", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/connexion?modifie=1");
  await ready(page);
  await expect(page.getByTestId("password-changed")).toContainText("Mot de passe modifié.");
  await context.addCookies(
    [
      ["NEXT_LOCALE", "en"],
      ["sc-theme", "dark"],
    ].map(([name, value]) => ({ name, value, url: "http://localhost:3100" })),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/connexion/mot-de-passe-oublie");
  await ready(page);
  await expect(page.getByRole("heading", { level: 1, name: "Forgot password" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Send the link" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.goto(`/connexion/nouveau-mot-de-passe?jeton=${"c".repeat(56)}`);
  await ready(page);
  await expect(page.getByRole("heading", { level: 1, name: "New password" })).toBeVisible();
  await page.getByLabel("New password").fill("Mango-Red-Plateau-7");
  await expect(page.getByTestId("password-strength")).toContainText("Strength: Excellent");
  for (const fr of ["Nouveau mot de passe", "Enregistrer", "Retour à la connexion"]) await expect(page.getByText(fr)).toHaveCount(0);
  expect(errors).toEqual([]);
});
