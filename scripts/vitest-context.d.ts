// Values that vitest-global-setup.ts provides to tests via inject().
import "vitest";

declare module "vitest" {
  export interface ProvidedContext {
    /** Base URL of the fixture server, e.g. http://127.0.0.1:53211 */
    fixturesUrl: string;
  }
}
