import { type Page, expect, test } from "@playwright/test";

// Barre du haut, recherche, calendrier global, notifications et profil (maquette validée le 28/11/2026)

async function open(page: Page, layout: "list" | "mosaic" = "list") {
  await page.context().addCookies([{ name: "sc-layout", value: layout, url: "http://localhost:3100" }]);
  await page.goto("/");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
}

test("barre du haut : réseau, recherche, langue, nuit / jour, cloche, puis le profil", async ({ page }) => {
  await open(page);
  const bar = page.getByTestId("top-bar");
  const names = ["En ligne", "Rechercher", "Langue : Français", "Passer en thème sombre", "Notifications", "Menu utilisateur"];
  const xs: number[] = [];
  for (const n of names) {
    const el = n === "En ligne" ? bar.getByRole("status") : bar.getByRole("button", { name: n, exact: n !== "Notifications" });
    const box = (await el.first().boundingBox())!;
    xs.push(box.x);
  }
  expect([...xs].sort((a, b) => a - b)).toEqual(xs);
  // Plus de fil « entreprise › écran » ; Liste / Mosaïque est à gauche
  await expect(bar.getByRole("navigation", { name: /breadcrumb/i })).toHaveCount(0);
  const mode = (await bar.getByRole("radio", { name: "Mode Liste" }).boundingBox())!;
  expect(mode.x).toBeLessThan(xs[0]!);
  // Taille B : boutons de 32 px
  const search = (await bar.getByRole("button", { name: "Rechercher" }).boundingBox())!;
  expect(Math.round(search.width)).toBe(32);
});

test("recherche : loupe ou Ctrl + K, filtres des modules installés, action rapide, recherches récentes", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Rechercher" }).click();
  const dlg = page.getByTestId("search-dialog");
  await expect(dlg).toBeVisible();
  await expect(dlg.getByRole("group", { name: "Je recherche" }).getByRole("button", { name: "Ventes" })).toBeVisible();
  // Pas de filtre pour le Tableau de bord ni pour les Paramètres (ce ne sont pas des modules)
  await expect(dlg.getByRole("group", { name: "Je recherche" }).getByRole("button", { name: "Paramètres" })).toHaveCount(0);
  // Action rapide : Paramètres ouvre l'écran
  await dlg.getByRole("option", { name: "Paramètres" }).click();
  await expect(dlg).toHaveCount(0);
  await expect(page.locator('[data-screen="settings"]')).toBeVisible();

  // Ctrl + K, recherche limitée à un module, puis retenue dans « Recherches récentes »
  await page.keyboard.press("Control+k");
  await expect(dlg).toBeVisible();
  await dlg.getByRole("button", { name: "Stock" }).click();
  await dlg.getByRole("combobox").fill("riz parfumé");
  await expect(dlg.getByRole("option", { name: "Rechercher « riz parfumé » dans Stock" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(dlg).toHaveCount(0);
  await page.keyboard.press("Control+k");
  await expect(dlg.getByRole("group", { name: "Recherches récentes" }).getByRole("option", { name: "riz parfumé" })).toBeVisible();
  // Un mot trouve un écran, sans accents ni majuscules ; flèches + Entrée
  await dlg.getByRole("combobox").fill("parametres");
  await page.keyboard.press("Enter");
  await expect(page.locator('[data-screen="settings"]')).toBeVisible();
});

test("calendrier global (proposition 3) : raccourci, puis « Du » et « Au », appliqués tout de suite et retenus", async ({ page }) => {
  await open(page);
  const shortcut = page.getByTestId("range-shortcut");
  await expect(shortcut).toHaveValue("thisMonth");
  const revenue = page.getByTestId("kpis").locator("> *").first();
  const before = await revenue.innerText();
  await shortcut.selectOption("thisYear");
  await expect(revenue).not.toHaveText(before);
  await expect(page.getByTestId("range-from")).toHaveText(/^01\/01\/\d{4}/);
  // Trimestre (demande du 29/11/2026) : le trimestre en cours commence le 1er janvier, avril, juillet ou octobre
  // Liste proposée au départ (30/11/2026) : sans « 30 derniers jours », « Ce trimestre » ni « Trimestre dernier »
  for (const gone of ["30 derniers jours", "Ce trimestre", "Trimestre dernier"]) await expect(shortcut.locator("option", { hasText: gone })).toHaveCount(0);
  await expect(shortcut.locator("option", { hasText: "1er trimestre" })).toHaveText("1er trimestre");
  await shortcut.selectOption(`q${Math.floor(new Date().getMonth() / 3) + 1}`);
  await expect(page.getByTestId("range-from")).toHaveText(/^01\/(01|04|07|10)\/\d{4}/);
  await shortcut.selectOption("thisYear");
  // « Du » : un calendrier d'un mois qui se referme dès qu'on choisit le jour ; le raccourci passe à « Choisir… »
  await page.getByTestId("range-from").click();
  await page.getByRole("dialog").getByRole("button", { name: /15/ }).first().click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByTestId("range-from")).toHaveText(/^15\/01\/\d{4}/);
  await expect(shortcut).toHaveValue("");
  const label = await page.getByTestId("range-from").innerText();
  await page.reload();
  await expect(page.getByTestId("range-from")).toHaveText(label);
  // Pas de date « Au » avant « Du » (sur le mois en cours, quand on est après le 15)
  if (new Date().getDate() > 15) {
    await shortcut.selectOption("thisMonth");
    await page.getByTestId("range-from").click();
    await page.getByRole("dialog").getByRole("button", { name: /15/ }).first().click();
    await page.getByTestId("range-to").click();
    await expect(page.getByRole("dialog").getByRole("button", { name: /14/ }).first()).toBeDisabled();
  }
});

test("notifications : panneau avec « Uniquement non lu », vide quand il n'y a rien de réel", async ({ page }) => {
  await open(page);
  await page.getByTestId("notifications-button").click();
  const panel = page.getByTestId("notifications-panel");
  await expect(panel.getByRole("heading", { name: "Notifications" })).toBeVisible();
  await expect(panel.getByRole("switch", { name: "Uniquement non lu" })).toBeVisible();
  // Démonstration sans base : aucune notification inventée
  await expect(panel.getByTestId("notifications-empty")).toHaveText("Aucune notification");
  await expect(page.getByTestId("notifications-dot")).toHaveCount(0);
  await panel.getByRole("button", { name: "Fermer les notifications" }).click();
  await expect(panel).toHaveCount(0);
});

test("profil : Paramètres (ouvre l'écran), Couleur principale, Déconnexion ; pas de « Mon profil » avant son écran", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Menu utilisateur" }).click();
  for (const n of ["Paramètres", "Couleur principale"]) await expect(page.getByRole("menuitem", { name: n })).toBeVisible();
  // Démonstration sans connexion : pas de « Se déconnecter » (bouton qui ne ferait rien)
  await expect(page.getByRole("menuitem", { name: "Se déconnecter" })).toHaveCount(0);
  await expect(page.getByRole("menuitem", { name: "Mon profil" })).toHaveCount(0);
  await page.getByRole("menuitem", { name: "Paramètres" }).click();
  await expect(page.locator('[data-screen="settings"]')).toBeVisible();
});

test("Mosaïque : Liste / Mosaïque en premier, puis l'entreprise et ses « ··· »", async ({ page, isMobile }) => {
  await open(page, "mosaic");
  const bar = page.getByTestId("top-bar");
  const mode = (await bar.getByRole("radio", { name: "Mode Mosaïque" }).boundingBox())!;
  const company = bar.getByRole("button", { name: /^Entreprise : / });
  const c = (await company.boundingBox())!;
  expect(mode.x).toBeLessThan(c.x);
  if (!isMobile) await expect(company).toContainText("Boutique Démo Cocody");
  await company.click();
  await expect(page.getByRole("menu")).toContainText("Commerce");
});

test("barre du haut à 390 px, en anglais et en sombre : panneaux sans erreur, sans débordement, sans texte français", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errors.push(m.text()));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.context().addCookies(
    [
      ["sc-layout", "list"],
      ["sc-theme", "dark"],
      ["NEXT_LOCALE", "en"],
    ].map(([name, value]) => ({ name, value, url: "http://localhost:3100" })),
  );
  await page.goto("/");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  const fits = async (what: string) => {
    const scroll = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scroll, what).toBeLessThanOrEqual(390);
  };
  const noFrench = async (what: string, loc: ReturnType<Page["locator"]>) => {
    const text = await loc.innerText();
    for (const fr of ["Recherche", "Actions rapides", "Notifications non", "Aucune", "Appliquer", "Annuler", "Paramètres", "Couleur"]) expect(text, `${what} : ${fr}`).not.toContain(fr);
  };
  await fits("barre");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByTestId("search-dialog")).toBeVisible();
  await noFrench("recherche", page.getByTestId("search-dialog"));
  await fits("recherche");
  await page.keyboard.press("Escape");
  await page.getByTestId("notifications-button").click();
  await expect(page.getByTestId("notifications-panel")).toContainText("No notifications");
  await noFrench("notifications", page.getByTestId("notifications-panel"));
  await fits("notifications");
  await page.keyboard.press("Escape");
  await noFrench("période", page.getByTestId("range-picker"));
  await page.getByTestId("range-to").click();
  const panel = (await page.getByRole("dialog").boundingBox())!;
  expect(panel.x).toBeGreaterThanOrEqual(0);
  expect(panel.x + panel.width).toBeLessThanOrEqual(390);
  await fits("calendrier");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "User menu" }).click();
  await noFrench("profil", page.getByRole("menu"));
  expect(errors).toEqual([]);
});


test("calendrier : année au-dessus du mois (liste des années), clic sur le mois = les 12 mois ; trimestres 1 à 4", async ({ page }) => {
  await open(page);
  // Trimestres de l'année en cours : seuls ceux déjà commencés
  // Sans titre de groupe : les trimestres sont directement dans la liste (décision du 30/11/2026)
  await expect(page.getByTestId("range-shortcut").locator("optgroup")).toHaveCount(0);
  const options = (await page.getByTestId("range-shortcut").locator("option").allInnerTexts()).filter((o) => /trimestre$/.test(o));
  expect(options[0]).toBe("1er trimestre");
  expect(options.length).toBe(Math.floor(new Date().getMonth() / 3) + 1);
  await page.getByTestId("range-shortcut").selectOption("q1");
  await expect(page.getByTestId("range-from")).toHaveText(/^01\/01\/\d{4}/);
  await expect(page.getByTestId("range-to")).toHaveText(/^31\/03\/\d{4}/);

  await page.getByTestId("range-from").click();
  const cal = page.getByTestId("range-from-calendar");
  const year = cal.getByRole("combobox", { name: "Année" });
  const title = cal.getByTestId("range-from-month-title");
  const yb = (await year.boundingBox())!;
  const tb = (await title.boundingBox())!;
  expect(yb.y + yb.height).toBeLessThanOrEqual(tb.y + 1);
  await expect(title).toHaveText("Janvier");
  // Liste des années
  const thisYear = new Date().getFullYear();
  await year.selectOption(String(thisYear - 1));
  // Clic sur le mois : les 12 mois de l'année affichée
  await title.click();
  const months = cal.getByTestId("range-from-months");
  await expect(months.getByRole("button")).toHaveCount(12);
  await months.getByRole("button", { name: `juin ${thisYear - 1}` }).click();
  await expect(title).toHaveText("Juin");
  await cal.getByRole("button", { name: /15/ }).first().click();
  await expect(page.getByTestId("range-from")).toHaveText(`15/06/${thisYear - 1}`);
});

test("Paramètres → Personnalisation : barre de période (raccourcis affichés, raccourci par défaut, premier jour)", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Menu utilisateur" }).click();
  await page.getByRole("menuitem", { name: "Paramètres" }).click();
  // Paramètres → tuile Personnalisation → rubrique Période (décision du 05/12/2026)
  await page.locator("[data-open=personalization]").click();
  await page.getByTestId("personalization-nav").locator("[data-section=period]").click();
  const section = page.getByTestId("setting-period");
  await expect(section).toBeVisible();
  // Masquer « Hier », choisir « Cette année » par défaut, la semaine commence le dimanche
  await section.getByRole("checkbox", { name: "Hier" }).click();
  await section.getByTestId("setting-period-default").selectOption("thisYear");
  await page.getByTestId("setting-week").getByRole("radio", { name: "Dimanche" }).click();
  await page.reload();
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("sc-dashboard-period")) localStorage.removeItem(k); });
  // Retour au Tableau de bord (le rechargement garde l'écran Personnalisation ouvert)
  await page.goto("/?ecran=dashboard");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  const shortcut = page.getByTestId("range-shortcut");
  await expect(shortcut).toHaveValue("thisYear");
  await expect(shortcut.locator("option", { hasText: "Hier" })).toHaveCount(0);
  await page.getByTestId("range-to").click();
  await expect(page.getByTestId("range-to-calendar").locator("th, [role=columnheader]").first()).toHaveText("D");
});

test("recherche en plein écran sur téléphone ; raccourci « Année dernière » (décisions du 01/12)", async ({ page, isMobile }) => {
  await open(page);
  await expect(page.getByTestId("range-shortcut").locator("option", { hasText: "Année dernière" })).toHaveCount(1);
  await page.getByTestId("range-shortcut").selectOption("lastYear");
  await expect(page.getByTestId("range-from")).toHaveText(`01/01/${new Date().getFullYear() - 1}`);
  await page.getByRole("button", { name: "Rechercher", exact: true }).click();
  const vp = page.viewportSize()!;
  // Mesure après l'animation d'ouverture (agrandissement de 95 % à 100 %)
  const width = () => page.getByTestId("search-dialog").boundingBox().then((b) => Math.round(b?.width ?? 0));
  if (isMobile) await expect.poll(width).toBe(vp.width);
  else await expect.poll(width).toBeLessThan(vp.width);
});
