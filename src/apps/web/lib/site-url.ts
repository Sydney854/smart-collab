/**
 * Adresse publique du site, pour les liens des e-mails. Jamais tirée de la requête (en-tête Host) : un tiers
 * pourrait sinon faire envoyer un lien vers son propre site. Ordre : SC_SITE_URL (réglage explicite), puis les
 * adresses fournies par Vercel (production, puis branche de l'aperçu), sinon le poste de développement.
 */
export function siteUrl(env: Record<string, string | undefined> = process.env): string {
  const clean = (u: string) => u.replace(/\/+$/, "");
  if (env.SC_SITE_URL) return clean(env.SC_SITE_URL);
  if (env.VERCEL_ENV === "production" && env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${clean(env.VERCEL_PROJECT_PRODUCTION_URL)}`;
  if (env.VERCEL_BRANCH_URL) return `https://${clean(env.VERCEL_BRANCH_URL)}`;
  if (env.VERCEL_URL) return `https://${clean(env.VERCEL_URL)}`;
  return "http://localhost:3000";
}
