/**
 * Solidité d'un mot de passe, de 0 (très faible) à 4 (excellente) — jauge des écrans Nouveau mot de passe et
 * Invitation (décision R2 du 05/12/2026). Calcul simple, sans outil extérieur : longueur, variété des caractères,
 * pénalités pour les suites et répétitions évidentes et les mots de passe les plus courants. Indicatif seulement :
 * la règle bloquante reste la longueur minimale, vérifiée par le serveur.
 */
const COMMON = ["password", "motdepasse", "azerty", "qwerty", "123456", "admin", "smartcollab", "bonjour", "soleil", "abidjan"];

export function passwordStrength(pw: string): 0 | 1 | 2 | 3 | 4 {
  if (!pw) return 0;
  const lower = pw.toLowerCase();
  let score = 0;
  if (pw.length >= 10) score++;
  if (pw.length >= 14) score++;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(pw)).length;
  if (kinds >= 3) score++;
  if (kinds === 4 || pw.length >= 18) score++;
  if (COMMON.some((w) => lower.includes(w))) score -= 2;
  if (/(.)\1{2,}/.test(pw) || /(0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef)/.test(lower)) score--;
  if (pw.length < 10) score = Math.min(score, 1);
  return Math.max(0, Math.min(4, score)) as 0 | 1 | 2 | 3 | 4;
}
