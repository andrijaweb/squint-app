// Values that vitest-global-setup.ts provides to tests via inject().
import "vitest";

declare module "vitest" {
  export interface ProvidedContext {
    fixturesUrl: string;
  }
}
