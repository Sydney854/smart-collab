import { describe, expect, it } from "vitest";
import { renderEmail, DEFAULT_EMAIL_THEME } from "../../lib/email/render";
import { siteUrl } from "../../lib/site-url";

describe("adresse des liens envoyés par e-mail (siteUrl)", () => {
  it("prend le réglage explicite, puis la production, puis la branche Vercel", () => {
    expect(siteUrl({ SC_SITE_URL: "https://erp.exemple.ci/" })).toBe("https://erp.exemple.ci");
    expect(siteUrl({ VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "app.exemple.ci", VERCEL_BRANCH_URL: "b.vercel.app" })).toBe("https://app.exemple.ci");
    expect(siteUrl({ VERCEL_ENV: "preview", VERCEL_BRANCH_URL: "b.vercel.app", VERCEL_URL: "x.vercel.app" })).toBe("https://b.vercel.app");
    expect(siteUrl({})).toBe("http://localhost:3000");
  });
});

describe("e-mail « Votre mot de passe a été modifié »", () => {
  it("a son bouton « Ce n'était pas moi » et son propre pied de page", () => {
    const fr = renderEmail("changed", "fr", DEFAULT_EMAIL_THEME, { name: "Moussa", link: "https://exemple.ci/connexion/mot-de-passe-oublie" });
    expect(fr.subject).toBe("Votre mot de passe a été modifié");
    expect(fr.html).toContain("Ce n&#39;était pas moi");
    expect(fr.html).toContain("https://exemple.ci/connexion/mot-de-passe-oublie");
    expect(fr.html).not.toContain("Ignorez cet e-mail");
    expect(renderEmail("changed", "en", DEFAULT_EMAIL_THEME, { name: "Moussa" }).subject).toBe("Your password was changed");
  });
});
