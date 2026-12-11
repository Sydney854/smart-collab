"use client";

/**
 * Icônes illustrées des modules Smart Collab (05_UI_UX/ICONES_MODULES.md, validé le 26/11/2026, dessins des 01 et 02/12/2026).
 *
 * Un seul dessin par module, sur une grille de 48 × 48 : chaque forme porte un RÔLE
 * (p principal, s second, t troisième, n sombre, w blanc, ok vert de validation). Le style choisi dans
 * Paramètres → Apparence transforme les rôles en couleurs : on ne dessine jamais six fois.
 * Couleurs : tokens.ts (MODULE_PALETTE, ICON_INKS) ; aucune couleur écrite ici.
 * Ces icônes servent UNIQUEMENT aux tuiles des modules ; l'interface reste en Lucide.
 */

import { type SVGProps, useId } from "react";
import { useScTheme } from "../context";
import type { IconStyle } from "../icon-settings";
import { useAppearance } from "../appearance";
import { ICON_INKS, ICON_OK, type IconPalette, MODULE_PALETTE, type ModuleColor, type ThemeMode, mixHex, paletteColors, shadeHex, tintHex } from "../tokens";


type Role = "p" | "s" | "t" | "n" | "w" | "ok";
/** blend : forme en superposition (mix-blend-mode: multiply en Multicolore et Dégradé) */
type Common = { transform?: string; opacity?: number; blend?: boolean };
type Shape =
  | ["rect", Common & { x: number; y: number; width: number; height: number; rx?: number }, Role]
  | ["circle", Common & { cx: number; cy: number; r: number }, Role]
  | ["path", Common & { d: string; stroke?: "line"; strokeWidth?: number }, Role];

export type ModuleIconDef = { color: ModuleColor; trio: [ModuleColor, ModuleColor, ModuleColor]; shapes: Shape[] };

/**
 * Dessins des modules : repris EXACTEMENT de 05_UI_UX/references/icones-modules-valides.json (23 icônes validées les
 * 01 et 02/12/2026, ICONES_MODULES.md § 7), générés depuis ce fichier, sans retouche. « blend » = superposition (mix-blend-mode:
 * multiply dans les styles Multicolore et Dégradé). Rôle « ok » = vert de validation.
 */
export const MODULE_ICONS = {
  // Tableau de bord — validé le 2026-11-26
  dashboard: {
    color: "gold",
    trio: ["gold", "coral", "teal"],
    shapes: [
      ["rect", { x: 6, y: 22, width: 9, height: 20, rx: 2.5 }, "s"],
      ["rect", { x: 19.5, y: 10, width: 9, height: 32, rx: 2.5 }, "p"],
      ["rect", { x: 33, y: 28, width: 9, height: 14, rx: 2.5 }, "t"],
      ["circle", { cx: 37.5, cy: 15, r: 5 }, "n"],
    ],
  },
  // Applications — validé le 2026-11-26
  apps: {
    color: "violet",
    trio: ["violet", "teal", "gold"],
    shapes: [
      ["rect", { x: 5, y: 5, width: 17, height: 17, rx: 4.5 }, "p"],
      ["rect", { x: 26, y: 5, width: 17, height: 17, rx: 4.5 }, "s"],
      ["rect", { x: 5, y: 26, width: 17, height: 17, rx: 4.5 }, "t"],
      ["circle", { cx: 34.5, cy: 34.5, r: 8.5 }, "n"],
    ],
  },
  // Ventes — validé le 2026-12-02
  sales: {
    color: "plum",
    trio: ["plum", "blue", "green"],
    shapes: [
      ["path", { d: "M13 15v-3.5a5.5 5.5 0 0 1 11 0V15", stroke: "line", strokeWidth: 2.6 }, "p"],
      ["path", { d: "M7 15h23l2 25.5a2 2 0 0 1-2 2.2H7a2 2 0 0 1-2-2.2Z" }, "p"],
      ["circle", { cx: 11.5, cy: 30, r: 1.7 }, "w"],
      ["circle", { cx: 17.5, cy: 37, r: 1.7 }, "w"],
      ["path", { d: "M11 38 18 29", stroke: "line", strokeWidth: 1.6 }, "w"],
      ["path", { d: "M21 30l6.5-6.5 5 4.5 10-10", stroke: "line", strokeWidth: 2.4 }, "ok"],
      ["path", { d: "M37 17.5h5.5V23", stroke: "line", strokeWidth: 2.4 }, "ok"],
      ["path", { d: "M27.5 32h17l-2.6 7.5H29.6Z" }, "s"],
      ["path", { d: "M24.5 30.5h2.5l3 10.5h12", stroke: "line", strokeWidth: 2 }, "s"],
      ["circle", { cx: 31.5, cy: 44.5, r: 1.8 }, "s"],
      ["circle", { cx: 40, cy: 44.5, r: 1.8 }, "s"],
    ],
  },
  // Achats — validé le 2026-12-02
  purchases: {
    color: "plum",
    trio: ["plum", "blue", "green"],
    shapes: [
      ["path", { d: "M12.9 41.8A21 21 0 0 1 16.8 4.3", stroke: "line", strokeWidth: 2.6 }, "s"],
      ["path", { d: "M12.5 3.1L16.8 4.3L14.2 8", stroke: "line", strokeWidth: 2.6 }, "s"],
      ["path", { d: "M26.9 3.2A21 21 0 0 1 39.6 38.1", stroke: "line", strokeWidth: 2.6 }, "s"],
      ["path", { d: "M44 37L39.6 38.1L40.2 33.6", stroke: "line", strokeWidth: 2.6 }, "s"],
      ["path", { d: "M11 13h3.5a2.5 2.5 0 0 1 2.5 2.5V31", transform: "translate(-5 -3.5) scale(1.2)", stroke: "line", strokeWidth: 2.2 }, "n"],
      ["path", { d: "M20.5 32.5H36", transform: "translate(-5 -3.5) scale(1.2)", stroke: "line", strokeWidth: 2.2 }, "n"],
      ["path", { d: "M17 29.5a3 3 0 1 1 0 6a3 3 0 1 1 0-6", transform: "translate(-5 -3.5) scale(1.2)", stroke: "line", strokeWidth: 2.2 }, "n"],
      ["rect", { x: 21, y: 22, width: 7, height: 8, rx: 1, transform: "translate(-5 -3.5) scale(1.2)" }, "p"],
      ["rect", { x: 23.5, y: 22, width: 2, height: 2.6, transform: "translate(-5 -3.5) scale(1.2)" }, "w"],
      ["rect", { x: 28.5, y: 22, width: 7, height: 8, rx: 1, transform: "translate(-5 -3.5) scale(1.2)" }, "p"],
      ["rect", { x: 31, y: 22, width: 2, height: 2.6, transform: "translate(-5 -3.5) scale(1.2)" }, "w"],
      ["rect", { x: 24.75, y: 13.5, width: 7, height: 8, rx: 1, transform: "translate(-5 -3.5) scale(1.2)" }, "p"],
      ["rect", { x: 27.25, y: 13.5, width: 2, height: 2.6, transform: "translate(-5 -3.5) scale(1.2)" }, "w"],
      ["circle", { cx: 35, cy: 39, r: 8.1 }, "w"],
      ["circle", { cx: 35, cy: 39, r: 6.5 }, "ok"],
      ["path", { d: "M32.27 39l1.95 1.95 3.575-3.575", stroke: "line", strokeWidth: 2.4 }, "w"],
    ],
  },
  // RH / Employés — validé le 2026-12-01
  "hr-employees": {
    color: "violet",
    trio: ["violet", "orange", "teal"],
    shapes: [
      ["path", { d: "M12.0 41.2A21 21 0 1 1 44.9 25.8", stroke: "line", strokeWidth: 2.6 }, "p"],
      ["path", { d: "M43.0 32.9A21 21 0 0 1 16.8 43.7", stroke: "line", strokeWidth: 2.6 }, "n"],
      ["circle", { cx: 13, cy: 20, r: 4.5 }, "s"],
      ["path", { d: "M5.5 35a7.5 7.5 0 0 1 15 0Z" }, "s"],
      ["circle", { cx: 35, cy: 20, r: 4.5 }, "t"],
      ["path", { d: "M27.5 35a7.5 7.5 0 0 1 15 0Z" }, "t"],
      ["circle", { cx: 24, cy: 16, r: 6 }, "p"],
      ["path", { d: "M14 35a10 10 0 0 1 20 0Z" }, "p"],
    ],
  },
  // Présences — validé le 2026-12-01
  "hr-attendance": {
    color: "violet",
    trio: ["violet", "orange", "teal"],
    shapes: [
      ["path", { d: "M24 2.5v3.5", stroke: "line", strokeWidth: 2.4 }, "p"],
      ["path", { d: "M16 4.5l1.8 2.8", stroke: "line", strokeWidth: 2.4 }, "p"],
      ["path", { d: "M32 4.5l-1.8 2.8", stroke: "line", strokeWidth: 2.4 }, "p"],
      ["circle", { cx: 10, cy: 19, r: 5.5 }, "s"],
      ["path", { d: "M1 39a9 9 0 0 1 18 0Z" }, "s"],
      ["circle", { cx: 38, cy: 19, r: 5.5 }, "t"],
      ["path", { d: "M29 39a9 9 0 0 1 18 0Z" }, "t"],
      ["circle", { cx: 24, cy: 14, r: 6.5 }, "p"],
      ["path", { d: "M11.5 42a12.5 12.5 0 0 1 25 0Z" }, "p"],
      ["circle", { cx: 38, cy: 37, r: 9.5 }, "w"],
      ["circle", { cx: 38, cy: 37, r: 7.5 }, "p"],
      ["path", { d: "M34.625 37l2.25 2.25 4.125-4.5", stroke: "line", strokeWidth: 2.6 }, "w"],
    ],
  },
  // Paie — validé le 2026-12-02
  "hr-payroll": {
    color: "blue",
    trio: ["blue", "plum", "green"],
    shapes: [
      ["rect", { x: 14, y: 14, width: 31, height: 20, rx: 3, transform: "rotate(-14 30 25)" }, "s"],
      ["rect", { x: 14, y: 18, width: 31, height: 2.4, transform: "rotate(-14 30 25)" }, "w"],
      ["rect", { x: 14, y: 22, width: 31, height: 2.4, transform: "rotate(-14 30 25)" }, "w"],
      ["rect", { x: 3, y: 23, width: 30, height: 20, rx: 3.5 }, "p"],
      ["path", { d: "M8 28.5h4.5a1.8 1.8 0 0 1 1.8 1.8v.6a1.8 1.8 0 0 1-1.8 1.8H8a1.8 1.8 0 0 1-1.8-1.8v-.6A1.8 1.8 0 0 1 8 28.5Z", stroke: "line", strokeWidth: 1.6 }, "w"],
      ["path", { d: "M27 29.4a1.8 1.8 0 1 1 0 3.6a1.8 1.8 0 1 1 0-3.6", stroke: "line", strokeWidth: 1.6 }, "w"],
      ["rect", { x: 6.5, y: 37.5, width: 4, height: 1.6, rx: 0.8 }, "w"],
      ["rect", { x: 13, y: 37.5, width: 4, height: 1.6, rx: 0.8 }, "w"],
      ["rect", { x: 19.5, y: 37.5, width: 4, height: 1.6, rx: 0.8 }, "w"],
      ["rect", { x: 26, y: 37.5, width: 4, height: 1.6, rx: 0.8 }, "w"],
      ["circle", { cx: 38, cy: 38, r: 8.6 }, "w"],
      ["circle", { cx: 38, cy: 38, r: 7 }, "ok"],
      ["path", { d: "M35.06 38l2.1 2.1 3.8500000000000005-3.8500000000000005", stroke: "line", strokeWidth: 2.4 }, "w"],
    ],
  },
  // Tiers — validé le 2026-12-01
  partners: {
    color: "plum",
    trio: ["plum", "gold", "teal"],
    shapes: [
      ["rect", { x: 4, y: 12, width: 26, height: 30, rx: 4 }, "s"],
      ["rect", { x: 18, y: 6, width: 26, height: 30, rx: 4 }, "p"],
      ["circle", { cx: 31, cy: 16, r: 4.5 }, "w"],
      ["rect", { x: 24, y: 23, width: 14, height: 5, rx: 2.5 }, "w"],
      ["rect", { x: 9, y: 34, width: 10, height: 3.5, rx: 1.75 }, "t"],
    ],
  },
  // CRM & Clients — validé le 2026-12-01
  crm: {
    color: "sky",
    trio: ["sky", "gold", "teal"],
    shapes: [
      ["rect", { x: 2, y: 4, width: 30, height: 40, rx: 6 }, "p"],
      ["circle", { cx: 17, cy: 16, r: 6.5 }, "w"],
      ["rect", { x: 8, y: 26, width: 18, height: 8, rx: 4 }, "w"],
      ["rect", { x: 34.5, y: 26, width: 5.5, height: 18, rx: 2 }, "s"],
      ["rect", { x: 41.5, y: 14, width: 5.5, height: 30, rx: 2 }, "t"],
    ],
  },
  // Transferts & Sites — validé le 2026-12-01
  transfers: {
    color: "teal",
    trio: ["teal", "gold", "violet"],
    shapes: [
      ["rect", { x: 4, y: 17, width: 14, height: 14, rx: 3 }, "s"],
      ["rect", { x: 30, y: 17, width: 14, height: 14, rx: 3 }, "t"],
      ["path", { d: "M14 6h17V2l8 7-8 7v-4H14Z" }, "p"],
      ["path", { d: "M34 42H17v4l-8-7 8-7v4h17Z" }, "n"],
    ],
  },
  // Studio — validé le 2026-12-01
  studio: {
    color: "violet",
    trio: ["violet", "gold", "teal"],
    shapes: [
      ["rect", { x: 4, y: 4, width: 18, height: 18, rx: 4 }, "p"],
      ["rect", { x: 26, y: 4, width: 18, height: 10, rx: 3.5 }, "t"],
      ["rect", { x: 4, y: 26, width: 18, height: 18, rx: 4 }, "t"],
      ["path", { d: "M27 39 37 21l6 3.5-10 18L26 45Z" }, "s"],
      ["path", { d: "M37 21l2-3.5 6 3.5-2 3.5Z" }, "n"],
    ],
  },
  // Centre de contrôle — validé le 2026-12-01
  control: {
    color: "green",
    trio: ["green", "red", "teal"],
    shapes: [
      ["path", { d: "M24 4 41 10v13c0 11-7 18-17 21C14 41 7 34 7 23V10Z" }, "p"],
      ["path", { d: "M16 24l6 6 11-12", stroke: "line", strokeWidth: 4 }, "w"],
      ["circle", { cx: 38, cy: 38, r: 6 }, "s"],
    ],
  },
  // Caisse (Point de vente) — validé le 2026-12-01
  pos: {
    color: "teal",
    trio: ["teal", "navy", "gold"],
    shapes: [
      ["rect", { x: 8, y: 11, width: 9, height: 12, rx: 1 }, "t"],
      ["rect", { x: 4, y: 20, width: 17, height: 13, rx: 4 }, "n"],
      ["rect", { x: 30, y: 22, width: 5, height: 11, rx: 1 }, "n"],
      ["path", { d: "M22 7.5 42.5 4a2 2 0 0 1 2.3 1.7l2.5 15.6a2 2 0 0 1-1.6 2.3L25.3 27a2 2 0 0 1-2.3-1.6L20.4 9.8A2 2 0 0 1 22 7.5Z", blend: true }, "s"],
      ["rect", { x: 2, y: 31, width: 44, height: 14, rx: 3.5, blend: true }, "p"],
      ["rect", { x: 7, y: 37, width: 12, height: 2.6, rx: 1.3 }, "w"],
      ["rect", { x: 29, y: 37, width: 12, height: 2.6, rx: 1.3 }, "w"],
      ["circle", { cx: 24, cy: 38.3, r: 2.3 }, "w"],
    ],
  },
  // Stock (Produits & Inventaire) — validé le 2026-12-01
  stock: {
    color: "teal",
    trio: ["teal", "blue", "gold"],
    shapes: [
      ["path", { d: "M6 15 24 24V43L6 34Z" }, "p"],
      ["path", { d: "M24 24 42 15V34L24 43Z" }, "s"],
      ["path", { d: "M24 6 42 15 24 24 6 15Z" }, "t"],
      ["path", { d: "M15 10.5 33 19.5V25L29 27V21.5L11 12.5Z" }, "w"],
      ["circle", { cx: 38, cy: 37, r: 9, blend: true }, "ok"],
      ["path", { d: "M34 37l3 3 5-6", stroke: "line", strokeWidth: 2.8 }, "w"],
    ],
  },
  // Finance — validé le 2026-12-01
  finance: {
    color: "green",
    trio: ["green", "indigo", "gold"],
    shapes: [
      ["rect", { x: 9, y: 14, width: 6, height: 24, rx: 2 }, "p"],
      ["rect", { x: 21, y: 14, width: 6, height: 24, rx: 2 }, "p"],
      ["rect", { x: 33, y: 14, width: 6, height: 24, rx: 2 }, "p"],
      ["path", { d: "M24 3 45 16H3Z", blend: true }, "s"],
      ["rect", { x: 4, y: 38, width: 40, height: 6, rx: 2.5 }, "n"],
      ["circle", { cx: 24, cy: 11, r: 2.5 }, "w"],
    ],
  },
  // Comptabilité SYSCOHADA — validé le 2026-12-01
  accounting: {
    color: "indigo",
    trio: ["indigo", "green", "teal"],
    shapes: [
      ["rect", { x: 3, y: 3, width: 26, height: 33, rx: 4, blend: true }, "p"],
      ["rect", { x: 8, y: 9, width: 12, height: 3, rx: 1.5 }, "w"],
      ["rect", { x: 8, y: 15, width: 15, height: 3, rx: 1.5 }, "w"],
      ["rect", { x: 9, y: 23, width: 30, height: 3, rx: 1.5 }, "n"],
      ["path", { d: "M14 24.5 9 35M14 24.5 19 35M34 24.5 29 35M34 24.5 39 35", stroke: "line", strokeWidth: 1.8 }, "n"],
      ["path", { d: "M7 35h14a7 7 0 0 1-14 0Z", blend: true }, "t"],
      ["path", { d: "M27 35h14a7 7 0 0 1-14 0Z", blend: true }, "t"],
      ["path", { d: "M21.5 21h5l2 21h-9Z" }, "n"],
      ["rect", { x: 15, y: 42, width: 18, height: 3.5, rx: 1.75 }, "n"],
      ["circle", { cx: 31, cy: 11, r: 9 }, "s"],
      ["path", { d: "M-6 3.5-2.5 0 0 1.8 5.5-3.8M2.2-3.8h3.3v3.3", transform: "translate(31 11) scale(0.95)", stroke: "line", strokeWidth: 2 }, "w"],
    ],
  },
  // Paramètres — validé le 2026-12-01
  settings: {
    color: "indigo",
    trio: ["indigo", "gold", "teal"],
    shapes: [
      ["rect", { x: 5, y: 9, width: 38, height: 6, rx: 3 }, "s"],
      ["rect", { x: 5, y: 21, width: 38, height: 6, rx: 3 }, "s"],
      ["rect", { x: 5, y: 33, width: 38, height: 6, rx: 3 }, "s"],
      ["circle", { cx: 15, cy: 12, r: 6 }, "p"],
      ["circle", { cx: 32, cy: 24, r: 6 }, "t"],
      ["circle", { cx: 21, cy: 36, r: 6 }, "n"],
      ["circle", { cx: 15, cy: 12, r: 2.2 }, "w"],
      ["circle", { cx: 32, cy: 24, r: 2.2 }, "w"],
      ["circle", { cx: 21, cy: 36, r: 2.2 }, "w"],
    ],
  },
  // Sites & Entrepôts — validé le 2026-12-01
  sites: {
    color: "orange",
    trio: ["orange", "teal", "navy"],
    shapes: [
      ["path", { d: "M31 2c-7.7 0-14 6.3-14 14 0 10 14 22 14 22s14-12 14-22c0-7.7-6.3-14-14-14Z" }, "s"],
      ["path", { d: "M17 8C9.3 8 3 14.3 3 22c0 10 14 22 14 22s14-12 14-22C31 14.3 24.7 8 17 8Z" }, "p"],
      ["path", { d: "M10 23 17 17.5 24 23v7H10Z" }, "w"],
      ["rect", { x: 15, y: 25, width: 4, height: 5 }, "p"],
    ],
  },
  // Facturation — validé le 2026-12-01
  billing: {
    color: "blue",
    trio: ["blue", "orange", "navy"],
    shapes: [
      ["rect", { x: 4, y: 3, width: 26, height: 36, rx: 4 }, "p"],
      ["rect", { x: 9, y: 10, width: 13, height: 3, rx: 1.5 }, "w"],
      ["rect", { x: 9, y: 16, width: 16, height: 3, rx: 1.5 }, "w"],
      ["rect", { x: 9, y: 22, width: 9, height: 3, rx: 1.5 }, "w"],
      ["rect", { x: 9, y: 30, width: 10, height: 4, rx: 2 }, "t"],
      ["path", { d: "M19 31 46 19 37 45 31 36Z" }, "s"],
      ["path", { d: "M31 36 46 19", stroke: "line", strokeWidth: 2 }, "w"],
    ],
  },
  // Projet — validé le 2026-12-01
  project: {
    color: "blue",
    trio: ["blue", "orange", "teal"],
    shapes: [
      ["rect", { x: 4, y: 6, width: 30, height: 38, rx: 4 }, "p"],
      ["rect", { x: 12, y: 2, width: 14, height: 8, rx: 3 }, "n"],
      ["path", { d: "M9 17l2.5 2.5L16 14.5", stroke: "line", strokeWidth: 2.6 }, "w"],
      ["rect", { x: 19, y: 16, width: 11, height: 3, rx: 1.5 }, "w"],
      ["path", { d: "M9 26l2.5 2.5L16 23.5", stroke: "line", strokeWidth: 2.6 }, "w"],
      ["rect", { x: 19, y: 25, width: 11, height: 3, rx: 1.5 }, "w"],
      ["path", { d: "M9 35l2.5 2.5L16 32.5", stroke: "line", strokeWidth: 2.6 }, "w"],
      ["rect", { x: 19, y: 34, width: 7, height: 3, rx: 1.5 }, "w"],
      ["path", { d: "M27 39 37 21l6 3.5-10 18L26 45Z" }, "s"],
      ["path", { d: "M37 21l2-3.5 6 3.5-2 3.5Z" }, "n"],
    ],
  },
  // Feuilles de temps — validé le 2026-12-01
  timesheets: {
    color: "green",
    trio: ["green", "navy", "gold"],
    shapes: [
      ["rect", { x: 3, y: 7, width: 32, height: 33, rx: 5 }, "p"],
      ["rect", { x: 3, y: 7, width: 32, height: 9, rx: 4 }, "s"],
      ["rect", { x: 10, y: 3, width: 3.5, height: 8, rx: 1.75 }, "s"],
      ["rect", { x: 25, y: 3, width: 3.5, height: 8, rx: 1.75 }, "s"],
      ["rect", { x: 8, y: 21, width: 5, height: 4, rx: 2 }, "w"],
      ["rect", { x: 16, y: 21, width: 5, height: 4, rx: 2 }, "w"],
      ["rect", { x: 24, y: 21, width: 5, height: 4, rx: 2 }, "w"],
      ["rect", { x: 8, y: 29, width: 5, height: 4, rx: 2 }, "w"],
      ["rect", { x: 16, y: 29, width: 5, height: 4, rx: 2 }, "w"],
      ["circle", { cx: 35, cy: 35, r: 11 }, "t"],
      ["path", { d: "M35 29v6l4 2.5", stroke: "line", strokeWidth: 2.8 }, "w"],
    ],
  },
  // Chantier — validé le 2026-12-01
  worksite: {
    color: "gold",
    trio: ["gold", "navy", "coral"],
    shapes: [
      ["path", { d: "M22 3h4l11 37H11Z" }, "p"],
      ["path", { d: "M19.6 15.6h8.8l1.7 5H17.9Z" }, "w"],
      ["path", { d: "M15.6 27h16.8l1.4 5H14.2Z" }, "w"],
      ["rect", { x: 5, y: 38, width: 38, height: 7, rx: 2.5 }, "s"],
    ],
  },
  // Rapports & BI — validé le 2026-12-01
  reports: {
    color: "blue",
    trio: ["red", "blue", "gold"],
    shapes: [
      ["rect", { x: 3, y: 27, width: 15, height: 17, rx: 3 }, "p"],
      ["rect", { x: 15, y: 18, width: 15, height: 26, rx: 3, blend: true }, "s"],
      ["rect", { x: 28, y: 9, width: 16, height: 35, rx: 3, blend: true }, "t"],
      ["path", { d: "M5 20 17 11l8 5 17-13", stroke: "line", strokeWidth: 3.5 }, "ok"],
    ],
  },
  // Page de démonstration (hors menus)
  components: {
    color: "pink",
    trio: ["coral", "blue", "gold"],
    shapes: [
      ["circle", { cx: 17, cy: 18, r: 12 }, "p"],
      ["rect", { x: 20, y: 21, width: 23, height: 22, rx: 4.5, opacity: 0.92 }, "s"],
      ["path", { d: "M35 4 44 18H26Z" }, "t"],
    ],
  },
} as const satisfies Record<string, ModuleIconDef>;
export type ModuleIconKey = keyof typeof MODULE_ICONS;


type Paint = { fill?: string; fillOpacity?: number; stroke?: string; strokeWidth?: number; style?: React.CSSProperties };
type Gradient = { id: string; from: string; to: string };

/** Couleurs d'une forme selon le style (fonction pure, testée). */
export function paintFor(
  def: ModuleIconDef,
  role: Role,
  style: IconStyle,
  mode: ThemeMode,
  line: boolean,
  gid: string,
  grads: Gradient[],
  colors: Record<ModuleColor, string> = MODULE_PALETTE,
): Paint | null {
  const c = colors[def.color];
  const [m0, m1, m2] = def.trio.map((k) => colors[k]);
  const ink = ICON_INKS[mode];
  const as = (color: string): Paint => (line ? { fill: "none", stroke: color } : { fill: color });
  // Vert de validation (coche) : même vert partout, contour en Trait
  if (role === "ok" && style !== "trait" && style !== "duo") return as(style === "pill" ? ink.white : ICON_OK);

  switch (style) {
    case "trait":
      // Contour de la couleur principale de l'interface. Chaque forme est opaque (fond de la tuile) : celle de devant
      // cache celle de derrière, et les trous blancs sont dessinés (décision du 01/12/2026)
      return { fill: line ? "none" : ink.hole, style: { stroke: "var(--sc-accent-strong)" }, strokeWidth: 2.4 };
    case "bi":
      return as({ p: c, s: ink.navy, t: tintHex(c, 0.5), n: ink.navy, w: ink.white, ok: ICON_OK }[role]);
    case "multi":
      return as({ p: m0, s: m1, t: m2, n: ink.navyMulti, w: ink.white, ok: ICON_OK }[role]);
    case "grad": {
      if (role === "w") return { fill: ink.white, fillOpacity: 0.92 };
      const base = { p: c, s: m1 === c ? m0 : m1, t: tintHex(c, 0.35), n: shadeHex(c, 0.35), ok: ICON_OK }[role];
      const id = `${gid}-${role}`;
      if (!grads.some((g) => g.id === id)) grads.push({ id, from: tintHex(base, 0.38), to: shadeHex(base, 0.1) });
      return as(`url(#${id})`);
    }
    case "duo": {
      // Contour de la couleur exacte du module, trait de 2,4 (planche validée le 01/12/2026)
      const stroke = c;
      if (line) return { fill: "none", stroke };
      if (role === "w") return { fill: ink.hole, stroke, strokeWidth: 2.4 };
      // Teinte opaque : la forme de devant cache celle de derrière (décision du 01/12/2026)
      return { fill: mixHex(c, ink.hole, 0.8), stroke, strokeWidth: 2.4 };
    }
    case "pill":
      // Pastille douce : dessin blanc (plus ou moins opaque selon le rôle) sur un carré arrondi de la couleur du module ;
      // les trous prennent la couleur du module (maquette « Texte et icônes », onglet 6, décision T4 du 06/12/2026)
      if (line) return { fill: "none", stroke: role === "w" ? c : ink.white };
      if (role === "w") return { fill: c };
      return { fill: ink.white, fillOpacity: { p: 1, s: 0.7, t: 0.5, n: 0.88, ok: 1 }[role] };
  }
}

/** Icône illustrée d'un module, dans le style et le thème demandés (par défaut : thème courant). */
export function ModuleIcon({
  module,
  iconStyle,
  mode,
  palette,
  ...props
}: { module: ModuleIconKey; iconStyle: IconStyle; mode?: ThemeMode; palette?: IconPalette } & Omit<SVGProps<SVGSVGElement>, "style" | "mode">) {
  const theme = useScTheme();
  const appearance = useAppearance();
  const paletteKey = palette ?? appearance.iconPalette;
  const colors = paletteColors(paletteKey);
  const m = mode ?? theme.mode;
  const gid = `sc-ico-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  const def: ModuleIconDef = MODULE_ICONS[module];
  const grads: Gradient[] = [];
  // Superposition à la manière d'Odoo : seulement en Multicolore et Dégradé (ICONES_MODULES.md § 7)
  const overlay = iconStyle === "multi" || iconStyle === "grad";

  const shapes = def.shapes.map(([tag, attrs, role], i) => {
    const { stroke: lineFlag, strokeWidth: lineWidth, blend, ...geometry } = attrs as Record<string, unknown> & { stroke?: string; strokeWidth?: number; blend?: boolean };
    const line = lineFlag === "line";
    const paint = paintFor(def, role, iconStyle, m, line, gid, grads, colors);
    if (!paint) return null;
    const multiply = blend && overlay;
    const common = {
      key: i,
      ...geometry,
      ...paint,
      style: multiply ? { ...paint.style, mixBlendMode: "multiply" as const } : paint.style,
      strokeWidth: line ? lineWidth : paint.strokeWidth,
      strokeLinecap: line || iconStyle === "trait" ? ("round" as const) : undefined,
      strokeLinejoin: paint.stroke || paint.style ? ("round" as const) : undefined,
    };
    if (tag === "rect") return <rect key={i} {...(common as SVGProps<SVGRectElement>)} />;
    if (tag === "circle") return <circle key={i} {...(common as SVGProps<SVGCircleElement>)} />;
    return <path key={i} {...(common as SVGProps<SVGPathElement>)} />;
  });

  const defs = () => (
    <defs>
      {grads.map((g) => (
        <linearGradient key={g.id} id={g.id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={g.from} />
          <stop offset="1" stopColor={g.to} />
        </linearGradient>
      ))}
    </defs>
  );

  if (iconStyle === "pill") {
    const c = colors[def.color];
    const bg = `${gid}-bg`;
    return (
      <svg viewBox="0 0 48 48" aria-hidden data-icon-style={iconStyle} data-palette={paletteKey} data-module={module} {...props}>
        <defs>
          <linearGradient id={bg} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={tintHex(c, 0.18)} />
            <stop offset="1" stopColor={shadeHex(c, 0.14)} />
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="12" fill={`url(#${bg})`} />
        <g transform="translate(10.5 10.5) scale(.5625)">{shapes}</g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" aria-hidden data-icon-style={iconStyle} data-palette={paletteKey} data-module={module} style={overlay ? { isolation: "isolate" } : undefined} {...props}>
      {grads.length > 0 && defs()}
      {shapes}
    </svg>
  );
}
