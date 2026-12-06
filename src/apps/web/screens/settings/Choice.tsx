import { CheckIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

export type ChoiceProps = { checked: boolean; onSelect: () => void; label: string; hint?: string; children?: ReactNode; data?: Record<`data-${string}`, string>; labelStyle?: CSSProperties };

/** Carte de choix (bouton radio) : dessin ou aperçu + nom, bordure or quand choisie. */
export function Choice({ checked, onSelect, label, hint, children, data, labelStyle }: ChoiceProps) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      {...data}
      className="relative flex min-w-0 flex-col items-center gap-2 rounded-xl border-2 bg-card p-2.5 text-center text-sm font-medium outline-none transition hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring aria-checked:border-primary aria-checked:bg-primary/5"
    >
      {checked && (
        <span className="absolute top-2 right-2 z-10 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
          <CheckIcon className="size-3" aria-hidden />
        </span>
      )}
      {children}
      <span className="leading-tight" style={labelStyle}>
        {label}
      </span>
      {hint && <span className="text-xs font-normal text-muted-foreground">{hint}</span>}
    </button>
  );
}
