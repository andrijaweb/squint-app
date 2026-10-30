import js from "@eslint/js";
import nextPlugin from "@next/eslint-plugin-next";
import prettier from "eslint-config-prettier/flat";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores(["**/node_modules/", "**/.next/", "**/next-env.d.ts", "packages/db/migrations/"]),
  js.configs.recommended,
  // Type-aware rules catch un-awaited promises (no-floating-promises), which matters in the
  // async worker code where a missed await silently skips a status update.
  tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  { files: ["**/*.{js,mjs,cjs}"], extends: [tseslint.configs.disableTypeChecked] },
  // Plain Node scripts started as child processes (see apps/worker/src/capture).
  { files: ["apps/worker/**/*.mjs"], languageOptions: { globals: globals.node } },
  // Scripts that run inside the audited page (see apps/worker/src/capture).
  // Their top-level functions are called by name from Node, so they look unused here.
  {
    files: ["**/*.browser.js"],
    languageOptions: { globals: globals.browser },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          varsIgnorePattern:
            "^(scrollThroughPage|scrollToTop|unfixBackgrounds|collectDomSummary|boxesOf)$",
        },
      ],
    },
  },
  // eslint-config-next does not support ESLint 10 yet, so the Next.js and React Hooks
  // plugins are used directly (see docs/decisions.md).
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    extends: [nextPlugin.configs["core-web-vitals"], reactHooks.configs.flat.recommended],
    settings: { next: { rootDir: "apps/web" } },
  },
  prettier,
]);
