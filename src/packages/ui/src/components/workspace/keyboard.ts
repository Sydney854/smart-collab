/**
 * Fenêtres au clavier, proposition B4 validée le 02/12/2026 (maquette etape6-premiere-fenetre-clavier) :
 *  Alt+R réduire · Alt+F fermer (Alt+X aussi, si le navigateur garde Alt+F) · Alt+A agrandir / remettre ·
 *  Alt+N fenêtre suivante · Alt+Entrée toutes les fenêtres · Alt+I les raccourcis ·
 *  Alt Gr + 1re lettre : aller à l'écran qui commence par cette lettre (rappuyer : le suivant).
 * Rien pendant la saisie dans un champ (Alt Gr sert à taper € @ #). Fonctions pures, testées.
 */

export type ShortcutAction =
  | { type: "minimize" }
  | { type: "close" }
  | { type: "maximize" }
  | { type: "next" }
  | { type: "overview" }
  | { type: "help" }
  | { type: "letter"; letter: string };

type KeyLike = {
  key: string;
  code: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  /** Alt Gr (Windows : Ctrl + Alt) */
  altGraph?: boolean;
};

/** Lettre de la touche : celle tapée, sinon celle de la touche physique (Alt Gr + E donne « € ») */
function letterOf(e: KeyLike): string | null {
  if (e.key.length === 1 && /[a-z]/i.test(e.key)) return e.key.toLowerCase();
  const m = /^Key([A-Z])$/.exec(e.code);
  return m ? m[1].toLowerCase() : null;
}

export function shortcutFor(e: KeyLike, typing: boolean): ShortcutAction | null {
  if (typing || e.metaKey || e.shiftKey) return null;
  const altGr = e.altGraph || (e.ctrlKey && e.altKey);
  if (altGr) {
    const l = letterOf(e);
    return l ? { type: "letter", letter: l } : null;
  }
  if (!e.altKey || e.ctrlKey) return null;
  if (e.key === "Enter") return { type: "overview" };
  switch (letterOf(e)) {
    case "r":
      return { type: "minimize" };
    case "f":
    case "x":
      return { type: "close" };
    case "a":
      return { type: "maximize" };
    case "n":
      return { type: "next" };
    case "i":
      return { type: "help" };
    default:
      return null;
  }
}

/** La personne est-elle en train d'écrire ? (champ, zone de texte, liste, éditeur) */
export function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.closest !== "function") return false;
  return Boolean(el.closest("input, textarea, select, [contenteditable=''], [contenteditable='true']"));
}

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/**
 * Écran visé par Alt Gr + lettre : les écrans dont le nom commence par la lettre, dans l'ordre du menu ;
 * si l'écran courant en fait partie, on passe au suivant (Stock → Studio → Sites…).
 */
export function screenForLetter(screens: { key: string; label: string }[], letter: string, current: string | null): string | null {
  const list = screens.filter((s) => fold(s.label).startsWith(letter));
  if (list.length === 0) return null;
  const i = list.findIndex((s) => s.key === current);
  return list[(i + 1) % list.length].key;
}

/** Écran suivant dans l'ordre des écrans ouverts (le dernier revient au premier). */
export function nextOpen(open: string[], current: string | null): string | null {
  if (open.length === 0) return null;
  const i = current ? open.indexOf(current) : -1;
  return open[(i + 1) % open.length];
}
