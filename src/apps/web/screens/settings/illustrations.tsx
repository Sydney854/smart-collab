import { EMAIL_INKS, ICON_SIZES, type BarPosition, type PageWidth, type IconSize, type OverviewVeil, type WeekStart, type WizardLayout } from "@smart-collab/ui";
import { useId } from "react";

/**
 * Dessins des réglages de Paramètres → Personnalisation (décision du 05/12/2026) : schémas simples aux couleurs
 * Smart Collab (jetons via les classes Tailwind), justes en clair comme en sombre. Purement décoratifs (aria-hidden) :
 * le nom du choix est toujours écrit à côté.
 */

const Svg = ({ children, vb = "0 0 160 100" }: { children: React.ReactNode; vb?: string }) => (
  <svg viewBox={vb} aria-hidden className="block h-auto w-full rounded-lg" data-illustration>
    {children}
  </svg>
);

/** Écran : en-tête, deux fenêtres, barre des écrans ouverts en haut ou en bas */
export function BarIllustration({ position }: { position: BarPosition }) {
  const top = position === "top";
  const y = top ? 14 : 82;
  const wy = top ? 30 : 20;
  return (
    <Svg>
      <rect width="160" height="100" rx="8" className="fill-muted" />
      <rect width="160" height="12" className="fill-nav-1 dark:fill-muted-foreground" />
      <circle cx="8" cy="6" r="2.5" className="fill-primary" />
      <rect x="8" y={wy} width="66" height="48" rx="4" className="fill-card stroke-border" />
      <rect x="82" y={wy} width="70" height="48" rx="4" className="fill-card stroke-border" />
      <rect x="4" y={y} width="152" height="13" rx="4" className="fill-card stroke-primary" strokeWidth="1.5" />
      {[0, 1, 2].map((i) => (
        <rect key={i} x={9 + i * 34} y={y + 3} width="28" height="7" rx="2" className={i ? "fill-border" : "fill-primary"} />
      ))}
    </Svg>
  );
}

const VEIL: Record<OverviewVeil, { opacity: number; blur: number }> = {
  clear: { opacity: 0.08, blur: 0 },
  light: { opacity: 0.35, blur: 1.5 },
  strong: { opacity: 0.62, blur: 3 },
};
const HEADS = ["fill-nav-1", "fill-teal", "fill-amber", "fill-purple"];

/** Vue de toutes les fenêtres (Alt + Entrée) : le bureau (ou l'image choisie), le voile, puis les aperçus des fenêtres */
export function VeilIllustration({ veil, image }: { veil: OverviewVeil; image?: string | null }) {
  const id = useId().replace(/:/g, "");
  const v = VEIL[veil];
  return (
    <Svg>
      <defs>
        <filter id={`b${id}`}>
          <feGaussianBlur stdDeviation={v.blur} />
        </filter>
        <clipPath id={`c${id}`}>
          <rect width="160" height="100" rx="8" />
        </clipPath>
      </defs>
      <g clipPath={`url(#c${id})`}>
        <g filter={v.blur ? `url(#b${id})` : undefined} data-veil-bg={image ? "image" : "scene"}>
          {image ? (
            <image href={image} width="160" height="100" preserveAspectRatio="xMidYMid slice" />
          ) : (
            <>
              <rect width="160" height="100" className="fill-blue-l" />
              <circle cx="124" cy="24" r="10" className="fill-amber" />
              <path d="M0 70 Q40 48 80 66 T160 58 V100 H0z" className="fill-blue" opacity=".75" />
              <path d="M0 84 Q50 62 100 80 T160 76 V100 H0z" className="fill-teal" />
            </>
          )}
        </g>
        <rect width="160" height="100" className="fill-background" opacity={v.opacity} />
        {[
          [14, 16],
          [84, 16],
          [14, 56],
          [84, 56],
        ].map(([x, y], i) => (
          <g key={i}>
            <rect x={x} y={y} width="62" height="32" rx="4" className={`fill-card ${i ? "stroke-border" : "stroke-primary"}`} strokeWidth={i ? 1 : 2} />
            <rect x={x} y={y} width="62" height="7" rx="3" className={HEADS[i]} />
            {[30, 44, 22].map((w, j) => (
              <rect key={j} x={x + 5} y={y + 12 + j * 6} width={w} height="3" rx="1.5" className="fill-border" />
            ))}
          </g>
        ))}
      </g>
    </Svg>
  );
}

/** Calendrier : la première colonne est le premier jour de la semaine choisi */
export function WeekIllustration({ start, letters }: { start: WeekStart; letters: string[] }) {
  // letters : lundi → dimanche ; en partant du dimanche, le dernier passe devant
  const days = start === "monday" ? letters : [letters[6], ...letters.slice(0, 6)];
  return (
    <Svg>
      <rect width="160" height="100" rx="8" className="fill-muted" />
      <rect x="10" y="27" width="20" height="12" rx="3" className="fill-primary" opacity=".25" />
      {days.map((l, i) => (
        <text key={i} x={20 + i * 20} y="36" fontSize="8" fontWeight={i ? 500 : 700} textAnchor="middle" className={i ? "fill-muted-foreground" : "fill-foreground"}>
          {l}
        </text>
      ))}
      <rect x="10" y="8" width="140" height="14" rx="4" className="fill-card stroke-border" />
      {Array.from({ length: 28 }, (_, k) => (
        <rect key={k} x={13 + (k % 7) * 20} y={44 + Math.floor(k / 7) * 13} width="14" height="9" rx="2" className={k === 10 ? "fill-primary" : "fill-card stroke-border"} strokeWidth=".6" />
      ))}
    </Svg>
  );
}

/** Assistant de choix des modules : proposition 1 (tuiles, coche verte) ou 2 (cartes + récapitulatif) */
export function WizardIllustration({ layout }: { layout: WizardLayout }) {
  return (
    <Svg>
      <rect width="160" height="100" rx="8" className="fill-muted" />
      {layout === "1"
        ? Array.from({ length: 6 }, (_, i) => {
            const x = 10 + (i % 2) * 72;
            const y = 10 + Math.floor(i / 2) * 28;
            const on = i % 3 === 0;
            return (
              <g key={i}>
                <rect x={x} y={y} width="66" height="22" rx="5" className="fill-card stroke-border" />
                <rect x={x + 4} y={y + 4} width="14" height="14" rx="4" className={on ? "fill-teal" : "fill-border"} />
                <rect x={x + 22} y={y + 8} width="32" height="5" rx="2" className="fill-border" />
                {on && <circle cx={x + 17} cy={y + 5} r="4" className="fill-green" />}
              </g>
            );
          })
        : (
          <>
            {Array.from({ length: 6 }, (_, i) => {
              const x = 8 + (i % 3) * 33;
              const y = 10 + Math.floor(i / 3) * 42;
              return (
                <g key={i}>
                  <rect x={x} y={y} width="29" height="36" rx="5" className="fill-card stroke-border" />
                  <rect x={x + 8} y={y + 8} width="13" height="13" rx="4" className="fill-border" />
                  <rect x={x + 5} y={y + 26} width="19" height="4" rx="2" className="fill-border" />
                  <rect x={x + 20} y={y + 3} width="6" height="6" rx="1.5" className={i % 2 ? "fill-card stroke-primary" : "fill-primary"} />
                </g>
              );
            })}
            <rect x="110" y="10" width="42" height="80" rx="5" className="fill-card stroke-primary" />
            {[0, 1, 2].map((i) => (
              <rect key={i} x="115" y={22 + i * 12} width="32" height="5" rx="2" className="fill-border" />
            ))}
            <rect x="115" y="74" width="32" height="10" rx="3" className="fill-primary" />
          </>
        )}
    </Svg>
  );
}

/** Disposition intelligente pour n fenêtres (1 à 6), décision du 02/12/2026 */
const LAYOUTS: [number, number, number, number][][] = [
  [[4, 4, 52, 32]],
  [[4, 4, 25, 32], [31, 4, 25, 32]],
  [[4, 4, 25, 32], [31, 4, 25, 15], [31, 21, 25, 15]],
  [[4, 4, 25, 15], [31, 4, 25, 15], [4, 21, 25, 15], [31, 21, 25, 15]],
  [[4, 4, 16, 15], [22, 4, 16, 15], [40, 4, 16, 15], [4, 21, 25, 15], [31, 21, 25, 15]],
  [[4, 4, 16, 15], [22, 4, 16, 15], [40, 4, 16, 15], [4, 21, 16, 15], [22, 21, 16, 15], [40, 21, 16, 15]],
];
export function LayoutIllustration({ count }: { count: number }) {
  return (
    <Svg vb="0 0 60 40">
      <rect width="60" height="40" rx="4" className="fill-card stroke-border" />
      {LAYOUTS[count - 1].map(([x, y, w, h], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} rx="2" className={i ? "fill-border" : "fill-primary"} />
      ))}
    </Svg>
  );
}

/** Taille des icônes : trois tuiles à l'échelle de la taille choisie (de Petite à Très grande) */
export function SizeIllustration({ size }: { size: IconSize }) {
  const w = ICON_SIZES[size][0] * 0.42;
  return (
    <Svg>
      <rect width="160" height="100" rx="8" className="fill-muted" />
      {["fill-nav-1 dark:fill-blue", "fill-amber", "fill-teal"].map((c, i) => (
        <rect key={c} x={80 - (w * 1.5 + 8) + i * (w + 8)} y={50 - w / 2} width={w} height={w} rx={w * 0.24} className={c} />
      ))}
    </Svg>
  );
}

/** E-mail au modèle C · Liseré latéral, aux deux couleurs de la palette (couleurs fournies par les jetons EMAIL_PALETTES) */
export function MailIllustration({ primary, accent }: { primary: string; accent: string }) {
  return (
    <Svg>
      <rect width="160" height="100" rx="8" className="fill-muted" />
      <rect x="20" y="8" width="120" height="84" rx="6" fill={EMAIL_INKS.paper} className="stroke-border" />
      <rect x="20" y="8" width="6" height="84" fill={primary} />
      <rect x="34" y="16" width="9" height="9" rx="2" fill={accent} />
      <rect x="46" y="18" width="34" height="5" rx="2" fill={primary} />
      <rect x="34" y="34" width="80" height="6" rx="2" fill={EMAIL_INKS.text} />
      <rect x="34" y="46" width="96" height="4" rx="2" fill={EMAIL_INKS.line} />
      <rect x="34" y="54" width="70" height="4" rx="2" fill={EMAIL_INKS.line} />
      <rect x="34" y="66" width="46" height="12" rx="4" fill={accent} />
    </Svg>
  );
}

/** Page de connexion : panneau de gauche actuel, en images ou en modules ; formulaire à droite (10/12/2026) */
export function LoginPanelIllustration({ mode }: { mode: "current" | "images" | "modules" }) {
  return (
    <Svg>
      <rect width="160" height="100" rx="8" className="fill-muted" />
      <rect x="6" y="6" width="62" height="88" rx="5" className="fill-nav-1 dark:fill-muted-foreground" />
      {mode === "images" && (
        <g>
          <circle cx="50" cy="28" r="8" className="fill-amber" />
          <path d="M6 76 L28 50 L44 66 L54 56 L68 72 V89 a5 5 0 0 1 -5 5 H11 a5 5 0 0 1 -5 -5z" className="fill-teal" />
        </g>
      )}
      {mode === "modules" &&
        [0, 1, 2, 3].map((i) => (
          <rect key={i} x={13 + (i % 2) * 25} y={30 + Math.floor(i / 2) * 24} width="20" height="20" rx="5" className={["fill-amber", "fill-teal", "fill-blue", "fill-purple"][i]} />
        ))}
      {mode === "current" && <rect x="13" y="70" width="40" height="5" rx="2" className="fill-card/60" />}
      <rect x="12" y="12" width="9" height="9" rx="3" className="fill-amber" />
      <rect x="86" y="30" width="52" height="7" rx="3" className="fill-border" />
      <rect x="86" y="44" width="58" height="9" rx="3" className="fill-card stroke-border" />
      <rect x="86" y="58" width="58" height="9" rx="3" className="fill-card stroke-border" />
      <rect x="86" y="74" width="58" height="10" rx="4" className="fill-primary" />
    </Svg>
  );
}

/** Largeur des écrans : menu à gauche, contenu plus ou moins large dans la zone de travail (13/12/2026) */
export function PageWidthIllustration({ width }: { width: PageWidth }) {
  // Zone de travail de x = 30 à 156 ; marges selon le choix
  const m = { full: 0, proportional: 12, comfort: 20, compact: 30 }[width];
  const x = 32 + m;
  const w = 122 - 2 * m;
  return (
    <Svg>
      <rect width="160" height="100" rx="8" className="fill-muted" />
      <rect width="26" height="100" className="fill-nav-1 dark:fill-muted-foreground" />
      <rect x={x} y="10" width={w} height="10" rx="3" className="fill-card stroke-border" />
      <rect x={x} y="26" width={(w - 4) / 3} height="18" rx="3" className="fill-primary" />
      <rect x={x + (w - 4) / 3 + 2} y="26" width={(w - 4) / 3} height="18" rx="3" className="fill-card stroke-border" />
      <rect x={x + ((w - 4) / 3 + 2) * 2} y="26" width={(w - 4) / 3} height="18" rx="3" className="fill-card stroke-border" />
      <rect x={x} y="50" width={w} height="40" rx="4" className="fill-card stroke-border" />
      {m > 0 && (
        <>
          <line x1={x - 1} y1="6" x2={x - 1} y2="94" className="stroke-primary" strokeDasharray="2 2" />
          <line x1={x + w + 1} y1="6" x2={x + w + 1} y2="94" className="stroke-primary" strokeDasharray="2 2" />
        </>
      )}
    </Svg>
  );
}
