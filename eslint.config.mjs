import js from "@eslint/js";
import prettier from "eslint-config-prettier/flat";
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
  prettier,
]);
