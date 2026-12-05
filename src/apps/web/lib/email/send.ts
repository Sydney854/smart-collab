import "server-only";

/**
 * Envoi d'un e-mail par Resend (décision Q1 du 05/12/2026) : requête HTTPS simple, sans paquet ajouté.
 * La clé RESEND_API_KEY est une variable protégée de Vercel, collée par la cheffe de projet : jamais dans le code
 * ni dans le navigateur (« server-only » fait échouer la construction si ce fichier est importé côté navigateur).
 * Expéditeur : EMAIL_FROM, sinon l'adresse d'essai de Resend (version gratuite sans domaine : envoi seulement
 * vers l'adresse du compte Resend, décision du 02/12/2026).
 */
export type SendResult = { ok: true } | { ok: false; reason: "config" | "refused" | "network" };

const DEFAULT_FROM = "Smart Collab <onboarding@resend.dev>";

export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY);
}

export async function sendEmail(mail: { to: string; subject: string; html: string }): Promise<SendResult> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, reason: "config" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM || DEFAULT_FROM, to: [mail.to], subject: mail.subject, html: mail.html }),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return { ok: true };
    // Le motif du refus va aux journaux du serveur (jamais la clé, jamais le contenu de l'e-mail)
    console.error("Envoi d'e-mail refusé par Resend", res.status);
    return { ok: false, reason: "refused" };
  } catch {
    console.error("Envoi d'e-mail impossible : Resend injoignable");
    return { ok: false, reason: "network" };
  }
}
