import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACCENT_PRESETS, COLOR_TOKENS, EVENT_ROLE_COLORS, SHADCN_MAPPING, DEFAULT_SELECTION, SELECTION_COLORS, colors, contrastRatio, cssVariables, resolveColors, selectionCss } from "../src/tokens";
import { eventContrast } from "../src/events";

describe("jetons de design", () => {
  const doc = readFileSync(new URL("../../../../05_UI_UX/DESIGN_TOKENS.md", import.meta.url), "utf8");
  const darkStart = doc.indexOf("### Thème sombre");
  const darkEnd = doc.indexOf("###", darkStart + 5);

  /** Lignes « | `--nav-1` / `--nav-2` | `#…` / `#…` | » → { nom: valeur } (1re colonne de valeurs). */
  function table(text: string) {
    const out: Record<string, string> = {};
    for (const [, names, values] of text.matchAll(/^\|\s*(`--[^|]+)\|\s*(`#[^|]+)\|/gm)) {
      const n = [...names.matchAll(/`--([\w-]+)`/g)].map((m) => m[1]);
      const v = [...values.matchAll(/`(#[0-9a-f]{6})`/gi)].map((m) => m[1].toLowerCase());
      n.forEach((name, i) => (out[name] = v[i]));
    }
    return out;
  }

  it("reprennent les valeurs de DESIGN_TOKENS.md pour le thème clair", () => {
    const light = table(doc.slice(0, darkStart));
    expect(Object.keys(light).length).toBeGreaterThan(20);
    for (const [name, value] of Object.entries(light)) expect(colors.light[name as keyof typeof colors.light], name).toBe(value);
  });

  it("reprennent les valeurs de DESIGN_TOKENS.md pour le thème sombre", () => {
    const dark = table(doc.slice(darkStart, darkEnd));
    expect(Object.keys(dark).length).toBeGreaterThan(20);
    for (const [name, value] of Object.entries(dark)) expect(colors.dark[name as keyof typeof colors.dark], name).toBe(value);
  });

  it("le thème sombre définit les mêmes jetons que le thème clair", () => {
    expect(Object.keys(colors.dark).sort()).toEqual([...COLOR_TOKENS].sort());
    expect(Object.keys(colors.light).sort()).toEqual([...COLOR_TOKENS].sort());
  });

  it("génère une variable CSS par jeton, en clair et en sombre", () => {
    const css = cssVariables();
    for (const token of COLOR_TOKENS) expect(css.match(new RegExp(`--sc-${token}:`, "g"))?.length, token).toBe(3); // clair, sombre, et planche « papier » toujours claire (D3)
    expect(css).toContain(':root[data-theme="dark"]');
  });

  it("chaque nom shadcn/ui pointe vers un de nos jetons", () => {
    const css = cssVariables();
    for (const [name, token] of Object.entries(SHADCN_MAPPING)) {
      expect(COLOR_TOKENS, name).toContain(token);
      expect(css, name).toContain(`--${name}: var(--sc-${token});`);
    }
    // Couleur principale = l'or, texte discret = jeton « muted » du prototype
    expect(SHADCN_MAPPING.primary).toBe("accent");
    expect(SHADCN_MAPPING["muted-foreground"]).toBe("muted");
    expect(SHADCN_MAPPING.sidebar).toBe("nav-1");
  });

  it("chaque couleur Tailwind de styles.css pointe vers une variable définie", () => {
    const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
    const defined = new Set(cssVariables().match(/--[\w-]+(?=:)/g));
    const refs = [...css.matchAll(/--color-[\w-]+:\s*var\((--[\w-]+)\)/g)].map((m) => m[1]);
    expect(refs.length).toBeGreaterThan(40);
    for (const ref of refs) expect(defined.has(ref), ref).toBe(true);
    // Tous les noms shadcn sont exposés à Tailwind
    for (const name of Object.keys(SHADCN_MAPPING)) expect(refs, name).toContain(`--${name}`);
  });

  it("la couleur principale choisie remplace l'or partout", () => {
    expect(resolveColors("light", "blue").accent).toBe(ACCENT_PRESETS.blue.accent);
    expect(cssVariables("blue")).toContain(`--sc-accent: ${ACCENT_PRESETS.blue.accent}`);
    expect(cssVariables("blue")).toContain("--primary: var(--sc-accent)");
  });
});

describe("cookie de couleur principale", () => {
  it("n'accepte que les couleurs de la liste", async () => {
    const { isAccentPreset } = await import("../src/tokens");
    expect(isAccentPreset("gold")).toBe(true);
    for (const bad of ["toString", "constructor", "__proto__", "violet", ""]) expect(isAccentPreset(bad), bad).toBe(false);
  });
});

describe("lisibilité des textes verts en mode clair (décision R5 du 05/12/2026)", () => {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: string, b: string) => {
    const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
  };
  it("vert foncé lisible sur la carte et sur le fond vert pâle (≥ 4,5:1)", () => {
    expect(ratio(colors.light["green-strong"], colors.light.card)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(colors.light["green-strong"], colors.light["green-l"])).toBeGreaterThanOrEqual(4.5);
    expect(ratio(colors.dark["green-strong"], colors.dark["green-l"])).toBeGreaterThanOrEqual(4.5);
  });
});

describe("couleurs lisibles (décisions A4 et E-4 du 06/12/2026)", () => {
  it("le rouge des textes atteint 4,5 : 1 sur les fonds clair et sombre", () => {
    for (const mode of ["light", "dark"] as const) expect(contrastRatio(colors[mode]["red-strong"], colors[mode].card), mode).toBeGreaterThanOrEqual(4.5);
  });
  it("le 5e bleu proposé pour Action est lisible en sombre", () => {
    const blue = EVENT_ROLE_COLORS.action[1][4];
    expect(eventContrast(blue, "dark")).toBeGreaterThanOrEqual(4.5);
  });
});

describe("couleur de sélection (08/12/2026)", () => {
  it("turquoise par défaut (10/12/2026) ; texte lisible (≥ 4,5:1) et bordure visible (≥ 3:1) en clair et en sombre, pour chaque couleur", () => {
    expect(DEFAULT_SELECTION).toBe("teal");
    for (const [k, c] of Object.entries(SELECTION_COLORS)) {
      expect(contrastRatio(c.color, c.on), `${k} clair`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.dark, c.onDark), `${k} sombre`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.color, colors.light.card), `${k} bordure claire`).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(c.dark, colors.dark.card), `${k} bordure sombre`).toBeGreaterThanOrEqual(3);
    }
    // La feuille de style donne une teinte par thème, la valeur par défaut sans attribut
    const css = selectionCss();
    expect(css).toContain(`:root, :root[data-selection="teal"] { --sc-selection: ${SELECTION_COLORS.teal.color};`);
    expect(css).toContain(`:root[data-theme="dark"][data-selection="purple"] { --sc-selection: ${SELECTION_COLORS.purple.dark};`);
  });
});
