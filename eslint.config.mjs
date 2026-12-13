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
  // Type-aware rules, e.g. they catch a missing await.
  tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  { files: ["**/*.{js,mjs,cjs}"], extends: [tseslint.configs.disableTypeChecked] },
  // Node scripts started as child processes.
  { files: ["apps/worker/**/*.mjs"], languageOptions: { globals: globals.node } },
  // Scripts that run inside the audited page; their functions are called by name.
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
  // eslint-config-next does not support ESLint 10 yet, so the plugins are used directly.
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    extends: [nextPlugin.configs["core-web-vitals"], reactHooks.configs.flat.recommended],
    settings: { next: { rootDir: "apps/web" } },
  },
  prettier,
]);
