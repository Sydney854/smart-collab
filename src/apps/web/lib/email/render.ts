import { contrastRatio, DEFAULT_EMAIL_PALETTE, EMAIL_INKS as K, EMAIL_PALETTES, type EmailPalette, onColor, tintHex } from "@smart-collab/ui/tokens";
import { messages, type Locale } from "@smart-collab/i18n";

/**
 * Modèle d'e-mail C · Liseré latéral (décision du 05/12/2026) : une bande de la couleur principale à gauche,
 * le logo et le bouton dans la couleur d'accent, texte noir sur fond blanc. Même rendu pour l'aperçu de
 * Paramètres → Apparence → E-mails et pour l'envoi. Textes : fichiers de traduction (espace « email »).
 */

export type EmailKind = "code" | "reset" | "invite" | "changed";
export type EmailTheme = { palette: EmailPalette; primary: string; accent: string };
export type EmailVars = { name: string; code?: string; link?: string; inviter?: string; company?: string; role?: string };

const HEX = /^#[0-9a-f]{6}$/;
export const isHex = (v: unknown): v is string => typeof v === "string" && HEX.test(v);

export const DEFAULT_EMAIL_THEME: EmailTheme = {
  palette: DEFAULT_EMAIL_PALETTE,
  primary: EMAIL_PALETTES[DEFAULT_EMAIL_PALETTE][0],
  accent: EMAIL_PALETTES[DEFAULT_EMAIL_PALETTE][1],
};

/** Valeur lue en base ou saisie : toujours ramenée à un thème valide */
export function normalizeTheme(v: unknown): EmailTheme {
  const o = (v ?? {}) as Partial<EmailTheme>;
  if (o.palette && o.palette !== "custom" && o.palette in EMAIL_PALETTES) {
    const [primary, accent] = EMAIL_PALETTES[o.palette as keyof typeof EMAIL_PALETTES];
    return { palette: o.palette, primary, accent };
  }
  if (o.palette === "custom" && isHex(o.primary?.toLowerCase()) && isHex(o.accent?.toLowerCase()))
    return { palette: "custom", primary: o.primary!.toLowerCase(), accent: o.accent!.toLowerCase() };
  return DEFAULT_EMAIL_THEME;
}

/** Lisibilité de la couleur principale (nom « Smart Collab ») sur le fond blanc : faible sous 4,5:1 */
export function primaryContrast(primary: string) {
  const ratio = contrastRatio(primary, K.paper);
  return { ratio, low: ratio < 4.5 };
}

/** Contraste du bouton : texte ajusté tout seul ; faible si moins de 4,5:1 même après ajustement */
export function buttonContrast(accent: string) {
  const ink = onColor(accent);
  return { ink, ratio: contrastRatio(accent, ink), low: contrastRatio(accent, ink) < 4.5 };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
/** **texte** du fichier de traduction devient du gras, puis {name}… est remplacé par des valeurs échappées
 *  (le gras est appliqué avant : une valeur saisie ne peut pas en produire) */
function fill(text: string, vars: Record<string, string | undefined>) {
  return esc(text)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\{(\w+)\}/g, (_, k: string) => esc(vars[k] ?? ""));
}
/** Objet de l'e-mail : texte brut, sans balise ni échappement */
const plain = (text: string, vars: Record<string, string | undefined>) =>
  text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? "");
/** Seuls les liens https:// sont gardés dans le bouton */
export const safeLink = (link: string | undefined) => (link && /^https:\/\/[^\s"'<>]+$/i.test(link) ? link : "#");

export function renderEmail(kind: EmailKind, locale: Locale, theme: EmailTheme, vars: EmailVars) {
  const L = messages[locale].email;
  const m = L[kind];
  const t = normalizeTheme(theme);
  const P = t.primary;
  const A = t.accent;
  const onA = buttonContrast(A).ink;
  const F = "Inter,Arial,sans-serif";
  const v = { ...vars } as Record<string, string | undefined>;
  const logo = `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="width:30px;height:30px;background:${A};border-radius:8px;text-align:center;vertical-align:middle;font:700 15px ${F};color:${onA}">S</td><td style="padding-left:10px;font:700 17px ${F};color:${P}">Smart Collab</td></tr></table>`;
  const action =
    kind === "code"
      ? `<tr><td style="padding:8px 28px 4px"><div style="background:${tintHex(A, 0.82)};border:1px solid ${tintHex(A, 0.55)};border-radius:10px;text-align:center;padding:16px 8px;font:700 32px/1 ${F};letter-spacing:.18em;color:${K.text}">${esc(vars.code ?? "")}</div></td></tr>`
      : `<tr><td style="padding:8px 28px 4px"><a href="${esc(safeLink(vars.link))}" style="display:inline-block;background:${A};color:${onA};text-decoration:none;font:600 15px ${F};padding:13px 22px;border-radius:9px">${fill((m as { button: string }).button, v)}</a></td></tr>
<tr><td style="padding:12px 28px 0;font:13px/1.5 ${F};color:${K.muted}">${esc(L.fallback)}<br><span style="color:${K.soft};word-break:break-all;text-decoration:underline">${esc(safeLink(vars.link))}</span></td></tr>`;
  const html = `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${fill(m.subject, v)}</title></head>
<body style="margin:0;padding:24px 12px;background:${K.foot}">
<div style="display:none;max-height:0;overflow:hidden">${fill(m.preheader, v)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:${K.paper};border:1px solid ${K.line};border-radius:12px;overflow:hidden">
<tr><td style="width:8px;background:${P};font-size:0">&nbsp;</td><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="padding:20px 28px 0">${logo}</td></tr>
<tr><td style="padding:26px 28px 6px;font:700 21px/1.3 ${F};color:${K.text}">${fill(m.title, v)}</td></tr>
<tr><td style="padding:6px 28px 14px;font:15px/1.6 ${F};color:${K.text}">${fill(L.hello, v)}<br>${fill(m.intro, v)}</td></tr>
${action}
<tr><td style="padding:14px 28px 4px;font:14px/1.6 ${F};color:${K.text}">${fill(m.validity, v)}</td></tr>
<tr><td style="padding:16px 28px 24px"><div style="border-top:1px solid ${K.line};padding-top:14px;font:13px/1.5 ${F};color:${K.muted}">${esc((m as { ignore?: string }).ignore ?? L.ignore)}</div></td></tr>
<tr><td style="background:${K.foot};padding:12px 28px;font:12px/1.5 ${F};color:${K.muted}">${esc(L.footer)}</td></tr>
</table></td></tr></table></body></html>`;
  return { subject: plain(m.subject, v), preheader: plain(m.preheader, v), html };
}
