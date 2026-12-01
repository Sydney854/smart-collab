// Vérification du code (ESLint, accepté par la cheffe de projet le 01/12/2026) : règles recommandées de Next.js
// (dont React et l'accessibilité) et de TypeScript.
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Variables volontairement écartées : préfixe _ ou voisines d'un « reste » ({ a, ...reste })
      // Bibliothèque de composants : pas de pages Next.js ici
      "@next/next/no-html-link-for-pages": "off",
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true }],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "playwright-report/**", "test-results/**"]),
]);
