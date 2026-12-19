import { type Page, expect, test } from "@playwright/test";

/**
 * Produits et stocks en démonstration (maquette du 8e tour validée, fiches 05_UI_UX/maquettes/produits.*.md) :
 * présentation DreamsERP, fiche produit et création au choix de l'administrateur. Données fictives, rien n'est enregistré.
 */

const URL = "http://localhost:3100";

test.beforeEach(async ({ context }) => {
  await context.addCookies([{ name: "sc-layout", value: "list", url: URL }]);
});

async function openStock(page: Page) {
  await page.goto("/?ecran=stock");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await expect(page.getByTestId("products-screen")).toBeVisible();
}
const screen = (page: Page) => page.getByTestId("products-screen");
const tab = (page: Page, name: string) => screen(page).getByRole("tab", { name, exact: true });

test("alerte de surstock (19/12/2026) : carte de la vue d'ensemble et liste filtrée", async ({ page }) => {
  await openStock(page);
  await page.locator('[data-health-action="Surstocks"]').getByRole("button", { name: "Voir la liste" }).click();
  await expect(page.getByTestId("catalog-card")).toBeVisible();
  await expect(page.getByText("Produits en surstock").first()).toBeVisible();
  await expect(screen(page).getByText("1 produit", { exact: true }).first()).toBeVisible();
  // Le produit en surstock (stock total 60 pour un maximum de 40) porte le statut « Surstock » dans la liste
  const row = screen(page).locator("tr[data-product]").filter({ hasText: "PRD-0425" });
  await expect(row.getByText("Surstock", { exact: true })).toBeVisible();
});

test("catalogue : une seule barre, en-têtes triables, liste continue, menu Action (Aperçu, Supprimer)", async ({ page }) => {
  await openStock(page);
  // Réglages par défaut : fiche visuelle (option 2), création en page complète (option 3)
  await expect(screen(page)).toHaveAttribute("data-sheet", "visual");
  await expect(screen(page)).toHaveAttribute("data-creation", "page");
  // Vue d'ensemble : ni Imprimer, ni Exporter, ni Ajouter ; période au modèle Smart Collab
  await expect(page.getByTestId("products-overview")).toBeVisible();
  await expect(page.getByTestId("overview-kpis").locator("[data-kpi]")).toHaveCount(6);
  await expect(page.getByTestId("health-score")).toContainText("points à regarder");
  // 5 actions depuis le 19/12/2026 : ruptures, sous le seuil, surstocks, dormants, comptages
  await expect(page.locator("[data-health-action]")).toHaveCount(5);
  await expect(page.getByTestId("health-overstock")).toHaveText("1 surstock");
  // « Lancer l'inventaire » visible mais grisé (retour du 13/12)
  await expect(page.getByTestId("health-cta-soon")).toBeDisabled();
  await expect(page.locator("[data-health-action]").filter({ has: page.getByTestId("health-cta-soon") })).toContainText("Bientôt disponible");
  await expect(page.getByTestId("best-sellers").locator("[data-best]")).toHaveCount(4);
  await expect(screen(page).getByRole("button", { name: /^(Imprimer|Exporter|Ajouter)/ })).toHaveCount(0);
  await expect(page.getByTestId("range-shortcut")).toBeVisible();

  await tab(page, "Produits").click();
  await expect(screen(page).getByRole("heading", { name: "Produits" })).toBeVisible();
  // Onglets du haut : pas de cadre vert après un clic (retour du 13/12)
  const ring = await tab(page, "Produits").evaluate((el) => `${getComputedStyle(el).boxShadow} ${getComputedStyle(el).outlineStyle}`);
  expect(ring).not.toMatch(/3px|solid/);
  // Présentation d'origine : trait de l'onglet actif à la couleur du texte (pas la couleur de sélection), texte non gras
  const style = await tab(page, "Produits").evaluate((el) => ({ line: getComputedStyle(el, "::after").backgroundColor, text: getComputedStyle(el).color, weight: getComputedStyle(el).fontWeight }));
  expect(style.weight).toBe("500");
  expect(style.line).toBe(await screen(page).getByRole("heading", { name: "Produits" }).evaluate((el) => getComputedStyle(el).color));
  // Scanner : ouvre la caméra (ici sans caméra) ; le code tapé ouvre la fiche, un code inconnu est signalé (retour du 13/12)
  await screen(page).getByRole("button", { name: "Scanner" }).click();
  const scanner = page.getByTestId("scanner");
  await expect(scanner).toBeVisible();
  await expect(scanner).not.toHaveAttribute("data-camera", "starting");
  await page.getByTestId("scanner-input").fill("0000000000000");
  await page.getByTestId("scanner-search").click();
  await expect(page.getByTestId("scanner-missing")).toHaveText("Aucun produit pour le code 0000000000000");
  const firstCode = (await screen(page).locator("tr[data-product]").first().getAttribute("data-product")) ?? "";
  await page.getByTestId("scanner-input").fill(firstCode);
  await page.getByTestId("scanner-search").click();
  await expect(scanner).toBeHidden();
  await expect(page.getByTestId("product-sheet-visual")).toBeVisible();
  await tab(page, "Produits").click();
  // Liste continue : les 26 produits, sans pages
  await expect(screen(page).locator("tr[data-product]")).toHaveCount(26);
  await expect(page.getByTestId("table-end")).toContainText("26 produits");
  await expect(screen(page).getByRole("button", { name: /Suivant|Précédent/ })).toHaveCount(0);
  // Nouveautés d'abord, puis Plus anciens
  await expect(screen(page).locator("tr[data-product]").first()).toHaveAttribute("data-product", "PRD-0426");
  await page.getByTestId("sort-button").click();
  await expect(page.getByTestId("sort-button")).toHaveText("Trier : Nouveautés");
  await page.getByRole("menuitemradio", { name: "Plus anciens" }).click();
  await expect(page.getByTestId("sort-button")).toHaveText("Trier : Plus anciens");
  await expect(screen(page).locator("tr[data-product]").first()).toHaveAttribute("data-product", "PRD-0401");
  // En-tête : croissant, décroissant, puis sans tri
  const sale = screen(page).locator("[data-sort=sale]");
  await sale.click();
  await expect(sale).toHaveAttribute("data-dir", "asc");
  await expect(page.getByTestId("sort-button")).toHaveText("Trier : Prix de vente");
  await sale.click();
  await expect(sale).toHaveAttribute("data-dir", "desc");
  await sale.click();
  await expect(sale).toHaveAttribute("data-dir", "none");
  await expect(page.getByTestId("sort-button")).toHaveText("Trier : Plus anciens");

  // Menu Action → Aperçu : synthèse de la fiche visuelle dans une fenêtre centrée
  const first = screen(page).locator("tr[data-product]").first();
  await first.getByRole("button", { name: /Ouvrir la fiche de/ }).click();
  await expect(page.getByRole("menuitem")).toHaveText(["Aperçu", "Supprimer"]);
  await page.getByRole("menuitem", { name: "Aperçu" }).click();
  const preview = page.getByTestId("product-preview");
  await expect(preview.getByTestId("preview-status")).toContainText(/Stock total\s*\d+ unités?/);
  // Boutons pas prêts grisés (D1) : « Ajuster » sans modification, « Transférer », « Commander » ; « Étiquette » actif
  for (const name of ["Ajuster", "Transférer", "Commander"]) await expect(preview.getByRole("button", { name })).toBeDisabled();
  await expect(preview.getByRole("button", { name: "Étiquette" })).toBeEnabled();
  await preview.getByRole("button", { name: /Ouvrir la fiche/ }).click();
  const sheet = page.getByTestId("product-sheet-visual");
  // Toutes les informations : les 7 rubriques en onglets, sur une seule ligne (maquette)
  await sheet.getByTestId("all-sections").locator("summary").click();
  const heads = sheet.getByTestId("all-sections").locator("[role=tab][data-section]");
  await expect(heads).toHaveCount(7);
  const tops = await heads.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
  await expect(sheet.getByTestId("identity-photo")).toBeVisible();
  await expect(sheet.getByTestId("threshold-info")).toBeVisible();
  // Plus de bouton Modifier ni de bandeau : « Nouveau » à la place, le code-barres n'est plus dans Identité
  await expect(sheet.getByRole("button", { name: "Modifier", exact: true })).toHaveCount(0);
  await expect(sheet.getByTestId("sheet-new")).toHaveText("Nouveau");
  await expect(page.getByTestId("edit-banner")).toHaveCount(0);
  const panel = sheet.getByTestId("all-sections").getByRole("tabpanel");
  await expect(panel).not.toContainText("Code-barres");
  // On modifie la désignation dans l'onglet Identité, puis « Ajuster » valide la modification
  const adjust = sheet.locator("[data-quick=adjust]");
  await expect(adjust).not.toHaveAttribute("data-pending");
  // « Ajuster » grisé tant que rien n'est modifié (D1)
  await expect(adjust).toBeDisabled();
  // Espace en fin de saisie : retiré à l'enregistrement, et « Ajuster » ne laisse plus rien en attente (retour du 13/12)
  await panel.getByLabel("Désignation").fill("Robe en lin bleue ");
  await expect(adjust).toHaveAttribute("data-pending", "true");
  await expect(sheet.getByRole("heading", { name: "Robe en lin bleue" })).toHaveCount(0);
  await adjust.click();
  await expect(sheet.getByRole("heading", { name: "Robe en lin bleue" })).toBeVisible();
  await expect(adjust).not.toHaveAttribute("data-pending");
  // Juste après « Ajuster », quitter la fiche ne redemande plus « Quitter sans valider ? » (retour du 13/12)
  await sheet.getByTestId("sheet-crumb-back").click();
  await expect(page.getByText("Quitter sans valider ?")).toHaveCount(0);
  await screen(page).locator("tr[data-product]").filter({ hasText: "Robe en lin bleue" }).first().click();
  await sheet.getByTestId("all-sections").locator("summary").click();
  // Prix d'achat vidé : « Ajuster » refuse, rien n'est enregistré
  await sheet.getByTestId("all-sections").locator("[role=tab][data-section=prices]").click();
  await panel.getByLabel("Prix d'achat HT").fill("");
  await adjust.click();
  await expect(page.getByText("La désignation, la référence, la catégorie, le prix d'achat et le prix de vente sont obligatoires", { exact: false })).toBeVisible();
  // Plus de crayon : il suffit de cliquer une case pour la modifier
  await expect(panel.locator("[data-editable]")).toHaveCount(0);
  await sheet.getByTestId("all-sections").locator("[role=tab][data-section=identity]").click();
  // Quitter avec un changement non validé : confirmation demandée
  await sheet.getByRole("button", { name: "Étiquette" }).click();
  const leave = page.getByRole("alertdialog");
  await expect(leave).toContainText("Quitter sans valider ?");
  await leave.getByRole("button", { name: "Quitter sans valider" }).click();
  // Étiquette : produit à 3 déclinaisons (Taille S, M, L) = 3 lignes, chacune avec son propre code-barres (A2)
  const queue = page.getByTestId("label-queue").locator("[data-label-line]");
  await expect(queue).toHaveCount(3);
  await expect(queue.first()).toContainText("Taille : S");
  await screen(page).getByRole("button", { name: /^Imprimer \(/ }).click();
  const codes = await page.getByTestId("print-window").locator("[data-label-tag] span.tabular-nums").filter({ hasText: /^\d{13}$/ }).allTextContents();
  expect(new Set(codes).size).toBeGreaterThanOrEqual(3);
  // Planche d'étiquettes toujours blanche, même en thème sombre (D3)
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  const bg = await page.locator("[data-label-tag]").first().evaluate((el) => getComputedStyle(el).backgroundColor);
  await page.evaluate(() => document.documentElement.removeAttribute("data-theme"));
  const [r, g, b] = (bg.match(/[\d.]+/g) ?? []).map(Number);
  expect(r + g + b).toBeGreaterThan(700);
  await page.keyboard.press("Escape");

  // Supprimer : un produit avec mouvements est archivé, motif obligatoire
  await tab(page, "Produits").click();
  await screen(page).locator("tr[data-product]").first().getByRole("button", { name: /Ouvrir la fiche de/ }).click();
  await page.getByRole("menuitem", { name: "Supprimer" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("archivé");
  await expect(dialog.getByRole("button", { name: "Archiver" })).toBeDisabled();
  await dialog.getByRole("textbox").fill("Plus vendu en boutique");
  await dialog.getByRole("button", { name: "Archiver" }).click();
  await expect(screen(page).locator("tr[data-product]")).toHaveCount(25);
});

test("recherche avancée : type + champ d'application, pastille active, et clic de la vue d'ensemble", async ({ page }) => {
  await openStock(page);
  await page.getByRole("gridcell", { name: /Classe A, rotation Rapide/ }).click();
  await expect(page.getByTestId("matrix-drill").locator("[data-matrix-row]")).toHaveCount(10);
  await page.getByRole("button", { name: "Ouvrir dans le catalogue" }).click();
  const chip = page.getByTestId("search-chip");
  await expect(chip).toContainText("Classe A · Une rotation : Rapide");
  await expect(page.getByTestId("catalog-count")).toHaveText("10 produits");
  await chip.getByRole("button", { name: "Retirer la recherche" }).click();
  await expect(chip).toHaveCount(0);
  await expect(page.getByTestId("catalog-count")).toHaveText("26 produits");

  await page.getByTestId("advanced-search-open").click();
  const dlg = page.getByTestId("advanced-search");
  await expect(dlg.getByRole("radio", { name: /Liste des produits/ })).toHaveAttribute("aria-checked", "true");
  await dlg.getByRole("radio", { name: /Dépôt-vente/ }).click();
  await page.getByTestId("search-scope").click();
  await page.getByRole("option", { name: "Une catégorie" }).click();
  await dlg.getByTestId("search-values").getByRole("checkbox").nth(1).click(); // nth(0) = « Tout cocher »
  const n = (await page.getByTestId("search-count").textContent())?.match(/\d+/)?.[0] ?? "0";
  // Pas de liseré au-dessus du bandeau : fenêtre sans fond propre, bandeau collé au bord haut (retour du 13/12)
  const edge = await dlg.evaluate((el) => {
    const head = el.querySelector("[data-testid=advanced-search-head]") as HTMLElement;
    return { bg: getComputedStyle(el).backgroundColor, gap: head.getBoundingClientRect().top - el.getBoundingClientRect().top };
  });
  expect(edge.bg).toBe("rgba(0, 0, 0, 0)");
  expect(edge.gap).toBeLessThanOrEqual(0.5);
  // « Tout cocher » avant les choix (retour du 13/12)
  await page.getByTestId("search-scope").click();
  await page.getByRole("option", { name: "Une catégorie" }).click();
  await page.getByTestId("search-values-all").click();
  const boxes = dlg.getByTestId("search-values").getByRole("checkbox");
  await expect(page.getByTestId("search-values-all")).toHaveAttribute("data-state", "checked");
  await expect(boxes.nth(1)).toBeChecked();
  await expect(boxes.last()).toBeChecked();
  await page.getByTestId("search-values-all").click();
  await expect(boxes.nth(1)).not.toBeChecked();
  // « Un site » et « Un bon de livraison » ne sont plus proposés (C2)
  await page.getByTestId("search-scope").click();
  await expect(page.getByRole("option", { name: /Un site|Un bon de livraison/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  // Champ sans valeur à cocher
  await page.getByTestId("search-scope").click();
  await page.getByRole("option", { name: "Produits en rupture" }).click();
  await expect(dlg).toContainText("Rien à cocher");
  await page.getByTestId("search-scope").click();
  await page.getByRole("option", { name: "Une catégorie" }).click();
  await dlg.getByTestId("search-values").getByRole("checkbox").nth(1).click(); // nth(0) = « Tout cocher »
  await expect(page.getByTestId("search-count")).toContainText(n);
  // Un seul « Exécuter » (en bas) ; bandeau à la couleur de sélection
  await expect(page.getByTestId("advanced-search").getByRole("button", { name: "Exécuter" })).toHaveCount(1);
  const headBg = await page.getByTestId("advanced-search-head").evaluate((el) => getComputedStyle(el).backgroundColor);
  const selBg = await page.evaluate(() => { const d = document.createElement("div"); d.style.background = "var(--color-selection)"; document.body.append(d); const c = getComputedStyle(d).backgroundColor; d.remove(); return c; });
  expect(headBg).toBe(selBg);
  await page.getByTestId("search-run").click();
  await expect(dlg).toHaveCount(0);
  await expect(page.getByTestId("catalog-count")).toHaveText(new RegExp(`^${n} produit`));
  // « Modifier » rouvre la fenêtre sur la recherche en cours
  await page.getByTestId("search-chip").getByRole("button", { name: "Modifier" }).click();
  await expect(page.getByTestId("advanced-search").getByRole("radio", { name: /Dépôt-vente/ })).toHaveAttribute("aria-checked", "true");
});

test("période : raccourci, puis Du / Au au calendrier Smart Collab", async ({ page }) => {
  await openStock(page);
  await page.getByTestId("range-shortcut").selectOption("q2");
  await expect(page.getByTestId("range-from")).toHaveText("01/04/2026");
  await expect(page.getByTestId("range-to")).toHaveText("30/06/2026");
  await page.getByTestId("range-from").click();
  await page.getByTestId("range-from-month-title").click();
  await expect(page.getByTestId("range-from-months").getByRole("button")).toHaveCount(12);
});

test("étiquettes : saisie au clavier, prix boutique / promo exclusifs, N° de lot, fenêtre d'impression du prototype", async ({ page, isMobile }) => {
  await openStock(page);
  await tab(page, "Étiquettes").click();
  const entry = page.getByTestId("label-entry");
  const product = entry.getByRole("combobox");
  for (const [q, n] of [["Robe", "3"], ["Bracelet", "12"], ["PRD-0420", "30"]]) {
    await product.fill(q);
    await product.press("Enter");
    await expect(entry.getByLabel("Quantité")).toBeFocused();
    await page.keyboard.type(n);
    await page.keyboard.press("Enter");
  }
  const queue = page.getByTestId("label-queue");
  await expect(queue.locator("[data-label-line]")).toHaveCount(3);
  // Bandeau de la planche (illustration du 13/12) : Marquage à gauche, marges haute et gauche à droite
  const bar = page.getByTestId("label-layout-bar");
  await expect(bar).toContainText("1ʳᵉ étiquette · Marquage :");
  await expect(page.getByTestId("margin-top")).toHaveValue("10,00");
  await page.getByTestId("margin-left").fill("7,5");
  await page.getByTestId("margin-top").click();
  await expect(page.getByTestId("margin-left")).toHaveValue("7,50");
  await page.getByTestId("marking-input").fill("3");
  await expect(page.getByTestId("start-cell-plan")).toContainText("Case 4");
  await page.getByTestId("marking-input").fill("0");
  await expect(screen(page).getByRole("button", { name: "Imprimer (45)" })).toBeVisible();
  // Pas de bouton corbeille
  await expect(screen(page).getByRole("button", { name: /Supprimer/ })).toHaveCount(0);
  await queue.locator("[data-label-line]").nth(0).click();
  // Ctrl + clic : plusieurs lignes (ordinateur) ; sur téléphone, une ligne à la fois
  if (isMobile) {
    await page.keyboard.press("Delete");
    await queue.locator("[data-label-line]").nth(0).click();
  } else await queue.locator("[data-label-line]").nth(1).click({ modifiers: ["ControlOrMeta"] });
  await page.keyboard.press("Delete");
  await expect(queue.locator("[data-label-line]")).toHaveCount(1);
  // Clic droit → Supprimer (ordinateur ; le téléphone n'a pas de clic droit)
  if (isMobile) {
    await queue.locator("[data-label-line]").first().click();
    await page.keyboard.press("Delete");
  } else {
    await queue.locator("[data-label-line]").first().click({ button: "right" });
    await page.getByRole("menuitem", { name: "Supprimer" }).click();
  }
  await expect(queue.locator("[data-label-line]")).toHaveCount(0);

  // Dates au calendrier Smart Collab, jj/mm/aaaa ; péremption : dates à venir permises
  await expect(screen(page).locator('input[type="date"]')).toHaveCount(0);
  await expect(page.getByTestId("label-date")).toHaveText("12/12/2026");
  await product.fill("Robe");
  await product.press("Enter");
  await page.keyboard.type("2");
  await page.getByTestId("label-lot").fill("L-22");
  await page.getByTestId("label-expiry").click();
  await page.getByTestId("label-expiry-calendar").getByRole("button", { name: /Aujourd'hui/ }).click();
  await expect(page.getByTestId("label-expiry")).not.toHaveText("jj/mm/aaaa");
  await entry.getByLabel("Quantité").press("Enter");
  await expect(queue.locator("[data-label-line]").first()).toContainText("L-22");

  // Prix boutique et prix promotionnel : jamais les deux ; aucun = pas de prix
  const shop = page.getByTestId("opt-shop");
  const promo = page.getByTestId("opt-promo");
  await expect(shop).toBeChecked();
  await promo.click();
  await expect(promo).toBeChecked();
  await expect(shop).not.toBeChecked();
  await promo.click();
  await expect(shop).not.toBeChecked();
  // Aucun prix coché : « — » dans la file (maquette)
  await expect(queue.locator("[data-queue-price]").first()).toHaveText("—");
  await shop.click();
  await expect(queue.locator("[data-queue-price]").first()).toContainText(/\sFCFA$/);
  // N° de lot décoché : ni saisie, ni colonne, ni lot sur l'étiquette
  await page.getByTestId("opt-lot").click();
  await expect(page.getByTestId("label-lot")).toHaveCount(0);
  await expect(queue).not.toContainText("L-22");

  await screen(page).getByRole("button", { name: /^Imprimer \(/ }).click();
  const win = page.getByTestId("print-window");
  await expect(win.getByRole("heading", { name: "Prévisualisation · Planche d'étiquettes" })).toBeVisible();
  await expect(win.locator("[data-label-tag]")).toHaveCount(2);
  await expect(win).not.toContainText("L-22");
  await expect(win.locator("[data-label-price]").first()).toContainText(/\sF$/);
  await expect(win.getByRole("tab")).toHaveText(["Aperçu", "Imprimer", "Exporter", "Rechercher", "Annoter"]);
  // Outils pas encore prêts : visibles mais grisés (décision du 13/12/2026)
  await win.getByRole("tab", { name: "Aperçu" }).click();
  await expect(win.getByRole("button", { name: "Zoom lasso" })).toBeDisabled();
  await win.getByRole("tab", { name: "Imprimer" }).click();
  // Marquage : plan de la planche, on clique la 1re case libre ; les cases d'avant sont marquées déjà utilisées
  await page.getByTestId("start-cell").click();
  const picker = page.getByTestId("start-cell-picker");
  await picker.locator("[data-cell='8']").click();
  await expect(page.getByTestId("print-status")).toContainText("départ case 8");
  await page.getByTestId("start-cell").click();
  await expect(picker.locator("[data-used]")).toHaveCount(7);
  await picker.getByRole("button", { name: "Planche neuve" }).click();
  await expect(page.getByTestId("print-status")).not.toContainText("départ case");
  await page.keyboard.press("Escape");
  await page.getByTestId("print-launch").click();
  await expect(page.getByText(/Envoyé à .* \(démonstration\)/)).toBeVisible();
  await page.getByTestId("format-roll").click();
  await expect(page.getByTestId("start-cell")).toHaveCount(0);
  await win.getByRole("tab", { name: "Exporter" }).click();
  for (const name of ["Duplicata", "Word", "Excel", "PDF", "HTML", "XML"]) await expect(win.getByRole("button", { name, exact: true })).toBeVisible();
  await expect(page.getByTestId("print-status")).toContainText("2 étiquettes · 1 produit");
});

test("création, page complète par défaut : coefficient calculé ou ajusté, marge, déclinaisons modifiables, code-barres attribué", async ({ page }) => {
  await openStock(page);
  await tab(page, "Produits").click();
  await screen(page).getByRole("button", { name: "Nouveau produit" }).click();
  const form = page.getByTestId("create-page");
  await expect(form.getByLabel("Code-barres")).toBeDisabled();
  await form.getByRole("button", { name: "Enregistrer le produit" }).click();
  await expect(form.getByText("Saisissez la désignation.")).toBeVisible();
  // Prix d'achat obligatoire (13/12/2026)
  await expect(form.getByText("Saisissez le prix d'achat.")).toBeVisible();

  await form.locator("input[name=name]").fill("Robe longue en lin");
  await form.locator("[data-field=category]").click();
  await page.getByRole("option", { name: "Prêt-à-porter" }).click();
  await form.locator("[data-field=subCategory]").click();
  await page.getByRole("option").first().click();
  await form.locator("[data-field=supplier]").click();
  await page.getByRole("option").first().click();
  // Prix : coefficient automatique, puis ajusté (le prix de vente suit)
  await form.locator("input[name=purchase]").fill("4000");
  await form.locator("input[name=sale]").fill("11800");
  await expect(page.getByTestId("coef-tag")).toHaveText("auto");
  await expect(form.locator("[data-field=coefficient]")).toHaveValue("2.95");
  await expect(page.getByTestId("rate-box")).toHaveText("150 %");
  await expect(page.getByText("Taux de marge", { exact: true })).toBeVisible();
  await form.locator("[data-field=coefficient]").fill("3");
  await expect(page.getByTestId("coef-tag")).toHaveText("ajusté");
  await expect(form.locator("input[name=sale]")).toHaveValue("12000");
  // Promotion : dates à venir permises
  await page.getByTestId("promo-to").click();
  await expect(page.getByTestId("promo-to-calendar").getByRole("combobox", { name: "Année" }).locator("option")).toContainText([String(new Date().getFullYear() + 1)]);
  await page.keyboard.press("Escape");
  // Unité et déclinaisons synchronisées : une ligne modifiable, l'unité suit celle du produit
  // Déclinaisons : quantité dans l'unité du produit (plus d'unité par ligne), exemples selon l'unité, code-barres sur la ligne
  await page.getByTestId("add-variant").click();
  await expect(form.getByLabel("Attribut 1")).toHaveAttribute("placeholder", "ex. Taille, Couleur");
  await form.locator("[data-field=unit]").click();
  await page.getByRole("option", { name: "Paire" }).click();
  await expect(form.getByLabel("Attribut 1")).toHaveAttribute("placeholder", "ex. Pointure, Couleur");
  // Plus de quantité par déclinaison à la création : elle entre par le bon de livraison (retour du 13/12)
  await expect(form.getByText("Quantité (paire)")).toHaveCount(0);
  await expect(form.getByLabel("Unité 1")).toHaveCount(0);
  await form.getByLabel("Attribut 1").fill("Couleur");
  await form.getByLabel("Valeur 1").fill("Bleu");
  await page.getByTestId("add-variant").click();
  await form.getByLabel("Valeur 2").fill("Noir");
  const codes = form.getByTestId("variant-barcode");
  await expect(codes).toHaveCount(2);
  await expect(codes.first()).toHaveValue(/^21\d{11}$/);
  expect(await codes.nth(0).inputValue()).not.toBe(await codes.nth(1).inputValue());
  const firstCode = await codes.first().inputValue();
  await form.getByRole("button", { name: "Enregistrer le produit" }).click();
  await expect(page.getByText(/code-barres 2000\d{9} attribué/)).toBeVisible();
  await expect(page.getByTestId("product-sheet-visual")).toBeVisible();
  // La déclinaison s'affiche telle que saisie, sans « Taille » ajouté devant
  await page.getByTestId("all-sections").locator("summary").first().click();
  await page.getByTestId("all-sections").locator("[role=tab][data-section=variants]").click();
  const panel = page.getByTestId("all-sections").getByRole("tabpanel");
  await expect(panel).toContainText("Couleur : Bleu");
  await expect(panel).not.toContainText("Taille Couleur");
  // Le code-barres prévu sur la ligne est celui attribué à l'enregistrement
  await expect(panel.getByTestId("variant-barcode").first()).toHaveText(firstCode);
});

test("fiche visuelle : un site en rupture s'affiche en rouge", async ({ page }) => {
  await openStock(page);
  await tab(page, "Produits").click();
  await screen(page).getByRole("searchbox").fill("T-shirt coton");
  const row = screen(page).locator("tr[data-product=PRD-0406]");
  await row.getByRole("button", { name: /Ouvrir la fiche de/ }).click();
  await page.getByRole("menuitem", { name: "Aperçu" }).click();
  await page.getByTestId("product-preview").getByRole("button", { name: /Ouvrir la fiche/ }).click();
  const out = page.getByTestId("product-sheet-visual").locator("[data-out]");
  await expect(out).toHaveCount(1);
  await expect(out).toHaveText("0");
  await expect(out).toHaveClass(/text-red-strong/);
  // Produit avec déclinaisons : un code-barres par ligne, pas de code-barres du produit
  const all = page.getByTestId("all-sections");
  await all.locator("summary").click();
  const variants = all.locator("[role=tab][data-section=variants]");
  await variants.click();
  await expect(all.getByRole("tabpanel").getByTestId("variant-barcode")).toHaveCount(3);
  await expect(all.getByTestId("product-barcode")).toHaveCount(0);
  // Onglet actif : en gras, souligné de la couleur de sélection
  const sel = await page.evaluate(() => { const d = document.createElement("div"); d.style.background = "var(--color-selection)"; document.body.append(d); const c = getComputedStyle(d).backgroundColor; d.remove(); return c; });
  // Mesures après la courte animation de l'onglet
  await expect.poll(() => variants.evaluate((el) => getComputedStyle(el, "::after").backgroundColor)).toBe(sel);
  const idle = all.locator("[role=tab][data-section=identity]");
  await expect.poll(async () => Number(await variants.evaluate((el) => getComputedStyle(el).fontWeight)) - Number(await idle.evaluate((el) => getComputedStyle(el).fontWeight))).toBeGreaterThan(0);
  // Produit sans déclinaison : son code-barres apparaît dans l'onglet Déclinaisons
  await page.getByTestId("product-sheet-visual").getByRole("button", { name: "Retour" }).click();
  await screen(page).getByRole("searchbox").fill("Stylos");
  await screen(page).locator("tr[data-product]").first().click();
  await all.locator("summary").click();
  await all.locator("[role=tab][data-section=variants]").click();
  await expect(all.getByTestId("product-barcode")).toHaveText(/^\d{13}$/);
});

test("fiche : « Retour » revient à l'écran précédent, toutes les rubriques se modifient, déclinaison et document ajoutés", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await openStock(page);
  // Vue d'ensemble → fiche (tuile « Les plus vendus ») → Étiquette, puis Retour deux fois
  const best = page.getByTestId("best-sellers").locator("[data-best]").first();
  const code = await best.getAttribute("data-best");
  await best.click();
  const sheet = page.getByTestId("product-sheet-visual");
  await expect(sheet.getByTestId("sheet-crumb-back")).toHaveText("Vue d'ensemble");
  const name = (await sheet.getByRole("heading").first().textContent()) ?? "";
  await sheet.getByRole("button", { name: "Étiquette" }).click();
  await expect(page.getByTestId("label-queue").locator("[data-label-line]")).toHaveCount(1);
  await page.getByTestId("screen-back").click();
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("heading", { name })).toBeVisible();
  await sheet.getByRole("button", { name: "Retour" }).click();
  await expect(page.getByTestId("best-sellers")).toBeVisible();

  // Rubriques modifiables, sans crayon
  await page.getByTestId("best-sellers").locator(`[data-best="${code}"]`).click();
  const all = sheet.getByTestId("all-sections");
  await all.locator("summary").click();
  const panel = all.getByRole("tabpanel");
  const adjust = sheet.locator("[data-quick=adjust]");
  await expect(panel.locator("[data-editable]")).toHaveCount(0);
  await panel.getByLabel("Référence").fill("SC-TEST-1");
  await panel.getByLabel("Genre").selectOption({ label: "Mixte" });
  await expect(panel.locator("[data-field=genre]")).toHaveAttribute("data-changed", "true");
  // Prix et marges : le coefficient recalcule le prix de vente
  await all.locator("[role=tab][data-section=prices]").click();
  await panel.getByLabel("Prix d'achat HT").fill("10000");
  await panel.getByLabel("Coefficient").fill("3");
  await panel.getByLabel("Coefficient").press("Enter");
  await expect(panel.getByLabel(/Prix de vente/)).toHaveValue("30000");
  // Historique : la limite de la période est écrite sous le choix (D2)
  await all.locator("[role=tab][data-section=history]").click();
  await expect(panel.getByTestId("period-limit")).toContainText(/du 01\/01\/\d{4} à aujourd'hui/);
  await all.locator("[role=tab][data-section=prices]").click();
  await expect(panel.getByLabel("TVA")).toBeVisible();
  // Fournisseur : fournisseur et délai modifiables, quantité minimale et dernière livraison en lecture
  await all.locator("[role=tab][data-section=supplier]").click();
  await expect(panel.getByLabel("Fournisseur")).toBeEnabled();
  await expect(panel.getByLabel("Fournisseur")).toHaveJSProperty("tagName", "SELECT");
  await panel.getByLabel("Délai de livraison (jours)").fill("7");
  await expect(panel.locator("[data-readonly]")).toHaveCount(2);
  await expect(panel.locator("[data-readonly]").last()).toContainText("BL-1144");
  // Déclinaisons : ajout d'une ligne avec son code-barres
  await all.locator("[role=tab][data-section=variants]").click();
  const before = await panel.getByTestId("variant-barcode").count();
  // L'attribut et la valeur sont obligatoires
  await panel.locator("[data-variant-input=value]").fill("Vert");
  await expect(panel.getByTestId("variant-add-button")).toBeDisabled();
  // Pas de quantité à saisir pour une déclinaison : elle entre par le bon de livraison (retour du 13/12)
  await expect(panel.locator("[data-variant-input=qty]")).toHaveCount(0);
  await panel.locator("[data-variant-input=name]").fill("Couleur");
  await panel.getByTestId("variant-add-button").click();
  await expect(panel.getByTestId("variant-barcode")).toHaveCount(before + 1);
  await expect(panel.getByText("En stock (pièce)").first()).toBeVisible();
  await expect(panel.locator("tr[data-new]")).toContainText("Couleur : Vert");
  // Documents : dépôt d'une facture (PDF) ; un format refusé est signalé
  await all.locator("[role=tab][data-section=documents]").click();
  await panel.getByTestId("document-input").setInputFiles({ name: "facture-achat.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 demo") });
  await expect(panel.locator("[data-document='facture-achat.pdf']")).toBeVisible();
  await panel.getByTestId("document-input").setInputFiles({ name: "notes.exe", mimeType: "application/octet-stream", buffer: Buffer.from("x") });
  await expect(page.getByText("« notes.exe » refusé", { exact: false })).toBeVisible();
  // Ajuster enregistre tout
  await adjust.click();
  await expect(adjust).not.toHaveAttribute("data-pending");
  await expect(panel.locator("[data-document='facture-achat.pdf']")).toBeVisible();
  await all.locator("[role=tab][data-section=identity]").click();
  await expect(panel.getByLabel("Référence")).toHaveValue("SC-TEST-1");
  await expect(panel.locator("[data-changed]")).toHaveCount(0);
  // Aucun débordement horizontal, aucune erreur dans la console
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  expect(errors).toEqual([]);
});

test("flèche de retour de la fenêtre : onglet précédent, écran précédent, puis la fenêtre se réduit (demande du 13/12/2026)", async ({ page, context, isMobile }) => {
  test.skip(isMobile, "ordinateur : fenêtre flottante du mode Mosaïque");
  await context.addCookies([{ name: "sc-layout", value: "mosaic", url: "http://localhost:3100" }]);
  await openStock(page);
  const back = page.getByTestId("window-back");
  await tab(page, "Produits").click();
  await screen(page).locator("tr[data-product]").first().click();
  const sheet = page.getByTestId("product-sheet-visual");
  const all = sheet.getByTestId("all-sections");
  await all.locator("summary").click();
  await all.locator("[role=tab][data-section=prices]").click();
  await all.locator("[role=tab][data-section=supplier]").click();
  // Dernière action d'abord : l'onglet précédent, puis le suivant
  await back.click();
  await expect(all.locator("[role=tab][data-section=prices]")).toHaveAttribute("aria-selected", "true");
  await back.click();
  await expect(all.locator("[role=tab][data-section=identity]")).toHaveAttribute("aria-selected", "true");
  // Puis l'écran précédent : le catalogue, puis la vue d'ensemble
  await back.click();
  await expect(screen(page).getByTestId("catalog-card")).toBeVisible();
  // Mosaïque : les tuiles sont dans la carte du catalogue (A5)
  await screen(page).getByRole("radio", { name: "Mosaïque" }).click();
  await expect(screen(page).getByTestId("catalog-card").locator("button[data-product]").first()).toBeVisible();
  await screen(page).getByRole("radio", { name: "Tableau" }).click();
  await back.click();
  await expect(page.getByTestId("best-sellers")).toBeVisible();
  // Plus rien en arrière : la fenêtre se réduit
  await back.click();
  await expect(page.getByTestId("products-screen")).toBeHidden();
});

test("Personnalisation (administrateur) : fiche produit et création, puis retour aux réglages par défaut", async ({ page }) => {
  await page.goto("/?ecran=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.getByTestId("personalization-nav").locator("[data-section=catalog]").click();
  const setting = page.getByTestId("setting-catalog");
  await expect(setting.locator("[data-sheet=visual]")).toHaveAttribute("aria-checked", "true");
  await expect(setting.locator("[data-creation=page]")).toHaveAttribute("aria-checked", "true");
  await setting.locator("[data-sheet=page]").click();
  await setting.locator("[data-creation=short]").click();
  await openStock(page);
  await expect(screen(page)).toHaveAttribute("data-sheet", "page");
  await tab(page, "Produits").click();
  await screen(page).locator("tr[data-product]").first().click();
  await expect(page.getByTestId("product-sheet-page").getByRole("tab")).toHaveCount(7);
  await tab(page, "Produits").click();
  await screen(page).getByRole("button", { name: "Nouveau produit" }).click();
  await expect(page.getByTestId("create-short")).toBeVisible();
  await expect(page.getByTestId("live-preview")).toBeVisible();
  await page.getByTestId("more-options").click();
  await expect(page.getByTestId("unit-variants")).toBeVisible();
  // Une valeur inconnue est ignorée : retour au réglage par défaut
  await page.evaluate(() => localStorage.setItem("sc-product-create:demo", "E"));
  await page.reload();
  await expect(screen(page)).toHaveAttribute("data-creation", "page");
  await page.goto("/?ecran=personalization");
  await page.locator("html[data-ready=true]").waitFor({ state: "attached" });
  await page.getByTestId("personalization-nav").locator("[data-section=catalog]").click();
  await page.getByTestId("setting-catalog").getByRole("button", { name: "Revenir aux réglages par défaut" }).click();
  await expect(page.getByTestId("setting-catalog").locator("[data-sheet=visual]")).toHaveAttribute("aria-checked", "true");
});

test("assistant (option 1) : 4 étapes cliquables, sans saisie du code-barres", async ({ page }) => {
  await page.goto("/?ecran=stock");
  await page.evaluate(() => localStorage.setItem("sc-product-create:demo", "wizard"));
  await openStock(page);
  await tab(page, "Produits").click();
  await screen(page).getByRole("button", { name: "Nouveau produit" }).click();
  const w = page.getByTestId("create-wizard");
  await expect(w.getByRole("listitem")).toHaveText(["1Photographier", "2Informations", "3Prix et marge", "4Stock et déclinaisons"]);
  await w.getByRole("button", { name: /Continuer sans photo/ }).click();
  await w.getByRole("button", { name: "Continuer" }).click();
  await expect(w.getByText("Choisissez un fournisseur.")).toBeVisible();
  await w.getByRole("button", { name: /Stock et déclinaisons/ }).click();
  await expect(w.getByRole("button", { name: "Créer et imprimer les étiquettes" })).toBeVisible();
  await w.getByRole("button", { name: "Créer le produit" }).click();
  await expect(w.getByText("Saisissez la désignation.")).toBeVisible();
});

test("anglais, thème sombre : aucun débordement, aucun texte français, aucune erreur dans la console (contrôle qualité du 12/12/2026)", async ({ page, context }) => {
  await context.addCookies(
    [["NEXT_LOCALE", "en"], ["sc-theme", "dark"]].map(([name, value]) => ({ name, value, url: URL })),
  );
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await openStock(page);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const check = async () => {
    const [scroll, width] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    expect(scroll).toBeLessThanOrEqual(width);
    await expect(screen(page)).not.toContainText(/Vue d'ensemble|Étiquettes|Produits|tous les sites/);
  };
  await check();
  await tab(page, "Products").click();
  await check();
  await page.locator("tr[data-product], button[data-product]").first().click();
  await check();
  await tab(page, "Labels").click();
  await check();
  await tab(page, "Products").click();
  await screen(page).getByRole("button", { name: "New product" }).click();
  await check();
  expect(errors).toEqual([]);
});
