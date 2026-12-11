import { describe, expect, it } from "vitest";
import { buttonContrast, DEFAULT_EMAIL_THEME, normalizeTheme, renderEmail, safeLink } from "../../lib/email/render";

const vars = { name: "Moussa <script>", code: "482 913", link: "https://exemple.test/x", inviter: "Aïcha Koné", company: "Boutique Démo", role: "Caissier" };

describe("e-mails, modèle C · Liseré latéral", () => {
  it("couleurs par défaut : celles de la capture de la cheffe de projet", () => {
    expect(DEFAULT_EMAIL_THEME).toEqual({ palette: "default", primary: "#0b296f", accent: "#0b009e" });
  });
  it("une valeur invalide revient aux couleurs par défaut ; une palette nommée garde ses couleurs", () => {
    expect(normalizeTheme({ palette: "custom", primary: "rouge", accent: "#000000" })).toEqual(DEFAULT_EMAIL_THEME);
    expect(normalizeTheme({ palette: "smart", primary: "#000000", accent: "#000000" }).primary).toBe("#16213a");
    expect(normalizeTheme({ palette: "custom", primary: "#AABBCC", accent: "#112233" })).toEqual({ palette: "custom", primary: "#aabbcc", accent: "#112233" });
  });
  it("texte du bouton ajusté : blanc sur bleu foncé, foncé sur jaune ; contraste faible signalé", () => {
    expect(buttonContrast("#0b009e").ink).toBe("#ffffff");
    expect(buttonContrast("#ffe600").low).toBe(false);
    expect(buttonContrast("#ffe600").ink).not.toBe("#ffffff");
    expect(buttonContrast("#7a7a7a").low).toBe(true);
  });
  it("liseré dans la couleur principale, bouton dans l'accent, valeurs échappées", () => {
    const { subject, html } = renderEmail("invite", "fr", DEFAULT_EMAIL_THEME, vars);
    expect(subject).toBe("Aïcha Koné vous invite sur Smart Collab");
    expect(html).toContain("width:8px;background:#0b296f");
    expect(html).toContain("background:#0b009e;color:#ffffff");
    expect(html).toContain("<b>Boutique Démo</b>");
    expect(html).not.toContain("<script>");
    expect(html).toContain("7 jours");
  });
  it("anglais et code de vérification", () => {
    const { subject, html } = renderEmail("code", "en", DEFAULT_EMAIL_THEME, vars);
    expect(subject).toBe("Your Smart Collab code: 482 913");
    expect(html).toContain("15 minutes");
    expect(html).toContain('lang="en"');
  });
});

describe("liens et gras (contrôle de sécurité du 05/12/2026)", () => {
  it("ne garde que les liens https:// dans le bouton", () => {
    expect(safeLink("https://exemple.test/x")).toBe("https://exemple.test/x");
    expect(safeLink("javascript:alert(1)")).toBe("#");
    expect(safeLink("http://exemple.test")).toBe("#");
    expect(safeLink(undefined)).toBe("#");
    const { html } = renderEmail("reset", "fr", DEFAULT_EMAIL_THEME, { ...vars, link: "javascript:alert(1)" });
    expect(html).not.toContain("javascript:");
  });
  it("une valeur saisie ne produit pas de gras ; l'objet est du texte brut", () => {
    const { html, subject } = renderEmail("invite", "fr", DEFAULT_EMAIL_THEME, { ...vars, inviter: "**Pirate** & Co" });
    expect(html).not.toContain("<b>Pirate</b>");
    expect(subject).toContain("**Pirate** & Co");
  });
});
