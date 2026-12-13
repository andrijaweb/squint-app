import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["{apps,packages}/*/src/**/*.test.ts"],
    environment: "node",
    // Starts the fixture server once for all tests.
    globalSetup: ["./scripts/vitest-global-setup.ts"],
  },
});
