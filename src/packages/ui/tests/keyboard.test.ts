import { describe, expect, it } from "vitest";
import { nextOpen, screenForLetter, shortcutFor } from "../src/components/workspace/keyboard";

const k = (key: string, code: string, mods: Partial<{ altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altGraph: boolean }> = {}) => ({
  key,
  code,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  ...mods,
});

describe("fenêtres au clavier (B4, 02/12/2026)", () => {
  it("Alt + une touche", () => {
    expect(shortcutFor(k("r", "KeyR", { altKey: true }), false)).toEqual({ type: "minimize" });
    expect(shortcutFor(k("f", "KeyF", { altKey: true }), false)).toEqual({ type: "close" });
    expect(shortcutFor(k("x", "KeyX", { altKey: true }), false)).toEqual({ type: "close" });
    expect(shortcutFor(k("a", "KeyQ", { altKey: true }), false)).toEqual({ type: "maximize" }); // clavier AZERTY
    expect(shortcutFor(k("n", "KeyN", { altKey: true }), false)).toEqual({ type: "next" });
    expect(shortcutFor(k("Enter", "Enter", { altKey: true }), false)).toEqual({ type: "overview" });
    expect(shortcutFor(k("i", "KeyI", { altKey: true }), false)).toEqual({ type: "help" });
  });

  it("Alt Gr + lettre, même quand la touche donne un symbole (€)", () => {
    expect(shortcutFor(k("v", "KeyV", { altGraph: true }), false)).toEqual({ type: "letter", letter: "v" });
    expect(shortcutFor(k("€", "KeyE", { ctrlKey: true, altKey: true }), false)).toEqual({ type: "letter", letter: "e" });
  });

  it("rien pendant la saisie, ni avec Maj, Cmd ou une touche sans raccourci", () => {
    expect(shortcutFor(k("r", "KeyR", { altKey: true }), true)).toBeNull();
    expect(shortcutFor(k("€", "KeyE", { altGraph: true }), true)).toBeNull();
    expect(shortcutFor(k("r", "KeyR", { altKey: true, shiftKey: true }), false)).toBeNull();
    expect(shortcutFor(k("r", "KeyR", { metaKey: true }), false)).toBeNull();
    expect(shortcutFor(k("r", "KeyR"), false)).toBeNull();
    expect(shortcutFor(k("z", "KeyZ", { altKey: true }), false)).toBeNull();
  });

  it("Alt Gr + lettre : écran suivant qui commence pareil, sans accents", () => {
    const screens = [
      { key: "stock", label: "Stock" },
      { key: "studio", label: "Studio" },
      { key: "sales", label: "Ventes" },
      { key: "dash", label: "État des ventes" },
    ];
    expect(screenForLetter(screens, "s", null)).toBe("stock");
    expect(screenForLetter(screens, "s", "stock")).toBe("studio");
    expect(screenForLetter(screens, "s", "studio")).toBe("stock");
    expect(screenForLetter(screens, "e", null)).toBe("dash");
    expect(screenForLetter(screens, "q", null)).toBeNull();
  });

  it("fenêtre suivante : en boucle", () => {
    expect(nextOpen(["a", "b", "c"], "a")).toBe("b");
    expect(nextOpen(["a", "b", "c"], "c")).toBe("a");
    expect(nextOpen(["a"], null)).toBe("a");
    expect(nextOpen([], null)).toBeNull();
  });
});
