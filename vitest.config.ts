import { defineConfig } from "vitest/config";

// One config for the whole monorepo: unit tests live next to the code as *.test.ts.
export default defineConfig({
  test: {
    include: ["{apps,packages}/*/src/**/*.test.ts"],
    environment: "node",
  },
});
